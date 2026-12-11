import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  GraduationCap,
  Users,
  Play,
  ArrowLeft,
  BookOpen,
  Film,
  Brain,
  Mic,
  CheckCircle2,
  Compass,
  Wand2,
  LayoutDashboard,
  Wallet,
  ClipboardCheck,
  FileUp,
  Clapperboard,
  Dumbbell
} from 'lucide-react';
import { MarketplaceBook } from '../types';
import { getPlatformConfig, PlatformConfig } from '../services/platformConfigService';
import { SeoStructuredData } from './seo/SeoStructuredData';
import { useLanguage } from '../i18n/LanguageContext';

interface LandingPageViewProps {
  books: MarketplaceBook[];
  onOpenAuth: () => void;
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  books,
  onOpenAuth
}) => {
  const { dir } = useLanguage();
  const navigate = useNavigate();
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(getPlatformConfig());
  const [activeRole, setActiveRole] = useState<'teacher' | 'student' | 'eshrahly'>('teacher');
  const [activeGuideId, setActiveGuideId] = useState<string>('teacher');

  const platformGuides = [
    {
      id: 'teacher',
      title: 'مقدمة المعلم الذكي',
      subtitle: 'كيف يضاعف المعلم إنتاجيته على أوسيرا AI',
      duration: '1:06',
      badge: 'للمعلمين',
      videoSrc: '/api/promo-video/teacher',
      icon: Users
    },
    {
      id: 'student',
      title: 'مقدمة الطالب المتفوق',
      subtitle: 'رحلة المذاكرة البصرية والخرائط الذهنية',
      duration: '1:06',
      badge: 'للطلاب',
      videoSrc: '/api/promo-video/student',
      icon: GraduationCap
    },
    {
      id: 'eshrahly',
      title: 'استوديو اشرحلي التفاعلي',
      subtitle: 'شرح مفصل خطوة بخطوة لصناعة فيديوهات الشرح',
      duration: '2:12',
      badge: 'استوديو الفيديو',
      videoSrc: '/api/promo-video/eshrahly',
      icon: Wand2
    },
    {
      id: 'booklet-gen',
      title: 'توليد المذكرة ورفعها',
      subtitle: 'تحويل ملفات المذكرات إلى مقررات ذكية متكاملة',
      duration: '2:15',
      badge: 'المذكرات الذكية',
      videoSrc: '/api/promo-video/booklet-gen',
      icon: FileUp
    },
    {
      id: 'teacher-panel',
      title: 'لوحة تحكم المعلم (البانل)',
      subtitle: 'إدارة المقررات والفصول ومتابعة تقدم الطلاب',
      duration: '2:15',
      badge: 'إدارة المعلم',
      videoSrc: '/api/promo-video/teacher-panel',
      icon: LayoutDashboard
    },
    {
      id: 'monetization',
      title: 'الدفع والربح من المنصة',
      subtitle: 'تسعير المذكرات، المحفظة، وسحب الأرباح بسهولة',
      duration: '2:15',
      badge: 'الأرباح والدفع',
      videoSrc: '/api/promo-video/monetization',
      icon: Wallet
    },
    {
      id: 'exercises',
      title: 'التمارين والتدريبات التفاعلية',
      subtitle: 'بنوك التمارين والبطاقات الذكية لتثبيت المعلومة',
      duration: '2:15',
      badge: 'التمارين',
      videoSrc: '/api/promo-video/exercises',
      icon: Dumbbell
    },
    {
      id: 'exams',
      title: 'الامتحانات والتصحيح الفوري',
      subtitle: 'إنشاء الاختبارات الذكية والتقييم اللحظي للطلاب',
      duration: '2:15',
      badge: 'الامتحانات',
      videoSrc: '/api/promo-video/exams',
      icon: ClipboardCheck
    },
    {
      id: 'reels',
      title: 'صناعة فيديوهات الريلز',
      subtitle: 'إنتاج مقاطع مراجعة سريعة وجذابة بلمسة زر',
      duration: '2:15',
      badge: 'الريلز القصيرة',
      videoSrc: '/api/promo-video/reels',
      icon: Clapperboard
    }
  ];

  const activeGuide = platformGuides.find((g) => g.id === activeGuideId) || platformGuides[0];

  useEffect(() => {
    const handleConfigChange = (e: any) => {
      setPlatformConfig(e.detail || getPlatformConfig());
    };
    window.addEventListener('platform-config-changed', handleConfigChange);
    return () => window.removeEventListener('platform-config-changed', handleConfigChange);
  }, []);

  const featuredBooks = (books || []).slice(0, 4);

  const heroCopy =
    activeRole === 'teacher'
      ? {
          badge: 'للمعلمين وصنّاع المحتوى التعليمي',
          title: 'حوّل درسك إلى فيديو شرح تفاعلي مذهل في دقائق',
          subtitle:
            'حدّد المشاهد والرسومات أو ارفع صورك الخاصة، ودع محرك أوسيرا AI ينتج لك فيديو شرح بصوت عربي بشري نقي وجاهز للنشر أو الإضافة لمذكراتك.',
          videoTitle: 'شاهد كيف يضاعف المعلمون إنتاجيتهم على أوسيرا AI',
          videoSrc: '/api/promo-video/teacher'
        }
      : activeRole === 'student'
      ? {
          badge: 'للطلاب الطموحين في كل المراحل',
          title: 'افهم أصعب الدروس بمتعة وتركيز مع أوسيرا AI',
          subtitle:
            'فيديوهات شرح بصرية ذكية، خرائط ذهنية، وتدريبات بتصحيح فوري تختصر لك وقت المذاكرة وتثبّت المعلومة من أول مرة.',
          videoTitle: 'شاهد كيف يذاكر الطلاب بذكاء على أوسيرا AI',
          videoSrc: '/api/promo-video/student'
        }
      : {
          badge: 'دليل الاستخدام التفصيلي لاستوديو اشرحلي',
          title: 'اصنع أول فيديو شرح بالخطوات من استوديو اشرحلي',
          subtitle:
            'شاهد الشرح المفصل لكيفية اختيار القالب والصوت البشري، رفع الصور، كتابة السكربت، وإنتاج الفيديو وحفظه أو ربطه مباشرة بدروس مذكراتك.',
          videoTitle: 'شرح مفصل: كيف تستخدم استوديو اشرحلي وتنتج فيديوهاتك',
          videoSrc: '/api/promo-video/eshrahly'
        };

  return (
    <div
      dir={dir || 'rtl'}
      className="min-h-screen bg-[#F8FAFC] text-slate-900 selection:bg-indigo-600 selection:text-white"
    >
      <SeoStructuredData type="landing" platformName="أوسيرا AI" />

      {/* 1. HERO + INTERACTIVE PROMO SHOWCASE */}
      <section className="relative overflow-hidden pt-10 pb-16 sm:pt-14 sm:pb-24">
        {/* Subtle Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.14),_rgba(14,165,233,0.06)_50%,_transparent_80%)]"
        />

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* Role & Tutorial Switcher Pill */}
          <div className="flex justify-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-200/80 bg-white/95 p-1.5 shadow-sm backdrop-blur">
              <button
                type="button"
                onClick={() => setActiveRole('teacher')}
                className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-all cursor-pointer ${
                  activeRole === 'teacher'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="h-4 w-4" />
                <span>أنا معلم</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('student')}
                className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-all cursor-pointer ${
                  activeRole === 'student'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>أنا طالب</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveRole('eshrahly')}
                className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-all cursor-pointer ${
                  activeRole === 'eshrahly'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wand2 className="h-4 w-4" />
                <span>شرح استخدام اشرحلي</span>
              </button>
            </div>
          </div>

          {/* Headline & Primary CTA */}
          <div className="mx-auto mt-8 max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-4 py-1.5 text-xs font-bold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{heroCopy.badge}</span>
            </div>

            <h1 className="mt-5 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.2]">
              {heroCopy.title}
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {heroCopy.subtitle}
            </p>

            {/* Primary Actions */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/eshrahly')}
                className="group inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-l from-indigo-600 via-violet-600 to-indigo-700 px-8 py-4 text-base font-extrabold text-white shadow-xl shadow-indigo-600/25 transition-all hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-indigo-600/35 cursor-pointer"
              >
                <Wand2 className="h-5 w-5 transition-transform group-hover:rotate-12" />
                <span>جرّب شرحك الآن</span>
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-7 py-4 text-base font-bold text-slate-800 shadow-sm transition-all hover:border-indigo-300 hover:bg-slate-50 cursor-pointer"
              >
                <Compass className="h-5 w-5 text-indigo-600" />
                <span>تصفح مكتبة المقررات</span>
              </button>
            </div>
          </div>

          {/* Video Showcase Card */}
          <div className="mx-auto mt-12 max-w-4xl">
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-slate-950 p-2 sm:p-3 shadow-2xl shadow-slate-900/15">
              <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3 pt-1 text-white">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                  <span className="text-sm font-bold text-slate-100">{heroCopy.videoTitle}</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
                  <span>إنتاج استوديو أوسيرا AI • Google Chirp 3 HD</span>
                </div>
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900">
                <video
                  key={heroCopy.videoSrc}
                  src={heroCopy.videoSrc}
                  controls
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1.5. PLATFORM VIDEO ACADEMY (ALL 9 EXPLAINER & TUTORIAL VIDEOS) */}
      <section className="border-t border-slate-200/70 bg-gradient-to-b from-slate-50 to-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-xs font-bold text-indigo-700">
              <Film className="h-3.5 w-3.5" />
              <span>دليل الفيديو الشامل لأجزاء المنصة</span>
            </div>
            <h2 className="mt-4 text-2xl font-black text-slate-900 sm:text-3xl">
              تعرّف على كل أداة في أوسيرا AI بالصوت والصورة
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              اختر أي جزء من القائمة لمشاهدة الشرح المفصل خطوة بخطوة.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Active Video Theater Player */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 p-2.5 shadow-2xl shadow-slate-900/15">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-1 text-white">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <div>
                      <div className="text-sm font-extrabold text-white">{activeGuide.title}</div>
                      <div className="text-xs text-slate-400">{activeGuide.subtitle}</div>
                    </div>
                  </div>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-indigo-200">
                    {activeGuide.duration} • {activeGuide.badge}
                  </span>
                </div>
                <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900">
                  <video
                    key={activeGuide.videoSrc}
                    src={activeGuide.videoSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            </div>

            {/* Interactive Playlist Grid */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {platformGuides.map((guide) => {
                const Icon = guide.icon;
                const isActive = guide.id === activeGuide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => setActiveGuideId(guide.id)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition-all cursor-pointer ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-50/90 shadow-md shadow-indigo-600/10'
                        : 'border-slate-200/80 bg-white hover:border-indigo-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">{guide.title}</div>
                        <div className="line-clamp-1 text-xs text-slate-500">{guide.subtitle}</div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold ${
                        isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {guide.duration}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. CORE PLATFORM HIGHLIGHTS (3 CLEAN CARDS) */}
      <section className="border-y border-slate-200/70 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
              كل ما تحتاجه لتقديم تجربة تعليمية متكاملة
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              أدوات ذكية مصممة لتوفير وقت المعلم ومضاعفة استيعاب الطالب.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-7 transition-all hover:border-indigo-200 hover:bg-white hover:shadow-lg">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
                <Film className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-lg font-extrabold text-slate-900">استوديو اشرحلي التفاعلي</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                اختر القوالب البصرية، أضف مشاهدك وصورك التوضيحية، وأنتج فيديو شرح احترافي بصوت بشري نقي خلال دقائق.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-7 transition-all hover:border-indigo-200 hover:bg-white hover:shadow-lg">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-md shadow-violet-600/20">
                <Brain className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-lg font-extrabold text-slate-900">مذكرات ذكية واختبارات فورية</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                تحويل الكتب والملخصات إلى فصول تفاعلية مع خرائط ذهنية وبنك أسئلة بتصحيح تلقائي فوري للطالب.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-7 transition-all hover:border-indigo-200 hover:bg-white hover:shadow-lg">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-md shadow-sky-600/20">
                <Mic className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-lg font-extrabold text-slate-900">بودكاست ومقاطع ريلز سريعة</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                ملخصات صوتية وفيديوهات قصيرة 9:16 للمراجعة السريعة قبل الامتحان في أي وقت ومن أي جهاز.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED BOOKS STRIP */}
      {featuredBooks.length > 0 && (
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">أحدث المقررات التفاعلية</h2>
                <p className="mt-2 text-sm text-slate-600">
                  تصفح المقررات المزودة بفيديوهات شرح واختبارات ذكية.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/marketplace')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <span>عرض كل المقررات</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featuredBooks.map((book) => (
                <div
                  key={book.id}
                  onClick={() => navigate(`/book/${book.id}`)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    {book.thumbnail_url ? (
                      <img
                        src={book.thumbnail_url}
                        alt={book.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100 text-indigo-400">
                        <BookOpen className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <span className="inline-block rounded-md bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                      {book.category || 'مقرر تعليمي'}
                    </span>
                    <h3 className="mt-2 line-clamp-2 text-base font-extrabold text-slate-900 group-hover:text-indigo-600">
                      {book.title}
                    </h3>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span>{book.author_name || 'أوسيرا AI'}</span>
                      <span className="font-bold text-slate-800">
                        {book.price && Number(book.price) > 0 ? `${book.price} ج.م` : 'مجاني'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. FINAL ESHRAHLY CTA BANNER */}
      <section className="pb-20 pt-4">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-slate-900 via-indigo-950 to-slate-900 px-6 py-12 text-center text-white shadow-2xl sm:px-12 sm:py-16">
            <div className="mx-auto max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold text-indigo-200 backdrop-blur">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>جاهز خلال دقائق بدون خبرة مونتاج</span>
              </div>
              <h2 className="mt-5 text-2xl font-black sm:text-4xl">
                جاهز تصنع أول فيديو شرح احترافي لدرسك؟
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                ادخل الآن إلى استوديو اشرحلي، اختر القالب والصوت، وشاهد درسك يتحول إلى فيديو تعليمي مبهر.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate('/eshrahly')}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500 px-8 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-500/30 transition-all hover:bg-indigo-400 cursor-pointer"
                >
                  <Wand2 className="h-5 w-5" />
                  <span>جرّب شرحك الآن</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-7 py-4 text-base font-bold text-white backdrop-blur transition-all hover:bg-white/20 cursor-pointer"
                >
                  <span>تسجيل الدخول / حساب جديد</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
