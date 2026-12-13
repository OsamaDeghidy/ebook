import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useParams } from 'react-router-dom';
import {
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Flame,
  BookOpen,
  ChevronUp,
  ChevronDown,
  Bookmark,
  X,
  Compass,
  Code2,
  ScrollText,
  Play,
  Globe,
} from 'lucide-react';
import { EduReel } from '../../types';
import { EduReelPlayer } from './EduReelPlayer';
import { ErrorBoundary } from '../ErrorBoundary';
import { AppLanguage, SUPPORTED_LANGUAGES, useLanguage } from '../../i18n/LanguageContext';
import { FlagIcon } from '../common/FlagIcon';
import {
  getGamificationState,
  getSavedNotes,
  deleteSavedNote,
  GamificationState,
  SavedReelNote,
} from '../../services/gamificationService';

interface EduReelsFeedViewProps {
  initialBookId?: string;
  currentUser?: any;
  onBack: () => void;
  onOpenBook: (bookId: string, chapterId: string) => void;
}

const REELS_CACHE_KEY = 'edu_reels_feed_cache_v1';

function resolveReelLang(reel: EduReel): AppLanguage {
  const raw = (reel.language || '').trim().toLowerCase().split(/[-_]/)[0];
  if (raw === 'ar' || raw === 'en' || raw === 'fr' || raw === 'de' || raw === 'it') {
    return raw;
  }
  const voicePrefix = (reel.voice || '').trim().slice(0, 2).toLowerCase();
  if (voicePrefix === 'ar' || voicePrefix === 'en' || voicePrefix === 'fr' || voicePrefix === 'de' || voicePrefix === 'it') {
    return voicePrefix as AppLanguage;
  }
  return 'ar';
}

export const EduReelsFeedView: React.FC<EduReelsFeedViewProps> = ({
  initialBookId,
  currentUser,
  onBack,
  onOpenBook,
}) => {
  const { t, language, dir } = useLanguage();
  const [searchParams] = useSearchParams();
  const params = useParams();
  const activeBookId = initialBookId || params.bookId || searchParams.get('bookId') || undefined;

  const [allReels, setAllReels] = useState<EduReel[]>(() => {
    if (activeBookId) return [];
    try {
      const cached = localStorage.getItem(REELS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedContentLanguage, setSelectedContentLanguage] = useState<'all' | AppLanguage>('all');
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (activeBookId) return true;
    try {
      return !localStorage.getItem(REELS_CACHE_KEY);
    } catch {
      return true;
    }
  });
  const [isSavedNotesOpen, setIsSavedNotesOpen] = useState(false);
  const [savedNotes, setSavedNotes] = useState<SavedReelNote[]>([]);
  const [gamification, setGamification] = useState<GamificationState>(getGamificationState());

  useEffect(() => {
    setSavedNotes(getSavedNotes());
    setGamification(getGamificationState());
  }, [isSavedNotesOpen]);

  // Reset interactive content language filter when UI language changes
  useEffect(() => {
    setSelectedContentLanguage('all');
    setCurrentIndex(0);
  }, [language]);

  // Fetch reels from backend (SWR: instant render from cache if available)
  useEffect(() => {
    let cancelled = false;
    const fetchReels = async () => {
      if (allReels.length === 0) setIsLoading(true);
      try {
        const url = activeBookId
          ? `/api/reels/book/${activeBookId}`
          : `/api/reels/feed?category=${selectedCategory}`;
        const res = await fetch(url);
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data.reels)) {
            setAllReels(data.reels);
            setCurrentIndex(0);
            if (!activeBookId && selectedCategory === 'all') {
              try {
                localStorage.setItem(REELS_CACHE_KEY, JSON.stringify(data.reels));
              } catch {}
            }
          }
        }
      } catch (e) {
        console.warn('Failed to fetch reels:', e);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchReels();
    return () => {
      cancelled = true;
    };
  }, [activeBookId, selectedCategory]);

  // Strict Language-Based Filtering:
  // - Non-Arabic UI ('en' | 'fr' | 'de' | 'it') displays ONLY reels matching that language.
  // - Arabic UI ('ar') displays ALL reels and lets the user filter by language.
  const reels = useMemo(() => {
    if (activeBookId) return allReels;
    if (language !== 'ar') {
      return allReels.filter((r) => resolveReelLang(r) === language);
    }
    if (selectedContentLanguage !== 'all') {
      return allReels.filter((r) => resolveReelLang(r) === selectedContentLanguage);
    }
    return allReels;
  }, [allReels, activeBookId, language, selectedContentLanguage]);

  useEffect(() => {
    if (currentIndex >= reels.length && reels.length > 0) {
      setCurrentIndex(0);
    }
  }, [reels.length, currentIndex]);

  const handleNext = () => {
    if (currentIndex < reels.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  // Keyboard navigation (Arrow Up / Down)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [reels.length, currentIndex]);

  // Touch Swipe gestures
  const touchStartY = useRef(0);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaY = touchStartY.current - e.changedTouches[0].clientY;
    if (deltaY > 50) handleNext();
    else if (deltaY < -50) handlePrev();
  };

  const handleDeleteSavedNote = (noteId: string) => {
    setSavedNotes(deleteSavedNote(noteId));
  };

  const activeReel = reels[currentIndex];
  const currentLevelProgress = Math.min(
    100,
    Math.round(
      ((gamification.xp - gamification.currentLevelBaseXp) /
        Math.max(1, gamification.nextLevelXp - gamification.currentLevelBaseXp)) *
        100
    )
  );
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const dateLocale =
    language === 'ar' ? 'ar-EG' : language === 'fr' ? 'fr-FR' : language === 'de' ? 'de-DE' : language === 'it' ? 'it-IT' : 'en-GB';

  const categoryTabs = [
    { id: 'all', label: t('reels_page.tab_for_you', 'For You'), icon: Flame, activeText: 'text-[#1E1B4B]' },
    { id: 'academic_curriculum', label: t('reels_page.tab_curriculum', 'Curriculum & Science'), icon: Compass, activeText: 'text-amber-700' },
    { id: 'digital_book', label: t('reels_page.tab_tech', 'Tech & Coding'), icon: Code2, activeText: 'text-cyan-700' },
    { id: 'novel', label: t('reels_page.tab_novels', 'Literature'), icon: ScrollText, activeText: 'text-purple-700' },
  ];

  return (
    <div
      className="min-h-[calc(100vh-5rem)] flex flex-col justify-between py-3 px-3 sm:px-6 text-start relative select-none max-w-7xl mx-auto w-full gap-3"
      dir={dir}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 🌟 TOP NAVIGATION & GAMIFICATION BAR (Zero wrapping, responsive on all screens) */}
      <div className="w-full space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/90 backdrop-blur-md border border-[#DDD6FE] rounded-2xl px-3.5 py-2.5 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#1E1B4B] inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              <BackIcon className="w-4 h-4 text-[#0891B2] shrink-0" aria-hidden="true" />
              <span>{activeBookId ? t('reels_page.back_to_book') : t('reels_page.back_to_store')}</span>
            </button>

            {/* STREAK & XP / LEVEL BADGE (Clean single-line) */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200/80 rounded-xl text-xs font-extrabold text-amber-800 whitespace-nowrap shrink-0">
              <Flame className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
              <span className="hidden xs:inline">
                {t('reels_page.streak_label', 'Streak: {days} {unit}', {
                  days: gamification.streakDays,
                  unit: gamification.streakDays === 1 ? t('reels_page.day_singular') : t('reels_page.day_plural'),
                })}
              </span>
              <span className="text-amber-300 hidden xs:inline" aria-hidden="true">•</span>
              <span className="text-[#0891B2] font-mono font-black">{gamification.xp} XP</span>
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-800 font-bold">
                Lv.{gamification.level} ({currentLevelProgress}%)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 ms-auto">
            {language !== 'ar' && (
              <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF5FF] border border-[#DDD6FE] text-xs font-bold text-[#1E1B4B] whitespace-nowrap">
                <FlagIcon code={language} className="w-4 h-3" />
                <span>{t(`languages.${language}`, language.toUpperCase())}</span>
              </div>
            )}

            {/* SAVED NOTES DRAWER TRIGGER */}
            <button
              type="button"
              onClick={() => setIsSavedNotesOpen(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 transition cursor-pointer relative shrink-0 inline-flex items-center gap-1.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              title={t('reels_page.saved_notes_tooltip')}
              aria-label={t('reels_page.saved_notes_tooltip')}
            >
              <Bookmark className="w-4 h-4 fill-sky-600 text-sky-700 shrink-0" aria-hidden="true" />
              {savedNotes.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black inline-flex items-center justify-center">
                  {savedNotes.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* ROW 2: Category Chips + Inline Language Filter Strip (Arabic Mode) */}
        {activeBookId ? (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold">
            <BookOpen className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
            <span>
              {t('reels_page.book_reels_count', 'Course Reels ({current} of {total})', {
                current: reels.length > 0 ? currentIndex + 1 : 0,
                total: reels.length,
              })}
            </span>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categoryTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      isActive
                        ? `bg-white border border-[#7C3AED]/40 ${tab.activeText} shadow-xs font-black`
                        : 'bg-slate-100/90 border border-transparent text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {language === 'ar' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedContentLanguage('all');
                    setCurrentIndex(0);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedContentLanguage === 'all'
                      ? 'bg-[#0891B2] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('store.drawer_all_languages', 'كل اللغات')}</span>
                </button>
                {SUPPORTED_LANGUAGES.map((langInfo) => {
                  const isSelected = selectedContentLanguage === langInfo.code;
                  return (
                    <button
                      key={langInfo.code}
                      type="button"
                      onClick={() => {
                        setSelectedContentLanguage(isSelected ? 'all' : langInfo.code);
                        setCurrentIndex(0);
                      }}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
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
        )}
      </div>

      {/* 🌟 MAIN FEED CONTENT (Responsive: Centered 9:16 Player + Desktop Controls & Playlist) */}
      <div className="flex-1 flex items-center justify-center relative py-1">
        {isLoading ? (
          <div className="w-full max-w-[390px] h-[76vh] max-h-[740px] rounded-3xl bg-slate-900/90 border border-slate-700/60 p-5 flex flex-col justify-between animate-pulse shadow-2xl mx-auto">
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                <div className="h-1.5 bg-white/20 rounded-full" />
                <div className="h-1.5 bg-white/10 rounded-full" />
                <div className="h-1.5 bg-white/10 rounded-full" />
              </div>
              <div className="flex justify-between">
                <div className="h-6 w-28 bg-white/15 rounded-full" />
                <div className="h-6 w-16 bg-white/15 rounded-full" />
              </div>
            </div>
            <div className="w-32 h-32 rounded-full bg-white/10 mx-auto" />
            <div className="space-y-2.5">
              <div className="h-14 bg-white/10 rounded-2xl" />
              <div className="h-8 bg-white/10 rounded-xl w-2/3" />
            </div>
          </div>
        ) : reels.length === 0 ? (
          <div className="p-8 sm:p-10 text-center bg-white border border-[#DDD6FE] rounded-3xl shadow-sm space-y-4 max-w-md mx-auto">
            <Sparkles className="w-12 h-12 text-amber-500 mx-auto" aria-hidden="true" />
            <h3 className="font-black text-[#1E1B4B] text-lg">
              {activeBookId
                ? t('reels_page.empty_book_title')
                : language !== 'ar' || selectedContentLanguage !== 'all'
                ? t('reels_page.empty_language_title')
                : t('reels_page.empty_category_title')}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              {language !== 'ar' || selectedContentLanguage !== 'all'
                ? t('reels_page.empty_language_desc')
                : t('reels_page.empty_desc')}
            </p>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[42px] px-6 py-2.5 bg-[#1E1B4B] hover:bg-[#312E81] text-white rounded-xl text-xs font-black shadow-sm cursor-pointer transition"
            >
              {activeBookId ? t('reels_page.back_to_book_btn') : t('reels_page.browse_store_btn')}
            </button>
          </div>
        ) : (
          <div className="w-full flex items-center justify-center gap-6">
            {/* Player Container */}
            <div className="flex items-center gap-3">
              {activeReel && (
                <ErrorBoundary compact title={t('reels_page.player_error')}>
                  <EduReelPlayer
                    key={activeReel.id}
                    reel={activeReel}
                    isActive={true}
                    currentUser={currentUser}
                    onOpenBook={onOpenBook}
                    onNextReel={handleNext}
                    onPrevReel={handlePrev}
                  />
                </ErrorBoundary>
              )}

              {/* Desktop Floating Prev/Next Buttons */}
              {reels.length > 1 && (
                <div className="hidden md:flex flex-col gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={currentIndex === 0}
                    title={t('reels_page.prev_reel')}
                    aria-label={t('reels_page.prev_reel')}
                    className="w-11 h-11 rounded-2xl bg-white border border-slate-200 hover:border-[#7C3AED] hover:bg-[#FAF5FF] text-[#1E1B4B] shadow-sm flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <div className="text-center text-[11px] font-black text-slate-500 font-mono py-0.5">
                    {currentIndex + 1}/{reels.length}
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={currentIndex === reels.length - 1}
                    title={t('reels_page.next_reel')}
                    aria-label={t('reels_page.next_reel')}
                    className="w-11 h-11 rounded-2xl bg-white border border-slate-200 hover:border-[#7C3AED] hover:bg-[#FAF5FF] text-[#1E1B4B] shadow-sm flex items-center justify-center transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Up-Next Playlist Sidebar (eliminates empty desktop whitespace) */}
            {reels.length > 1 && (
              <aside className="hidden lg:flex flex-col w-80 max-h-[76vh] bg-white border border-[#DDD6FE] rounded-3xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-black text-[#1E1B4B] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
                    <span>{t('reels_page.up_next')}</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {currentIndex + 1} / {reels.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pe-1">
                  {reels.map((item, idx) => {
                    const isCurrent = idx === currentIndex;
                    const itemLang = resolveReelLang(item);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`w-full p-2.5 rounded-2xl border text-start transition cursor-pointer flex items-start gap-2.5 ${
                          isCurrent
                            ? 'bg-[#FAF5FF] border-[#7C3AED] shadow-2xs'
                            : 'bg-slate-50/70 border-slate-200/70 hover:bg-slate-100/80'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-black ${
                            isCurrent ? 'bg-[#7C3AED] text-white' : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {isCurrent ? <Play className="w-3.5 h-3.5 fill-current" /> : idx + 1}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-extrabold text-[#1E1B4B] line-clamp-1">
                            {item.chapter_title || item.title}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-semibold">
                            <span className="truncate">{item.book_title || t('reels_page.default_course')}</span>
                            <FlagIcon code={itemLang} className="w-3.5 h-2.5" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* 🌟 DESKTOP BOTTOM NAV HELPER */}
      {reels.length > 0 && (
        <div className="hidden sm:flex items-center justify-center gap-3 text-xs font-bold text-slate-400 pt-1">
          <span>{t('reels_page.nav_hint')}</span>
          <span aria-hidden="true">•</span>
          <span>
            {activeBookId
              ? t('reels_page.chapter_counter', 'Chapter {current} of {total}', {
                  current: currentIndex + 1,
                  total: reels.length,
                })
              : t('reels_page.reel_counter', 'Reel {current} of {total}', {
                  current: currentIndex + 1,
                  total: reels.length,
                })}
          </span>
        </div>
      )}

      {/* 🌟 SAVED NOTES DRAWER MODAL */}
      {isSavedNotesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4"
          dir={dir}
          onClick={() => setIsSavedNotesOpen(false)}
        >
          <div
            className="bg-white border border-gray-200 rounded-3xl p-5 max-w-md w-full max-h-[85vh] overflow-y-auto shadow-2xl relative space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-sky-600 fill-sky-600" aria-hidden="true" />
                <h3 className="font-black text-slate-900 text-base">{t('reels_page.notes_title')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSavedNotesOpen(false)}
                aria-label={t('common.close', 'Close')}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {savedNotes.length === 0 ? (
              <div className="py-8 text-center text-slate-400 space-y-2">
                <Bookmark className="w-8 h-8 mx-auto opacity-40" aria-hidden="true" />
                <p className="text-xs font-bold">{t('reels_page.notes_empty')}</p>
                <p className="text-[11px] text-slate-400">{t('reels_page.notes_empty_hint')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {savedNotes.map((note) => (
                  <div key={note.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-sky-800 truncate">{note.chapterTitle}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedNote(note.id)}
                        className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer shrink-0"
                      >
                        {t('reels_page.delete_note')}
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">"{note.quote}"</p>
                    <div className="text-[10px] text-slate-400">
                      {t('reels_page.saved_at', 'Saved on: {date}', {
                        date: new Date(note.timestamp).toLocaleDateString(dateLocale),
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default EduReelsFeedView;
