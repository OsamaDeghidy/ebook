import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES } from '../../i18n/LanguageContext';
import { FlagIcon } from './FlagIcon';

export const LanguageSelector: React.FC = () => {
  const { language, dir, setLanguage, t, currentLanguageInfo } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-2 min-h-[44px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 transition-colors duration-200 active:scale-95 text-xs font-black shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        title={t('nav.change_language', 'Change Platform Language')}
        aria-label={t('nav.change_language', 'Change Platform Language')}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <FlagIcon code={currentLanguageInfo.code} className="w-5 h-3.5" />
        <span className="hidden sm:inline text-xs font-extrabold">{currentLanguageInfo.nativeName}</span>
        <span className="sm:hidden text-[11px] font-extrabold uppercase">{currentLanguageInfo.code}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          className="absolute top-full mt-1.5 end-0 z-50 w-48 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
          dir={dir}
          role="listbox"
          aria-label={t('nav.language_menu_header', 'Select Language')}
        >
          <div className="px-2.5 py-1.5 text-[10px] font-extrabold text-slate-500 border-b border-slate-100 uppercase tracking-wider text-start">
            {t('nav.language_menu_header', 'Select Language')}
          </div>
          <div className="space-y-0.5 pt-1">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = lang.code === language;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setLanguage(lang.code);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold transition-colors duration-150 text-start cursor-pointer active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                    isSelected
                      ? 'bg-teal-50 text-teal-800 font-black'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FlagIcon code={lang.code} className="w-6 h-4" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-extrabold truncate">{lang.nativeName}</span>
                      <span className="text-[10px] text-slate-500 font-medium truncate">{lang.name}</span>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-teal-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
