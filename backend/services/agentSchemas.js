// backend/services/agentSchemas.js

const agentToolsSchema = [
  {
    type: "function",
    function: {
      name: "getDailyAttendanceSummary",
      description: "Get daily attendance summary counts (present, absent, late, leave) for a specific date.",
      parameters: {
        type: "object",
        properties: {
          dateStr: {
            type: "string",
            description: "Date string formatted as YYYY-MM-DD (e.g. 2026-08-09)."
          }
        },
        required: ["dateStr"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "getDailyFeeSummary",
      description: "Get today's total fee collection revenue in PKR and total transaction count.",
      parameters: {
        type: "object",
        properties: {
          dateStr: {
            type: "string",
            description: "Date string formatted as YYYY-MM-DD."
          }
        },
        required: ["dateStr"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "getTopFeeDefaulters",
      description: "Get the top students owing overdue unpaid fees sorted by highest debt.",
      parameters: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "Maximum number of defaulter records to return (default 5)."
          }
        }
      }
    }
  }
];

module.exports = {
  agentToolsSchema
};
