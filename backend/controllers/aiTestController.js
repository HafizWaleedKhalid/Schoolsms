// File: backend/controllers/aiTestController.js

const Groq = require('groq-sdk');
const pool = require('../config/db');
const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const Tesseract = require('tesseract.js');
const dotenv = require('dotenv');

// Ensure environment variables are loaded
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

/**
 * Fallback API system: Tries Groq Key 1 -> Groq Key 2 -> OpenRouter
 */
const callAIWithFallback = async (systemPrompt, userPrompt) => {
  if (!process.env.GROQ_API_KEY || !process.env.OPENROUTER_API_KEY) {
    dotenv.config({ path: path.resolve(__dirname, '../../.env') });
    dotenv.config({ path: path.resolve(__dirname, '../.env') });
  }

  const apis = [
    {
      name: 'Groq (Key 1)',
      call: async () => {
        const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
        const selectedFastModel = process.env.GROQ_FAST_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
        const response = await groq.chat.completions.create({
          model: selectedFastModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          max_tokens: 4000,
          temperature: 0.4,
          response_format: { type: 'json_object' }
        });
        return response.choices[0]?.message?.content;
      }
    },
    {
      name: 'Groq (Key 2)',
      call: async () => {
        if (!process.env.GROQ_API_KEY_2) throw new Error('Key 2 not configured');
        const groq = new Groq({ apiKey: process.env.GROQ_API_KEY_2 });
        const selectedFastModel = process.env.GROQ_FAST_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
        const response = await groq.chat.completions.create({
          model: selectedFastModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          max_tokens: 4000,
          temperature: 0.4,
          response_format: { type: 'json_object' }
        });
        return response.choices[0]?.message?.content;
      }
    },
    {
      name: 'OpenRouter',
      call: async () => {
        const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;
        const response = await fetch(
          'https://openrouter.ai/api/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model: 'google/gemini-3.5-flash-lite',
              messages: [{ role: 'user', content: fullPrompt }],
              max_tokens: 3500
            })
          }
        );
        const data = await response.json();
        if (data.error) {
          throw new Error(data.error.message || 'OpenRouter API Error');
        }
        return data.choices[0]?.message?.content;
      }
    }
  ];

  for (const apiItem of apis) {
    try {
      console.log(`Trying ${apiItem.name}...`);
      const result = await apiItem.call();
      if (result && result.trim()) {
        console.log(`${apiItem.name} succeeded`);
        return result;
      }
    } catch (error) {
      console.log(`${apiItem.name} failed: ${error.message}`);
      continue;
    }
  }
  throw new Error('All AI APIs failed. Please try again later.');
};

const testQueueService = require('../services/testQueueService');

/**
 * Helper to clean, repair, and parse JSON response from AI APIs
 */
const parseGroqJsonResponse = (responseText, subject = '', topic = '', class_name = '') => {
  if (!responseText || typeof responseText !== 'string') {
    throw new Error('AI returned empty or invalid response.');
  }

  let cleanText = responseText.trim();

  // Strip markdown code fences if present
  if (cleanText.includes('```')) {
    cleanText = cleanText.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  }

  // Extract JSON object bounded by first '{' and last '}'
  const firstBrace = cleanText.indexOf('{');
  const lastBrace = cleanText.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleanText = cleanText.substring(firstBrace, lastBrace + 1);
  }

  // Sanitize common AI JSON glitches (control chars, trailing commas)
  cleanText = cleanText
    .replace(/[\x00-\x1F\x7F-\x9F]/g, ' ')
    .replace(/,\s*([\}\]])/g, '$1');

  let parsed = null;

  try {
    parsed = JSON.parse(cleanText);
  } catch (err1) {
    console.warn('Initial JSON parse failed, attempting auto-repair...', err1.message);
    try {
      // Balance unclosed quotes/brackets if truncated
      let repaired = cleanText;
      const openBrackets = (repaired.match(/\{/g) || []).length;
      const closeBrackets = (repaired.match(/\}/g) || []).length;
      if (openBrackets > closeBrackets) {
        repaired += '}'.repeat(openBrackets - closeBrackets);
      }
      const openArrays = (repaired.match(/\[/g) || []).length;
      const closeArrays = (repaired.match(/\]/g) || []).length;
      if (openArrays > closeArrays) {
        repaired += ']'.repeat(openArrays - closeArrays);
      }
      parsed = JSON.parse(repaired);
    } catch (err2) {
      console.error('Failed to parse repaired AI JSON response:', responseText, err2);
      throw new Error('AI generated invalid JSON structure. Please try again or refine prompt.');
    }
  }

  const mcqs = parsed.mcqs || parsed.sections?.mcqs || [];
  const short = parsed.short || parsed.sections?.short || [];
  const long = parsed.long || parsed.sections?.long || [];
  const answerKey = parsed.answer_key || parsed.answerKey || { mcqs: [], short: [], long: [] };

  return {
    title: parsed.title || `${subject || 'Mathematics'} Test - ${topic || 'Custom'}`,
    subject: parsed.subject || subject || '',
    class: parsed.class || parsed.class_name || class_name || '',
    instructions: parsed.instructions || ['Read all questions carefully before answering.'],
    sections: {
      mcqs,
      short,
      long
    },
    mcqs,
    short,
    long,
    answer_key: answerKey
  };
};

/**
 * MODE 1: Auto Generate Test Paper using subject, class, topic, and difficulty
 */
const generateTest = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userRole = req.user?.role || '';

    // Step 1: Check Daily Quota Limit (10 tests / day per school)
    const quotaCheck = await testQueueService.checkDailyQuota(schoolId, userRole);
    if (!quotaCheck.allowed) {
      return res.status(429).json({
        success: false,
        message: `Daily AI test limit reached (${quotaCheck.limit} tests/day per school). Please try again tomorrow.`,
        quota: quotaCheck,
        data: null
      });
    }

    const {
      subject,
      class_name,
      topic,
      difficulty = 'medium',
      mcq_count = 5,
      short_count = 3,
      long_count = 2,
      mcq_marks = 1,
      short_marks = 4,
      long_marks = 10,
      total_marks = 25,
      language = 'english',
      custom_instructions = ''
    } = req.body;

    if (!subject || !class_name || !topic) {
      return res.status(400).json({
        success: false,
        message: 'Subject, class, and topic are required fields',
        data: null
      });
    }

    const finalMcq = Number(mcq_count) || 5;
    const finalShort = Number(short_count) || 3;
    const finalLong = Number(long_count) || 2;

    const subLower = (subject || '').toLowerCase();
    const isUrduSubject = subLower.includes('urdu') || subLower.includes('islam') || subLower.includes('pakistan');
    const isUrdu = language.toLowerCase() === 'urdu' || isUrduSubject;

    const systemPrompt = isUrdu
      ? `You are an expert Pakistani school teacher. You MUST generate all test questions, options, answers, and rubrics STRICTLY in proper NATIVE URDU SCRIPT (اردو رسم الخط / Nastaliq). Absolutely NO Roman Urdu, NO Roman script, and NO Hindi vocabulary allowed.`
      : `You are an expert school teacher.`;

    const userPrompt = isUrdu
      ? `You are an expert Pakistani school teacher.
Generate a complete test paper in Urdu language with full answer keys and scoring rubrics.
Subject: ${subject}
Topic: ${topic}
Class: ${class_name}

CRITICAL URDU LANGUAGE & SCRIPT RULES:
- Output ALL text strictly in Native Urdu Script (اردو رسم الخط / Nastaliq Urdu).
- NEVER use Roman Urdu or Roman English script (e.g. DO NOT write "Aapka naam", "Sawal", "Jawab").
- NEVER use Hindi words or Devanagari Roman terms (e.g. DO NOT use "Prashn", "Uttar", "Bhagwan", "Dharm", "Namaste").
- Use standard Pakistani school curriculum terminology for ${subject} (e.g. for Islamiat use "اسلامیات", "توحید", "رسالت", "ارکان اسلام", "قرآن و سنت", "احادیث", "اخلاقیات").
- MCQ options must be 4 unique options written in native Urdu script.
- Generate UNIQUE questions only, no repeated questions.

Generate exactly:
${finalMcq} MCQ questions with 4 unique options each
${finalShort} short questions
${finalLong} long questions

Return ONLY this JSON format, nothing else:
{
  "mcqs": [
    {
      "question": "سوال یہاں لکھیں",
      "options": {
        "a": "پہلا آپشن",
        "b": "دوسرا آپشن", 
        "c": "تیسرا آپشن",
        "d": "چوتھا آپشن"
      },
      "answer": "a"
    }
  ],
  "short": [
    {
      "question": "مختصر سوال",
      "marks": ${short_marks}
    }
  ],
  "long": [
    {
      "question": "تفصیلی سوال",
      "marks": ${long_marks}
    }
  ],
  "answer_key": {
    "mcqs": [
      { "q": 1, "answer": "a", "text": "پہلا آپشن", "reason": "تصوراتی وجہ" }
    ],
    "short": [
      { "q": 1, "marks": ${short_marks}, "rubric": "بنیادی تعریف (2 نمبر) + مثال (2 نمبر)" }
    ],
    "long": [
      { "q": 1, "marks": ${long_marks}, "rubric": "مفہوم کی تفصیل (4 نمبر) + عمل آوری (3 نمبر) + مثالیں (3 نمبر)" }
    ]
  }
}`
      : `You are an expert school teacher.
Generate a complete test paper in English language with full answer keys and scoring rubrics.
Subject: ${subject}
Topic: ${topic}
Class: ${class_name}

STRICT RULES:
- Generate UNIQUE questions only
- No repeated questions
- MCQ options must be different from each other

Generate exactly:
${finalMcq} MCQ questions with 4 unique options each
${finalShort} short questions
${finalLong} long questions

Return ONLY this JSON format, nothing else:
{
  "mcqs": [
    {
      "question": "Write question here",
      "options": {
        "a": "Option 1",
        "b": "Option 2",
        "c": "Option 3",
        "d": "Option 4"
      },
      "answer": "a"
    }
  ],
  "short": [
    {
      "question": "Short question text",
      "marks": ${short_marks}
    }
  ],
  "long": [
    {
      "question": "Long question text",
      "marks": ${long_marks}
    }
  ],
  "answer_key": {
    "mcqs": [
      { "q": 1, "answer": "a", "text": "Option 1", "reason": "Core reasoning" }
    ],
    "short": [
      { "q": 1, "marks": ${short_marks}, "rubric": "Core definition (2m) + Example (2m)" }
    ],
    "long": [
      { "q": 1, "marks": ${long_marks}, "rubric": "Concept breakdown (4m) + Application (3m) + Examples (3m)" }
    ]
  }
}`;

    // Step 2: Enqueue job into rate-limited queue service (1 req/2s)
    const jobInfo = testQueueService.enqueueJob(schoolId, { subject, class_name, topic }, async () => {
      const responseContent = await callAIWithFallback(systemPrompt, userPrompt);
      return parseGroqJsonResponse(responseContent, subject, topic, class_name);
    });

    return res.status(202).json({
      success: true,
      message: 'Test generation job queued successfully',
      data: jobInfo
    });
  } catch (error) {
    console.error('Error queueing test generation:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to queue test paper generation',
      data: null
    });
  }
};

/**
 * MODE 2: Content-Based Generate Test Paper using text/documents
 */
const generateFromContent = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userRole = req.user?.role || '';

    // Step 1: Check Daily Quota Limit (10 tests / day per school)
    const quotaCheck = await testQueueService.checkDailyQuota(schoolId, userRole);
    if (!quotaCheck.allowed) {
      return res.status(429).json({
        success: false,
        message: `Daily AI test limit reached (${quotaCheck.limit} tests/day per school). Please try again tomorrow.`,
        quota: quotaCheck,
        data: null
      });
    }

    const {
      subject = 'General',
      class_name = 'General',
      difficulty = 'medium',
      mcq_count = 5,
      short_count = 3,
      long_count = 1,
      mcq_marks = 1,
      short_marks = 4,
      long_marks = 10,
      total_marks = 25,
      language = 'english',
      custom_instructions = '',
      content_text = ''
    } = req.body;

    let extractedText = content_text || '';

    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const ext = path.extname(file.originalname).toLowerCase();
        try {
          if (['.txt', '.md', '.json', '.csv', '.html'].includes(ext)) {
            const textFromFile = fs.readFileSync(file.path, 'utf8');
            extractedText += `\n--- File: ${file.originalname} ---\n` + textFromFile;
          } else if (ext === '.pdf') {
            const pdfBuffer = fs.readFileSync(file.path);
            const pdfData = await pdfParse(pdfBuffer);
            extractedText += `\n--- PDF: ${file.originalname} ---\n` + (pdfData.text || '');
          } else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
            console.log(`Extracting text from image via OCR: ${file.originalname}`);
            let imageInput = file.path;
            try {
              const sharp = require('sharp');
              imageInput = await sharp(file.path).grayscale().normalize().toBuffer();
            } catch (sharpErr) {
              // fallback to raw path if sharp is not installed
            }
            const ocrLang = language.toLowerCase() === 'urdu' ? 'urd+eng' : 'eng+urd';
            const { data } = await Tesseract.recognize(imageInput, ocrLang);
            if (data && data.text && data.text.trim()) {
              extractedText += `\n--- Image Content (${file.originalname}) ---\n` + data.text.trim();
            }
          }
        } catch (fileErr) {
          console.error(`Error processing file ${file.originalname}:`, fileErr.message);
        }
      }
    }

    if (!extractedText.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please paste reference text content into the text area.',
        data: null
      });
    }

    const finalMcq = Number(mcq_count) || 5;
    const finalShort = Number(short_count) || 3;
    const finalLong = Number(long_count) || 1;

    const subContentLower = (subject || '').toLowerCase();
    const isContentUrduSubject = subContentLower.includes('urdu') || subContentLower.includes('islam') || subContentLower.includes('pakistan');
    const isUrdu = language.toLowerCase() === 'urdu' || isContentUrduSubject;

    const systemPrompt = isUrdu
      ? `You are an expert Pakistani school teacher. You MUST generate all test questions, options, answers, and rubrics STRICTLY in proper NATIVE URDU SCRIPT (اردو رسم الخط / Nastaliq). Absolutely NO Roman Urdu, NO Roman script, and NO Hindi vocabulary allowed.`
      : `You are an expert school teacher.`;

    const userPrompt = isUrdu
      ? `You are an expert Pakistani school teacher.
Generate a complete test paper in Urdu language based STRICTLY on this source content:

SOURCE CONTENT:
${extractedText.substring(0, 4000)}

Subject: ${subject}
Class: ${class_name}

CRITICAL URDU LANGUAGE & SCRIPT RULES:
- Output ALL text strictly in Native Urdu Script (اردو رسم الخط / Nastaliq Urdu).
- NEVER use Roman Urdu or Roman English script (e.g. DO NOT write "Aapka naam", "Sawal", "Jawab").
- NEVER use Hindi words or Devanagari Roman terms (e.g. DO NOT use "Prashn", "Uttar", "Bhagwan", "Dharm", "Namaste").
- Use standard Pakistani school curriculum terminology for ${subject} (e.g. for Islamiat use "اسلامیات", "توحید", "رسالت", "ارکان اسلام", "قرآن و سنت", "احادیث", "اخلاقیات").
- MCQ options must be 4 unique options written in native Urdu script.
- Generate UNIQUE questions only, no repeated questions.

Generate exactly:
${finalMcq} MCQ questions with 4 unique options each
${finalShort} short questions
${finalLong} long questions

Return ONLY this JSON format, nothing else:
{
  "mcqs": [
    {
      "question": "سوال یہاں لکھیں",
      "options": {
        "a": "پہلا آپشن",
        "b": "دوسرا آپشن", 
        "c": "تیسرا آپشن",
        "d": "چوتھا آپشن"
      },
      "answer": "a"
    }
  ],
  "short": [
    {
      "question": "مختصر سوال",
      "marks": ${short_marks}
    }
  ],
  "long": [
    {
      "question": "تفصیلی سوال",
      "marks": ${long_marks}
    }
  ],
  "answer_key": {
    "mcqs": [
      { "q": 1, "answer": "a", "text": "پہلا آپشن", "reason": "تصوراتی وجہ" }
    ],
    "short": [
      { "q": 1, "marks": ${short_marks}, "rubric": "بنیادی تعریف (2 نمبر) + مثال (2 نمبر)" }
    ],
    "long": [
      { "q": 1, "marks": ${long_marks}, "rubric": "مفہوم کی تفصیل (4 نمبر) + عمل آوری (3 نمبر) + مثالیں (3 نمبر)" }
    ]
  }
}`
      : `You are an expert school teacher.
Generate a complete test paper in English language based STRICTLY on this source content:

SOURCE CONTENT:
${extractedText.substring(0, 4000)}

Subject: ${subject}
Class: ${class_name}

STRICT RULES:
- Generate UNIQUE questions only
- No repeated questions
- MCQ options must be different from each other

Generate exactly:
${finalMcq} MCQ questions with 4 unique options each
${finalShort} short questions
${finalLong} long questions

Return ONLY this JSON format, nothing else:
{
  "mcqs": [
    {
      "question": "Write question here",
      "options": {
        "a": "Option 1",
        "b": "Option 2",
        "c": "Option 3",
        "d": "Option 4"
      },
      "answer": "a"
    }
  ],
  "short": [
    {
      "question": "Short question text",
      "marks": ${short_marks}
    }
  ],
  "long": [
    {
      "question": "Long question text",
      "marks": ${long_marks}
    }
  ],
  "answer_key": {
    "mcqs": [
      { "q": 1, "answer": "a", "text": "Option 1", "reason": "Core reasoning" }
    ],
    "short": [
      { "q": 1, "marks": ${short_marks}, "rubric": "Core definition (2m) + Example (2m)" }
    ],
    "long": [
      { "q": 1, "marks": ${long_marks}, "rubric": "Concept breakdown (4m) + Application (3m) + Examples (3m)" }
    ]
  }
}`;

    // Step 2: Enqueue job into rate-limited queue service (1 req/2s)
    const jobInfo = testQueueService.enqueueJob(schoolId, { subject, class_name, topic: 'Content-Based' }, async () => {
      const responseContent = await callAIWithFallback(systemPrompt, userPrompt);
      return parseGroqJsonResponse(responseContent, subject, 'Content-Based', class_name);
    });

    return res.status(202).json({
      success: true,
      message: 'Content-based test generation job queued successfully',
      data: jobInfo
    });
  } catch (error) {
    console.error('Error generating content-based test:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate test from content',
      data: null
    });
  }
};

/**
 * Get live queue job status for polling
 */
const getQueueStatus = async (req, res) => {
  try {
    const { jobId } = req.params;
    const statusInfo = testQueueService.getJobStatus(jobId);
    return res.status(200).json({
      success: true,
      data: statusInfo
    });
  } catch (error) {
    console.error('Error fetching queue status:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch queue status',
      data: null
    });
  }
};

/**
 * Get daily quota usage status for current school
 */
const getQuotaStatus = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const userRole = req.user?.role || '';
    const quotaInfo = await testQueueService.checkDailyQuota(schoolId, userRole);
    return res.status(200).json({
      success: true,
      data: quotaInfo
    });
  } catch (error) {
    console.error('Error fetching quota status:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch quota status',
      data: null
    });
  }
};

/**
 * Save generated test paper to MySQL database
 */
const saveTest = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const createdBy = req.user?.id || 1;

    const {
      title,
      subject,
      class_name,
      topic,
      difficulty,
      total_marks,
      language = 'english',
      test_content,
      mode = 'auto'
    } = req.body;

    if (!title || !subject || !test_content) {
      return res.status(400).json({
        success: false,
        message: 'Title, subject, and test_content are required',
        data: null
      });
    }

    const serializedContent = typeof test_content === 'object' ? JSON.stringify(test_content) : test_content;

    const insertSQL = `
      INSERT INTO generated_tests 
        (school_id, created_by, title, subject, class_name, topic, difficulty, total_marks, language, test_content, mode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(insertSQL, [
      schoolId,
      createdBy,
      title,
      subject,
      class_name || 'General',
      topic || 'General Topic',
      difficulty || 'medium',
      total_marks || 50,
      language,
      serializedContent,
      mode
    ]);

    return res.status(201).json({
      success: true,
      message: 'Test saved to database successfully',
      data: { id: result.insertId }
    });
  } catch (error) {
    console.error('Error saving generated test:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save test paper',
      data: null
    });
  }
};

/**
 * Fetch all saved tests for current school_id
 */
const getSavedTests = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { subject, class_name } = req.query;

    let querySQL = `
      SELECT 
        gt.id,
        gt.school_id,
        gt.created_by,
        gt.title,
        gt.subject,
        gt.class_name,
        gt.topic,
        gt.difficulty,
        gt.total_marks,
        gt.language,
        gt.test_content,
        gt.mode,
        gt.created_at
      FROM generated_tests gt
      WHERE gt.school_id = ?
    `;

    const params = [schoolId];

    if (subject) {
      querySQL += ` AND gt.subject = ?`;
      params.push(subject);
    }

    if (class_name) {
      querySQL += ` AND gt.class_name = ?`;
      params.push(class_name);
    }

    querySQL += ` ORDER BY gt.created_at DESC`;

    const [rows] = await pool.query(querySQL, params);

    const formattedRows = rows.map((row) => {
      let parsedContent = row.test_content;
      try {
        if (typeof row.test_content === 'string') {
          parsedContent = JSON.parse(row.test_content);
        }
      } catch (e) {
        parsedContent = row.test_content;
      }
      return {
        ...row,
        test_content: parsedContent
      };
    });

    return res.status(200).json({
      success: true,
      message: 'Saved tests fetched successfully',
      data: formattedRows
    });
  } catch (error) {
    console.error('Error fetching saved tests:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve saved tests',
      data: null
    });
  }
};

/**
 * Delete a saved test by ID
 */
const deleteTest = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { id } = req.params;

    const deleteSQL = `DELETE FROM generated_tests WHERE id = ? AND school_id = ?`;
    const [result] = await pool.query(deleteSQL, [id, schoolId]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Test not found or already deleted',
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Test deleted successfully',
      data: null
    });
  } catch (error) {
    console.error('Error deleting saved test:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete test',
      data: null
    });
  }
};

module.exports = {
  generateTest,
  generateFromContent,
  getQueueStatus,
  getQuotaStatus,
  saveTest,
  getSavedTests,
  deleteTest
};
