import { BookTrack, MarketplaceBook } from '../types';
import type { AppLanguage } from '../i18n/LanguageContext';

export type TextCoverIconKey =
  | 'book-open'
  | 'cpu'
  | 'dna'
  | 'atom'
  | 'calculator'
  | 'globe'
  | 'award'
  | 'landmark'
  | 'trending-up'
  | 'graduation-cap';

export interface TextCoverTheme {
  id:
    | 'islamic_quran'
    | 'cs_ai'
    | 'biology_medicine'
    | 'physics_chemistry'
    | 'math_stats'
    | 'languages'
    | 'professional_license'
    | 'humanities_law'
    | 'business_finance'
    | 'default_course';
  gradientClass: string;
  badgeBgClass: string;
  accentGlowClass: string;
  iconKey: TextCoverIconKey;
  themeLabelKey: string;
}

const THEME_PALETTES: Record<TextCoverTheme['id'], TextCoverTheme> = {
  islamic_quran: {
    id: 'islamic_quran',
    gradientClass: 'from-emerald-950 via-teal-950 to-slate-950',
    badgeBgClass: 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30',
    accentGlowClass: 'bg-emerald-400/15',
    iconKey: 'book-open',
    themeLabelKey: 'store.cover_themes.islamic_quran',
  },
  cs_ai: {
    id: 'cs_ai',
    gradientClass: 'from-slate-950 via-cyan-950 to-indigo-950',
    badgeBgClass: 'bg-cyan-500/20 text-cyan-100 border-cyan-400/30',
    accentGlowClass: 'bg-cyan-400/15',
    iconKey: 'cpu',
    themeLabelKey: 'store.cover_themes.cs_ai',
  },
  biology_medicine: {
    id: 'biology_medicine',
    gradientClass: 'from-emerald-950 via-green-950 to-teal-950',
    badgeBgClass: 'bg-green-500/20 text-green-100 border-green-400/30',
    accentGlowClass: 'bg-green-400/15',
    iconKey: 'dna',
    themeLabelKey: 'store.cover_themes.biology_medicine',
  },
  physics_chemistry: {
    id: 'physics_chemistry',
    gradientClass: 'from-blue-950 via-indigo-950 to-purple-950',
    badgeBgClass: 'bg-indigo-500/20 text-indigo-100 border-indigo-400/30',
    accentGlowClass: 'bg-indigo-400/15',
    iconKey: 'atom',
    themeLabelKey: 'store.cover_themes.physics_chemistry',
  },
  math_stats: {
    id: 'math_stats',
    gradientClass: 'from-cyan-950 via-blue-950 to-slate-950',
    badgeBgClass: 'bg-sky-500/20 text-sky-100 border-sky-400/30',
    accentGlowClass: 'bg-sky-400/15',
    iconKey: 'calculator',
    themeLabelKey: 'store.cover_themes.math_stats',
  },
  languages: {
    id: 'languages',
    gradientClass: 'from-purple-950 via-fuchsia-950 to-slate-950',
    badgeBgClass: 'bg-fuchsia-500/20 text-fuchsia-100 border-fuchsia-400/30',
    accentGlowClass: 'bg-fuchsia-400/15',
    iconKey: 'globe',
    themeLabelKey: 'store.cover_themes.languages',
  },
  professional_license: {
    id: 'professional_license',
    gradientClass: 'from-amber-950 via-orange-950 to-slate-950',
    badgeBgClass: 'bg-amber-500/20 text-amber-100 border-amber-400/30',
    accentGlowClass: 'bg-amber-400/15',
    iconKey: 'award',
    themeLabelKey: 'store.cover_themes.professional_license',
  },
  humanities_law: {
    id: 'humanities_law',
    gradientClass: 'from-stone-950 via-amber-950 to-neutral-950',
    badgeBgClass: 'bg-stone-500/25 text-stone-100 border-stone-400/30',
    accentGlowClass: 'bg-amber-300/10',
    iconKey: 'landmark',
    themeLabelKey: 'store.cover_themes.humanities_law',
  },
  business_finance: {
    id: 'business_finance',
    gradientClass: 'from-indigo-950 via-violet-950 to-slate-950',
    badgeBgClass: 'bg-violet-500/20 text-violet-100 border-violet-400/30',
    accentGlowClass: 'bg-violet-400/15',
    iconKey: 'trending-up',
    themeLabelKey: 'store.cover_themes.business_finance',
  },
  default_course: {
    id: 'default_course',
    gradientClass: 'from-slate-950 via-indigo-950 to-violet-950',
    badgeBgClass: 'bg-white/15 text-white border-white/25',
    accentGlowClass: 'bg-violet-400/15',
    iconKey: 'graduation-cap',
    themeLabelKey: 'store.cover_themes.default_course',
  },
};

/**
 * Normalizes a raw language value into a lowercase primary language subtag
 * (e.g. 'en-US' -> 'en', 'ar_EG' -> 'ar').
 * Returns null for null, undefined, non-string, or empty/whitespace inputs.
 */
export function normalizeLanguageCode(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const primary = trimmed.split(/[-_]/)[0]?.trim();
  return primary ? primary : null;
}

/**
 * Resolves a book's explicit language code without defaulting/inferring.
 * Checks `book.language`, then an explicit `lang:<code>` tag in `book.tags`.
 */
export function resolveBookLanguage(
  book: Pick<MarketplaceBook, 'language' | 'tags'>
): string | null {
  const direct = normalizeLanguageCode(book.language);
  if (direct) return direct;

  if (Array.isArray(book.tags)) {
    for (const tag of book.tags) {
      if (typeof tag !== 'string') continue;
      const trimmed = tag.trim();
      if (trimmed.toLowerCase().startsWith('lang:')) {
        const tagCode = normalizeLanguageCode(trimmed.slice(5));
        if (tagCode) return tagCode;
      }
    }
  }

  return null;
}

/**
 * R3 language-based content filtering:
 * - Arabic UI ('ar') displays all items (classified and unclassified).
 * - Non-Arabic UI ('en' | 'it' | 'fr' | 'de') displays ONLY items explicitly classified in that language.
 */
export function filterBooksByUiLanguage(
  books: MarketplaceBook[],
  uiLanguage: AppLanguage
): MarketplaceBook[] {
  if (uiLanguage === 'ar') {
    return books;
  }
  return books.filter((book) => resolveBookLanguage(book) === uiLanguage);
}

/**
 * Deterministically resolves one of 10 high-contrast dark cover themes for a course.
 */
export function resolveTextCoverTheme(
  book: Pick<MarketplaceBook, 'title' | 'category' | 'subcategory' | 'tags' | 'is_language_learning'>
): TextCoverTheme {
  const text = `${book.title || ''} ${book.subcategory || ''} ${
    Array.isArray(book.tags) ? book.tags.join(' ') : ''
  }`.toLowerCase();
  const cat = String(book.category || '').toLowerCase();

  if (
    text.includes('قرآن') ||
    text.includes('تفسير') ||
    text.includes('فقه') ||
    text.includes('حديث') ||
    text.includes('إسلامي') ||
    text.includes('تربية دينية') ||
    text.includes('دين') ||
    text.includes('quran') ||
    text.includes('islamic')
  ) {
    return THEME_PALETTES.islamic_quran;
  }

  if (
    cat === 'programming_ai' ||
    cat === 'technology' ||
    text.includes('حاسب') ||
    text.includes('برمج') ||
    text.includes('ذكاء') ||
    text.includes('تقني') ||
    text.includes('تكنولوجيا') ||
    text.includes('كود') ||
    text.includes('python') ||
    text.includes('javascript') ||
    text.includes('typescript') ||
    text.includes('computer') ||
    text.includes('software') ||
    text.includes('coding') ||
    text.includes('algorithm') ||
    text.includes('ict') ||
    text.includes(' ai ')
  ) {
    return THEME_PALETTES.cs_ai;
  }

  if (
    cat === 'medicine_health' ||
    text.includes('أحياء') ||
    text.includes('احياء') ||
    text.includes('جيولوج') ||
    text.includes('طب') ||
    text.includes('صيدل') ||
    text.includes('تمريض') ||
    text.includes('نبات') ||
    text.includes('biology') ||
    text.includes('medicine') ||
    text.includes('anatomy') ||
    text.includes('health') ||
    text.includes('biologia') ||
    text.includes('biologie')
  ) {
    return THEME_PALETTES.biology_medicine;
  }

  if (
    text.includes('فيزياء') ||
    text.includes('كيمياء') ||
    text.includes('علوم') ||
    text.includes('physics') ||
    text.includes('chemistry') ||
    text.includes('science') ||
    text.includes('fisica') ||
    text.includes('physique') ||
    text.includes('physik') ||
    text.includes('chemie')
  ) {
    return THEME_PALETTES.physics_chemistry;
  }

  if (
    text.includes('رياضيات') ||
    text.includes('جبر') ||
    text.includes('هندسة') ||
    text.includes('تفاضل') ||
    text.includes('إحصاء') ||
    text.includes('احصاء') ||
    text.includes('حساب') ||
    text.includes('math') ||
    text.includes('calculus') ||
    text.includes('algebra') ||
    text.includes('geometry') ||
    text.includes('statistics') ||
    text.includes('matematica') ||
    text.includes('mathematik')
  ) {
    return THEME_PALETTES.math_stats;
  }

  if (
    book.is_language_learning ||
    cat === 'languages_translation' ||
    text.includes('إنجليز') ||
    text.includes('english') ||
    text.includes('لغات') ||
    text.includes('فرنسي') ||
    text.includes('إيطالي') ||
    text.includes('ألماني') ||
    text.includes('ترجم') ||
    text.includes('french') ||
    text.includes('italian') ||
    text.includes('german') ||
    text.includes('deutsch') ||
    text.includes('italiano') ||
    text.includes('français')
  ) {
    return THEME_PALETTES.languages;
  }

  if (
    cat === 'business_marketing' ||
    cat === 'business' ||
    text.includes('أعمال') ||
    text.includes('تسويق') ||
    text.includes('مالية') ||
    text.includes('اقتصاد') ||
    text.includes('استثمار') ||
    text.includes('إدارة') ||
    text.includes('business') ||
    text.includes('marketing') ||
    text.includes('finance') ||
    text.includes('economics') ||
    text.includes('management')
  ) {
    return THEME_PALETTES.business_finance;
  }

  if (
    cat === 'training_packages' ||
    cat === 'training_kit' ||
    cat === 'quiz_bank' ||
    text.includes('رخصة') ||
    text.includes('مهني') ||
    text.includes('معلم') ||
    text.includes('تأهيل') ||
    text.includes('تدريب') ||
    text.includes('امتحان') ||
    text.includes('اختبار') ||
    text.includes('license') ||
    text.includes('exam') ||
    text.includes('certification')
  ) {
    return THEME_PALETTES.professional_license;
  }

  if (
    cat === 'literature_novels' ||
    cat === 'law_political_science' ||
    cat === 'classics' ||
    text.includes('تاريخ') ||
    text.includes('جغراف') ||
    text.includes('فلسف') ||
    text.includes('أدب') ||
    text.includes('رواي') ||
    text.includes('قانون') ||
    text.includes('سياس') ||
    text.includes('history') ||
    text.includes('philosophy') ||
    text.includes('literature') ||
    text.includes('law')
  ) {
    return THEME_PALETTES.humanities_law;
  }

  return THEME_PALETTES.default_course;
}

/**
 * Derives a BookTrack in memory from category/subcategory/tags when DB `track` is absent.
 */
export function deriveBookTrack(
  book: Pick<MarketplaceBook, 'track' | 'category' | 'subcategory' | 'tags'>
): BookTrack {
  if (book.track) return book.track;
  const cat = String(book.category || '').toLowerCase();
  const sub = String(book.subcategory || '').toLowerCase();

  if (cat === 'programming_ai' || cat === 'technology') return 'programming_tech';
  if (cat === 'self_help') return 'self_help';
  if (cat === 'business_marketing' || cat === 'business') return 'business_finance';
  if (cat === 'languages_translation') return 'languages';
  if (cat === 'literature_novels' || cat === 'classics') return 'general_literature';
  if (
    sub.includes('رياض') ||
    sub.includes('علوم') ||
    sub.includes('فيزياء') ||
    sub.includes('كيمياء') ||
    sub.includes('أحياء') ||
    sub.includes('math') ||
    sub.includes('physics') ||
    sub.includes('chemistry') ||
    sub.includes('biology')
  ) {
    return 'science_math';
  }
  return 'academic';
}
