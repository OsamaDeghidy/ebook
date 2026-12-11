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
  Wand2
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

  const platformGuideVideos = [
    {
      id: 'teacher',
      title: 'Ebook Osera AI للمعلمين',
      tag: 'مقدمة المعلم',
      duration: '1:06',
      description: 'كيف تضاعف إنتاجيتك وتقدّم دروسك بصرياً وصوتياً في دقائق.',
      src: '/api/promo-video/teacher'
    },
    {
      id: 'student',
      title: 'Ebook Osera AI للطلاب',
      tag: 'مقدمة الطالب',
      duration: '1:06',
      description: 'رحلة الفهم البصري والخرائط الذهنية والمراجعة الذكية.',
      src: '/api/promo-video/student'
    },
    {
      id: 'eshrahly',
      title: 'استوديو اشرحلي بالتفصيل',
      tag: 'شرح الاستوديو',
      duration: '2:12',
      description: 'خطوة بخطوة: اختيار الصوت والقالب ورفع الصور وإنتاج الفيديو.',
      src: '/api/promo-video/eshrahly'
    },
    {
      id: 'book-generation',
      title: 'توليد المذكرة ورفعها',
      tag: 'المذكرات الذكية',
      duration: '2:12',
      description: 'رفع ملف المذكرة وتحويله إلى فصول وخرائط ذهنية وغلاف تلقائي.',
      src: '/api/promo-video/book-generation'
    },
    {
      id: 'teacher-panel',
      title: 'لوحة تحكم المعلم',
      tag: 'إدارة المقررات',
      duration: '2:12',
      description: 'إدارة الكتب والفصول والوسائط ومتابعة تقدم الطلاب بسهولة.',
      src: '/api/promo-video/teacher-panel'
    },
    {
      id: 'payments-profit',
      title: 'الدفع والربح من المنصة',
      tag: 'المدفوعات والأرباح',
      duration: '2:12',
      description: 'تسعير المذكرات وبوابات الدفع ومتابعة المبيعات وسحب الأرباح.',
      src: '/api/promo-video/payments-profit'
    },
    {
      id: 'exercises-exams',
      title: 'التمارين والامتحانات الذكية',
      tag: 'التقويم والتصحيح',
      duration: '2:12',
      description: 'إنشاء بنوك الأسئلة والامتحانات مع التصحيح الفوري وشرح الإجابات.',
      src: '/api/promo-video/exercises-exams'
    },
    {
      id: 'reels-creation',
      title: 'صناعة فيديوهات الريلز',
      tag: 'مقاطع سريعة 9:16',
      duration: '2:12',
      description: 'تحويل أهم نقاط الدرس إلى مقاطع ريلز طولية سريعة وجذابة.',
      src: '/api/promo-video/reels-creation'
    }
  ];

  const activeGuide = platformGuideVideos.find((v) => v.id === activeGuideId) || platformGuideVideos[0];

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
            'حدّد المشاهد والرسومات أو ارفع صورك الخاصة، ودع محرك Ebook Osera ينتج لك فيديو شرح بصوت عربي بشري نقي وجاهز للنشر أو الإضافة لمذكراتك.',
          videoTitle: 'شاهد كيف يضاعف المعلمون إنتاجيتهم على Ebook Osera',
          videoSrc: '/api/promo-video/teacher'
        }
      : activeRole === 'student'
      ? {
          badge: 'للطلاب الطموحين في كل المراحل',
          title: 'افهم أصعب الدروس بمتعة وتركيز مع Ebook Osera',
          subtitle:
            'فيديوهات شرح بصرية ذكية، خرائط ذهنية، وتدريبات بتصحيح فوري تختصر لك وقت المذاكرة وتثبّت المعلومة من أول مرة.',
          videoTitle: 'شاهد كيف يذاكر الطلاب بذكاء على Ebook Osera',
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
      <SeoStructuredData type="landing" platformName="Ebook Osera" />

      {/* 1. HERO + AMBIENT SILENT BACKGROUND VIDEO + INTERACTIVE PROMO SHOWCASE */}
      <section className="relative isolate overflow-hidden pt-10 pb-16 sm:pt-14 sm:pb-24">
        {/* Silent Looping Background Animation Video */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
          <video
            key={`bg_${heroCopy.videoSrc}`}
            src={heroCopy.videoSrc}
            autoPlay
            muted
            loop
            playsInline
            className="h-full w-full object-cover opacity-45 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/45 to-[#F8FAFC]" />
        </div>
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

          {/* Headline & Primary CTA (Transparent — no card background) */}
          <div className="mx-auto mt-8 max-w-3xl px-2 py-4 text-center">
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

          {/* Video Showcase (Clean borderless frame — no dark outer card background) */}
          <div className="mx-auto mt-10 max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <span className="text-sm font-extrabold text-slate-800">{heroCopy.videoTitle}</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                <span>إنتاج استوديو Ebook Osera • Google Chirp 3 HD</span>
              </div>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-3xl shadow-2xl shadow-slate-900/15">
              <video
                key={heroCopy.videoSrc}
                src={heroCopy.videoSrc}
                autoPlay
                muted
                loop
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. PLATFORM VIDEO GUIDES GALLERY (8 VIDEOS) */}
      <section className="border-y border-slate-200/70 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-1 text-xs font-bold text-indigo-700">
              <Film className="h-3.5 w-3.5" />
              <span>مكتبة شروحات المنصة الكاملة</span>
            </div>
            <h2 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
              شاهد شرح كل جزء في Ebook Osera بالتفصيل
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              فيديوهات تطبيقية بالصور والصوت العربي الواضح تغطي توليد المذكرات، لوحة المعلم، الامتحانات، الأرباح، والريلز.
            </p>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Main Active Video Player */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
                <div className="relative aspect-video w-full bg-slate-100">
                  <video
                    key={activeGuide.src}
                    src={activeGuide.src}
                    controls
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                      {activeGuide.tag}
                    </span>
                    <span className="text-xs font-bold text-slate-500">المدة: {activeGuide.duration}</span>
                  </div>
                  <h3 className="mt-3 text-xl font-black text-slate-900">{activeGuide.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{activeGuide.description}</p>
                </div>
              </div>
            </div>

            {/* 8-Video Playlist Selector */}
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {platformGuideVideos.map((vid, idx) => {
                const isSelected = vid.id === activeGuide.id;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setActiveGuideId(vid.id)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-md shadow-indigo-600/10'
                        : 'border-slate-200/80 bg-slate-50/60 hover:border-indigo-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {isSelected ? <Play className="h-4 w-4 fill-current" /> : idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-slate-900">{vid.title}</div>
                        <div className="truncate text-xs text-slate-500">{vid.tag}</div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 border border-slate-200/80">
                      {vid.duration}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. CORE PLATFORM HIGHLIGHTS (3 CLEAN CARDS) */}
      <section className="bg-[#F8FAFC] py-16 sm:py-20">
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
                      <span>{book.author_name || 'Ebook Osera'}</span>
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
