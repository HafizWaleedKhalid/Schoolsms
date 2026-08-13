// File: frontend/src/context/SchoolContext.js

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/axios';
import { AuthContext } from './AuthContext';

const SchoolContext = createContext();

/**
 * Helper function to format relative upload paths into absolute backend URLs
 */
export const getFullImageUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const hostname = (typeof window !== 'undefined' && window.location.hostname) || 'localhost';
  const baseUrl = process.env.REACT_APP_API_URL || `http://${hostname}:5000`;
  const cleanBase = baseUrl.replace(/\/$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
};

export const SchoolProvider = ({ children }) => {
  const auth = useContext(AuthContext);
  const user = auth?.user;
  const token = auth?.token;

  const [school, setSchool] = useState({
    name: 'Excellence International School',
    logo: null,
    stamp: null,
    address: '123 Academic Avenue, Educational Zone',
    phone: '+1 (555) 019-2834',
    email: 'info@school.edu',
    primary_color: '#2563eb',
    secondary_color: '#0f172a',
    session_year: '2026',
    principal_name: 'Dr. Arthur Pendelton',
    principal_signature: null,
    receipt_header: 'Official Fee Payment Receipt',
    result_footer: 'This report card is computer generated and officially valid.',
    license_key: 'SMS-2026-LIC-8894',
    license_expiry: '2027-12-31',
    is_licensed: true,
    website: 'https://www.school.edu'
  });

  const [loading, setLoading] = useState(true);

  /**
   * Fetch school settings & branding config from backend API
   */
  const loadSchoolSettings = useCallback(async () => {
    try {
      setLoading(true);
      const [settingsRes, brandingRes] = await Promise.all([
        api.get('/api/v1/settings').catch(() => ({ data: null })),
        api.get('/api/v1/branding/config').catch(() => ({ data: null }))
      ]);

      let schoolData = {};
      if (settingsRes.data?.success && settingsRes.data.data) {
        schoolData = settingsRes.data.data;
      }

      let brandingData = {};
      if (brandingRes.data?.success && brandingRes.data.data) {
        brandingData = brandingRes.data.data;
      }

      const mergedColors = {
        primary_color: brandingData.colors?.primary || schoolData.primary_color || '#0F172A',
        secondary_color: brandingData.colors?.secondary || schoolData.secondary_color || '#1E293B',
        tertiary_color: brandingData.colors?.tertiary || schoolData.tertiary_color || '#10B981',
        button_color: brandingData.colors?.button || schoolData.button_color || '#2563EB',
        font_family: brandingData.typography?.font_family || 'Inter, sans-serif',
        border_radius: brandingData.typography?.border_radius || '12px'
      };

      setSchool({
        ...schoolData,
        ...mergedColors,
        portal_name: brandingData.portal_name || schoolData.portal_name || 'MarkazSchool Pro Portal',
        logo: getFullImageUrl(schoolData.logo),
        stamp: getFullImageUrl(schoolData.stamp),
        principal_signature: getFullImageUrl(schoolData.principal_signature)
      });
    } catch (error) {
      console.error('Error loading school settings in context:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchoolSettings();
  }, [loadSchoolSettings, user, token]);

  // Inject dynamic CSS variables into document root element for theme colors & typography
  useEffect(() => {
    if (school.primary_color) {
      document.documentElement.style.setProperty('--primary-color', school.primary_color);
      document.documentElement.style.setProperty('--color-primary', school.primary_color);
    }
    if (school.secondary_color) {
      document.documentElement.style.setProperty('--secondary-color', school.secondary_color);
    }
    if (school.tertiary_color) {
      document.documentElement.style.setProperty('--tertiary-color', school.tertiary_color);
    }
    if (school.button_color) {
      document.documentElement.style.setProperty('--button-color', school.button_color);
    }
    if (school.font_family) {
      document.documentElement.style.setProperty('--font-family', school.font_family);
      document.body.style.fontFamily = school.font_family;
    }
  }, [school.primary_color, school.secondary_color, school.tertiary_color, school.button_color, school.font_family]);

  /**
   * Update local school state immediately and trigger reload
   */
  const updateSchoolState = (updatedData) => {
    setSchool((prev) => ({ ...prev, ...updatedData }));
  };

  return (
    <SchoolContext.Provider
      value={{
        school,
        loading,
        reloadSchoolSettings: loadSchoolSettings,
        updateSchoolState
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export const useSchool = () => useContext(SchoolContext);
