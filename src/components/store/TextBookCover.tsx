import React from 'react';
import {
  Atom,
  Award,
  BookOpen,
  Calculator,
  Cpu,
  Dna,
  Globe,
  GraduationCap,
  Landmark,
  Star,
  TrendingUp,
} from 'lucide-react';
import { MarketplaceBook } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { localizeTaxonomyValue } from '../../constants/taxonomy';
import { resolveTextCoverTheme, TextCoverIconKey } from '../../utils/storeFilters';

export interface TextBookCoverProps {
  book: Pick<
    MarketplaceBook,
    | 'title'
    | 'category'
    | 'subcategory'
    | 'tags'
    | 'is_language_learning'
    | 'grade_level'
    | 'author_name'
    | 'rating'
  >;
  variant?: 'card' | 'compact';
  className?: string;
}

const COVER_ICONS: Record<TextCoverIconKey, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  'book-open': BookOpen,
  cpu: Cpu,
  dna: Dna,
  atom: Atom,
  calculator: Calculator,
  globe: Globe,
  award: Award,
  landmark: Landmark,
  'trending-up': TrendingUp,
  'graduation-cap': GraduationCap,
};

export const TextBookCover: React.FC<TextBookCoverProps> = ({
  book,
  variant = 'card',
  className = '',
}) => {
  const { t } = useLanguage();
  const theme = resolveTextCoverTheme(book);
  const IconComponent = COVER_ICONS[theme.iconKey] || GraduationCap;

  if (variant === 'compact') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden rounded-xl bg-gradient-to-br ${theme.gradientClass} flex items-center justify-center text-white select-none shadow-inner ${className}`}
        aria-label={book.title}
      >
        <div
          className={`absolute -top-3 -end-3 w-8 h-8 rounded-full ${theme.accentGlowClass} blur-md pointer-events-none`}
        />
        <IconComponent className="relative z-10 w-5 h-5 text-white" aria-hidden={true} />
      </div>
    );
  }

  const themeLabel = t(theme.themeLabelKey, 'Academic Course');
  const localizedGrade = book.grade_level ? localizeTaxonomyValue(book.grade_level, t) : '';
  const authorLabel = book.author_name?.trim() || t('store.default_author', 'Subject Expert');
  const numericRating = typeof book.rating === 'number' && Number.isFinite(book.rating) ? book.rating : 4.8;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-gradient-to-br ${theme.gradientClass} p-3.5 flex flex-col justify-between text-start text-white select-none ${className}`}
    >
      {/* Subtle geometric CSS-only ambient glow */}
      <div
        className={`absolute -top-10 -end-10 w-32 h-32 rounded-full ${theme.accentGlowClass} blur-xl pointer-events-none`}
      />
      <div
        className={`absolute -bottom-10 -start-10 w-28 h-28 rounded-full ${theme.accentGlowClass} blur-xl pointer-events-none`}
      />

      {/* Top clearance bar for overlaid price/external pill (start-2.5) and favorite button (end-2.5) */}
      <div className="relative z-10 min-h-[36px] shrink-0" aria-hidden="true" />

      {/* Centerpiece: Subject badge + Title + Optional Grade */}
      <div className="relative z-10 my-auto space-y-1.5 min-w-0">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border max-w-full ${theme.badgeBgClass}`}
        >
          <IconComponent className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
          <span className="truncate">{themeLabel}</span>
        </div>

        <h3 className="text-sm sm:text-base font-black text-white leading-snug line-clamp-2 break-words">
          {book.title}
        </h3>

        {localizedGrade && (
          <p className="text-[11px] text-white/85 font-semibold line-clamp-1">
            {localizedGrade}
          </p>
        )}
      </div>

      {/* Bottom footer strip: Instructor name + Star rating */}
      <div className="relative z-10 border-t border-white/15 pt-1.5 flex items-center justify-between gap-2 text-[11px] text-white/90">
        <span className="truncate min-w-0 font-semibold">{authorLabel}</span>
        <span className="inline-flex items-center gap-1 shrink-0 font-bold text-amber-300">
          <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" aria-hidden={true} />
          <span>{numericRating.toFixed(1)}</span>
        </span>
      </div>
    </div>
  );
};

export default TextBookCover;
