import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, Link, useLocation, Navigate } from 'react-router-dom';
import {
  BookOpen, Brain, Shield, LogOut, User, X, Sparkles, Compass, ShoppingCart, MessageSquare, Menu, ChevronRight, ChevronDown, Phone, Sliders, GraduationCap, KeyRound
} from 'lucide-react';
import { MarketplaceBook, UserRole } from './types';
import { MarketplaceView } from './components/MarketplaceView';
import { ToastContainer, showToast } from './components/common/Toast';
import { supabase } from './lib/supabase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RouteLoadingFallback } from './components/common/RouteLoadingFallback';
import { getPlatformConfig, syncPlatformConfigWithServer, DEFAULT_PLATFORM_CONFIG, PlatformConfig } from './services/platformConfigService';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { LanguageSelector } from './components/common/LanguageSelector';
import { deriveBookTrack, filterBooksByUiLanguage } from './utils/storeFilters';

// 🚀 Route & Modal Code-Splitting: Lazy-loaded heavy routes and modals
const AdminInstructorHub = React.lazy(() => import('./components/admin/AdminInstructorHub'));
const BookDetailsRoute = React.lazy(() => import('./routes/BookDetailsRoute'));
const EduReelsFeedView = React.lazy(() => import('./components/reels/EduReelsFeedView'));
const InstructorProfileRoute = React.lazy(() => import('./routes/InstructorProfileRoute'));
const EshrahlyStudioPage = React.lazy(() => import('./components/EshrahlyStudioPage').then(m => ({ default: m.EshrahlyStudioPage })));
const ContentUploader = React.lazy(() => import('./components/ContentUploader'));
const AddExternalBookModal = React.lazy(() => import('./components/AddExternalBookModal').then(m => ({ default: m.AddExternalBookModal })));
const AuthModal = React.lazy(() => import('./components/AuthModal').then(m => ({ default: m.AuthModal })));
const SupportModal = React.lazy(() => import('./components/support/SupportModal').then(m => ({ default: m.SupportModal })));
const LandingPageView = React.lazy(() => import('./components/LandingPageView').then(m => ({ default: m.LandingPageView })));
const FaqPageView = React.lazy(() => import('./components/FaqPageView').then(m => ({ default: m.FaqPageView })));
const AboutPageView = React.lazy(() => import('./components/AboutPageView').then(m => ({ default: m.AboutPageView })));

function AppContent() {
  const { t, language, dir } = useLanguage();
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(getPlatformConfig());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    syncPlatformConfigWithServer().then(synced => {
      if (synced) setPlatformConfig(synced);
    });

    const handleConfigChange = (e: any) => {
      setPlatformConfig(e.detail || getPlatformConfig());
    };
    window.addEventListener('platform-config-changed', handleConfigChange);
    return () => window.removeEventListener('platform-config-changed', handleConfigChange);
  }, []);

  const displayBrandSubtitle =
    language !== 'ar' && (!platformConfig.brandSubtitle || platformConfig.brandSubtitle === DEFAULT_PLATFORM_CONFIG.brandSubtitle || /[\u0600-\u06FF]/.test(platformConfig.brandSubtitle))
      ? t('nav.brand_subtitle', 'Smart Interactive Textbooks & Courses Platform')
      : (platformConfig.brandSubtitle || t('nav.brand_subtitle'));

  const displayCopyright =
    language !== 'ar' && (!platformConfig.copyrightText || platformConfig.copyrightText === DEFAULT_PLATFORM_CONFIG.copyrightText || platformConfig.copyrightText.includes('جميع الحقوق محفوظة'))
      ? t('footer.copyright', undefined, { year: new Date().getFullYear(), company: platformConfig.companyName || 'Ebook Osera' })
      : (platformConfig.copyrightText || t('footer.copyright', undefined, { year: new Date().getFullYear(), company: platformConfig.companyName || 'Ebook Osera' }));

  // 🌐 Dynamic Page Title Sync with Platform Brand Settings
  useEffect(() => {
    if (platformConfig.brandName) {
      document.title = `${platformConfig.brandName} | ${displayBrandSubtitle}`;
    }
  }, [platformConfig.brandName, displayBrandSubtitle]);

  const CATALOG_CACHE_KEY = 'ebooks_catalog_cache_v1';
  const [ebooks, setEbooks] = useState<MarketplaceBook[]>(() => {
    try {
      const cached = localStorage.getItem(CATALOG_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(CATALOG_CACHE_KEY);
    } catch {
      return true;
    }
  });
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('student');
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isExternalModalOpen, setIsExternalModalOpen] = useState(false);
  const [isAiCreateModalOpen, setIsAiCreateModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);
  const [isConverting, setIsConverting] = useState(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressStep, setProgressStep] = useState<string>('');
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(false);
  const [purchasedBookIds, setPurchasedBookIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('purchased_book_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  
  const navigate = useNavigate();


  const handlePurchaseBook = async (book: MarketplaceBook) => {
    try {
      const updated = Array.from(new Set([...purchasedBookIds, book.id]));
      setPurchasedBookIds(updated);
      localStorage.setItem('purchased_book_ids', JSON.stringify(updated));

      if (currentUser?.id) {
        try {
          const { error: upErr } = await supabase.from('user_purchases').upsert({
            user_id: currentUser.id,
            book_id: book.id,
            access_type: 'lifetime',
            granted_at: new Date().toISOString()
          }, { onConflict: 'user_id,book_id' });
          if (upErr) {
            console.warn("Purchase database sync notice:", upErr.message);
          }
        } catch (dbErr) {
          console.warn("Purchase database sync notice:", dbErr);
        }
      }
    } catch (err) {
      console.error("Purchase error:", err);
    }
  };

  const fetchUserPurchasedBooks = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_purchases')
        .select('book_id')
        .eq('user_id', userId);

      if (error) {
        console.warn("User purchases fetch notice:", error.message);
      } else if (data && data.length > 0) {
        const ids = data.map((item: any) => item.book_id).filter(Boolean);
        setPurchasedBookIds(prev => {
          const combined = Array.from(new Set([...prev, ...ids]));
          localStorage.setItem('purchased_book_ids', JSON.stringify(combined));
          return combined;
        });
      }
    } catch (e) {
      console.warn("User purchases fetch notice:", e);
    }
  };

  useEffect(() => {
    fetchSupabaseCatalog();
    checkAuthSession();

    // 🌐 Handle payment return redirects (PayPal / Paymob)
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment_status');
    const bookId = params.get('bookId');
    const amount = params.get('amount');
    const reason = params.get('reason');

    if (paymentStatus) {
      if (paymentStatus === 'success') {
        if (bookId) {
          setPurchasedBookIds(prev => {
            const updated = Array.from(new Set([...prev, bookId]));
            localStorage.setItem('purchased_book_ids', JSON.stringify(updated));
            return updated;
          });
          showToast(t('toasts.payment_course_success', 'Payment confirmed! Full access to the course is now active.'), 'success');
          navigate(`/book/${bookId}?tab=read`);
        } else {
          showToast(t('toasts.payment_success', 'Payment confirmed successfully!'), 'success');
        }
      } else if (paymentStatus === 'recharge_success') {
        showToast(t('toasts.wallet_topup_success', undefined, { amount: amount || '' }), 'success');
      } else if (paymentStatus === 'cancelled') {
        showToast(t('toasts.payment_cancelled', 'Payment was cancelled.'), 'info');
      } else if (paymentStatus === 'failed') {
        showToast(
          t('toasts.payment_failed', undefined, { reason: reason || t('toasts.try_again', 'Please try again.') }),
          'error'
        );
      }

      // Clean query parameters from URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setCurrentUser(session.user);
        await fetchUserProfile(session.user.id, session.user);
        await fetchUserPurchasedBooks(session.user.id);
      } else {
        setCurrentUser(null);
        setUserRole('student');
        setIsAdminMode(false);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const checkAuthSession = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
        await fetchUserProfile(session.user.id, session.user);
        await fetchUserPurchasedBooks(session.user.id);
      } else {
        // No active Supabase session
        setCurrentUser(null);
        setUserRole('student');
        setIsAdminMode(false);
        localStorage.removeItem('osera_auth_user');
        localStorage.removeItem('osera_auth_role');
        localStorage.removeItem('simplest_auth_user');
        localStorage.removeItem('simplest_auth_role');
      }
    } catch (e) {
      console.warn("Session check notice:", e);
    }
  };

  const fetchUserProfile = async (userId: string, authUser?: any) => {
    try {
      // 1. Check Supabase profiles table by ID
      const { data: profile, error: profByIdErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (profByIdErr) {
        console.warn('Profile fetch by ID notice:', profByIdErr.message);
      }

      if (profile && profile.role) {
        const role = profile.role as UserRole;
        setUserRole(role);
        setIsAdminMode(role === 'admin');
        localStorage.setItem('osera_auth_role', role);
        localStorage.setItem('simplest_auth_role', role);
        return;
      }

      // 2. Check Supabase profiles table by Email
      if (authUser?.email) {
        const { data: profileByEmail, error: profByEmailErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('email', authUser.email)
          .maybeSingle();

        if (profByEmailErr) {
          console.warn('Profile fetch by email notice:', profByEmailErr.message);
        }

        if (profileByEmail && profileByEmail.role) {
          const role = profileByEmail.role as UserRole;
          setUserRole(role);
          setIsAdminMode(role === 'admin');
          localStorage.setItem('osera_auth_role', role);
          localStorage.setItem('simplest_auth_role', role);
          return;
        }
      }

      // 3. Fallback to auth user metadata if profile not created yet
      const metaRole = (authUser?.user_metadata?.role as UserRole) || 'student';
      setUserRole(metaRole);
      setIsAdminMode(metaRole === 'admin');
      localStorage.setItem('osera_auth_role', metaRole);
      localStorage.setItem('simplest_auth_role', metaRole);

      // Auto-upsert profile to Supabase so it's permanently saved in DB
      try {
        const { error: profUpsertErr } = await supabase.from('profiles').upsert({
          id: userId,
          email: authUser?.email || '',
          full_name: authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || '',
          role: metaRole
        });
        if (profUpsertErr) {
          console.warn('Profile auto-create DB notice:', profUpsertErr.message);
        }
      } catch (e) {
        console.warn('Profile auto-create notice:', e);
      }
    } catch (e) {
      console.warn('Fetch profile error:', e);
      setUserRole('student');
      setIsAdminMode(false);
    }
  };

  const fetchSupabaseCatalog = async () => {
    try {
      // ⚡ High-Performance Catalog Select: Omit heavy blueprint & source_file_url; two-step fallback if language columns are missing
      const CORE_COLS = 'id, title, description, author_name, category, subcategory, education_level, academic_system, grade_level, semester, academic_year, price, is_external, external_url, preview_video_url, is_published, thumbnail_url, rating, reviews_count, created_at, tags';
      const EXTENDED_COLS = `${CORE_COLS}, language, is_language_learning, target_learning_language`;

      let { data, error }: { data: any[] | null; error: any } = await supabase
        .from('books')
        .select(EXTENDED_COLS)
        .order('created_at', { ascending: false });

      if (
        error &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          (error as any).status === 400 ||
          /column|schema|language/i.test(error.message || ''))
      ) {
        console.warn('Retrying Supabase catalog fetch with core columns:', error.message);
        const fallbackRes = await supabase
          .from('books')
          .select(CORE_COLS)
          .order('created_at', { ascending: false });
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (error) {
        console.warn('Catalog Supabase fetch notice:', error.message);
      }

      if (!error && data) {
        const formatted: MarketplaceBook[] = data.map((b: any) => {
          let education_level = b.education_level;
          let academic_system = b.academic_system;
          let subcategory = b.subcategory;
          let grade_level = b.grade_level;
          let semester = b.semester;
          let academic_year = b.academic_year;
          let preview_video_url = b.preview_video_url;

          if (Array.isArray(b.tags)) {
            b.tags.forEach((tagStr: string) => {
              if (tagStr.startsWith('edu_level:') && !education_level) education_level = tagStr.replace('edu_level:', '');
              if (tagStr.startsWith('system:') && !academic_system) academic_system = tagStr.replace('system:', '');
              if (tagStr.startsWith('sub:') && !subcategory) subcategory = tagStr.replace('sub:', '');
              if (tagStr.startsWith('grade:') && !grade_level) grade_level = tagStr.replace('grade:', '');
              if (tagStr.startsWith('term:') && !semester) semester = tagStr.replace('term:', '');
              if (tagStr.startsWith('year:') && !academic_year) academic_year = tagStr.replace('year:', '');
              if (tagStr.startsWith('video:') && !preview_video_url) preview_video_url = tagStr.replace('video:', '');
            });
          }

          const category = b.category || 'digital_book';
          return {
            ...b,
            author_name: b.author_name || '',
            category,
            track: deriveBookTrack({ category, subcategory, tags: b.tags }),
            education_level,
            academic_system,
            subcategory,
            grade_level,
            semester,
            academic_year,
            preview_video_url: preview_video_url || undefined,
            tags: b.tags || [],
            price: Number(b.price) || 0,
            is_external: !!b.is_external,
            external_url: b.external_url,
            is_published: b.is_published !== false,
            thumbnail_url: b.thumbnail_url || '',
            rating: b.rating || 5.0,
            reviews_count: b.reviews_count || 120,
            chapters: b.chapters || []
          };
        });

        const persistCatalogCache = (items: MarketplaceBook[]) => {
          try {
            const slim = items.map(({ chapters, ...rest }) => ({
              ...rest,
              chapters_count: rest.chapters_count ?? (Array.isArray(chapters) ? chapters.length : 0),
              chapters: [],
            }));
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(slim));
          } catch {}
        };

        setEbooks(formatted);
        persistCatalogCache(formatted);
        setIsCatalogLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/ebooks');
        if (res.ok) {
          const localBooks = await res.json();
          setEbooks(localBooks);
          try {
            const slim = (localBooks as MarketplaceBook[]).map(({ chapters, ...rest }) => ({
              ...rest,
              chapters_count: rest.chapters_count ?? (Array.isArray(chapters) ? chapters.length : 0),
              chapters: [],
            }));
            localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(slim));
          } catch {}
        }
      } catch (err) {
        console.warn("Could not fetch fallback local books:", err);
      }
    } catch (err: any) {
      console.error("Catalog fetch error:", err);
    } finally {
      setIsCatalogLoading(false);
    }
  };

  const handleLaunchBook = (book: MarketplaceBook) => {
    navigate(`/book/${book.id}`);
  };

  const handleLaunchQuiz = (book: MarketplaceBook) => {
    navigate(`/book/${book.id}?tab=quiz`);
  };

  const handleTogglePublish = async (bookId: string) => {
    const target = ebooks.find(b => b.id === bookId);
    if (!target) return;
    const newPublished = !target.is_published;
    setEbooks(prev => prev.map(b => b.id === bookId ? { ...b, is_published: newPublished } : b));

    let supabaseOk = true;
    try {
      const { error } = await supabase.from('books').update({ is_published: newPublished }).eq('id', bookId);
      if (error) {
        supabaseOk = false;
        console.warn("Publish toggle DB notice:", error.message);
      }
    } catch (e) {
      supabaseOk = false;
      console.warn("Publish toggle error:", e);
    }

    let serverOk = false;
    try {
      const res = await fetch(`/api/ebooks/${bookId}/toggle-publish`, { method: 'POST' });
      serverOk = res.ok;
    } catch (e) {
      console.warn("Server publish toggle error:", e);
    }

    if (!supabaseOk && !serverOk) {
      setEbooks(prev => prev.map(b => b.id === bookId ? { ...b, is_published: target.is_published } : b));
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    setEbooks(prev => prev.filter(b => b.id !== bookId));
    
    // 1. Delete associated reels from Supabase
    try {
      const { error: reelsErr } = await supabase.from('reels').delete().eq('book_id', bookId);
      if (reelsErr) console.warn("Supabase reels delete notice:", reelsErr.message);
    } catch (e) {
      console.warn("Supabase reels delete error:", e);
    }

    // 2. Delete book from Supabase
    try {
      const { error: bookErr } = await supabase.from('books').delete().eq('id', bookId);
      if (bookErr) console.warn("Supabase delete notice:", bookErr.message);
    } catch (e) {
      console.warn("Supabase delete error:", e);
    }

    // 3. Delete from backend server (also cascade cleans local reels.json)
    try {
      await fetch(`/api/ebooks/${bookId}`, { method: 'DELETE' });
    } catch (e) {
      console.warn("Server delete error:", e);
    }
  };

  const handleUpdateBook = async (updatedBook: MarketplaceBook) => {
    const normalizedBook: MarketplaceBook = {
      ...updatedBook,
      track: updatedBook.track || deriveBookTrack(updatedBook),
    };
    setEbooks(prev => prev.map(b => b.id === normalizedBook.id ? normalizedBook : b));

    try {
      const basePayload: any = {
        title: normalizedBook.title,
        description: normalizedBook.description,
        author_name: normalizedBook.author_name,
        category: normalizedBook.category,
        tags: normalizedBook.tags,
        price: Number(normalizedBook.price) || 0,
        thumbnail_url: normalizedBook.thumbnail_url,
        is_published: normalizedBook.is_published !== false
      };

      if (normalizedBook.chapters) basePayload.chapters = normalizedBook.chapters;
      if (normalizedBook.mind_map) basePayload.mind_map = normalizedBook.mind_map;
      if (normalizedBook.question_bank) basePayload.question_bank = normalizedBook.question_bank;

      const extendedPayload: any = {
        ...basePayload,
        education_level: normalizedBook.education_level || null,
        academic_system: normalizedBook.academic_system || null,
        subcategory: normalizedBook.subcategory || null,
        grade_level: normalizedBook.grade_level || null,
        semester: normalizedBook.semester || null,
        academic_year: normalizedBook.academic_year || null,
        language: normalizedBook.language || null,
        is_language_learning: Boolean(normalizedBook.is_language_learning),
        target_learning_language: normalizedBook.target_learning_language || null,
        preview_video_url: normalizedBook.preview_video_url || null
      };

      const { error: err1 } = await supabase.from('books').update(extendedPayload).eq('id', normalizedBook.id);

      if (err1) {
        console.warn("Retrying Supabase update with standard schema:", err1);
        const { error: err2 } = await supabase.from('books').update(basePayload).eq('id', normalizedBook.id);
        if (err2) {
          console.error("Supabase update error:", err2);
        }
      }
    } catch (e) {
      console.error("Supabase update exception:", e);
    }

    try {
      await fetch(`/api/ebooks/${normalizedBook.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalizedBook)
      });
    } catch (e) {
      console.warn("Server update error:", e);
    }
  };

  const handleAddExternalBook = async (bookData: any) => {
    const authorName = bookData.authorName || currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || t('store.default_author', 'Subject Expert');
    const resolvedTrack = bookData.track || deriveBookTrack({
      category: bookData.category,
      subcategory: bookData.subcategory,
      tags: bookData.tags
    });
    const newBook: MarketplaceBook = {
      id: crypto.randomUUID(),
      title: bookData.title,
      description: bookData.description,
      author_name: authorName,
      author_id: currentUser?.id,
      category: bookData.category,
      track: resolvedTrack,
      education_level: bookData.education_level,
      academic_system: bookData.academic_system,
      subcategory: bookData.subcategory,
      grade_level: bookData.grade_level,
      semester: bookData.semester,
      academic_year: bookData.academic_year,
      language: bookData.language || language,
      is_language_learning: Boolean(bookData.is_language_learning),
      target_learning_language: bookData.target_learning_language || undefined,
      tags: bookData.tags || [],
      price: Number(bookData.price) || 0,
      is_external: true,
      external_url: bookData.externalUrl,
      preview_video_url: bookData.previewVideoUrl || undefined,
      is_published: true,
      thumbnail_url: bookData.thumbnailUrl || '',
      rating: 5.0,
      reviews_count: 1,
      created_at: new Date().toISOString(),
      chapters: []
    };
    setEbooks(prev => [newBook, ...prev]);

    try {
      const basePayload: any = {
        id: newBook.id,
        title: newBook.title,
        description: newBook.description,
        author_name: newBook.author_name,
        author_id: currentUser?.id || null,
        category: newBook.category,
        tags: newBook.tags,
        price: newBook.price,
        is_external: true,
        external_url: newBook.external_url,
        is_published: true,
        thumbnail_url: newBook.thumbnail_url,
        rating: 5.0,
        reviews_count: 1,
        chapters: []
      };

      const extendedPayload: any = {
        ...basePayload,
        education_level: newBook.education_level || null,
        academic_system: newBook.academic_system || null,
        subcategory: newBook.subcategory || null,
        grade_level: newBook.grade_level || null,
        semester: newBook.semester || null,
        academic_year: newBook.academic_year || null,
        language: newBook.language || 'ar',
        is_language_learning: Boolean(newBook.is_language_learning),
        target_learning_language: newBook.target_learning_language || null,
        preview_video_url: newBook.preview_video_url || null
      };

      const { error: err1 } = await supabase.from('books').upsert(extendedPayload);

      if (err1) {
        console.warn("Retrying external book upsert with standard schema:", err1);
        const { error: err2 } = await supabase.from('books').upsert(basePayload);
        if (err2) {
          console.error("Supabase external book fallback upsert error:", err2.message);
        }
      }
    } catch (e) {
      console.warn("Supabase external book insert error:", e);
    }

    try {
      await fetch(`/api/ebooks/${newBook.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBook)
      });
    } catch (e) {
      console.warn("Server external book persist error:", e);
    }
  };

  const handleConvert = async (payload: {
    promptText: string;
    fileUrl?: string;
    fileBase64?: string;
    fileName?: string;
    fileType?: string;
    category?: any;
    track?: any;
    education_level?: string;
    academic_system?: string;
    subcategory?: string;
    grade_level?: string;
    semester?: string;
    academic_year?: string;
    price?: number;
    preview_video_url?: string;
    language?: string;
    is_language_learning?: boolean;
    target_learning_language?: string;
  }) => {
    setIsConverting(true);
    setProgressPercent(10);
    setProgressStep(t('toasts.conversion_analyzing', 'Analyzing and scanning file...'));
    try {
      const res = await fetch('/api/ebooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          userId: currentUser?.id,
          userRole: userRole,
          userEmail: currentUser?.email
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || t('toasts.conversion_failed', 'Failed to generate interactive course'));
      }
      const data = await res.json();
      let generatedEbook: any = data.ebook || null;
      if (!generatedEbook && data.jobId) {
        let attempts = 0;
        const maxAttempts = 400; // ~20-25 minutes maximum polling time
        const maxDurationMs = 25 * 60 * 1000; // 25 minutes hard threshold
        const pollStartTime = Date.now();
        let delayMs = 2500;
        let consecutiveFailures = 0;
        const maxConsecutiveFailures = 15; // Tolerate transient network or server glitches

        while (!generatedEbook) {
          attempts++;
          const elapsedMs = Date.now() - pollStartTime;
          if (attempts > maxAttempts || elapsedMs > maxDurationMs) {
            throw new Error(t('toasts.conversion_timeout', 'Course creation took longer than expected. Please try again later.'));
          }

          await new Promise(r => setTimeout(r, delayMs));
          delayMs = Math.min(4000, Math.round(delayMs * 1.05)); // Gentle backoff capped at 4s for responsive progress updates

          try {
            const pollRes = await fetch(`/api/ebooks/tasks/${data.jobId}`);
            if (pollRes.status >= 500) {
              consecutiveFailures++;
              if (consecutiveFailures >= maxConsecutiveFailures) {
                throw new Error(t('toasts.conversion_poll_error', undefined, { status: pollRes.status }));
              }
              continue;
            }

            if (pollRes.ok) {
              consecutiveFailures = 0;
              const jobData = await pollRes.json();
              if (typeof jobData.progressPercent === 'number') {
                setProgressPercent(jobData.progressPercent);
              }
              if (jobData.progressStep) {
                setProgressStep(jobData.progressStep);
              }
              if (jobData.status === 'completed') {
                generatedEbook = jobData.result;
              } else if (jobData.status === 'failed') {
                throw new Error(jobData.error || t('toasts.conversion_failed', 'Failed to generate interactive course'));
              }
            } else {
              consecutiveFailures++;
              if (consecutiveFailures >= maxConsecutiveFailures) {
                throw new Error(t('toasts.conversion_fetch_error', 'Repeated error while checking generation status.'));
              }
            }
          } catch (pollErr: any) {
            if (pollErr.name !== 'TypeError' && pollErr.message) {
              throw pollErr;
            }
            consecutiveFailures++;
            if (consecutiveFailures >= maxConsecutiveFailures) {
              throw new Error(t('toasts.conversion_retry_exhausted', 'Could not fetch task status after multiple attempts.'));
            }
          }
        }
      }
      if (!generatedEbook) throw new Error(t('toasts.conversion_no_data', 'No course data was returned.'));

      // 🔍 Rich Search Engine Optimization (SEO) & Algorithmic Tag Discovery
      const seoKeywords: string[] = [
        'كتاب_تفاعلي',
        'مذكرة_شاملة',
        'ذكاء_اصطناعي',
        'بنك_أسئلة',
        'اختبارات_إلكترونية',
        'خرائط_مفاهيمية'
      ];

      if (payload.subcategory) {
        seoKeywords.push(payload.subcategory.replace(/\s+/g, '_'));
        seoKeywords.push(`مادة_${payload.subcategory.replace(/\s+/g, '_')}`);
      }
      if (payload.grade_level) {
        seoKeywords.push(payload.grade_level.replace(/\s+/g, '_'));
      }
      if (payload.academic_system) {
        seoKeywords.push(payload.academic_system.replace(/\s+/g, '_'));
      }
      if (payload.semester) {
        seoKeywords.push(payload.semester.replace(/\s+/g, '_'));
      }
      if (payload.education_level) {
        seoKeywords.push(payload.education_level === 'pre_university' ? 'تعليم_مدرسي' : 'تعليم_جامعي');
      }

      // Add taxonomy structured tags
      const structuredTaxonomyTags = [
        payload.education_level ? `edu_level:${payload.education_level}` : '',
        payload.academic_system ? `system:${payload.academic_system}` : '',
        payload.subcategory ? `sub:${payload.subcategory}` : '',
        payload.grade_level ? `grade:${payload.grade_level}` : '',
        payload.semester ? `term:${payload.semester}` : '',
        payload.academic_year ? `year:${payload.academic_year}` : '',
        payload.preview_video_url ? `video:${payload.preview_video_url}` : ''
      ].filter(Boolean);

      const combinedSeoTags = Array.from(new Set([...seoKeywords, ...structuredTaxonomyTags]));

      const isAutoPublished = isAdminMode || userRole === 'admin';
      const creatorAuthorName = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || t('store.default_author', 'Subject Expert');

      const resolvedLanguage = payload.language || generatedEbook.language || (
        payload.academic_system === 'general_arabic' || payload.academic_system === 'technical' ? 'ar' :
        payload.academic_system?.includes('international') || payload.academic_system === 'general_languages' ? 'en' : 'ar'
      );
      const resolvedIsLangLearning = Boolean(
        payload.is_language_learning ??
        generatedEbook.is_language_learning ??
        (payload.subcategory?.includes('لغات') || payload.subcategory?.includes('English'))
      );
      const resolvedTargetLang =
        payload.target_learning_language ||
        generatedEbook.target_learning_language ||
        (resolvedLanguage !== 'ar' ? resolvedLanguage : undefined);

      const isStemSubject = Boolean(
        payload.subcategory?.includes('رياض') ||
        payload.subcategory?.includes('علوم') ||
        payload.subcategory?.includes('كيمياء') ||
        payload.subcategory?.includes('فيزياء') ||
        payload.subcategory?.includes('أحياء') ||
        payload.subcategory?.includes('Math') ||
        payload.subcategory?.includes('Science') ||
        payload.subcategory?.includes('Physics') ||
        payload.subcategory?.includes('Chemistry')
      );

      const newBook: MarketplaceBook = {
        ...generatedEbook,
        author_name: creatorAuthorName,
        author_id: currentUser?.id,
        category: payload.category || 'academic_curriculum',
        track: payload.track || deriveBookTrack({
          category: payload.category || 'academic_curriculum',
          subcategory: payload.subcategory,
          tags: combinedSeoTags
        }),
        education_level: payload.education_level || 'pre_university',
        academic_system: payload.academic_system || 'general_arabic',
        subcategory: payload.subcategory || '',
        grade_level: payload.grade_level || '',
        semester: payload.semester || '',
        academic_year: payload.academic_year || '',
        language: resolvedLanguage,
        is_language_learning: resolvedIsLangLearning,
        target_learning_language: resolvedTargetLang,
        source_file_name: payload.fileName,
        source_file_url: generatedEbook.source_file_url || payload.fileUrl || undefined,
        blueprint: generatedEbook.blueprint || undefined,
        page_offset: generatedEbook.page_offset || 0,
        original_text: generatedEbook.original_text || undefined,
        tags: combinedSeoTags,
        price: Number(payload.price) || 0,
        preview_video_url: payload.preview_video_url,
        is_external: false,
        is_published: isAutoPublished,
        approval_status: isAutoPublished ? 'approved' : 'pending',
        thumbnail_url: generatedEbook.thumbnail_url || '',
        rating: 5.0,
        reviews_count: 1,
        created_at: new Date().toISOString()
      };

      setEbooks(prev => [newBook, ...prev]);

      try {
        // 🌟 Populate 100% of Supabase Books Table Columns
        const fullDbPayload: any = {
          id: newBook.id,
          title: newBook.title,
          description: newBook.description || '',
          author_name: newBook.author_name,
          author_id: currentUser?.id || null,
          category: newBook.category,
          tags: combinedSeoTags,
          price: newBook.price,
          is_external: false,
          external_url: newBook.external_url || null,
          is_published: isAutoPublished,
          approval_status: isAutoPublished ? 'approved' : 'pending',
          thumbnail_url: newBook.thumbnail_url,
          rating: 5.0,
          reviews_count: 1,
          chapters: newBook.chapters,
          mind_map: newBook.mind_map || [],
          question_bank: newBook.question_bank || [],
          education_level: newBook.education_level,
          academic_system: newBook.academic_system,
          subcategory: newBook.subcategory,
          grade_level: newBook.grade_level,
          semester: newBook.semester,
          academic_year: newBook.academic_year,
          language: resolvedLanguage,
          is_language_learning: resolvedIsLangLearning,
          target_learning_language: resolvedTargetLang || null,
          is_stem_enhanced: isStemSubject,
          curriculum_explanation: newBook.curriculum_explanation || newBook.description || '',
          curriculum_mindmap: newBook.curriculum_mindmap || newBook.mind_map || [],
          exams: newBook.exams || [],
          pregeneration_status: 'completed',
          pregeneration_percent: 100,
          preview_video_url: newBook.preview_video_url || null,
          source_file_url: newBook.source_file_url || generatedEbook.source_file_url || payload.fileUrl || null,
          blueprint: newBook.blueprint || generatedEbook.blueprint || null,
          page_offset: (newBook as any).page_offset || (generatedEbook as any).page_offset || 0
        };

        const { error: insertError } = await supabase.from('books').upsert(fullDbPayload);

        if (insertError) {
          console.warn("Supabase upsert notice:", insertError.message);
        }
      } catch (dbErr) {
        console.error("Database save error:", dbErr);
      }

      setIsAiCreateModalOpen(false);
      navigate(`/book/${newBook.id}`);
    } catch (err: any) {
      console.error(err);
      showToast(t('toasts.generation_error', undefined, { message: err?.message || '' }), 'error');
    } finally {
      setIsConverting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('osera_auth_user');
    localStorage.removeItem('osera_auth_role');
    localStorage.removeItem('simplest_auth_user');
    localStorage.removeItem('simplest_auth_role');
    setCurrentUser(null);
    setUserRole('student');
    setIsAdminMode(false);
  };

  const location = useLocation();
  const isLandingPage = location.pathname === '/';

  const uiLanguageBooks = useMemo(
    () => filterBooksByUiLanguage(ebooks, language).filter(b => isAdminMode || b.is_published),
    [ebooks, language, isAdminMode]
  );

  // Close mobile navigation drawer on route navigation
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col font-sans selection:bg-teal-500 selection:text-white" dir={dir}>
      {/* GLOBAL SAAS NAVBAR (ui-ux-pro-max AI-Native Glassmorphic Header) */}
      <header className="bg-white/85 border-b border-[#DDD6FE] sticky top-0 z-40 px-3 sm:px-6 py-2.5 backdrop-blur-xl shadow-[0_2px_20px_-6px_rgba(124,58,237,0.12)] flex items-center justify-between gap-2 print:hidden">

        {/* BRAND LOGO & TITLE */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-2xl">
            {platformConfig.brandLogoUrl ? (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white border border-[#DDD6FE] shadow-xs flex items-center justify-center p-1 overflow-hidden shrink-0 group-hover:scale-105 transition-transform duration-200">
                <img
                  src={platformConfig.brandLogoUrl}
                  alt={platformConfig.brandName}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-tr from-[#7C3AED] to-[#0891B2] rounded-2xl flex items-center justify-center shadow-md shadow-violet-600/25 text-white font-black text-lg sm:text-xl shrink-0 group-hover:scale-105 transition-transform duration-200">
                {platformConfig.brandName ? platformConfig.brandName.charAt(0) : 'E'}
              </div>
            )}

            <div className="text-start min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-sm sm:text-lg text-[#1E1B4B] tracking-tight leading-none truncate max-w-[140px] sm:max-w-[200px] xl:max-w-none">
                  {platformConfig.brandName}
                </span>
                <span className="hidden sm:inline-flex text-[9px] sm:text-[10px] font-black bg-[#FAF5FF] text-[#7C3AED] border border-[#DDD6FE] px-1.5 py-0.5 rounded-md shrink-0">
                  AI LMS
                </span>
              </div>
              <p className="text-[11px] text-[#475569] font-bold hidden sm:block truncate max-w-[180px] lg:max-w-[210px] xl:max-w-none mt-0.5">
                {displayBrandSubtitle}
              </p>
            </div>
          </Link>
        </div>

        {/* DESKTOP NAVIGATION PILLS (locked to lg+ to prevent 768px tablet crowding) */}
        <nav className="hidden lg:flex items-center gap-1 p-1 bg-[#FAF5FF] border border-[#DDD6FE] rounded-2xl text-xs font-bold min-w-0 shrink-0">
          <Link
            to="/"
            className={`px-3.5 py-2 rounded-xl transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              isLandingPage
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black shadow-sm shadow-violet-600/20'
                : 'text-[#475569] hover:text-[#1E1B4B] hover:bg-white/90'
            }`}
          >
            {t('nav.home', 'Home')}
          </Link>

          <Link
            to="/marketplace"
            className={`px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              location.pathname === '/marketplace' || location.pathname.startsWith('/category/')
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black shadow-sm shadow-violet-600/20'
                : 'text-[#475569] hover:text-[#1E1B4B] hover:bg-white/90'
            }`}
          >
            <BookOpen className={`w-3.5 h-3.5 shrink-0 ${location.pathname === '/marketplace' || location.pathname.startsWith('/category/') ? 'text-white' : 'text-[#0891B2]'}`} />
            <span>{t('nav.marketplace', 'Course Marketplace')}</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
              location.pathname === '/marketplace' || location.pathname.startsWith('/category/') ? 'bg-white/20 text-white' : 'bg-white text-[#7C3AED] border border-[#DDD6FE]'
            }`}>
              {uiLanguageBooks.length}
            </span>
          </Link>

          {/* REELS LINK */}
          {platformConfig.showReels && (
            <Link
              to="/reels"
              className={`px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                location.pathname === '/reels'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black shadow-sm shadow-violet-600/20'
                  : 'text-[#475569] hover:text-[#1E1B4B] hover:bg-white/90'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${location.pathname === '/reels' ? 'text-white' : 'text-[#7C3AED]'}`} />
              <span>{t('nav.reels_short', 'Short Reels')}</span>
            </Link>
          )}

          <Link
            to="/eshrahly"
            className={`px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              location.pathname === '/eshrahly'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black shadow-sm shadow-violet-600/20'
                : 'text-[#475569] hover:text-[#1E1B4B] hover:bg-white/90'
            }`}
          >
            <Brain className={`w-3.5 h-3.5 shrink-0 ${location.pathname === '/eshrahly' ? 'text-white' : 'text-[#0891B2]'}`} />
            <span>{t('nav.eshrahly', 'Eshrahly')}</span>
          </Link>
        </nav>

        {/* END ACTION CONTROLS & AUTH */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* MY BOOKS / CART ICON */}
          <Link
            to="/marketplace?tab=my_library"
            className="relative p-2 min-h-[44px] min-w-[44px] text-[#475569] hover:text-[#1E1B4B] hover:bg-[#FAF5FF] border border-transparent hover:border-[#DDD6FE] rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            title={t('nav.my_library_tooltip', 'My Enrolled Courses & Purchases')}
            aria-label={t('nav.my_library_tooltip', 'My Enrolled Courses & Purchases')}
          >
            <ShoppingCart className="w-5 h-5" />
            {uiLanguageBooks.length > 0 && (
              <span className="absolute top-2 end-1.5 w-2 h-2 rounded-full bg-[#0891B2] ring-2 ring-white" />
            )}
          </Link>

          {/* 🌐 INTERNATIONAL LANGUAGE SELECTOR */}
          <div className="hidden sm:block">
            <LanguageSelector />
          </div>

          {/* USER PROFILE OR LOGIN BUTTON (DESKTOP lg+) */}
          {currentUser ? (
            <div className="relative hidden lg:block" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-2 min-h-[44px] bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl px-2.5 py-1.5 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-teal-500 to-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-2xs shrink-0">
                  {(currentUser.user_metadata?.full_name || currentUser.email || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="text-start">
                  <span className="text-xs font-black text-slate-800 block truncate max-w-[90px] leading-tight">
                    {currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0]}
                  </span>
                  <span className="text-[9px] font-bold text-teal-600 flex items-center gap-1 leading-tight">
                    {userRole === 'admin'
                      ? t('nav.role_admin', 'Admin')
                      : userRole === 'instructor'
                        ? t('nav.role_instructor', 'Teacher')
                        : t('nav.role_student', 'Student')}
                  </span>
                </div>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* USER PROFILE DROPDOWN MENU */}
              {isUserMenuOpen && (
                <div
                  className="absolute top-full mt-2 end-0 w-64 bg-white border border-slate-200 rounded-2xl p-2 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 text-start"
                  dir={dir}
                >
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 mb-1.5 space-y-1">
                    <div className="font-black text-xs text-slate-900 truncate">
                      {currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0]}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono truncate" dir="ltr">{currentUser.email}</div>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-teal-100 text-teal-800 border border-teal-200">
                        {userRole === 'admin' ? (
                          <Shield className="w-3 h-3 shrink-0" />
                        ) : userRole === 'instructor' ? (
                          <GraduationCap className="w-3 h-3 shrink-0" />
                        ) : (
                          <User className="w-3 h-3 shrink-0" />
                        )}
                        <span>
                          {userRole === 'admin'
                            ? t('nav.role_admin_full', 'System Administrator')
                            : userRole === 'instructor'
                              ? t('nav.role_instructor_full', 'Certified Instructor')
                              : t('nav.role_student_full', 'Student Account')}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs font-bold text-slate-700">
                    {(userRole === 'instructor' || userRole === 'admin' || isAdminMode) && (
                      <>
                        <Link
                          to="/instructor"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] hover:bg-slate-100 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                        >
                          <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
                          <span className="truncate">{t('nav.instructor_center_hub', 'Teacher & Center Hub')}</span>
                        </Link>

                        <Link
                          to={`/instructor/${encodeURIComponent(currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0] || 'instructor')}`}
                          onClick={() => setIsUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] hover:bg-slate-100 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                        >
                          <User className="w-4 h-4 text-indigo-600 shrink-0" />
                          <span className="truncate">{t('nav.public_profile', 'Public Student Profile')}</span>
                        </Link>
                      </>
                    )}

                    {(userRole === 'admin' || isAdminMode) && (
                      <Link
                        to="/admin"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] hover:bg-slate-100 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                      >
                        <Shield className="w-4 h-4 text-amber-500 shrink-0" />
                        <span className="truncate">{t('nav.admin_control_hub', 'Central Control Hub')}</span>
                      </Link>
                    )}

                    {(userRole === 'admin' || userRole === 'instructor' || isAdminMode) && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          setIsAiCreateModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] hover:bg-teal-50 text-teal-700 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                      >
                        <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
                        <span className="truncate">{t('store.generate_ai_tooltip', 'Generate new course with AI')}</span>
                      </button>
                    )}

                    {userRole === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAdminMode(!isAdminMode);
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 min-h-[40px] hover:bg-amber-50 text-amber-900 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Sliders className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="truncate">
                            {isAdminMode
                              ? t('nav.switch_to_student', 'Switch to Student Mode')
                              : t('nav.switch_to_admin', 'Switch to Admin Mode')}
                          </span>
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-black shrink-0 ${isAdminMode ? 'bg-amber-200 text-amber-900' : 'bg-slate-200 text-slate-700'}`}>
                          {isAdminMode ? t('nav.active', 'Active') : t('nav.inactive', 'Inactive')}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setIsSupportModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] hover:bg-slate-100 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                    >
                      <MessageSquare className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="truncate">{t('nav.help_support', 'Help & Support')}</span>
                    </button>

                    <div className="border-t border-slate-100 my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 min-h-[40px] text-rose-600 hover:bg-rose-50 rounded-xl transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t('nav.sign_out', 'Sign Out')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="hidden lg:flex px-4 py-2 min-h-[44px] bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white font-black text-xs rounded-xl shadow-md shadow-violet-600/20 transition-all duration-200 active:scale-95 items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              <User className="w-3.5 h-3.5 text-white shrink-0" />
              <span>{t('nav.sign_in', 'Sign In')}</span>
            </button>
          )}

          {/* 🍔 UNIFIED MOBILE & TABLET MENU BUTTON (locked to lg:hidden matching drawer) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={t('nav.menu_label', 'Main Menu')}
            aria-expanded={isMobileMenuOpen}
            className="lg:hidden p-2 min-h-[44px] min-w-[44px] justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/80 transition-colors duration-200 flex items-center gap-1.5 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            {currentUser && (
              <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-teal-500 to-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-2xs shrink-0">
                {(currentUser.user_metadata?.full_name || currentUser.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            {isMobileMenuOpen ? (
              <X className="w-4 h-4 text-rose-600" />
            ) : (
              <Menu className="w-4 h-4 text-slate-800" />
            )}
          </button>
        </div>
      </header>

      {/* 📱 SLIDE-OVER MOBILE NAVIGATION DRAWER */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" dir={dir}>
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className={`fixed inset-y-0 start-0 border-e ${dir === 'rtl' ? 'animate-slide-left' : 'animate-slide-right'} max-w-xs w-full bg-white shadow-2xl border-slate-200 flex flex-col justify-between overflow-y-auto z-10`}>

            <div className="p-5 space-y-5">
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5 min-w-0">
                  {platformConfig.brandLogoUrl ? (
                    <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 shadow-xs flex items-center justify-center p-1 overflow-hidden shrink-0">
                      <img src={platformConfig.brandLogoUrl} alt={platformConfig.brandName} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-9 h-9 bg-gradient-to-tr from-[#7C3AED] to-[#0891B2] rounded-xl flex items-center justify-center text-white font-black text-base shadow-sm shrink-0">
                      {platformConfig.brandName.charAt(0) || 'E'}
                    </div>
                  )}
                  <div className="min-w-0 text-start">
                    <h3 className="font-black text-sm text-slate-900 leading-tight truncate">{platformConfig.brandName}</h3>
                    <p className="text-[10px] text-slate-500 font-bold truncate">{displayBrandSubtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <LanguageSelector />
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-label={t('common.close', 'Close')}
                    className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* USER STATUS CARD (Mobile) */}
              {currentUser ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-teal-100 border border-teal-200 text-teal-800 flex items-center justify-center font-black text-xs shrink-0">
                        {currentUser.email?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div className="min-w-0 text-start">
                        <div className="font-black text-xs text-slate-900 truncate max-w-[140px]">
                          {currentUser.user_metadata?.full_name || currentUser.email?.split('@')[0]}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[140px]" dir="ltr">
                          {currentUser.email}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                      {userRole === 'admin' ? (
                        <Shield className="w-3 h-3" />
                      ) : userRole === 'instructor' ? (
                        <GraduationCap className="w-3 h-3" />
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                      <span>
                        {userRole === 'admin'
                          ? t('nav.role_admin', 'Admin')
                          : userRole === 'instructor'
                            ? t('nav.role_instructor', 'Teacher')
                            : t('nav.role_student', 'Student')}
                      </span>
                    </span>
                  </div>

                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsAdminMode(!isAdminMode)}
                      className={`w-full py-2 min-h-[44px] rounded-xl text-xs font-black border transition flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        isAdminMode
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isAdminMode
                          ? t('nav.admin_mode_active', 'Admin Mode Active')
                          : t('nav.switch_to_admin', 'Switch to Admin Mode')}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsAuthModalOpen(true);
                  }}
                  className="w-full py-3 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <User className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>{t('nav.sign_in_register', 'Sign In / Create Account')}</span>
                </button>
              )}

              {/* NAVIGATION LINKS LIST */}
              <div className="space-y-1 text-start">
                <p className="text-[10px] font-bold text-slate-400 px-3 pb-1">{t('nav.platform_sections', 'Main Platform Sections')}</p>

                <Link
                  to="/"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                    isLandingPage ? 'bg-slate-900 text-white font-black' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Compass className="w-4 h-4 text-sky-500 shrink-0" />
                    <span className="truncate">{t('nav.home', 'Home')}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 opacity-60 shrink-0 rtl:rotate-180" />
                </Link>

                <Link
                  to="/marketplace"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                    location.pathname === '/marketplace' || location.pathname.startsWith('/category/')
                      ? 'bg-sky-600 text-white font-black'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ShoppingCart className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="truncate">{t('nav.marketplace', 'Course Marketplace')}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    location.pathname === '/marketplace' || location.pathname.startsWith('/category/')
                      ? 'bg-sky-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}>
                    {uiLanguageBooks.length}
                  </span>
                </Link>

                {platformConfig.showReels && (
                  <Link
                    to="/reels"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      location.pathname === '/reels' ? 'bg-purple-600 text-white font-black' : 'text-slate-700 hover:bg-purple-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Sparkles className="w-4 h-4 text-purple-500 shrink-0" />
                      <span className="truncate">{t('nav.reels_short', 'Short Reels')}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-60 shrink-0 rtl:rotate-180" />
                  </Link>
                )}

                <Link
                  to="/eshrahly"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                    location.pathname === '/eshrahly' ? 'bg-cyan-600 text-white font-black' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Brain className="w-4 h-4 text-cyan-600 shrink-0" />
                    <span className="truncate">{t('nav.eshrahly', 'Eshrahly')}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 opacity-60 shrink-0 rtl:rotate-180" />
                </Link>

                {currentUser && (userRole === 'admin' || userRole === 'instructor' || isAdminMode) && (
                  <Link
                    to={userRole === 'admin' || isAdminMode ? '/admin' : '/instructor'}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      location.pathname === '/admin' || location.pathname === '/instructor'
                        ? 'bg-indigo-600 text-white font-black'
                        : 'text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100/70 border border-indigo-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Sliders className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="truncate">
                        {userRole === 'admin' || isAdminMode
                          ? t('nav.admin_control_hub', 'Central Control Hub')
                          : t('nav.instructor_center_hub', 'Teacher & Center Hub')}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 opacity-60 shrink-0 rtl:rotate-180" />
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSupportModalOpen(true);
                  }}
                  className="w-full flex items-center justify-between p-3 min-h-[44px] rounded-2xl text-xs font-bold text-rose-700 bg-rose-50/70 hover:bg-rose-100/70 border border-rose-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MessageSquare className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="truncate">{t('nav.help_support', 'Help & Support')}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 opacity-60 shrink-0 rtl:rotate-180" />
                </button>
              </div>
            </div>

            {/* Drawer Bottom Footer */}
            <div className="p-5 border-t border-slate-100 bg-slate-50 space-y-3">
              {platformConfig.whatsappNumber && (
                <a
                  href={`https://wa.me/${platformConfig.whatsappNumber.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('nav.whatsapp_support', 'WhatsApp Support')}</span>
                </a>
              )}

              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full py-2.5 px-4 min-h-[44px] rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t('nav.sign_out', 'Sign Out')}</span>
                </button>
              )}

              <p className="text-[10px] text-center text-slate-400 font-medium">
                {displayCopyright}
              </p>
            </div>

          </div>
        </div>
      )}

      <main className="flex-1 w-full">
        <Routes>
          <Route path="/" element={
            <ErrorBoundary title={t('nav.error_loading_page', 'Failed to load this page')}>
              <Suspense fallback={<RouteLoadingFallback message={t('common.loading', 'Loading...')} />}>
                <LandingPageView
                  books={ebooks}
                  onOpenAuth={() => setIsAuthModalOpen(true)}
                />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/marketplace" element={
            <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
              <MarketplaceView
                books={ebooks}
                isLoading={isCatalogLoading}
                userRole={userRole}
                isAdminMode={isAdminMode}
                purchasedBookIds={purchasedBookIds}
                currentUser={currentUser}
                onOpenAuth={() => setIsAuthModalOpen(true)}
                onLaunchBook={handleLaunchBook}
                onLaunchQuiz={handleLaunchQuiz}
                onOpenCreateModal={() => setIsAiCreateModalOpen(true)}
                onOpenExternalModal={() => setIsExternalModalOpen(true)}
                onTogglePublish={handleTogglePublish}
                onDeleteBook={handleDeleteBook}
                onUpdateBook={handleUpdateBook}
                onPurchaseBook={handlePurchaseBook}
              />
            </div>
          } />
          <Route path="/eshrahly" element={
            <ErrorBoundary title={t('routes.error_eshrahly', 'Failed to load Eshrahly Studio')}>
              <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_eshrahly', 'Preparing Eshrahly Studio...')} />}>
                <EshrahlyStudioPage
                  books={ebooks}
                  currentUser={currentUser}
                />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/admin" element={
            !currentUser ? (
              <div className="p-8 sm:p-12 text-center bg-white border border-gray-200 rounded-3xl shadow-sm space-y-4 max-w-lg mx-auto my-12" dir={dir}>
                <Shield className="w-12 h-12 text-amber-500 mx-auto" />
                <h3 className="text-xl font-black text-slate-900">{t('gates.admin_only_title', 'Platform Administration Area')}</h3>
                <p className="text-xs text-slate-500">{t('gates.admin_only_desc', 'Please sign in with an administrator account to access the central control hub.')}</p>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-6 py-2.5 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{t('gates.sign_in_now', 'Sign In Now')}</span>
                </button>
              </div>
            ) : (userRole === 'instructor' && !isAdminMode) ? (
              <Navigate to="/instructor" replace />
            ) : (userRole !== 'admin' && !isAdminMode) ? (
              <Navigate to="/marketplace" replace />
            ) : (
              <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
                <ErrorBoundary title={t('routes.error_admin', 'Failed to load Admin Hub')}>
                  <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_admin', 'Loading Admin Control Hub...')} />}>
                    <AdminInstructorHub
                      books={ebooks}
                      userRole={userRole}
                      isAdminMode={isAdminMode}
                      currentUser={currentUser}
                      onBackToMarketplace={() => navigate('/marketplace')}
                      onLaunchBook={(id) => navigate(`/book/${id}`)}
                      onTogglePublish={handleTogglePublish}
                      onDeleteBook={handleDeleteBook}
                      onOpenCreateModal={() => setIsAiCreateModalOpen(true)}
                      onOpenExternalModal={() => setIsExternalModalOpen(true)}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )
          } />
          <Route path="/instructor" element={
            !currentUser ? (
              <div className="p-8 sm:p-12 text-center bg-white border border-gray-200 rounded-3xl shadow-sm space-y-4 max-w-lg mx-auto my-12" dir={dir}>
                <Shield className="w-12 h-12 text-amber-500 mx-auto" />
                <h3 className="text-xl font-black text-slate-900">{t('gates.instructor_login_title', 'Instructors Only Area')}</h3>
                <p className="text-xs text-slate-500">{t('gates.instructor_login_desc', 'Please sign in with an instructor account to access Teacher Studio and card management.')}</p>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-6 py-2.5 min-h-[44px] bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>{t('gates.sign_in_instructor', 'Sign In as Instructor')}</span>
                </button>
              </div>
            ) : (userRole === 'student' && !isAdminMode) ? (
              <div className="p-8 sm:p-12 text-center bg-white border border-rose-100 rounded-3xl shadow-sm space-y-4 max-w-lg mx-auto my-12" dir={dir}>
                <Shield className="w-12 h-12 text-rose-500 mx-auto" />
                <h3 className="text-xl font-black text-slate-900">{t('gates.instructor_only_title', 'Sorry, this hub is restricted to instructors')}</h3>
                <p className="text-xs text-slate-500">{t('gates.instructor_only_desc', 'Your account is registered as a student. Teacher Studio is dedicated to instructors publishing courses and managing access cards.')}</p>
                <button
                  type="button"
                  onClick={() => navigate('/marketplace')}
                  className="px-6 py-2.5 min-h-[44px] bg-teal-600 hover:bg-teal-500 text-white font-black text-xs rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t('gates.browse_courses', 'Browse Courses')}</span>
                </button>
              </div>
            ) : (
              <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
                <ErrorBoundary title={t('routes.error_instructor', 'Failed to load Instructor Studio')}>
                  <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_instructor', 'Loading Instructor Studio & Card Manager...')} />}>
                    <AdminInstructorHub
                      books={ebooks}
                      userRole={userRole}
                      isAdminMode={isAdminMode}
                      currentUser={currentUser}
                      onBackToMarketplace={() => navigate('/marketplace')}
                      onLaunchBook={(id) => navigate(`/book/${id}`)}
                      onTogglePublish={handleTogglePublish}
                      onDeleteBook={handleDeleteBook}
                      onOpenCreateModal={() => setIsAiCreateModalOpen(true)}
                      onOpenExternalModal={() => setIsExternalModalOpen(true)}
                    />
                  </Suspense>
                </ErrorBoundary>
              </div>
            )
          } />
          <Route path="/instructor/:id" element={
            <ErrorBoundary title={t('routes.error_profile', 'Failed to load Instructor Profile')}>
              <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_profile', 'Loading teacher profile & courses...')} />}>
                <InstructorProfileRoute
                  books={ebooks}
                  currentUser={currentUser}
                  userRole={userRole}
                  isAdminMode={isAdminMode}
                  onOpenCreateModal={() => setIsAiCreateModalOpen(true)}
                />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/book/:id" element={
            <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
              <ErrorBoundary title={t('routes.error_book', 'Failed to load Course Details')}>
                <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_book', 'Preparing interactive course content...')} />}>
                  <BookDetailsRoute
                    books={ebooks}
                    setEbooks={setEbooks}
                    hasGeminiKey={hasGeminiKey}
                    purchasedBookIds={purchasedBookIds}
                    onPurchaseBook={handlePurchaseBook}
                    userRole={userRole}
                    isAdminMode={isAdminMode}
                    currentUser={currentUser}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          } />
          <Route path="/faq" element={
            <ErrorBoundary title={t('nav.error_loading_page', 'Failed to load this page')}>
              <Suspense fallback={<RouteLoadingFallback message={t('common.loading', 'Loading...')} />}>
                <FaqPageView />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/about" element={
            <ErrorBoundary title={t('nav.error_loading_page', 'Failed to load this page')}>
              <Suspense fallback={<RouteLoadingFallback message={t('common.loading', 'Loading...')} />}>
                <AboutPageView />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/category/:categorySlug" element={
            <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-6">
              <MarketplaceView
                books={ebooks}
                isLoading={isCatalogLoading}
                userRole={userRole}
                isAdminMode={isAdminMode}
                purchasedBookIds={purchasedBookIds}
                currentUser={currentUser}
                onOpenAuth={() => setIsAuthModalOpen(true)}
                onLaunchBook={handleLaunchBook}
                onLaunchQuiz={handleLaunchQuiz}
                onOpenCreateModal={() => setIsAiCreateModalOpen(true)}
                onOpenExternalModal={() => setIsExternalModalOpen(true)}
                onTogglePublish={handleTogglePublish}
                onDeleteBook={handleDeleteBook}
                onUpdateBook={handleUpdateBook}
                onPurchaseBook={handlePurchaseBook}
              />
            </div>
          } />
          <Route path="/reels" element={
            <ErrorBoundary title={t('routes.error_reels', 'Failed to load Educational Reels')}>
              <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_reels', 'Launching Educational Reels...')} />}>
                <EduReelsFeedView
                  currentUser={currentUser}
                  onBack={() => navigate(-1)}
                  onOpenBook={(bookId) => navigate(`/book/${bookId}`)}
                />
              </Suspense>
            </ErrorBoundary>
          } />
          <Route path="/book/:bookId/reels" element={
            <ErrorBoundary title={t('routes.error_book_reels', 'Failed to load Course Reels')}>
              <Suspense fallback={<RouteLoadingFallback message={t('routes.loading_book_reels', 'Loading course video reels...')} />}>
                <EduReelsFeedView
                  currentUser={currentUser}
                  onBack={() => navigate(-1)}
                  onOpenBook={(bookId) => navigate(`/book/${bookId}`)}
                />
              </Suspense>
            </ErrorBoundary>
          } />
        </Routes>
      </main>

      {/* GLOBAL SAAS PLATFORM FOOTER (ui-ux-pro-max AI-Native Multi-Column) */}
      {!location.pathname.startsWith('/reels') && !location.pathname.includes('/reels') && (
        <footer className="bg-[#0B0F19] text-slate-300 text-xs pt-12 pb-20 md:pb-10 border-t border-violet-500/20 print:hidden relative overflow-hidden">
          <div className="absolute -top-24 start-1/4 w-80 h-80 bg-[#7C3AED]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-8 text-start">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {/* Brand */}
              <div className="space-y-3 sm:col-span-2 lg:col-span-1">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#0891B2] flex items-center justify-center text-white font-black text-base shadow-lg shadow-violet-600/25 shrink-0">
                    {platformConfig.brandName.charAt(0) || 'E'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-black text-white text-sm truncate">{platformConfig.brandName}</p>
                    <p className="text-[11px] text-cyan-300 font-semibold truncate">{displayBrandSubtitle}</p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {t('footer.description', 'A smart platform transforming textbooks and study notes into interactive audio, video, and quiz-powered courses.')}
                </p>
              </div>

              {/* Platform Links */}
              <div className="space-y-3">
                <h4 className="font-black text-white text-xs">{t('footer.platform_links', 'Platform Links')}</h4>
                <ul className="space-y-2 font-bold">
                  <li><Link to="/" className="text-slate-400 hover:text-cyan-300 transition-colors">{t('nav.home', 'Home')}</Link></li>
                  <li><Link to="/marketplace" className="text-slate-400 hover:text-cyan-300 transition-colors">{t('nav.marketplace', 'Course Marketplace')}</Link></li>
                  <li><Link to="/eshrahly" className="text-slate-400 hover:text-cyan-300 transition-colors">{t('nav.eshrahly_studio', 'Eshrahly Studio')}</Link></li>
                  <li><Link to="/reels" className="text-slate-400 hover:text-cyan-300 transition-colors">{t('nav.reels_short', 'Short Reels')}</Link></li>
                </ul>
              </div>

              {/* Help & Info */}
              <div className="space-y-3">
                <h4 className="font-black text-white text-xs">{t('footer.help_info', 'Help & Info')}</h4>
                <ul className="space-y-2 font-bold">
                  <li><Link to="/faq" className="text-slate-400 hover:text-violet-300 transition-colors">{t('footer.faq', 'FAQ')}</Link></li>
                  <li><Link to="/about" className="text-slate-400 hover:text-violet-300 transition-colors">{t('footer.about', 'About Platform')}</Link></li>
                  {platformConfig.supportEmail && (
                    <li><a href={`mailto:${platformConfig.supportEmail}`} className="text-slate-400 hover:text-violet-300 transition-colors">{t('footer.support', 'Technical Support')}</a></li>
                  )}
                </ul>
              </div>

              {/* Contact / Direct Action */}
              <div className="space-y-3">
                <h4 className="font-black text-white text-xs">{t('footer.contact_us', 'Contact Us')}</h4>
                <div className="flex flex-wrap gap-2">
                  {platformConfig.whatsappNumber && (
                    <a
                      href={`https://wa.me/${platformConfig.whatsappNumber.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 min-h-[40px] rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 font-bold transition-colors inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('footer.whatsapp_direct', 'Direct WhatsApp')}</span>
                    </a>
                  )}
                  <Link
                    to="/eshrahly"
                    className="px-4 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black hover:opacity-95 transition-opacity inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('footer.try_eshrahly', 'Try Eshrahly')}</span>
                  </Link>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
              <p>{displayCopyright}</p>
              <p className="text-slate-400 font-semibold">{t('footer.powered_by', 'Powered by Interactive AI')}</p>
            </div>
          </div>
        </footer>
      )}

      {/* LAZY-MOUNTED MODALS */}
      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            onSuccess={(user, role) => {
              setCurrentUser(user);
              setUserRole(role);
              if (role === 'admin') setIsAdminMode(true);
            }}
          />
        </Suspense>
      )}

      {isExternalModalOpen && (
        <Suspense fallback={null}>
          <AddExternalBookModal
            isOpen={isExternalModalOpen}
            onClose={() => setIsExternalModalOpen(false)}
            onAddBook={handleAddExternalBook}
          />
        </Suspense>
      )}

      {isAiCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto" dir={dir}>
          <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-7 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl relative my-auto custom-scrollbar">
            <button
              type="button"
              onClick={() => setIsAiCreateModalOpen(false)}
              className="absolute top-4 end-4 text-gray-400 hover:text-gray-700 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-gray-100 transition z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              title={t('common.close', 'Close')}
              aria-label={t('common.close', 'Close')}
            >
              <X className="w-5 h-5" />
            </button>
            <Suspense fallback={<RouteLoadingFallback minHeight="min-h-[240px]" message={t('common.loading', 'Loading...')} />}>
              <ContentUploader
                currentUser={currentUser}
                userRole={userRole}
                onConvert={handleConvert}
                isConverting={isConverting}
                progressPercent={progressPercent}
                progressStep={progressStep}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* 🎫 SUPPORT & COMPLAINTS MODAL */}
      {isSupportModalOpen && (
        <Suspense fallback={null}>
          <SupportModal
            isOpen={isSupportModalOpen}
            onClose={() => setIsSupportModalOpen(false)}
            currentUser={currentUser}
            userRole={userRole}
          />
        </Suspense>
      )}

      {/* 🔔 GLOBAL MODERN TOAST NOTIFICATIONS */}
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
