import React from 'react';
import { AppLanguage } from '../../i18n/LanguageContext';

interface FlagIconProps {
  code: AppLanguage;
  className?: string;
}

/**
 * Crisp cross-platform SVG flag icons (avoids Windows/Chromium regional indicator text like "GB"/"EG").
 */
export const FlagIcon: React.FC<FlagIconProps> = ({ code, className = 'w-5 h-3.5' }) => {
  switch (code) {
    case 'ar':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-2xs shrink-0`} aria-hidden="true">
          <rect width="24" height="5.33" y="0" fill="#CE1126" />
          <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
          <rect width="24" height="5.33" y="10.67" fill="#111827" />
          <circle cx="12" cy="8" r="1.4" fill="#C09300" />
        </svg>
      );
    case 'en':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-2xs shrink-0`} aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12 0 V16 M0 8 H24" stroke="#FFFFFF" strokeWidth="4.4" />
          <path d="M12 0 V16 M0 8 H24" stroke="#C8102E" strokeWidth="2.6" />
        </svg>
      );
    case 'fr':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-2xs shrink-0`} aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#0055A4" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#EF4135" />
        </svg>
      );
    case 'de':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-2xs shrink-0`} aria-hidden="true">
          <rect width="24" height="5.33" y="0" fill="#111827" />
          <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
          <rect width="24" height="5.33" y="10.67" fill="#FFCE00" />
        </svg>
      );
    case 'it':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-2xs shrink-0`} aria-hidden="true">
          <rect width="8" height="16" x="0" fill="#009246" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#CE2B37" />
        </svg>
      );
    default:
      return null;
  }
};
