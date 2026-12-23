import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles, Plus, Trash2, ArrowUp, ArrowDown, Copy, Check, Video,
  Play, Volume2, Music, Palette, Monitor, Smartphone, Layers, Image as ImageIcon,
  HelpCircle, AlertTriangle, GitCompare, Calculator, Compass, Lightbulb,
  BookOpen, Link2, CheckCircle2, Loader2, Film, Wand2, Hand, Shapes, Search, Globe
} from 'lucide-react';
import { MarketplaceBook } from '../types';
import { AppLanguage, SUPPORTED_LANGUAGES, useLanguage } from '../i18n/LanguageContext';
import { FlagIcon } from './common/FlagIcon';
import { filterBooksByUiLanguage } from '../utils/storeFilters';
import { LumReelsBookPanel } from './reels/LumReelsBookPanel';

interface EshrahlyStudioPageProps {
  books: MarketplaceBook[];
  currentUser: any;
  onRefreshBooks?: () => void;
}

interface SceneBox {
  label: string;
  icon: string;
  color: string;
}

interface EshrahlyScene {
  id: string;
  heading: string;
  layoutType: string;
  stickmanPose: string;
  doodleId: string;
  arrowLabel: string;
  heroNumber?: string;
  heroUnit?: string;
  questionText?: string;
  options?: string[];
  correctOptionIndex?: number;
  narration: string;
  boxes: SceneBox[];
  figureIndex?: number;
}

interface CustomFigure {
  dataUrl?: string;
  url?: string;
  caption: string;
}

const LAYOUT_OPTIONS = [
  { id: 'doodle_story', label: 'شرح مفهوم بقصة شخبطة', hint: 'اكتب الفكرة الرئيسية في الصندوق 1 والمثال الواقعي في الصندوق 2' },
  { id: 'causal_flow', label: 'خطوات متتالية / سبب ونتيجة', hint: 'اكتب البداية والنتيجة واختر نص السهم الرابط بينهما' },
  { id: 'spatial_hub', label: 'فكرة مركزية وتفرعات', hint: 'اكتب الفكرة المركزية في العنوان وتفرعاتها في الصناديق' },
  { id: 'numeric_hero', label: 'رقم أو قانون بارز', hint: 'اكتب الرقم أو النسبة في خانة الرقم البارز والوحدة أسفله' },
  { id: 'split_comparison', label: 'مقارنة بين شيئين', hint: 'اكتب العنصر الأول في الصندوق 1 والعنصر الثاني في الصندوق 2' },
  { id: 'golden_alert', label: 'تحذير من خطأ شائع', hint: 'اكتب الخطأ الشائع والقاعدة الذهبية لتجنبه' },
  { id: 'step_by_step_math', label: 'حل مسألة خطوة بخطوة', hint: 'أضف خطوات الحل بالترتيب في الصناديق' },
  { id: 'question_solution', label: 'سؤال اختيار من متعدد + الحل', hint: 'اكتب نص السؤال والاختيارات الأربعة وحدد الإجابة الصحيحة' },
  { id: 'booklet_crop_focus', label: 'شرح على صورة مرفوعة', hint: 'ارفع صورة أو مخطط من الأسفل واخترها ليتم التركيز عليها وشرحها' }
];

const POSE_OPTIONS = [
  { id: 'explaining', label: 'يشرح للطلاب' },
  { id: 'pointing', label: 'يشير للسبورة' },
  { id: 'thinking', label: 'يفكر ويحلل' },
  { id: 'eureka', label: 'لحظة اكتشاف!' },
  { id: 'celebrating', label: 'احتفال بالحل' }
];

const DOODLE_OPTIONS = [
  { id: 'book_open', label: 'كتاب مفتوح' },
  { id: 'circuit_bulb', label: 'فكرة / مصباح' },
  { id: 'brain_gear', label: 'تفكير منطقي' },
  { id: 'atom_orbit', label: 'ذرة / علوم' },
  { id: 'triangle_math', label: 'هندسة / رياضيات' },
  { id: 'graph_up', label: 'رسم بياني' },
  { id: 'balance_scale', label: 'ميزان / مقارنة' },
  { id: 'cpu_chip', label: 'حاسب / برمجة' },
  { id: 'dna_helix', label: 'أحياء / DNA' },
  { id: 'earth_globe', label: 'جغرافيا / عالم' },
  { id: 'microscope_lab', label: 'معمل / مجهر' },
  { id: 'flask_beaker', label: 'كيمياء / تفاعل' },
  { id: 'rocket_launch', label: 'انطلاق / تفوق' },
  { id: 'key_concept', label: 'مفتاح الحل' }
];

const ARROW_PRESETS = ['يؤدي إلى', 'يتفرع إلى', 'ينتج عنه', 'يشبه في الواقع', 'احذر من', 'بالمقارنة مع', 'الخطوة التالية'];

const BOX_COLORS = [
  { id: 'teal', label: 'أخضر تركواز', cls: 'bg-teal-500' },
  { id: 'purple', label: 'بنفسجي', cls: 'bg-violet-600' },
  { id: 'blue', label: 'أزرق', cls: 'bg-sky-600' },
  { id: 'orange', label: 'برتقالي', cls: 'bg-orange-500' },
  { id: 'green', label: 'أخضر', cls: 'bg-emerald-600' },
  { id: 'red', label: 'أحمر', cls: 'bg-rose-600' },
  { id: 'yellow', label: 'ذهبي', cls: 'bg-amber-500' }
];

const BOX_ICONS = [
  { id: 'check', label: 'علامة صح' },
  { id: 'lightbulb', label: 'فكرة' },
  { id: 'star', label: 'نجمة / مهم' },
  { id: 'alert-circle', label: 'تنبيه' },
  { id: 'compass', label: 'اتجاه' },
  { id: 'layers', label: 'خطوة' }
];

const THEME_OPTIONS = [
  { id: 'paper', label: 'ورق كلاسيكي', desc: 'خلفية دافئة مريحة للعين', swatch: 'bg-[#fdfbf7] border-amber-300 text-slate-900' },
  { id: 'chalk', label: 'سبورة خضراء', desc: 'أسلوب الفصل الدراسي', swatch: 'bg-[#143326] border-emerald-500 text-white' },
  { id: 'midnight', label: 'ليلي عصري', desc: 'تباين عالي ومظهر تقني', swatch: 'bg-[#0f172a] border-violet-500 text-white' },
  { id: 'clean', label: 'أبيض نقي', desc: 'بسيط ومشرق للطباعة والشرح', swatch: 'bg-white border-slate-300 text-slate-900' }
];

const VOICE_OPTIONS = [
  { id: 'ar-XA-Chirp3-HD-Fenrir', lang: 'ar', label: 'Arabic Male — Chirp3 HD (Fenrir)' },
  { id: 'ar-XA-Chirp3-HD-Aoede', lang: 'ar', label: 'Arabic Female — Chirp3 HD (Aoede)' },
  { id: 'ar-XA-Chirp3-HD-Charon', lang: 'ar', label: 'Arabic Male — Chirp3 HD (Charon)' },
  { id: 'ar-XA-Chirp3-HD-Kore', lang: 'ar', label: 'Arabic Female — Chirp3 HD (Kore)' },
  { id: 'en-US-Chirp3-HD-Fenrir', lang: 'en', label: 'English Male — Chirp3 HD (Fenrir)' },
  { id: 'en-US-Chirp3-HD-Aoede', lang: 'en', label: 'English Female — Chirp3 HD (Aoede)' },
  { id: 'fr-FR-Chirp3-HD-Fenrir', lang: 'fr', label: 'French Male — Chirp3 HD (Fenrir)' },
  { id: 'fr-FR-Chirp3-HD-Aoede', lang: 'fr', label: 'French Female — Chirp3 HD (Aoede)' },
  { id: 'de-DE-Chirp3-HD-Fenrir', lang: 'de', label: 'German Male — Chirp3 HD (Fenrir)' },
  { id: 'de-DE-Chirp3-HD-Aoede', lang: 'de', label: 'German Female — Chirp3 HD (Aoede)' },
  { id: 'it-IT-Chirp3-HD-Fenrir', lang: 'it', label: 'Italian Male — Chirp3 HD (Fenrir)' },
  { id: 'it-IT-Chirp3-HD-Aoede', lang: 'it', label: 'Italian Female — Chirp3 HD (Aoede)' },
];

const ESHRAHLY_CACHE_KEY = 'eshrahly_videos_cache_v1';

function resolveVideoLang(vid: any): AppLanguage {
  const raw = String(vid?.language || '').trim().toLowerCase().split(/[-_]/)[0];
  if (raw === 'ar' || raw === 'en' || raw === 'fr' || raw === 'de' || raw === 'it') return raw;
  const voicePrefix = String(vid?.voice || '').trim().slice(0, 2).toLowerCase();
  if (voicePrefix === 'ar' || voicePrefix === 'en' || voicePrefix === 'fr' || voicePrefix === 'de' || voicePrefix === 'it') {
    return voicePrefix as AppLanguage;
  }
  return 'ar';
}

const MUSIC_OPTIONS = [
  { id: 'warm', label: 'دافئة تعليمية' },
  { id: 'calm', label: 'هادئة للتركيز' },
  { id: 'upbeat', label: 'حماسية نشطة' },
  { id: 'tech', label: 'تقنية حديثة' },
  { id: 'none', label: 'بدون موسيقى' }
];

const MOTION_OPTIONS = [
  { id: 'calm', label: 'هادئة' },
  { id: 'normal', label: 'متوازنة (موصى به)' },
  { id: 'lively', label: 'سريعة وحيوية' },
  { id: 'off', label: 'ثابتة بدون حركة زائدة' }
];

function createTemplateScene(templateType: string, index: number, lang: AppLanguage = 'ar'): EshrahlyScene {
  const id = `scene_${Date.now()}_${index}`;
  const isAr = lang === 'ar';
  switch (templateType) {
    case 'causal_flow':
      return {
        id,
        heading: isAr ? 'العلاقة بين السبب والنتيجة' : 'Cause & Effect Flow',
        layoutType: 'causal_flow',
        stickmanPose: 'pointing',
        doodleId: 'graph_up',
        arrowLabel: isAr ? 'يؤدي إلى' : 'Leads to',
        narration: isAr
          ? 'في هذا المشهد نوضح كيف يؤدي السبب الأول مباشرة إلى النتيجة النهائية بخطوات واضحة.'
          : 'In this scene, we explain step by step how the initial cause leads directly to the final outcome.',
        boxes: [
          { label: isAr ? 'الخطوة الأولى / السبب' : 'Step 1 / Cause', icon: 'layers', color: 'teal' },
          { label: isAr ? 'النتيجة النهائية' : 'Final Outcome', icon: 'check', color: 'purple' }
        ]
      };
    case 'spatial_hub':
      return {
        id,
        heading: isAr ? 'المفهوم المحوري وعناصره' : 'Central Concept & Branches',
        layoutType: 'spatial_hub',
        stickmanPose: 'explaining',
        doodleId: 'brain_gear',
        arrowLabel: isAr ? 'يتفرع إلى' : 'Branches into',
        narration: isAr
          ? 'يتكون هذا المفهوم الأساسي من عدة عناصر مترابطة تدور حول فكرة واحدة رئيسية.'
          : 'This core concept consists of interconnected elements revolving around one central idea.',
        boxes: [
          { label: isAr ? 'العنصر الأول' : 'Key Element 1', icon: 'star', color: 'blue' },
          { label: isAr ? 'العنصر الثاني' : 'Key Element 2', icon: 'lightbulb', color: 'teal' },
          { label: isAr ? 'العنصر الثالث' : 'Key Element 3', icon: 'check', color: 'orange' }
        ]
      };
    case 'numeric_hero':
      return {
        id,
        heading: isAr ? 'النسبة أو الرقم الذهبي' : 'Key Number & Formula',
        layoutType: 'numeric_hero',
        stickmanPose: 'eureka',
        doodleId: 'triangle_math',
        arrowLabel: isAr ? 'ينتج عنه' : 'Results in',
        heroNumber: '95%',
        heroUnit: isAr ? 'نسبة التحصيل' : 'Success Rate',
        narration: isAr
          ? 'ركز جيداً على هذا الرقم المهم لأنه مفتاح حل معظم المسائل في هذا الدرس.'
          : 'Pay close attention to this key figure—it is the foundation for solving most problems in this lesson.',
        boxes: [
          { label: isAr ? 'القاعدة الرقمية الأساسية' : 'Core Numeric Rule', icon: 'star', color: 'purple' }
        ]
      };
    case 'split_comparison':
      return {
        id,
        heading: isAr ? 'مقارنة شاملة بين المفهومين' : 'Side-by-Side Comparison',
        layoutType: 'split_comparison',
        stickmanPose: 'thinking',
        doodleId: 'balance_scale',
        arrowLabel: isAr ? 'بالمقارنة مع' : 'Compared to',
        narration: isAr
          ? 'دعنا نقارن بوضوح بين المفهوم الأول والمفهوم الثاني لنعرف الفرق الجوهري بينهما.'
          : 'Let us compare both concepts clearly to highlight the key differences between them.',
        boxes: [
          { label: isAr ? 'النوع الأول: مميزاته وخصائصه' : 'Concept A: Key Traits', icon: 'check', color: 'teal' },
          { label: isAr ? 'النوع الثاني: مميزاته وخصائصه' : 'Concept B: Key Traits', icon: 'compass', color: 'orange' }
        ]
      };
    case 'golden_alert':
      return {
        id,
        heading: isAr ? 'احذر هذا الفخ في الامتحان' : 'Common Mistake Alert',
        layoutType: 'golden_alert',
        stickmanPose: 'pointing',
        doodleId: 'key_concept',
        arrowLabel: isAr ? 'احذر من' : 'Watch out for',
        narration: isAr
          ? 'انتبه جيداً لهذا الخطأ الشائع الذي يقع فيه كثير من الطلاب، وتذكر القاعدة الصحيحة دائماً.'
          : 'Watch out for this common mistake students often make, and always apply the verified rule.',
        boxes: [
          { label: isAr ? 'الخطأ الشائع الذي يجب تجنبه' : 'Common Pitfall to Avoid', icon: 'alert-circle', color: 'red' },
          { label: isAr ? 'القاعدة الصحيحة المعتمدة' : 'Correct Rule to Follow', icon: 'check', color: 'green' }
        ]
      };
    case 'question_solution':
      return {
        id,
        heading: isAr ? 'تدريب عملي تفاعلي' : 'Interactive Practice Question',
        layoutType: 'question_solution',
        stickmanPose: 'celebrating',
        doodleId: 'key_concept',
        arrowLabel: isAr ? 'الخطوة التالية' : 'Next step',
        questionText: isAr ? 'اكتب نص السؤال هنا ليظهر للطلاب على السبورة؟' : 'Write your question here to display on the board?',
        options: isAr
          ? ['الخيار الأول (أ)', 'الخيار الثاني (ب)', 'الخيار الثالث (ج)', 'الخيار الرابع (د)']
          : ['Option A', 'Option B', 'Option C', 'Option D'],
        correctOptionIndex: 0,
        narration: isAr
          ? 'اقرأ هذا السؤال جيداً، وبمراجعة القاعدة الأساسية نجد أن الإجابة الصحيحة هي الخيار الأول.'
          : 'Read this question carefully. Reviewing the core rule, the correct answer is Option A.',
        boxes: [{ label: isAr ? 'مفتاح الإجابة الصحيحة' : 'Key Answer Insight', icon: 'check', color: 'green' }]
      };
    case 'booklet_crop_focus':
      return {
        id,
        heading: isAr ? 'شرح تفصيلي على الصورة التوضيحية' : 'Diagram Walkthrough',
        layoutType: 'booklet_crop_focus',
        stickmanPose: 'pointing',
        doodleId: 'microscope_lab',
        arrowLabel: isAr ? 'يشبه في الواقع' : 'Similar to',
        narration: isAr
          ? 'انظر معي إلى هذا الشكل التوضيحي لنحدد أجزاءه الأساسية ونفهم وظيفة كل جزء.'
          : 'Take a look at this diagram as we break down its main parts and how each works.',
        boxes: [{ label: isAr ? 'الملاحظة الأساسية على الصورة' : 'Key Diagram Observation', icon: 'lightbulb', color: 'blue' }],
        figureIndex: 0
      };
    default:
      return {
        id,
        heading: isAr ? 'مقدمة ومفهوم الدرس الأساسي' : 'Lesson Introduction & Core Concept',
        layoutType: 'doodle_story',
        stickmanPose: 'explaining',
        doodleId: 'circuit_bulb',
        arrowLabel: isAr ? 'يشبه في الواقع' : 'Similar to',
        narration: isAr
          ? 'أهلاً بكم أعزائي الطلاب، في هذا المشهد سنتعرف على الفكرة الأساسية للدرس بأسلوب مبسط وشيق.'
          : 'Welcome! In this scene, we will explore the core idea of this lesson in a clear and engaging way.',
        boxes: [
          { label: isAr ? 'الفكرة الرئيسية للدرس' : 'Main Lesson Idea', icon: 'lightbulb', color: 'teal' },
          { label: isAr ? 'مثال واقعي يوضح الفكرة' : 'Real-World Example', icon: 'star', color: 'orange' }
        ]
      };
  }
}

export const EshrahlyStudioPage: React.FC<EshrahlyStudioPageProps> = ({
  books,
  currentUser,
  onRefreshBooks
}) => {
  const { t, language, dir } = useLanguage();
  const [activeTab, setActiveTab] = useState<'builder' | 'reels' | 'library'>('builder');

  // General video settings (default voice adapts to active UI language)
  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [teacherName, setTeacherName] = useState(
    currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || ''
  );
  const [theme, setTheme] = useState('paper');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [voice, setVoice] = useState(() => {
    const match = VOICE_OPTIONS.find((v) => v.lang === language);
    return match ? match.id : 'ar-XA-Chirp3-HD-Fenrir';
  });
  const [musicStyle, setMusicStyle] = useState('warm');
  const [ambientIntensity, setAmbientIntensity] = useState('normal');

  useEffect(() => {
    const match = VOICE_OPTIONS.find((v) => v.lang === language);
    if (match) setVoice(match.id);
    setScenes((prev) => {
      if (prev.length === 1 && !title.trim() && !subjectName.trim()) {
        return [createTemplateScene(prev[0].layoutType || 'doodle_story', 1, language)];
      }
      return prev;
    });
  }, [language]);

  // Scenes & figures (localized to active UI language)
  const [scenes, setScenes] = useState<EshrahlyScene[]>(() => [createTemplateScene('doodle_story', 1, language)]);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [figures, setFigures] = useState<CustomFigure[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');

  // Generation state (uses the same Explainroo progress endpoint!)
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStep, setProgressStep] = useState('');
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [latestVideoUrl, setLatestVideoUrl] = useState<string | null>(null);

  // Library state with SWR cache + filters + lazy video activation
  const [libraryVideos, setLibraryVideos] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem(ESHRAHLY_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryLangFilter, setLibraryLangFilter] = useState<'all' | AppLanguage>('all');
  const [libraryRatioFilter, setLibraryRatioFilter] = useState<'all' | '16:9' | '9:16'>('all');
  const [libraryPage, setLibraryPage] = useState(1);
  const [activePreviewIds, setActivePreviewIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachState, setAttachState] = useState<Record<string, { bookId: string; chapterId: string; saving?: boolean; done?: boolean }>>({});
  const [chaptersByBookId, setChaptersByBookId] = useState<Record<string, any[]>>({});
  const [loadingChaptersFor, setLoadingChaptersFor] = useState<string | null>(null);

  const activeScene = scenes[selectedSceneIdx] || scenes[0];

  const languageScopedBooks = useMemo(
    () => filterBooksByUiLanguage(books, language),
    [books, language]
  );

  useEffect(() => {
    setLibraryLangFilter('all');
    setLibraryPage(1);
  }, [language]);

  const filteredLibraryVideos = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return libraryVideos.filter((v) => {
      const vLang = resolveVideoLang(v);
      if (language !== 'ar') {
        if (vLang !== language) return false;
      } else if (libraryLangFilter !== 'all' && vLang !== libraryLangFilter) {
        return false;
      }
      if (libraryRatioFilter !== 'all' && (v.aspectRatio || '16:9') !== libraryRatioFilter) {
        return false;
      }
      if (q) {
        const hay = `${v.title || ''} ${v.subjectName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [libraryVideos, language, libraryLangFilter, libraryRatioFilter, librarySearch]);

  const VIDEOS_PER_PAGE = 8;
  const totalLibraryPages = Math.max(1, Math.ceil(filteredLibraryVideos.length / VIDEOS_PER_PAGE));
  const paginatedLibraryVideos = useMemo(() => {
    const safePage = Math.min(libraryPage, totalLibraryPages);
    const start = (safePage - 1) * VIDEOS_PER_PAGE;
    return filteredLibraryVideos.slice(start, start + VIDEOS_PER_PAGE);
  }, [filteredLibraryVideos, libraryPage, totalLibraryPages]);

  const fetchLibrary = async () => {
    if (libraryVideos.length === 0) setLoadingLibrary(true);
    try {
      const email = currentUser?.email ? `?email=${encodeURIComponent(currentUser.email)}` : '';
      const res = await fetch(`/api/eshrahly/videos${email}`);
      if (res.ok) {
        const data = await res.json();
        const list = data.videos || [];
        setLibraryVideos(list);
        try {
          localStorage.setItem(ESHRAHLY_CACHE_KEY, JSON.stringify(list));
        } catch {}
      }
    } catch { }
    setLoadingLibrary(false);
  };

  useEffect(() => {
    fetchLibrary();
  }, [currentUser?.email]);

  // Poll Explainroo progress when generating
  useEffect(() => {
    if (!activeJobId || !isGenerating) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/osera-ai/chapter-status/${activeJobId}`);
        if (!res.ok) return;
        const data = await res.json();
        setProgressPct(data.progress || 0);
        setProgressStep(data.step || 'جاري المعالجة...');
        if (data.status === 'ready' && data.videoUrl) {
          setIsGenerating(false);
          setLatestVideoUrl(data.videoUrl);
          setActiveJobId(null);
          fetchLibrary();
        } else if (data.status === 'error') {
          setIsGenerating(false);
          setGenerationError(data.error || 'حدث خطأ أثناء توليد الفيديو.');
          setActiveJobId(null);
        }
      } catch { }
    }, 2500);
    return () => clearInterval(timer);
  }, [activeJobId, isGenerating]);

  const updateActiveScene = (patch: Partial<EshrahlyScene>) => {
    setScenes((prev) =>
      prev.map((sc, i) => (i === selectedSceneIdx ? { ...sc, ...patch } : sc))
    );
  };

  const handleAddSceneFromTemplate = (tpl: string) => {
    const next = createTemplateScene(tpl, scenes.length + 1, language);
    setScenes((prev) => [...prev, next]);
    setSelectedSceneIdx(scenes.length);
  };

  const handleMoveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const copy = [...scenes];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setScenes(copy);
    setSelectedSceneIdx(target);
  };

  const handleDeleteScene = (idx: number) => {
    if (scenes.length <= 1) return;
    const copy = scenes.filter((_, i) => i !== idx);
    setScenes(copy);
    setSelectedSceneIdx(Math.max(0, idx - 1));
  };

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      if (!rawDataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        const finalUrl = ctx ? (ctx.drawImage(img, 0, 0, w, h), canvas.toDataURL('image/jpeg', 0.88)) : rawDataUrl;
        setFigures((prev) => {
          const nextIdx = prev.length;
          updateActiveScene({ figureIndex: nextIdx, layoutType: 'booklet_crop_focus' });
          return [...prev, { dataUrl: finalUrl, caption: file.name.replace(/\.[^/.]+$/, '') }];
        });
      };
      img.onerror = () => {
        setFigures((prev) => {
          const nextIdx = prev.length;
          updateActiveScene({ figureIndex: nextIdx, layoutType: 'booklet_crop_focus' });
          return [...prev, { dataUrl: rawDataUrl, caption: file.name.replace(/\.[^/.]+$/, '') }];
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAddImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    const cleanUrl = imageUrlInput.trim();
    setFigures((prev) => {
      const nextIdx = prev.length;
      updateActiveScene({ figureIndex: nextIdx, layoutType: 'booklet_crop_focus' });
      return [...prev, { url: cleanUrl, caption: `صورة توضيحية ${nextIdx + 1}` }];
    });
    setImageUrlInput('');
  };

  const handleGenerateVideo = async () => {
    if (!title.trim()) {
      setGenerationError('يرجى كتابة عنوان الفيديو أولاً.');
      return;
    }
    setGenerationError(null);
    setLatestVideoUrl(null);
    setIsGenerating(true);
    setProgressPct(5);
    setProgressStep('إرسال المشاهد إلى محرك Osera AI...');

    try {
      const res = await fetch('/api/eshrahly/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          subjectName: subjectName.trim() || 'درس تعليمي مخصص',
          teacherName: teacherName.trim(),
          teacherEmail: currentUser?.email || '',
          aspectRatio,
          voice,
          theme,
          musicStyle,
          ambientIntensity,
          scenes,
          figures
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'تعذر بدء توليد الفيديو');
      }
      setActiveJobId(data.chapterId);
    } catch (err: any) {
      setIsGenerating(false);
      setGenerationError(err?.message || 'حدث خطأ أثناء الاتصال بالخادم');
    }
  };

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch { }
  };

  const handleSelectBookForAttach = async (videoId: string, bookId: string) => {
    setAttachState((p) => ({
      ...p,
      [videoId]: { bookId, chapterId: '' }
    }));
    if (!bookId) return;
    const existing = books.find((b) => b.id === bookId);
    if (Array.isArray(existing?.chapters) && existing.chapters.length > 0) {
      setChaptersByBookId((prev) => ({ ...prev, [bookId]: existing.chapters! }));
      return;
    }
    if (chaptersByBookId[bookId]?.length) return;
    setLoadingChaptersFor(bookId);
    try {
      const res = await fetch(`/api/ebooks/${bookId}`);
      if (res.ok) {
        const fullBook = await res.json();
        setChaptersByBookId((prev) => ({
          ...prev,
          [bookId]: Array.isArray(fullBook?.chapters) ? fullBook.chapters : []
        }));
      }
    } catch { }
    setLoadingChaptersFor(null);
  };

  const handleAttachToChapter = async (videoId: string) => {
    const sel = attachState[videoId];
    if (!sel?.bookId || !sel?.chapterId) return;
    setAttachState((p) => ({ ...p, [videoId]: { ...sel, saving: true, done: false } }));
    try {
      const res = await fetch('/api/eshrahly/attach-to-chapter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, bookId: sel.bookId, chapterId: sel.chapterId })
      });
      if (res.ok) {
        setAttachState((p) => ({ ...p, [videoId]: { ...sel, saving: false, done: true } }));
        if (onRefreshBooks) onRefreshBooks();
      } else {
        setAttachState((p) => ({ ...p, [videoId]: { ...sel, saving: false } }));
      }
    } catch {
      setAttachState((p) => ({ ...p, [videoId]: { ...sel, saving: false } }));
    }
  };

  const handleDeleteLibraryVideo = async (id: string) => {
    await fetch(`/api/eshrahly/videos/${id}`, { method: 'DELETE' });
    setLibraryVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const currentLayoutMeta = LAYOUT_OPTIONS.find((l) => l.id === activeScene?.layoutType) || LAYOUT_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#FAF5FF] text-[#1E1B4B] py-6 sm:py-8 px-3 sm:px-6 lg:px-8 text-start" dir={dir}>
      <div className="max-w-7xl mx-auto space-y-6">

        {/* HEADER BANNER */}
        <div className="bg-white border border-[#DDD6FE] rounded-3xl p-5 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF5FF] border border-[#DDD6FE] text-[#7C3AED] text-xs font-black">
              <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('eshrahly_page.badge')}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-[#1E1B4B]">
              {t('eshrahly_page.hero_title')}
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] max-w-2xl font-medium leading-relaxed">
              {t('eshrahly_page.hero_desc')}
            </p>
          </div>

          {/* MODE SWITCHER */}
          <div className="inline-flex flex-wrap p-1.5 bg-[#FAF5FF] border border-[#DDD6FE] rounded-2xl shrink-0 self-start lg:self-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('builder')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'builder'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E1B4B]'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('eshrahly_page.tab_builder')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reels')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'reels'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E1B4B]'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{language === 'ar' ? 'استوديو الريلز (160+ ستايل)' : 'AI Reels Studio'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('library'); fetchLibrary(); }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeTab === 'library'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E1B4B]'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('eshrahly_page.tab_library')} ({filteredLibraryVideos.length})</span>
            </button>
          </div>
        </div>

        {activeTab === 'reels' ? (
          <LumReelsBookPanel
            bookId="eshrahly_studio"
            bookTitle={language === 'ar' ? 'استوديو اشرحلي للمعلمين' : 'Eshrahly Teacher Studio'}
            chapterId={`eshrahly_reel_${Date.now()}`}
            chapterTitle={title || subjectName || (language === 'ar' ? 'فيديو ريل تعليمي مخصص' : 'Custom Educational Reel')}
            chapterContent={scenes.map((s) => `${s.heading}\n${s.narration}`).filter((x) => x.trim()).join('\n\n') || (language === 'ar' ? 'اكتب هنا السكربت أو فكرة الدرس الذي تريد تحويله إلى فيديو ريل تعليمي احترافي.' : 'Write your custom script or lesson idea here to turn it into an engaging 9:16 educational Reel.')}
            language={language}
            dir={dir}
          />
        ) : activeTab === 'builder' ? (
          <div className="space-y-6">
            {/* STEP 1: GENERAL VIDEO CHOICES */}
            <div className="bg-white border border-[#DDD6FE] rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2 border-b border-[#DDD6FE] pb-3">
                <span className="w-7 h-7 rounded-xl bg-[#7C3AED] text-white font-black text-xs flex items-center justify-center">1</span>
                <h2 className="text-base font-black text-[#1E1B4B]">{t('eshrahly_page.sec1_title')}</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.video_title_label')}</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t('eshrahly_page.video_title_ph')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.subject_label')}</label>
                  <input
                    type="text"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder={t('eshrahly_page.subject_ph')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.teacher_label')}</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder={t('eshrahly_page.teacher_ph')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              {/* Visual Selectors Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                {/* Theme Selector */}
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B]">
                    <Palette className="w-4 h-4 text-[#7C3AED]" />
                    <span>{t('eshrahly_page.theme_label')}</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THEME_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={`p-2.5 rounded-2xl border-2 text-start transition cursor-pointer ${opt.swatch} ${
                          theme === opt.id ? 'ring-2 ring-[#7C3AED] ring-offset-1' : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="text-xs font-black">{t(`eshrahly_page.themes.${opt.id}.label`, opt.label)}</div>
                        <div className="text-[10px] opacity-75">{t(`eshrahly_page.themes.${opt.id}.desc`, opt.desc)}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect Ratio, Voice, Music, Motion */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Monitor className="w-3.5 h-3.5 text-[#0891B2]" />
                      <span>{t('eshrahly_page.aspect_label')}</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAspectRatio('16:9')}
                        className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          aspectRatio === '16:9' ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-[#FAF5FF] border-[#DDD6FE]'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('eshrahly_page.aspect_16_9')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAspectRatio('9:16')}
                        className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          aspectRatio === '9:16' ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-[#FAF5FF] border-[#DDD6FE]'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('eshrahly_page.aspect_9_16')}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>{t('eshrahly_page.voice_label')}</span>
                    </label>
                    <select
                      value={voice}
                      onChange={(e) => setVoice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Music className="w-3.5 h-3.5 text-[#0891B2]" />
                      <span>{t('eshrahly_page.music_label')}</span>
                    </label>
                    <select
                      value={musicStyle}
                      onChange={(e) => setMusicStyle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                    >
                      {MUSIC_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>{t(`eshrahly_page.music.${m.id}`, m.label)}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Hand className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>{t('eshrahly_page.motion_label')}</span>
                    </label>
                    <select
                      value={ambientIntensity}
                      onChange={(e) => setAmbientIntensity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                    >
                      {MOTION_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>{t(`eshrahly_page.motion.${m.id}`, m.label)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 2: GUIDED SCENE BUILDER */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* RIGHT: SCENES LIST + QUICK TEMPLATES */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-white border border-[#DDD6FE] rounded-3xl p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-[#0891B2] text-white font-black text-xs flex items-center justify-center">2</span>
                      <h3 className="text-sm font-black text-[#1E1B4B]">{t('eshrahly_page.sec2_title')} ({scenes.length})</h3>
                    </div>
                  </div>

                  {/* Scene List */}
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {scenes.map((sc, idx) => (
                      <div
                        key={sc.id}
                        onClick={() => setSelectedSceneIdx(idx)}
                        className={`p-3 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                          idx === selectedSceneIdx
                            ? 'bg-[#FAF5FF] border-[#7C3AED] ring-1 ring-[#7C3AED]/30'
                            : 'bg-slate-50 border-slate-200 hover:border-[#DDD6FE]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#1E1B4B] truncate">
                            {idx + 1}. {sc.heading || t('eshrahly_page.untitled_scene')}
                          </div>
                          <div className="text-[10px] text-[#475569] font-bold">
                            {t(`eshrahly_page.layouts.${sc.layoutType}`, LAYOUT_OPTIONS.find((l) => l.id === sc.layoutType)?.label || sc.layoutType)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => handleMoveScene(idx, -1)} className="p-1 hover:bg-white rounded-lg text-slate-500 cursor-pointer" title={t('eshrahly_page.move_up')}>
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleMoveScene(idx, 1)} className="p-1 hover:bg-white rounded-lg text-slate-500 cursor-pointer" title={t('eshrahly_page.move_down')}>
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {scenes.length > 1 && (
                            <button type="button" onClick={() => handleDeleteScene(idx)} className="p-1 hover:bg-rose-50 rounded-lg text-rose-500 cursor-pointer" title={t('eshrahly_page.delete_scene')}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 1-Click Guided Templates */}
                  <div className="pt-3 border-t border-[#DDD6FE] space-y-2.5">
                    <div className="text-xs font-black text-[#7C3AED] flex items-center gap-1.5">
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>{t('eshrahly_page.add_from_templates')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'doodle_story', icon: Lightbulb },
                        { id: 'causal_flow', icon: Layers },
                        { id: 'spatial_hub', icon: Compass },
                        { id: 'numeric_hero', icon: Calculator },
                        { id: 'split_comparison', icon: GitCompare },
                        { id: 'golden_alert', icon: AlertTriangle },
                        { id: 'question_solution', icon: HelpCircle },
                        { id: 'booklet_crop_focus', icon: ImageIcon }
                      ].map((tpl) => {
                        const IconComp = tpl.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleAddSceneFromTemplate(tpl.id)}
                            title={t(`eshrahly_page.layouts.${tpl.id}`, tpl.id)}
                            className="p-2 rounded-xl bg-[#FAF5FF] hover:bg-[#ECEEF9] border border-[#DDD6FE] text-[#1E1B4B] text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <IconComp className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                            <span className="truncate">{t(`eshrahly_page.layouts.${tpl.id}`, tpl.id)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* LEFT: ACTIVE SCENE GUIDED EDITOR */}
              {activeScene && (
                <div className="lg:col-span-8 bg-white border border-[#DDD6FE] rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDD6FE] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white font-black text-xs flex items-center justify-center">
                        3
                      </span>
                      <h3 className="text-base font-black text-[#1E1B4B]">
                        {t('eshrahly_page.scene_editor_title')} (#{selectedSceneIdx + 1})
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold text-[#0891B2] bg-[#FAF5FF] border border-[#DDD6FE] px-3 py-1 rounded-full">
                      {t(`eshrahly_page.layouts.${currentLayoutMeta.id}`, currentLayoutMeta.label)}
                    </span>
                  </div>

                  {/* Scene Heading + Layout */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.scene_heading_label')}</label>
                      <input
                        type="text"
                        value={activeScene.heading}
                        onChange={(e) => updateActiveScene({ heading: e.target.value })}
                        placeholder={t('eshrahly_page.scene_heading_label')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.scene_layout_label')}</label>
                      <select
                        value={activeScene.layoutType}
                        onChange={(e) => updateActiveScene({ layoutType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED] cursor-pointer"
                      >
                        {LAYOUT_OPTIONS.map((l) => (
                          <option key={l.id} value={l.id}>{t(`eshrahly_page.layouts.${l.id}`, l.label)}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Hand Pose + Doodle Icon + Arrow Label */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1">
                        <Hand className="w-3.5 h-3.5 text-[#7C3AED]" />
                        <span>{t('eshrahly_page.pose_label')}</span>
                      </label>
                      <select
                        value={activeScene.stickmanPose}
                        onChange={(e) => updateActiveScene({ stickmanPose: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold cursor-pointer"
                      >
                        {POSE_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>{t(`eshrahly_page.poses.${p.id}`, p.label)}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1">
                        <Shapes className="w-3.5 h-3.5 text-[#0891B2]" />
                        <span>{t('eshrahly_page.doodle_label')}</span>
                      </label>
                      <select
                        value={activeScene.doodleId}
                        onChange={(e) => updateActiveScene({ doodleId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold cursor-pointer"
                      >
                        {DOODLE_OPTIONS.map((d) => (
                          <option key={d.id} value={d.id}>{t(`eshrahly_page.doodles.${d.id}`, d.label)}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">{t('eshrahly_page.arrow_label')}</label>
                      <div className="flex gap-1.5">
                        <select
                          value={(() => {
                            const localizedArrows = ARROW_PRESETS.map((a, i) => t(`eshrahly_page.arrows.${i}`, a));
                            const allKnown = [...ARROW_PRESETS, ...localizedArrows];
                            return allKnown.includes(activeScene.arrowLabel) ? activeScene.arrowLabel : '__custom';
                          })()}
                          onChange={(e) => {
                            if (e.target.value !== '__custom') updateActiveScene({ arrowLabel: e.target.value });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold cursor-pointer"
                        >
                          {ARROW_PRESETS.map((a, i) => {
                            const label = t(`eshrahly_page.arrows.${i}`, a);
                            return (
                              <option key={a} value={label}>{label}</option>
                            );
                          })}
                          <option value="__custom">{t('eshrahly_page.custom_arrow')}</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Conditional Guided Fields for Numeric Hero */}
                  {activeScene.layoutType === 'numeric_hero' && (
                    <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE]">
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">{t('eshrahly_page.hero_number_label')}</label>
                        <input
                          type="text"
                          value={activeScene.heroNumber || ''}
                          onChange={(e) => updateActiveScene({ heroNumber: e.target.value })}
                          placeholder="95% / 3.14"
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-black"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">{t('eshrahly_page.hero_unit_label')}</label>
                        <input
                          type="text"
                          value={activeScene.heroUnit || ''}
                          onChange={(e) => updateActiveScene({ heroUnit: e.target.value })}
                          placeholder={t('eshrahly_page.hero_unit_label')}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                        />
                      </div>
                    </div>
                  )}

                  {/* Conditional Guided Fields for Question Solution */}
                  {activeScene.layoutType === 'question_solution' && (
                    <div className="p-4 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE] space-y-3">
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">{t('eshrahly_page.question_label')}</label>
                        <input
                          type="text"
                          value={activeScene.questionText || ''}
                          onChange={(e) => updateActiveScene({ questionText: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(activeScene.options || ['', '', '', '']).map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct_${activeScene.id}`}
                              checked={(activeScene.correctOptionIndex ?? 0) === oIdx}
                              onChange={() => updateActiveScene({ correctOptionIndex: oIdx })}
                              title={t('eshrahly_page.mark_correct')}
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const next = [...(activeScene.options || ['', '', '', ''])];
                                next[oIdx] = e.target.value;
                                updateActiveScene({ options: next });
                              }}
                              placeholder={t('eshrahly_page.option_ph', 'Option {num}', { num: oIdx + 1 })}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Boxes / Cards Editor */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-[#1E1B4B]">{t('eshrahly_page.boxes_title')} ({activeScene.boxes.length}/4)</label>
                      {activeScene.boxes.length < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveScene({
                              boxes: [...activeScene.boxes, { label: t('eshrahly_page.new_point'), icon: 'check', color: 'teal' }]
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FAF5FF] hover:bg-[#ECEEF9] border border-[#DDD6FE] text-[#7C3AED] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('eshrahly_page.add_box').replace(/^\+\s*/, '')}</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {activeScene.boxes.map((box, bIdx) => {
                        const colorCls = BOX_COLORS.find((c) => c.id === box.color)?.cls || 'bg-teal-500';
                        return (
                          <div key={bIdx} className="p-2.5 rounded-2xl bg-[#FAF5FF]/70 border border-[#DDD6FE] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-6 flex items-center gap-2">
                              <span className={`w-3 h-3 rounded-full shrink-0 ${colorCls}`} aria-hidden="true" />
                              <input
                                type="text"
                                value={box.label}
                                onChange={(e) => {
                                  const next = activeScene.boxes.map((b, i) => (i === bIdx ? { ...b, label: e.target.value } : b));
                                  updateActiveScene({ boxes: next });
                                }}
                                placeholder={t('eshrahly_page.box_placeholder', 'Point {num} text...', { num: bIdx + 1 })}
                                className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <select
                                value={box.color}
                                onChange={(e) => {
                                  const next = activeScene.boxes.map((b, i) => (i === bIdx ? { ...b, color: e.target.value } : b));
                                  updateActiveScene({ boxes: next });
                                }}
                                className="w-full px-2.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold cursor-pointer"
                              >
                                {BOX_COLORS.map((c) => (
                                  <option key={c.id} value={c.id}>{t(`eshrahly_page.colors.${c.id}`, c.label)}</option>
                                ))}
                              </select>
                            </div>
                            <div className="sm:col-span-2">
                              <select
                                value={box.icon}
                                onChange={(e) => {
                                  const next = activeScene.boxes.map((b, i) => (i === bIdx ? { ...b, icon: e.target.value } : b));
                                  updateActiveScene({ boxes: next });
                                }}
                                className="w-full px-2.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold cursor-pointer"
                              >
                                {BOX_ICONS.map((ic) => (
                                  <option key={ic.id} value={ic.id}>{t(`eshrahly_page.box_icons.${ic.id}`, ic.label)}</option>
                                ))}
                              </select>
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              {activeScene.boxes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => updateActiveScene({ boxes: activeScene.boxes.filter((_, i) => i !== bIdx) })}
                                  className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                                  title={t('eshrahly_page.delete_scene')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Image Upload / Selection for Scene */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B]">
                        <ImageIcon className="w-4 h-4 text-[#0891B2]" />
                        <span>{t('eshrahly_page.attach_img_label')}</span>
                      </label>
                      <label className="px-3 py-1.5 rounded-xl bg-white border border-[#DDD6FE] text-[#7C3AED] text-[11px] font-black cursor-pointer hover:bg-[#FAF5FF]">
                        <span>{t('eshrahly_page.upload_img_btn')}</span>
                        <input type="file" accept="image/*" onChange={handleUploadImageFile} className="hidden" />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder={t('eshrahly_page.img_url_ph')}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        className="px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-black cursor-pointer"
                      >
                        {t('eshrahly_page.add_img_btn')}
                      </button>
                    </div>
                    {figures.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                        {figures.map((fig, fIdx) => {
                          const isLinked = activeScene.figureIndex === fIdx;
                          return (
                            <div
                              key={fIdx}
                              onClick={() => updateActiveScene({ figureIndex: isLinked ? undefined : fIdx })}
                              className={`p-2 rounded-2xl border cursor-pointer transition flex items-center gap-2 ${
                                isLinked
                                  ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-sm'
                                  : 'bg-white text-[#1E1B4B] border-[#DDD6FE] hover:border-[#7C3AED]'
                              }`}
                            >
                              <img
                                src={fig.dataUrl || fig.url}
                                alt={fig.caption}
                                className="w-11 h-11 rounded-xl object-cover shrink-0 bg-slate-100 border border-black/10"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-black truncate">{fig.caption || `#${fIdx + 1}`}</div>
                                <div className={`text-[10px] font-bold ${isLinked ? 'text-cyan-200' : 'text-[#0891B2]'}`}>
                                  {isLinked ? t('eshrahly_page.img_linked') : t('eshrahly_page.img_link_tap')}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Narration Script */}
                  <div>
                    <label className="block text-xs font-black text-[#1E1B4B] mb-1">
                      {t('eshrahly_page.narration_label')}
                    </label>
                    <textarea
                      rows={3}
                      value={activeScene.narration}
                      onChange={(e) => updateActiveScene({ narration: e.target.value })}
                      placeholder={t('eshrahly_page.narration_ph')}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-medium leading-relaxed focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* STEP 3: GENERATE BUTTON + PROGRESS + LATEST RESULT */}
            <div className="bg-white border border-[#DDD6FE] rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-black text-[#1E1B4B]">{t('eshrahly_page.generate_footer_title')}</h3>
                  <p className="text-xs text-[#475569]">
                    {t('eshrahly_page.generate_footer_desc')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateVideo}
                  className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 disabled:opacity-60 text-white font-black text-sm shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-white" />}
                  <span>{isGenerating ? t('eshrahly_page.generating_btn') : t('eshrahly_page.generate_btn')}</span>
                </button>
              </div>

              {isGenerating && (
                <div className="p-4 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE] space-y-2">
                  <div className="flex items-center justify-between text-xs font-black text-[#7C3AED]">
                    <span>{progressStep}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#DDD6FE] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#7C3AED] to-[#0891B2] transition-all duration-500"
                      style={{ width: `${Math.max(8, progressPct)}%` }}
                    />
                  </div>
                </div>
              )}

              {generationError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {generationError}
                </div>
              )}

              {latestVideoUrl && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{t('eshrahly_page.latest_video_title')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('latest', latestVideoUrl)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === 'latest' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'latest' ? t('eshrahly_page.copied') : t('eshrahly_page.copy_link')}</span>
                    </button>
                  </div>
                  <video src={latestVideoUrl} controls className="w-full max-h-96 rounded-2xl bg-black" />
                </div>
              )}
            </div>
          </div>
        ) : (
          /* TEACHER VIDEO LIBRARY TAB (With Search, Language Filter, Lazy Video & Pagination) */
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DDD6FE] pb-3.5">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-[#7C3AED] shrink-0" aria-hidden="true" />
                <h2 className="text-lg font-black text-[#1E1B4B]">{t('eshrahly_page.library_title')}</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#FAF5FF] border border-[#DDD6FE] text-[11px] font-black text-[#7C3AED]">
                  {filteredLibraryVideos.length}
                </span>
              </div>
              <button
                type="button"
                onClick={fetchLibrary}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FAF5FF] hover:bg-purple-100/70 border border-[#DDD6FE] text-xs font-bold text-[#7C3AED] cursor-pointer self-start sm:self-auto"
              >
                {t('eshrahly_page.refresh_btn')}
              </button>
            </div>

            {/* Search + Language + Aspect Ratio Filter Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#0891B2] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" aria-hidden="true" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => {
                    setLibrarySearch(e.target.value);
                    setLibraryPage(1);
                  }}
                  placeholder={t('eshrahly_page.search_ph')}
                  className="w-full min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(['all', '16:9', '9:16'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => {
                      setLibraryRatioFilter(ratio);
                      setLibraryPage(1);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                      libraryRatioFilter === ratio
                        ? 'bg-[#1E1B4B] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {ratio === 'all' ? t('eshrahly_page.all_ratios') : ratio}
                  </button>
                ))}
              </div>
            </div>

            {language === 'ar' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setLibraryLangFilter('all');
                    setLibraryPage(1);
                  }}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition ${
                    libraryLangFilter === 'all'
                      ? 'bg-[#0891B2] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('store.drawer_all_languages', 'كل اللغات')}</span>
                </button>
                {SUPPORTED_LANGUAGES.map((langInfo) => {
                  const isSelected = libraryLangFilter === langInfo.code;
                  return (
                    <button
                      key={langInfo.code}
                      type="button"
                      onClick={() => {
                        setLibraryLangFilter(isSelected ? 'all' : langInfo.code);
                        setLibraryPage(1);
                      }}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition ${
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

            {loadingLibrary && libraryVideos.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="p-4 rounded-3xl bg-slate-100/80 border border-slate-200 space-y-3 animate-pulse">
                    <div className="h-5 w-2/3 bg-slate-200 rounded-md" />
                    <div className="h-48 bg-slate-200 rounded-2xl" />
                    <div className="h-10 bg-slate-200 rounded-xl" />
                  </div>
                ))}
              </div>
            ) : filteredLibraryVideos.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Film className="w-10 h-10 text-[#7C3AED]/40 mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-[#475569]">
                  {libraryVideos.length === 0 ? t('eshrahly_page.empty_library') : t('eshrahly_page.empty_filtered')}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {paginatedLibraryVideos.map((vid) => {
                    const vidUrl = vid.videoUrl || vid.url;
                    const vLang = resolveVideoLang(vid);
                    const isPreviewActive = !!activePreviewIds[vid.id];
                    const sel = attachState[vid.id] || { bookId: '', chapterId: '' };
                    const selectedBook = languageScopedBooks.find((b) => b.id === sel.bookId);
                    const availableChapters =
                      (selectedBook?.chapters && selectedBook.chapters.length > 0
                        ? selectedBook.chapters
                        : chaptersByBookId[sel.bookId]) || [];

                    return (
                      <div key={vid.id} className="p-4 rounded-3xl bg-[#FAF5FF]/60 border border-[#DDD6FE] space-y-3 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <FlagIcon code={vLang} className="w-4 h-3 shrink-0" />
                                <h3 className="text-sm font-black text-[#1E1B4B] truncate">{vid.title}</h3>
                              </div>
                              <p className="text-[11px] text-[#475569] font-bold mt-0.5 truncate">
                                {vid.subjectName ? `${vid.subjectName} • ` : ''}
                                {t('eshrahly_page.scenes_count', '{count} scenes', { count: vid.scenesCount || 1 })} • {vid.aspectRatio || '16:9'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteLibraryVideo(vid.id)}
                              className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl cursor-pointer shrink-0"
                              title={t('eshrahly_page.delete_video')}
                              aria-label={t('eshrahly_page.delete_video')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Lazy Click-to-Load Video Preview (prevents 27 simultaneous video downloads) */}
                          {vidUrl && (
                            isPreviewActive ? (
                              <video src={vidUrl} controls autoPlay preload="metadata" className="w-full h-52 rounded-2xl bg-black object-contain" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setActivePreviewIds((prev) => ({ ...prev, [vid.id]: true }))}
                                className="w-full h-52 rounded-2xl bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#0F172A] text-white flex flex-col items-center justify-center gap-2.5 group cursor-pointer border border-indigo-900/40 shadow-inner"
                              >
                                <div className="w-14 h-14 rounded-full bg-white/15 group-hover:bg-white/25 backdrop-blur-xs border border-white/25 flex items-center justify-center transition group-hover:scale-105">
                                  <Play className="w-6 h-6 fill-white text-white translate-x-0.5" />
                                </div>
                                <span className="text-xs font-extrabold text-cyan-200">{t('eshrahly_page.play_preview')}</span>
                              </button>
                            )
                          )}
                        </div>

                        <div className="space-y-2.5 pt-1">
                          {/* Clean Shareable Link Action */}
                          {vidUrl && (
                            <button
                              type="button"
                              onClick={() => handleCopyUrl(vid.id, vidUrl)}
                              className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-white hover:bg-[#FAF5FF] border border-[#DDD6FE] text-[#7C3AED] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                            >
                              {copiedId === vid.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                              <span>{copiedId === vid.id ? t('eshrahly_page.copied') : t('eshrahly_page.copy_link')}</span>
                            </button>
                          )}

                          {/* Attach Directly to a Lesson/Chapter */}
                          <div className="p-3 rounded-2xl bg-white border border-[#DDD6FE] space-y-2">
                            <div className="text-[11px] font-black text-[#1E1B4B] flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-[#0891B2] shrink-0" />
                              <span>{t('eshrahly_page.attach_title')}</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={sel.bookId}
                                onChange={(e) => handleSelectBookForAttach(vid.id, e.target.value)}
                                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DDD6FE] text-xs font-bold cursor-pointer"
                              >
                                <option value="">{t('eshrahly_page.select_book')}</option>
                                {languageScopedBooks.map((b) => (
                                  <option key={b.id} value={b.id}>{b.title}</option>
                                ))}
                              </select>

                              <select
                                value={sel.chapterId}
                                disabled={!sel.bookId || loadingChaptersFor === sel.bookId}
                                onChange={(e) =>
                                  setAttachState((p) => ({
                                    ...p,
                                    [vid.id]: { ...sel, chapterId: e.target.value }
                                  }))
                                }
                                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DDD6FE] text-xs font-bold disabled:opacity-50 cursor-pointer"
                              >
                                <option value="">
                                  {loadingChaptersFor === sel.bookId
                                    ? t('eshrahly_page.loading_chapters')
                                    : availableChapters.length === 0 && sel.bookId
                                      ? t('eshrahly_page.no_chapters')
                                      : t('eshrahly_page.select_chapter')}
                                </option>
                                {availableChapters.map((c: any) => (
                                  <option key={c.id} value={c.id}>{c.title}</option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              disabled={!sel.bookId || !sel.chapterId || sel.saving}
                              onClick={() => handleAttachToChapter(vid.id)}
                              className="w-full min-h-[38px] py-2 rounded-xl bg-[#0891B2] hover:opacity-95 disabled:opacity-50 text-white text-xs font-black cursor-pointer transition"
                            >
                              {sel.saving
                                ? t('eshrahly_page.attaching')
                                : sel.done
                                  ? t('eshrahly_page.attached_ok')
                                  : t('eshrahly_page.attach_btn')}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Library Pagination */}
                {totalLibraryPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs font-bold">
                    <span className="text-slate-600">
                      {t('eshrahly_page.pagination_info', 'Page {page} of {total}', {
                        page: libraryPage,
                        total: totalLibraryPages,
                      })}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={libraryPage <= 1}
                        onClick={() => setLibraryPage((p) => Math.max(1, p - 1))}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        {t('eshrahly_page.prev')}
                      </button>
                      <button
                        type="button"
                        disabled={libraryPage >= totalLibraryPages}
                        onClick={() => setLibraryPage((p) => Math.min(totalLibraryPages, p + 1))}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                      >
                        {t('eshrahly_page.next')}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
