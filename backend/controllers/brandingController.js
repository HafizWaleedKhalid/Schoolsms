// File: backend/controllers/brandingController.js

const pool = require('../config/db');
const brandingService = require('../services/brandingService');

/**
 * GET /api/v1/branding/config
 * Get live branding & white-label settings for current school
 */
const getBrandingConfig = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const config = await brandingService.getBrandingConfig(schoolId);
    return res.status(200).json({
      success: true,
      data: config
    });
  } catch (error) {
    console.error('Error in getBrandingConfig:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch branding configuration',
      data: null
    });
  }
};

/**
 * POST /api/v1/branding/colors
 * Update theme color scheme & CSS tokens
 */
const updateColors = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    
    // Extract colors supporting both shorthand (primary) and full key names (primary_color)
    const primary_color = req.body.primary || req.body.primary_color || '#0F172A';
    const secondary_color = req.body.secondary || req.body.secondary_color || '#1E293B';
    const tertiary_color = req.body.tertiary || req.body.tertiary_color || '#10B981';
    const text_color = req.body.text || req.body.text_color || '#1E293B';
    const button_color = req.body.button || req.body.button_color || '#2563EB';
    const link_color = req.body.link || req.body.link_color || '#2563EB';
    const hover_color = req.body.hover || req.body.hover_color || '#1D4ED8';
    const font_family = req.body.font_family || 'Inter, sans-serif';
    const border_radius = req.body.border_radius || '12px';

    // Update base schools table
    await pool.query(
      `UPDATE schools SET primary_color = ?, secondary_color = ?, tertiary_color = ?, button_color = ?, link_color = ?, hover_color = ? WHERE id = ?`,
      [primary_color, secondary_color, tertiary_color, button_color, link_color, hover_color, schoolId]
    );

    // Upsert into white_label_customizations
    await pool.query(
      `INSERT INTO white_label_customizations 
        (school_id, primary_color, secondary_color, tertiary_color, text_color, button_color, link_color, hover_color, font_family, border_radius)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
        primary_color = VALUES(primary_color),
        secondary_color = VALUES(secondary_color),
        tertiary_color = VALUES(tertiary_color),
        text_color = VALUES(text_color),
        button_color = VALUES(button_color),
        link_color = VALUES(link_color),
        hover_color = VALUES(hover_color),
        font_family = VALUES(font_family),
        border_radius = VALUES(border_radius)`,
      [schoolId, primary_color, secondary_color, tertiary_color, text_color, button_color, link_color, hover_color, font_family, border_radius]
    );

    return res.status(200).json({
      success: true,
      message: 'Branding colors & theme updated successfully'
    });
  } catch (error) {
    console.error('Error updating branding colors:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update colors',
      data: null
    });
  }
};

/**
 * POST /api/v1/branding/portal-info
 * Update Portal Name, Custom Domain, SMS Signature, Email Sender
 */
const updatePortalInfo = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const {
      portal_name,
      custom_domain,
      email_sender_name,
      email_logo_enabled,
      sms_signature
    } = req.body;

    await pool.query(
      `UPDATE schools SET
        portal_name = COALESCE(?, portal_name),
        custom_domain = COALESCE(?, custom_domain),
        email_sender_name = COALESCE(?, email_sender_name),
        email_logo_enabled = COALESCE(?, email_logo_enabled),
        sms_signature = COALESCE(?, sms_signature)
       WHERE id = ?`,
      [portal_name || null, custom_domain || null, email_sender_name || null, email_logo_enabled !== undefined ? (email_logo_enabled ? 1 : 0) : null, sms_signature || null, schoolId]
    );

    return res.status(200).json({
      success: true,
      message: 'Portal information and branding updated successfully'
    });
  } catch (error) {
    console.error('Error updating portal info:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update portal info',
      data: null
    });
  }
};

/**
 * GET /api/v1/branding/email-templates
 * Fetch email templates for current school
 */
const getEmailTemplates = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const [rows] = await pool.query(
      `SELECT * FROM email_templates WHERE school_id = ?`,
      [schoolId]
    );

    const defaultTemplates = [
      { template_type: 'welcome', subject: 'Welcome to {{school_name}}', template_html: '<p>Dear {{student_name}}, welcome to {{school_name}}!</p>' },
      { template_type: 'result_notification', subject: 'Exam Result Published - {{school_name}}', template_html: '<p>Dear Parent, the exam result for {{student_name}} has been published.</p>' },
      { template_type: 'fee_alert', subject: 'Fee Payment Reminder - {{school_name}}', template_html: '<p>Dear Parent, fee payment for {{student_name}} is due on {{date}}.</p>' },
      { template_type: 'attendance_alert', subject: 'Daily Attendance Notice', template_html: '<p>Dear Parent, {{student_name}} was marked {{status}} today at {{school_name}}.</p>' }
    ];

    return res.status(200).json({
      success: true,
      data: rows.length > 0 ? rows : defaultTemplates
    });
  } catch (error) {
    console.error('Error fetching email templates:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch email templates',
      data: null
    });
  }
};

/**
 * POST /api/v1/branding/email-templates
 * Save/Update email template
 */
const saveEmailTemplate = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { template_type, subject, template_html } = req.body;

    if (!template_type || !subject || !template_html) {
      return res.status(400).json({
        success: false,
        message: 'template_type, subject, and template_html are required',
        data: null
      });
    }

    await pool.query(
      `INSERT INTO email_templates (school_id, template_type, subject, template_html)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE subject = VALUES(subject), template_html = VALUES(template_html)`,
      [schoolId, template_type, subject, template_html]
    );

    return res.status(200).json({
      success: true,
      message: `Email template '${template_type}' saved successfully`
    });
  } catch (error) {
    console.error('Error saving email template:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save email template',
      data: null
    });
  }
};

/**
 * GET /api/v1/branding/sms-templates
 * Fetch SMS templates
 */
const getSmsTemplates = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const [rows] = await pool.query(
      `SELECT * FROM sms_templates WHERE school_id = ?`,
      [schoolId]
    );

    const defaultSms = [
      { template_type: 'attendance', template_text: 'Alert: {{student_name}} is ABSENT today. - {{school_name}}' },
      { template_type: 'result', template_text: 'Result Alert: {{student_name}} scored {{marks}} in {{subject}}. - {{school_name}}' },
      { template_type: 'fee_due', template_text: 'Fee Alert: Fee due for {{student_name}} by {{date}}. - {{school_name}}' },
      { template_type: 'test_reminder', template_text: 'Reminder: Test for {{subject}} scheduled on {{date}}. - {{school_name}}' }
    ];

    return res.status(200).json({
      success: true,
      data: rows.length > 0 ? rows : defaultSms
    });
  } catch (error) {
    console.error('Error fetching SMS templates:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch SMS templates',
      data: null
    });
  }
};

/**
 * POST /api/v1/branding/sms-templates
 * Save/Update SMS template
 */
const saveSmsTemplate = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { template_type, template_text } = req.body;

    if (!template_type || !template_text) {
      return res.status(400).json({
        success: false,
        message: 'template_type and template_text are required',
        data: null
      });
    }

    await pool.query(
      `INSERT INTO sms_templates (school_id, template_type, template_text)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE template_text = VALUES(template_text)`,
      [schoolId, template_type, template_text]
    );

    return res.status(200).json({
      success: true,
      message: `SMS template '${template_type}' saved successfully`
    });
  } catch (error) {
    console.error('Error saving SMS template:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save SMS template',
      data: null
    });
  }
};

/**
 * GET /api/v1/branding/certificate-template
 * Fetch certificate template design
 */
const getCertificateTemplate = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const [rows] = await pool.query(
      `SELECT * FROM certificate_templates WHERE school_id = ?`,
      [schoolId]
    );

    const defaultCert = {
      certificate_type: 'achievement',
      template_design: JSON.stringify({
        border_style: 'golden_frame',
        show_logo: true,
        show_stamp: true,
        show_signature: true,
        title: 'Certificate of Achievement',
        body_text: 'This is proudly presented to {{student_name}} for outstanding performance in {{subject}}.',
        footer_text: 'Official School Certificate'
      })
    };

    return res.status(200).json({
      success: true,
      data: rows.length > 0 ? rows[0] : defaultCert
    });
  } catch (error) {
    console.error('Error fetching certificate template:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch certificate template',
      data: null
    });
  }
};

/**
 * POST /api/v1/branding/certificate-template
 * Save certificate template design
 */
const saveCertificateTemplate = async (req, res) => {
  try {
    const schoolId = req.user?.school_id || 1;
    const { certificate_type = 'achievement', template_design } = req.body;

    const stringifiedDesign = typeof template_design === 'object' ? JSON.stringify(template_design) : template_design;

    await pool.query(
      `INSERT INTO certificate_templates (school_id, certificate_type, template_design)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE template_design = VALUES(template_design)`,
      [schoolId, certificate_type, stringifiedDesign]
    );

    return res.status(200).json({
      success: true,
      message: 'Certificate template design saved successfully'
    });
  } catch (error) {
    console.error('Error saving certificate template:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save certificate template',
      data: null
    });
  }
};

module.exports = {
  getBrandingConfig,
  updateColors,
  updatePortalInfo,
  getEmailTemplates,
  saveEmailTemplate,
  getSmsTemplates,
  saveSmsTemplate,
  getCertificateTemplate,
  saveCertificateTemplate
};
