import React, { Suspense, lazy, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Headphones,
  Heart,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BookCategory, MarketplaceBook, UserRole } from '../types';
import {
  ACADEMIC_SUBJECTS,
  ACADEMIC_SYSTEMS,
  EDUCATION_LEVELS,
  GENERAL_SUBJECTS,
  MAIN_CATEGORIES,
  getAcademicSystemLabel,
  getCategoryLabel,
  getEducationLevelLabel,
  getGradesForSystem,
  localizeTaxonomyValue,
} from '../constants/taxonomy';
import { AppLanguage, SUPPORTED_LANGUAGES, useLanguage } from '../i18n/LanguageContext';
import { filterBooksByUiLanguage, resolveBookLanguage } from '../utils/storeFilters';
import { TextBookCover } from './store/TextBookCover';
import { FlagIcon } from './common/FlagIcon';

const EditBookModal = lazy(() =>
  import('./EditBookModal').then((m) => ({ default: m.EditBookModal }))
);
const PurchaseModal = lazy(() =>
  import('./PurchaseModal').then((m) => ({ default: m.PurchaseModal }))
);

export interface MarketplaceViewProps {
  books: MarketplaceBook[];
  isLoading?: boolean;
  userRole: UserRole;
  isAdminMode: boolean;
  purchasedBookIds?: string[];
  currentUser?: any;
  onOpenAuth?: () => void;
  onLaunchBook: (book: MarketplaceBook) => void;
  onLaunchQuiz: (book: MarketplaceBook) => void;
  onOpenCreateModal: () => void;
  onOpenExternalModal: () => void;
  onTogglePublish: (bookId: string) => void;
  onDeleteBook: (bookId: string) => void;
  onUpdateBook?: (updatedBook: MarketplaceBook) => Promise<void>;
  onPurchaseBook?: (book: MarketplaceBook) => Promise<void>;
}

function matchesBookCategory(book: MarketplaceBook, categoryId: string): boolean {
  if (categoryId === 'all') return true;
  if (categoryId === 'academic_curriculum') {
    return (
      book.category === 'academic_curriculum' ||
      book.category === 'digital_book' ||
      book.track === 'academic'
    );
  }
  if (categoryId === 'programming_ai') {
    return (
      book.category === 'programming_ai' ||
      book.category === 'technology' ||
      book.track === 'programming_tech'
    );
  }
  if (categoryId === 'self_help') {
    return book.category === 'self_help' || book.track === 'self_help';
  }
  if (categoryId === 'business_marketing') {
    return (
      book.category === 'business_marketing' ||
      book.category === 'business' ||
      book.track === 'business_finance'
    );
  }
  if (categoryId === 'languages_translation') {
    return book.category === 'languages_translation' || book.track === 'languages';
  }
  if (categoryId === 'literature_novels') {
    return (
      book.category === 'literature_novels' ||
      book.category === 'classics' ||
      book.track === 'general_literature'
    );
  }
  if (categoryId === 'training_packages') {
    return book.category === 'training_packages' || book.category === 'training_kit';
  }
  return book.category === categoryId;
}

const VALID_CATEGORY_SLUGS = new Set<string>([
  'all',
  ...MAIN_CATEGORIES.map((c) => c.id),
  'digital_book',
  'training_kit',
  'academic_paper',
  'business',
  'technology',
  'classics',
]);

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  books,
  isLoading = false,
  userRole,
  isAdminMode,
  purchasedBookIds = [],
  currentUser,
  onOpenAuth,
  onLaunchBook,
  onLaunchQuiz: _onLaunchQuiz,
  onOpenCreateModal,
  onOpenExternalModal,
  onTogglePublish,
  onDeleteBook,
  onUpdateBook,
  onPurchaseBook,
}) => {
  const { t, language, dir } = useLanguage();
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const prevCategorySlugRef = useRef<string | undefined>(categorySlug);

  const [mainViewTab, setMainViewTab] = useState<'marketplace' | 'my_library' | 'favorites'>(
    'marketplace'
  );
  const [quickFilter, setQuickFilter] = useState<
    'all' | 'free' | 'paid' | 'certified' | 'ai_interactive'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const [selectedCategory, setSelectedCategory] = useState<BookCategory>(() =>
    categorySlug && VALID_CATEGORY_SLUGS.has(categorySlug)
      ? (categorySlug as BookCategory)
      : 'all'
  );
  const [selectedContentLanguage, setSelectedContentLanguage] = useState<'all' | AppLanguage>('all');
  const [selectedEducationLevel, setSelectedEducationLevel] = useState<string>('all');
  const [selectedAcademicSystem, setSelectedAcademicSystem] = useState<string>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('all');
  const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [costFilter, setCostFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [hasQuizFilter, setHasQuizFilter] = useState(false);
  const [hasMediaFilter, setHasMediaFilter] = useState(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const [sortBy, setSortBy] = useState<
    'newest' | 'oldest' | 'popular' | 'rating' | 'price_low' | 'price_high'
  >('newest');

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 12;

  // Sync URL :categorySlug param when navigating between /category/:categorySlug and /marketplace
  useEffect(() => {
    if (categorySlug && VALID_CATEGORY_SLUGS.has(categorySlug)) {
      setSelectedCategory(categorySlug as BookCategory);
    } else if (prevCategorySlugRef.current && !categorySlug) {
      setSelectedCategory('all');
    }
    prevCategorySlugRef.current = categorySlug;
  }, [categorySlug]);

  // Reset interactive content language filter and page when UI language switches
  useEffect(() => {
    setSelectedContentLanguage('all');
    setCurrentPage(1);
  }, [language]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    deferredSearchQuery,
    selectedCategory,
    selectedContentLanguage,
    selectedEducationLevel,
    selectedAcademicSystem,
    selectedSubcategory,
    selectedGradeLevel,
    selectedSemester,
    selectedAcademicYear,
    selectedTag,
    costFilter,
    hasQuizFilter,
    hasMediaFilter,
    minRating,
    sortBy,
    mainViewTab,
    quickFilter,
  ]);

  // Sync tab with URL query parameter on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'my_library') setMainViewTab('my_library');
    else if (tabParam === 'favorites') setMainViewTab('favorites');
  }, []);

  // Favorites state persisted to localStorage
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('favorite_book_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggleFavorite = (bookId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = favorites.includes(bookId)
      ? favorites.filter((id) => id !== bookId)
      : [...favorites, bookId];
    setFavorites(updated);
    try {
      localStorage.setItem('favorite_book_ids', JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  };

  // Lazy Modal States
  const [editingBook, setEditingBook] = useState<MarketplaceBook | null>(null);
  const [purchasingBook, setPurchasingBook] = useState<MarketplaceBook | null>(null);

  // R3: Strict language-based content filtering before visibility, counts, and category breakdown
  const languageScopedBooks = useMemo(
    () => filterBooksByUiLanguage(books, language),
    [books, language]
  );

  const visibleCatalogBooks = useMemo(
    () => languageScopedBooks.filter((b) => isAdminMode || b.is_published),
    [languageScopedBooks, isAdminMode]
  );

  // Precomputed department counts once per visibleCatalogBooks change (R5)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const dept of MAIN_CATEGORIES) {
      counts[dept.id] = 0;
    }
    for (const book of visibleCatalogBooks) {
      for (const dept of MAIN_CATEGORIES) {
        if (matchesBookCategory(book, dept.id)) {
          counts[dept.id] += 1;
        }
      }
    }
    return counts;
  }, [visibleCatalogBooks]);

  // My Library & Favorites scoped to visibleCatalogBooks
  const myLibraryBooks = useMemo(() => {
    return visibleCatalogBooks.filter((b) => {
      if (isAdminMode) return true;
      const isPurchased = purchasedBookIds.includes(b.id);
      const isFree = !b.price || b.price === 0;
      return isPurchased || isFree;
    });
  }, [visibleCatalogBooks, purchasedBookIds, isAdminMode]);

  const favoriteCatalogBooks = useMemo(() => {
    return visibleCatalogBooks.filter((b) => favorites.includes(b.id));
  }, [visibleCatalogBooks, favorites]);

  const combinedSubjects = useMemo(
    () => Array.from(new Set([...ACADEMIC_SUBJECTS, ...GENERAL_SUBJECTS])),
    []
  );

  // Comprehensive multi-criteria filtering & sorting
  const filteredBooks = useMemo(() => {
    const sourceList =
      mainViewTab === 'my_library'
        ? myLibraryBooks
        : mainViewTab === 'favorites'
        ? favoriteCatalogBooks
        : visibleCatalogBooks;

    const result = sourceList.filter((book) => {
      // Interactive content language filter (available in Arabic mode)
      if (language === 'ar' && selectedContentLanguage !== 'all') {
        if (resolveBookLanguage(book) !== selectedContentLanguage) return false;
      }

      // Quick Filter Pills
      if (quickFilter === 'free' && book.price && book.price > 0) return false;
      if (quickFilter === 'paid' && (!book.price || book.price === 0)) return false;
      if (quickFilter === 'certified' && !book.is_published && !book.is_external) return false;
      if (
        quickFilter === 'ai_interactive' &&
        (book.chapters_count ?? book.chapters?.length ?? 0) === 0
      ) {
        return false;
      }

      // Category filter
      if (selectedCategory !== 'all' && !matchesBookCategory(book, selectedCategory)) {
        return false;
      }

      // Education Level filter
      if (selectedEducationLevel !== 'all') {
        const matchesEdu =
          book.education_level === selectedEducationLevel ||
          book.tags?.includes(`edu_level:${selectedEducationLevel}`);
        if (!matchesEdu) return false;
      }

      // Academic System filter
      if (selectedAcademicSystem !== 'all') {
        const matchesSys =
          book.academic_system === selectedAcademicSystem ||
          book.tags?.includes(`system:${selectedAcademicSystem}`);
        if (!matchesSys) return false;
      }

      // Subcategory filter
      if (selectedSubcategory !== 'all') {
        const hasSub =
          book.subcategory === selectedSubcategory ||
          book.tags?.includes(`sub:${selectedSubcategory}`);
        if (!hasSub) return false;
      }

      // Grade Level filter
      if (selectedGradeLevel !== 'all') {
        const hasGrade =
          book.grade_level === selectedGradeLevel ||
          book.tags?.includes(`grade:${selectedGradeLevel}`);
        if (!hasGrade) return false;
      }

      // Semester filter
      if (selectedSemester !== 'all') {
        const hasSem =
          book.semester === selectedSemester || book.tags?.includes(`term:${selectedSemester}`);
        if (!hasSem) return false;
      }

      // Academic Year filter
      if (selectedAcademicYear !== 'all') {
        const hasYear =
          book.academic_year === selectedAcademicYear ||
          book.tags?.includes(`year:${selectedAcademicYear}`);
        if (!hasYear) return false;
      }

      // Tag filter
      if (selectedTag !== 'all' && (!book.tags || !book.tags.includes(selectedTag))) {
        return false;
      }

      // Cost filter
      if (costFilter === 'free' && book.price && book.price > 0) return false;
      if (costFilter === 'paid' && (!book.price || book.price === 0)) return false;

      // Slim catalog-compatible Quiz & Media filters
      if (
        hasQuizFilter &&
        !book.has_quiz &&
        (!book.question_bank || book.question_bank.length === 0)
      ) {
        return false;
      }
      if (
        hasMediaFilter &&
        !book.has_video &&
        !book.preview_video_url &&
        (!book.chapters || !book.chapters.some((c) => c.videos && c.videos.length > 0))
      ) {
        return false;
      }

      // Rating filter
      if (minRating > 0 && (book.rating || 0) < minRating) return false;

      // Deferred Search Query
      if (deferredSearchQuery.trim()) {
        const q = deferredSearchQuery.toLowerCase().trim();
        const inTitle = book.title?.toLowerCase().includes(q);
        const inDesc = book.description?.toLowerCase().includes(q);
        const inAuthor = book.author_name?.toLowerCase().includes(q);
        const inTags = book.tags?.some((tag) => tag.toLowerCase().includes(q));
        const inSub = book.subcategory?.toLowerCase().includes(q);
        const inGrade = book.grade_level?.toLowerCase().includes(q);
        if (!inTitle && !inDesc && !inAuthor && !inTags && !inSub && !inGrade) return false;
      }

      return true;
    });

    if (sortBy === 'newest') {
      result.sort(
        (a, b) =>
          new Date(b.created_at || b.createdAt || 0).getTime() -
          new Date(a.created_at || a.createdAt || 0).getTime()
      );
    } else if (sortBy === 'oldest') {
      result.sort(
        (a, b) =>
          new Date(a.created_at || a.createdAt || 0).getTime() -
          new Date(b.created_at || b.createdAt || 0).getTime()
      );
    } else if (sortBy === 'popular') {
      result.sort((a, b) => (b.reviews_count || 0) - (a.reviews_count || 0));
    } else if (sortBy === 'rating') {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === 'price_low') {
      result.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sortBy === 'price_high') {
      result.sort((a, b) => (b.price || 0) - (a.price || 0));
    }

    return result;
  }, [
    visibleCatalogBooks,
    myLibraryBooks,
    favoriteCatalogBooks,
    mainViewTab,
    language,
    selectedContentLanguage,
    quickFilter,
    selectedCategory,
    selectedEducationLevel,
    selectedAcademicSystem,
    selectedSubcategory,
    selectedGradeLevel,
    selectedSemester,
    selectedAcademicYear,
    selectedTag,
    costFilter,
    hasQuizFilter,
    hasMediaFilter,
    minRating,
    deferredSearchQuery,
    sortBy,
  ]);

  // Pagination derived data
  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / ITEMS_PER_PAGE));
  const paginatedBooks = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredBooks.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredBooks, currentPage]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
    const anchor = document.getElementById('marketplace-grid-anchor');
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Deferred Fuzzy Search Suggestion scoped to visibleCatalogBooks
  const fuzzySuggestion = useMemo(() => {
    if (
      !deferredSearchQuery.trim() ||
      filteredBooks.length > 0 ||
      visibleCatalogBooks.length === 0
    ) {
      return null;
    }

    const normalize = (str: string) =>
      str
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[^a-z0-9\u0600-\u06FF]/g, ' ')
        .trim();

    const target = normalize(deferredSearchQuery);
    if (target.length < 3) return null;

    const targetWords = target.split(/\s+/).filter((w) => w.length >= 2);
    let bestMatch: MarketplaceBook | null = null;
    let highestScore = 0;

    for (const b of visibleCatalogBooks) {
      const bTitle = normalize(b.title || '');
      const bAuthor = normalize(b.author_name || '');
      const full = `${bTitle} ${bAuthor}`;

      let score = 0;
      for (const w of targetWords) {
        if (full.includes(w)) {
          score += 2;
        } else {
          for (let len = Math.min(w.length, 4); len >= 3; len--) {
            if (full.includes(w.substring(0, len))) {
              score += 0.8;
              break;
            }
          }
        }
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = b;
      }
    }

    return highestScore >= 0.8 && bestMatch ? bestMatch : null;
  }, [deferredSearchQuery, filteredBooks.length, visibleCatalogBooks]);

  const handleResetFilters = () => {
    setQuickFilter('all');
    setSelectedCategory('all');
    setSelectedContentLanguage('all');
    setSelectedEducationLevel('all');
    setSelectedAcademicSystem('all');
    setSelectedSubcategory('all');
    setSelectedGradeLevel('all');
    setSelectedSemester('all');
    setSelectedAcademicYear('all');
    setSelectedTag('all');
    setCostFilter('all');
    setHasQuizFilter(false);
    setHasMediaFilter(false);
    setMinRating(0);
    setSearchQuery('');
    setSortBy('newest');
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'all') count++;
    if (language === 'ar' && selectedContentLanguage !== 'all') count++;
    if (selectedEducationLevel !== 'all') count++;
    if (selectedAcademicSystem !== 'all') count++;
    if (selectedSubcategory !== 'all') count++;
    if (selectedGradeLevel !== 'all') count++;
    if (selectedSemester !== 'all') count++;
    if (selectedAcademicYear !== 'all') count++;
    if (selectedTag !== 'all') count++;
    if (costFilter !== 'all') count++;
    if (hasQuizFilter) count++;
    if (hasMediaFilter) count++;
    if (minRating > 0) count++;
    return count;
  }, [
    selectedCategory,
    language,
    selectedContentLanguage,
    selectedEducationLevel,
    selectedAcademicSystem,
    selectedSubcategory,
    selectedGradeLevel,
    selectedSemester,
    selectedAcademicYear,
    selectedTag,
    costFilter,
    hasQuizFilter,
    hasMediaFilter,
    minRating,
  ]);

  const isPrivilegedRole = isAdminMode || userRole === 'instructor' || userRole === 'admin';
  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-5 animate-fade-in text-start min-w-0" dir={dir}>
      {/* Sleek Compact Marketplace Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#0F172A] text-white p-5 sm:p-6 shadow-md border border-indigo-900/40">
        <div className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-cyan-400/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -start-16 w-44 h-44 rounded-full bg-purple-400/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-cyan-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>{t('pages.marketplace.title', 'Smart Courses & Booklets Marketplace')}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {t('pages.marketplace.subtitle', 'Discover top interactive study courses enhanced with AI')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 text-xs font-bold inline-flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>
                {t('store.results_count', 'Showing {shown} of {total}', {
                  shown: filteredBooks.length,
                  total: visibleCatalogBooks.length,
                })}
              </span>
            </div>
            {language !== 'ar' && (
              <div className="px-3 py-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/30 text-xs font-bold inline-flex items-center gap-2 text-cyan-100">
                <FlagIcon code={language} className="w-4 h-3" />
                <span>{t(`languages.${language}`, language.toUpperCase())}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Top Action & Controls Bar */}
      <div className="space-y-3">
        {/* ROW 1: Tabs & Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Main View Tabs */}
          <div
            className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 border border-slate-200/80 p-1 rounded-2xl max-w-full"
            role="tablist"
            aria-label={t('store.tab_marketplace')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mainViewTab === 'marketplace'}
              onClick={() => setMainViewTab('marketplace')}
              className={`min-h-[40px] py-1.5 px-3 sm:px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap ${
                mainViewTab === 'marketplace'
                  ? 'bg-[#1E1B4B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <BookOpen
                className={`w-4 h-4 shrink-0 ${
                  mainViewTab === 'marketplace' ? 'text-[#22D3EE]' : 'text-[#0891B2]'
                }`}
                aria-hidden="true"
              />
              <span>
                {t('store.tab_marketplace')} ({visibleCatalogBooks.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mainViewTab === 'my_library'}
              onClick={() => setMainViewTab('my_library')}
              className={`min-h-[40px] py-1.5 px-3 sm:px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap ${
                mainViewTab === 'my_library'
                  ? 'bg-[#1E1B4B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 shrink-0 ${
                  mainViewTab === 'my_library' ? 'text-amber-300' : 'text-amber-500'
                }`}
                aria-hidden="true"
              />
              <span>
                {t('store.tab_my_courses')} ({myLibraryBooks.length})
              </span>
            </button>
          </div>

          {/* Action Group: Favorites + Creator Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setMainViewTab((prev) => (prev === 'favorites' ? 'marketplace' : 'favorites'))
              }
              title={t('store.favorites_tooltip')}
              className={`min-h-[40px] py-1.5 px-3.5 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap ${
                mainViewTab === 'favorites'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
              }`}
            >
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  mainViewTab === 'favorites' ? 'fill-current' : 'fill-rose-500 text-rose-500'
                }`}
                aria-hidden="true"
              />
              <span>
                {t('store.favorites')} ({favoriteCatalogBooks.length})
              </span>
            </button>

            {isPrivilegedRole && (
              <>
                <button
                  type="button"
                  onClick={onOpenCreateModal}
                  title={t('store.generate_ai_tooltip')}
                  className="min-h-[40px] px-3.5 py-1.5 bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-amber-200 shrink-0" aria-hidden="true" />
                  <span>{t('store.generate_ai')}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenExternalModal}
                  title={t('store.add_embedded_tooltip')}
                  className="min-h-[40px] px-3 py-1.5 bg-white hover:bg-slate-50 text-[#1E1B4B] border border-[#DDD6FE] font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 text-[#0891B2] shrink-0" aria-hidden="true" />
                  <span>{t('store.add_embedded')}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* ROW 2: Responsive Search + Department + Sort + Filter Trigger + Count (Zero Clipping) */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 bg-white p-3 rounded-2xl border border-[#DDD6FE] shadow-xs">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#0891B2] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('store.search_placeholder')}
              aria-label={t('store.search_placeholder')}
              className="w-full min-h-[40px] ps-9 pe-9 py-2 bg-[#FAF5FF]/60 border border-slate-200 text-[#1E1B4B] rounded-xl text-xs sm:text-sm font-semibold focus:outline-none focus:bg-white focus:border-[#7C3AED] focus-visible:ring-2 focus-visible:ring-[#7C3AED]/20 placeholder:text-slate-400 transition duration-200"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('store.clear_search')}
                title={t('store.clear_search')}
                className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Responsive Filter & Sort Controls (Wrap cleanly on mobile/tablet, never clipped) */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2">
            {/* Department Select */}
            <div className="relative min-w-0 sm:max-w-[230px]">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as BookCategory)}
                aria-label={t('store.drawer_department')}
                className="w-full min-h-[40px] appearance-none ps-3 pe-8 py-2 bg-slate-50 border border-slate-200 hover:border-[#7C3AED]/50 text-[#1E1B4B] text-xs font-bold rounded-xl focus:outline-none focus:border-[#7C3AED] focus-visible:ring-2 focus-visible:ring-[#7C3AED]/20 cursor-pointer truncate transition duration-200"
              >
                <option value="all">
                  {t('store.all_departments', 'All Departments ({count})', {
                    count: visibleCatalogBooks.length,
                  })}
                </option>
                {MAIN_CATEGORIES.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {getCategoryLabel(dept.id, t)} ({categoryCounts[dept.id] || 0})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Sort Select */}
            <div className="relative min-w-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label={t('store.sort_label')}
                className="w-full min-h-[40px] appearance-none ps-3 pe-8 py-2 bg-slate-50 border border-slate-200 hover:border-[#7C3AED]/50 text-[#1E1B4B] text-xs font-bold rounded-xl focus:outline-none focus:border-[#7C3AED] focus-visible:ring-2 focus-visible:ring-[#7C3AED]/20 cursor-pointer truncate transition duration-200"
              >
                <option value="newest">{t('store.sort_newest')}</option>
                <option value="popular">{t('store.sort_popular')}</option>
                <option value="rating">{t('store.sort_rating')}</option>
                <option value="price_low">{t('store.sort_price_low')}</option>
                <option value="price_high">{t('store.sort_price_high')}</option>
              </select>
              <ChevronDown
                className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-2.5 pointer-events-none"
                aria-hidden="true"
              />
            </div>

            {/* Filter Drawer Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(true)}
              className="min-h-[40px] px-3.5 py-2 bg-[#FAF5FF] border border-[#DDD6FE] hover:bg-purple-100/70 text-[#1E1B4B] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition duration-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" aria-hidden="true" />
              <span>{t('store.filter_button')}</span>
              {activeFiltersCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#7C3AED] text-white text-[10px] inline-flex items-center justify-center font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Results Count Pill */}
            <div className="min-h-[40px] px-3 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl inline-flex items-center justify-center shrink-0 whitespace-nowrap">
              <span>
                {t('store.results_count', 'Showing {shown} of {total}', {
                  shown: filteredBooks.length,
                  total: visibleCatalogBooks.length,
                })}
              </span>
            </div>
          </div>
        </div>

        {/* ROW 3: Quick Category Pills + Inline Content Language Filter (Arabic Mode) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar min-w-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition duration-150 shrink-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                selectedCategory === 'all'
                  ? 'bg-[#1E1B4B] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t('store.all_departments', 'All ({count})', { count: visibleCatalogBooks.length })}
            </button>
            {MAIN_CATEGORIES.filter((cat) => (categoryCounts[cat.id] || 0) > 0 || selectedCategory === cat.id).map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(isSelected ? 'all' : (cat.id as BookCategory))}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition duration-150 shrink-0 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                    isSelected
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#7C3AED]/40 hover:bg-[#FAF5FF]'
                  }`}
                >
                  <span>{getCategoryLabel(cat.id, t)}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {categoryCounts[cat.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {language === 'ar' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar shrink-0">
              <button
                type="button"
                onClick={() => setSelectedContentLanguage('all')}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition duration-150 shrink-0 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                  selectedContentLanguage === 'all'
                    ? 'bg-[#0891B2] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {t('store.drawer_all_languages', 'كل اللغات')}
              </button>
              {SUPPORTED_LANGUAGES.map((langInfo) => {
                const isSelected = selectedContentLanguage === langInfo.code;
                return (
                  <button
                    key={langInfo.code}
                    type="button"
                    onClick={() => setSelectedContentLanguage(isSelected ? 'all' : langInfo.code)}
                    className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition duration-150 shrink-0 cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      isSelected
                        ? 'bg-[#0891B2] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <FlagIcon code={langInfo.code} className="w-4 h-3" />
                    <span>{langInfo.nativeName}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="space-y-4">
        {/* Fuzzy Search Suggestion Banner */}
        {fuzzySuggestion && (
          <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-amber-800 block">
                  {t('store.did_you_mean')}
                </span>
                <h4 className="text-sm font-black text-amber-950 truncate">
                  {fuzzySuggestion.title}
                </h4>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery(fuzzySuggestion.title)}
              className="min-h-[38px] px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('store.apply_suggestion')}</span>
            </button>
          </div>
        )}

        {/* Loading Skeletons (when initial catalog fetch is in flight and cache is empty) */}
        {isLoading && books.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" aria-busy="true">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs animate-pulse flex flex-col"
              >
                <div className="h-44 bg-slate-200/80" />
                <div className="p-4 space-y-3 flex-1">
                  <div className="flex justify-between gap-2">
                    <div className="h-5 w-24 bg-slate-200 rounded-md" />
                    <div className="h-4 w-16 bg-slate-200 rounded-md" />
                  </div>
                  <div className="h-5 w-3/4 bg-slate-200 rounded-md" />
                  <div className="h-4 w-1/2 bg-slate-100 rounded-md" />
                  <div className="pt-2 border-t border-slate-100">
                    <div className="h-10 w-full bg-slate-200 rounded-xl" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xs">
            <BookOpen className="w-14 h-14 text-[#A78BFA] mx-auto" aria-hidden="true" />
            {books.length === 0 ? (
              <>
                <h3 className="text-lg font-black text-[#1E1B4B]">{t('store.empty_title')}</h3>
                <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                  {t('store.empty_db_desc')}
                </p>
                {isPrivilegedRole && (
                  <button
                    type="button"
                    onClick={onOpenCreateModal}
                    className="min-h-[42px] px-5 py-2.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 shadow-sm transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <Sparkles className="w-4 h-4 text-amber-200" aria-hidden="true" />
                    <span>{t('store.generate_first_ai')}</span>
                  </button>
                )}
              </>
            ) : visibleCatalogBooks.length === 0 ? (
              <>
                <h3 className="text-lg font-black text-[#1E1B4B]">
                  {t('store.empty_language_title')}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                  {t('store.empty_language_desc')}
                </p>
                {isPrivilegedRole && (
                  <button
                    type="button"
                    onClick={onOpenCreateModal}
                    className="min-h-[42px] px-5 py-2.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 shadow-sm transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <Sparkles className="w-4 h-4 text-amber-200" aria-hidden="true" />
                    <span>{t('store.generate_ai')}</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <h3 className="text-lg font-black text-[#1E1B4B]">{t('store.empty_title')}</h3>
                <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                  {t('store.empty_filter_desc')}
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[40px] px-4 py-2 bg-[#0891B2] hover:bg-[#0E7490] text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{t('store.reset_filters')}</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div id="marketplace-grid-anchor" className="scroll-mt-24" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {paginatedBooks.map((book) => {
                const isPurchased = purchasedBookIds.includes(book.id);
                const isFree = !book.price || book.price === 0;
                const isUnlocked = isFree || isPurchased || isAdminMode;
                const isFavorite = favorites.includes(book.id);
                const localizedCategory = getCategoryLabel(book.category, t);
                const localizedGrade = book.grade_level
                  ? localizeTaxonomyValue(book.grade_level, t)
                  : '';
                const localizedSubject = book.subcategory
                  ? localizeTaxonomyValue(book.subcategory, t)
                  : '';
                const authorLabel = book.author_name?.trim() || t('store.default_author');
                const formattedPrice = `${book.price} ${t('store.currency')}`;

                return (
                  <article
                    key={book.id}
                    onClick={() => onLaunchBook(book)}
                    className={`bg-white border rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer group min-w-0 ${
                      !book.is_published
                        ? 'opacity-75 border-dashed border-amber-400'
                        : 'border-[#DDD6FE] hover:border-[#0891B2]'
                    }`}
                  >
                    {/* Cover + Body */}
                    <div className="flex-1 flex flex-col">
                      {/* Text-Based Book Cover Only (Zero <img> elements) */}
                      <div className="relative h-44 overflow-hidden">
                        <TextBookCover book={book} variant="card" />

                        {/* Top Start: Price & External Badge */}
                        <div
                          className="absolute top-2.5 start-2.5 flex items-center gap-1.5 z-10 max-w-[calc(100%-3.5rem)]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isFree ? (
                            <span className="px-2.5 py-1 bg-emerald-600 text-white font-bold text-[11px] rounded-lg shadow-sm whitespace-nowrap">
                              {t('store.free')}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-amber-400 text-amber-950 font-black text-[11px] rounded-lg shadow-sm whitespace-nowrap">
                              {formattedPrice}
                            </span>
                          )}

                          {book.is_external && (
                            <span className="px-2 py-1 bg-[#7C3AED] text-white font-bold text-[10px] rounded-lg shadow-xs inline-flex items-center gap-1 whitespace-nowrap">
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{t('store.external')}</span>
                            </span>
                          )}
                        </div>

                        {/* Top End: Favorite Toggle */}
                        <div
                          className="absolute top-2.5 end-2.5 z-10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(book.id, e)}
                            title={
                              isFavorite
                                ? t('store.remove_from_favorites')
                                : t('store.add_to_favorites')
                            }
                            aria-label={
                              isFavorite
                                ? t('store.remove_from_favorites')
                                : t('store.add_to_favorites')
                            }
                            aria-pressed={isFavorite}
                            className={`w-8 h-8 rounded-lg backdrop-blur-md transition duration-200 shadow-xs cursor-pointer inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                              isFavorite
                                ? 'bg-rose-500 text-white'
                                : 'bg-black/40 hover:bg-black/60 text-white'
                            }`}
                          >
                            <Heart
                              className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </div>

                      {/* Card Body: Strict 3-Block Hierarchy */}
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
                        <div className="space-y-2 min-w-0">
                          {/* 1. Top Meta Row: Category Pill + Instructor Link */}
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span
                              title={localizedCategory}
                              className="bg-cyan-50 text-cyan-900 px-2 py-0.5 rounded-md border border-cyan-200/80 font-bold text-[11px] truncate max-w-[58%] whitespace-nowrap"
                            >
                              {localizedCategory}
                            </span>
                            <Link
                              to={`/instructor/${encodeURIComponent(
                                book.author_name || 'instructor'
                              )}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-600 hover:text-[#7C3AED] transition font-semibold text-[11px] min-w-0 truncate text-end focus-visible:outline-none focus-visible:underline"
                              title={t('store.view_instructor_profile')}
                            >
                              {authorLabel}
                            </Link>
                          </div>

                          {/* 2. Academic Context Row (Max 2 Pills with Tooltips) */}
                          {(localizedGrade || localizedSubject) && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold min-w-0">
                              {localizedGrade && (
                                <span
                                  title={localizedGrade}
                                  className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md min-w-0 max-w-full truncate"
                                >
                                  {localizedGrade}
                                </span>
                              )}
                              {localizedSubject && (
                                <span
                                  title={localizedSubject}
                                  className="bg-purple-50 text-purple-800 px-2 py-0.5 rounded-md min-w-0 max-w-full truncate"
                                >
                                  {localizedSubject}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 3. Clean 1-Line Capability Summary (replaces noisy 3-box clutter) */}
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-2.5 min-w-0 truncate">
                            <span className="inline-flex items-center gap-1 text-purple-700 whitespace-nowrap">
                              <Headphones className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('store.feature_audio')}</span>
                            </span>
                            <span className="text-slate-300" aria-hidden="true">•</span>
                            <span className="inline-flex items-center gap-1 text-cyan-700 whitespace-nowrap">
                              <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{t('store.feature_lab')}</span>
                            </span>
                          </div>
                          {language === 'ar' && (() => {
                            const bLang = resolveBookLanguage(book) as AppLanguage | null;
                            if (!bLang || bLang === 'ar') return null;
                            return (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold shrink-0">
                                <FlagIcon code={bLang} className="w-3.5 h-2.5" />
                                <span className="uppercase">{bLang}</span>
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer: Primary CTA + Structured Admin/Instructor Grid */}
                    <div className="px-3.5 pb-3.5 pt-0 space-y-2.5">
                      <div className="pt-2 border-t border-slate-100">
                        {!isUnlocked ? (
                          <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => onLaunchBook(book)}
                              className="w-full min-h-[40px] py-2 px-3 bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" aria-hidden="true" />
                              <span className="truncate">{t('store.cta_try_free_lesson')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPurchasingBook(book)}
                              className="w-full min-h-[40px] py-2 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl inline-flex items-center justify-center gap-1.5 shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                            >
                              <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {t('store.cta_buy_course', 'Unlock Course ({price})', {
                                  price: formattedPrice,
                                })}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLaunchBook(book);
                            }}
                            className="w-full min-h-[40px] py-2 px-4 bg-[#0891B2] hover:bg-[#0E7490] text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-2 shadow-xs transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                          >
                            <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {isPurchased && !isFree
                                ? t('store.cta_continue_learning')
                                : t('store.cta_start_learning')}
                            </span>
                          </button>
                        )}
                      </div>

                      {isPrivilegedRole && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="grid grid-cols-2 gap-1.5 pt-2.5 border-t border-slate-100 text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => setEditingBook(book)}
                            title={t('store.admin_edit_tooltip')}
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-900 hover:bg-cyan-100 font-bold inline-flex items-center justify-center gap-1 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap truncate"
                          >
                            <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{t('store.admin_edit')}</span>
                          </button>

                          <Link
                            to={`/book/${book.id}?tab=editor`}
                            title={t('store.admin_upload_chapters_tooltip')}
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 hover:bg-purple-100 font-bold inline-flex items-center justify-center gap-1 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap truncate"
                          >
                            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{t('store.admin_upload_chapters')}</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => onTogglePublish(book.id)}
                            title={t('store.admin_toggle_publish_tooltip')}
                            className={`min-h-[34px] px-2 py-1 rounded-lg border font-bold inline-flex items-center justify-center gap-1 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap truncate ${
                              book.is_published
                                ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                                : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {book.is_published ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t('store.admin_hide')}</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t('store.admin_publish')}</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteBook(book.id)}
                            title={t('store.admin_delete_tooltip')}
                            className="min-h-[34px] px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center justify-center gap-1 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] whitespace-nowrap truncate"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{t('store.admin_delete')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* RTL/LTR-Aware Pagination */}
            {filteredBooks.length > ITEMS_PER_PAGE && (
              <nav
                aria-label="Pagination"
                className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 pb-2 border-t border-slate-200"
              >
                <div className="text-xs font-semibold text-slate-600">
                  {t('store.pagination_summary', 'Showing {from} to {to} of {total} courses', {
                    from: (currentPage - 1) * ITEMS_PER_PAGE + 1,
                    to: Math.min(currentPage * ITEMS_PER_PAGE, filteredBooks.length),
                    total: filteredBooks.length,
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1E1B4B] text-xs font-bold transition duration-200 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <PrevIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('store.pagination_prev')}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                      if (
                        totalPages > 6 &&
                        pageNum !== 1 &&
                        pageNum !== totalPages &&
                        Math.abs(pageNum - currentPage) > 1
                      ) {
                        if (pageNum === 2 || pageNum === totalPages - 1) {
                          return (
                            <span
                              key={pageNum}
                              className="px-1 text-slate-400 text-xs font-bold select-none"
                            >
                              ...
                            </span>
                          );
                        }
                        return null;
                      }

                      const isActive = pageNum === currentPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => handlePageChange(pageNum)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`min-w-[36px] min-h-[36px] px-2 rounded-xl text-xs font-bold transition duration-200 inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                            isActive
                              ? 'bg-[#1E1B4B] text-white shadow-xs'
                              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#1E1B4B] text-xs font-bold transition duration-200 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <span>{t('store.pagination_next')}</span>
                    <NextIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>

      {/* Filter Drawer Modal */}
      {isMobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-labelledby="store-filter-drawer-title"
          onClick={() => setIsMobileFilterOpen(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl p-5 w-full sm:max-w-lg max-h-[85vh] overflow-y-auto shadow-2xl space-y-4 text-start"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 sticky top-0 bg-white z-10">
              <h3
                id="store-filter-drawer-title"
                className="font-black text-[#1E1B4B] text-sm flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
                <span>{t('store.drawer_title')}</span>
              </h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[36px] px-2 text-xs text-[#0891B2] font-bold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-lg"
                >
                  {t('store.reset_filters')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  aria-label={t('common.close')}
                  className="min-w-[36px] min-h-[36px] p-1.5 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition cursor-pointer inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Department */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {t('store.drawer_department')}
              </label>
              <div className="relative">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as BookCategory)}
                  className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                >
                  <option value="all">
                    {t('store.drawer_all_departments', 'All Departments ({count})', {
                      count: visibleCatalogBooks.length,
                    })}
                  </option>
                  {MAIN_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {getCategoryLabel(cat.id, t)} ({categoryCounts[cat.id] || 0})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Interactive Content Language Filter (Arabic Mode Only) */}
            {language === 'ar' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('store.drawer_content_language')}
                </label>
                <div className="relative">
                  <select
                    value={selectedContentLanguage}
                    onChange={(e) => setSelectedContentLanguage(e.target.value as 'all' | AppLanguage)}
                    className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                  >
                    <option value="all">{t('store.drawer_all_languages')}</option>
                    {SUPPORTED_LANGUAGES.map((langInfo) => (
                      <option key={langInfo.code} value={langInfo.code}>
                        {t(`languages.${langInfo.code}`, langInfo.nativeName)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            )}

            {/* Education Level */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {t('store.drawer_education_level')}
              </label>
              <div className="relative">
                <select
                  value={selectedEducationLevel}
                  onChange={(e) => {
                    setSelectedEducationLevel(e.target.value);
                    if (e.target.value === 'all') setSelectedAcademicSystem('all');
                  }}
                  className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                >
                  <option value="all">{t('store.drawer_all_levels')}</option>
                  {EDUCATION_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {getEducationLevelLabel(lvl.id, t)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Academic System */}
            {selectedEducationLevel === 'pre_university' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {t('store.drawer_academic_system')}
                </label>
                <div className="relative">
                  <select
                    value={selectedAcademicSystem}
                    onChange={(e) => setSelectedAcademicSystem(e.target.value)}
                    className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                  >
                    <option value="all">{t('store.drawer_all_systems')}</option>
                    {ACADEMIC_SYSTEMS.map((sys) => (
                      <option key={sys.id} value={sys.id}>
                        {getAcademicSystemLabel(sys.id, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            )}

            {/* Grade Level */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {t('store.drawer_grade')}
              </label>
              <div className="relative">
                <select
                  value={selectedGradeLevel}
                  onChange={(e) => setSelectedGradeLevel(e.target.value)}
                  className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                >
                  <option value="all">{t('store.drawer_all_grades')}</option>
                  {getGradesForSystem(
                    selectedEducationLevel === 'university' ? 'university' : 'pre_university',
                    selectedAcademicSystem !== 'all' ? selectedAcademicSystem : 'general_arabic'
                  ).map((g) => (
                    <option key={g} value={g}>
                      {localizeTaxonomyValue(g, t)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Subject / Subcategory */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {t('store.drawer_subject')}
              </label>
              <div className="relative">
                <select
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  className="w-full min-h-[42px] appearance-none ps-3 pe-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[#1E1B4B] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                >
                  <option value="all">{t('store.drawer_all_subjects')}</option>
                  {combinedSubjects.map((s) => (
                    <option key={s} value={s}>
                      {localizeTaxonomyValue(s, t)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Cost */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {t('store.drawer_cost')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all', label: t('store.quick_all') },
                  { id: 'free', label: t('store.quick_free') },
                  { id: 'paid', label: t('store.quick_paid') },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCostFilter(c.id as 'all' | 'free' | 'paid')}
                    className={`min-h-[40px] py-2 rounded-xl text-xs font-bold border transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      costFilter === c.id
                        ? 'bg-[#0891B2] text-white border-[#0891B2]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Feature Checkboxes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <label className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs font-bold text-[#1E1B4B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasQuizFilter}
                  onChange={(e) => setHasQuizFilter(e.target.checked)}
                  className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
                />
                <span>{t('store.drawer_has_quiz')}</span>
              </label>

              <label className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs font-bold text-[#1E1B4B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasMediaFilter}
                  onChange={(e) => setHasMediaFilter(e.target.checked)}
                  className="w-4 h-4 accent-[#7C3AED] rounded cursor-pointer"
                />
                <span>{t('store.drawer_has_media')}</span>
              </label>
            </div>

            {/* Apply Action */}
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-full min-h-[44px] py-3 bg-[#0891B2] hover:bg-[#0E7490] text-white font-bold text-xs sm:text-sm rounded-2xl shadow-md transition duration-200 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <span>
                  {t('store.drawer_show_results', 'Show Results ({count} courses)', {
                    count: filteredBooks.length,
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lazy-Loaded Modals */}
      {editingBook && onUpdateBook && (
        <Suspense fallback={null}>
          <EditBookModal
            isOpen={!!editingBook}
            book={editingBook}
            onClose={() => setEditingBook(null)}
            onSave={onUpdateBook}
          />
        </Suspense>
      )}

      {purchasingBook && onPurchaseBook && (
        <Suspense fallback={null}>
          <PurchaseModal
            isOpen={!!purchasingBook}
            book={purchasingBook}
            currentUser={currentUser}
            onOpenAuth={onOpenAuth}
            onClose={() => setPurchasingBook(null)}
            onConfirmPurchase={onPurchaseBook}
          />
        </Suspense>
      )}
    </div>
  );
};
