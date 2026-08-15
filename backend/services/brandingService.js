// File: backend/services/brandingService.js

const pool = require('../config/db');

class BrandingService {
  /**
   * Get complete white-label branding configuration for a school
   * Applies fallback defaults for MarkazSchool Pro by Waleed Technologies
   */
  async getBrandingConfig(schoolId = 1) {
    try {
      // 1. Fetch school base record
      const [schoolRows] = await pool.query(
        `SELECT id, name, logo, stamp, address, phone, email, website, 
                primary_color, secondary_color, tertiary_color, button_color, link_color, hover_color,
                custom_domain, portal_name, email_sender_name, email_logo_enabled, 
                login_page_background, sms_signature
         FROM schools WHERE id = ?`,
        [schoolId]
      );

      const school = schoolRows[0] || {};

      // 2. Fetch custom white-label overrides
      let customization = {};
      try {
        const [customRows] = await pool.query(
          `SELECT * FROM white_label_customizations WHERE school_id = ?`,
          [schoolId]
        );
        customization = customRows[0] || {};
      } catch (err) {
        console.warn('white_label_customizations table query notice:', err.message);
      }

      // Default branding tokens for MarkazSchool Pro by Waleed Technologies
      return {
        school_id: school.id || schoolId,
        school_name: school.name || 'MarkazSchool Pro School',
        portal_name: school.portal_name || 'MarkazSchool Pro Portal',
        custom_domain: school.custom_domain || null,
        email_sender_name: school.email_sender_name || school.name || 'MarkazSchool Pro Alerts',
        email_logo_enabled: school.email_logo_enabled !== 0,
        sms_signature: school.sms_signature || `- ${school.name || 'MarkazSchool Pro'}`,
        login_page_background: school.login_page_background || null,
        logo: school.logo || null,
        stamp: school.stamp || null,
        colors: {
          primary: customization.primary_color || school.primary_color || '#0F172A',
          secondary: customization.secondary_color || school.secondary_color || '#1E293B',
          tertiary: customization.tertiary_color || school.tertiary_color || '#10B981',
          text: customization.text_color || '#1E293B',
          button: customization.button_color || school.button_color || '#2563EB',
          link: customization.link_color || school.link_color || '#2563EB',
          hover: customization.hover_color || school.hover_color || '#1D4ED8',
          background: '#F8FAFC'
        },
        typography: {
          font_family: customization.font_family || 'Inter, sans-serif',
          border_radius: customization.border_radius || '12px'
        },
        vendor_info: {
          system_name: 'MarkazSchool Pro',
          vendor_name: 'Waleed Technologies',
          vendor_website: 'https://waleedtechnologies.com',
          version: '2.4.0'
        }
      };
    } catch (error) {
      console.error('Error fetching branding config:', error);
      throw error;
    }
  }

  /**
   * Replace template placeholders {{variable_name}} with actual data
   */
  parseTemplate(templateString = '', variables = {}) {
    if (!templateString) return '';
    let parsed = templateString;

    // Default system fallback variables
    const allVars = {
      school_name: 'MarkazSchool Pro Partner',
      vendor_name: 'Waleed Technologies',
      system_name: 'MarkazSchool Pro',
      date: new Date().toLocaleDateString(),
      ...variables
    };

    Object.keys(allVars).forEach((key) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'gi');
      parsed = parsed.replace(regex, allVars[key] !== undefined ? allVars[key] : '');
    });

    return parsed;
  }
}

module.exports = new BrandingService();
