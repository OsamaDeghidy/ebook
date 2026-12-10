import React, { useState, useEffect } from 'react';
import {
  Sparkles, Plus, Trash2, ArrowUp, ArrowDown, Copy, Check, Video,
  Play, Volume2, Music, Palette, Monitor, Smartphone, Layers, Image as ImageIcon,
  HelpCircle, AlertTriangle, GitCompare, Calculator, Compass, Lightbulb,
  BookOpen, Link2, CheckCircle2, Loader2, Film, Wand2, Hand, Shapes
} from 'lucide-react';
import { MarketplaceBook } from '../types';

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
  { id: 'ar-XA-Chirp3-HD-Fenrir', label: 'صوت معلم - Google Chirp3 HD (عميق وطبيعي)' },
  { id: 'ar-XA-Chirp3-HD-Aoede', label: 'صوت معلمة - Google Chirp3 HD (دافئ وطبيعي)' },
  { id: 'ar-XA-Chirp3-HD-Charon', label: 'صوت معلم - Google Chirp3 HD (هادئ وواضح)' },
  { id: 'ar-XA-Chirp3-HD-Kore', label: 'صوت معلمة - Google Chirp3 HD (واضح ومتزن)' },
  { id: 'ar-XA-Wavenet-B', label: 'صوت معلم - Wavenet' },
  { id: 'ar-XA-Wavenet-A', label: 'صوت معلمة - Wavenet' }
];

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

function createTemplateScene(templateType: string, index: number): EshrahlyScene {
  const id = `scene_${Date.now()}_${index}`;
  switch (templateType) {
    case 'causal_flow':
      return {
        id,
        heading: 'العلاقة بين السبب والنتيجة',
        layoutType: 'causal_flow',
        stickmanPose: 'pointing',
        doodleId: 'graph_up',
        arrowLabel: 'يؤدي إلى',
        narration: 'في هذا المشهد نوضح كيف يؤدي السبب الأول مباشرة إلى النتيجة النهائية بخطوات واضحة.',
        boxes: [
          { label: 'الخطوة الأولى / السبب', icon: 'layers', color: 'teal' },
          { label: 'النتيجة النهائية', icon: 'check', color: 'purple' }
        ]
      };
    case 'spatial_hub':
      return {
        id,
        heading: 'المفهوم المحوري وعناصره',
        layoutType: 'spatial_hub',
        stickmanPose: 'explaining',
        doodleId: 'brain_gear',
        arrowLabel: 'يتفرع إلى',
        narration: 'يتكون هذا المفهوم الأساسي من عدة عناصر مترابطة تدور حول فكرة واحدة رئيسية.',
        boxes: [
          { label: 'العنصر الأول', icon: 'star', color: 'blue' },
          { label: 'العنصر الثاني', icon: 'lightbulb', color: 'teal' },
          { label: 'العنصر الثالث', icon: 'check', color: 'orange' }
        ]
      };
    case 'numeric_hero':
      return {
        id,
        heading: 'النسبة أو الرقم الذهبي',
        layoutType: 'numeric_hero',
        stickmanPose: 'eureka',
        doodleId: 'triangle_math',
        arrowLabel: 'ينتج عنه',
        heroNumber: '95%',
        heroUnit: 'نسبة التحصيل',
        narration: 'ركز جيداً على هذا الرقم المهم لأنه مفتاح حل معظم المسائل في هذا الدرس.',
        boxes: [
          { label: 'القاعدة الرقمية الأساسية', icon: 'star', color: 'purple' }
        ]
      };
    case 'split_comparison':
      return {
        id,
        heading: 'مقارنة شاملة بين المفهومين',
        layoutType: 'split_comparison',
        stickmanPose: 'thinking',
        doodleId: 'balance_scale',
        arrowLabel: 'بالمقارنة مع',
        narration: 'دعنا نقارن بوضوح بين المفهوم الأول والمفهوم الثاني لنعرف الفرق الجوهري بينهما.',
        boxes: [
          { label: 'النوع الأول: مميزاته وخصائصه', icon: 'check', color: 'teal' },
          { label: 'النوع الثاني: مميزاته وخصائصه', icon: 'compass', color: 'orange' }
        ]
      };
    case 'golden_alert':
      return {
        id,
        heading: 'احذر هذا الفخ في الامتحان',
        layoutType: 'golden_alert',
        stickmanPose: 'pointing',
        doodleId: 'key_concept',
        arrowLabel: 'احذر من',
        narration: 'انتبه جيداً لهذا الخطأ الشائع الذي يقع فيه كثير من الطلاب، وتذكر القاعدة الصحيحة دائماً.',
        boxes: [
          { label: 'الخطأ الشائع الذي يجب تجنبه', icon: 'alert-circle', color: 'rose' },
          { label: 'القاعدة الصحيحة المعتمدة', icon: 'check', color: 'emerald' }
        ]
      };
    case 'question_solution':
      return {
        id,
        heading: 'تدريب عملي تفاعلي',
        layoutType: 'question_solution',
        stickmanPose: 'celebrating',
        doodleId: 'key_concept',
        arrowLabel: 'الخطوة التالية',
        questionText: 'اكتب نص السؤال هنا ليظهر للطلاب على السبورة؟',
        options: ['الخيار الأول (أ)', 'الخيار الثاني (ب)', 'الخيار الثالث (ج)', 'الخيار الرابع (د)'],
        correctOptionIndex: 0,
        narration: 'اقرأ هذا السؤال جيداً، وبمراجعة القاعدة الأساسية نجد أن الإجابة الصحيحة هي الخيار الأول.',
        boxes: [{ label: 'مفتاح الإجابة الصحيحة', icon: 'check', color: 'emerald' }]
      };
    case 'booklet_crop_focus':
      return {
        id,
        heading: 'شرح تفصيلي على الصورة التوضيحية',
        layoutType: 'booklet_crop_focus',
        stickmanPose: 'pointing',
        doodleId: 'microscope_lab',
        arrowLabel: 'يشبه في الواقع',
        narration: 'انظر معي إلى هذا الشكل التوضيحي لنحدد أجزاءه الأساسية ونفهم وظيفة كل جزء.',
        boxes: [{ label: 'الملاحظة الأساسية على الصورة', icon: 'lightbulb', color: 'blue' }],
        figureIndex: 0
      };
    default:
      return {
        id,
        heading: 'مقدمة ومفهوم الدرس الأساسي',
        layoutType: 'doodle_story',
        stickmanPose: 'explaining',
        doodleId: 'circuit_bulb',
        arrowLabel: 'يشبه في الواقع',
        narration: 'أهلاً بكم أعزائي الطلاب، في هذا المشهد سنتعرف على الفكرة الأساسية للدرس بأسلوب مبسط وشيق.',
        boxes: [
          { label: 'الفكرة الرئيسية للدرس', icon: 'lightbulb', color: 'teal' },
          { label: 'مثال واقعي يوضح الفكرة', icon: 'star', color: 'orange' }
        ]
      };
  }
}

export const EshrahlyStudioPage: React.FC<EshrahlyStudioPageProps> = ({
  books,
  currentUser,
  onRefreshBooks
}) => {
  const [activeTab, setActiveTab] = useState<'builder' | 'library'>('builder');

  // General video settings (mostly selectable choices)
  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [teacherName, setTeacherName] = useState(
    currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || ''
  );
  const [theme, setTheme] = useState('paper');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [voice, setVoice] = useState('ar-XA-Chirp3-HD-Fenrir');
  const [musicStyle, setMusicStyle] = useState('warm');
  const [ambientIntensity, setAmbientIntensity] = useState('normal');

  // Scenes & figures
  const [scenes, setScenes] = useState<EshrahlyScene[]>([createTemplateScene('doodle_story', 1)]);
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

  // Library state
  const [libraryVideos, setLibraryVideos] = useState<any[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachState, setAttachState] = useState<Record<string, { bookId: string; chapterId: string; saving?: boolean; done?: boolean }>>({});
  const [chaptersByBookId, setChaptersByBookId] = useState<Record<string, any[]>>({});
  const [loadingChaptersFor, setLoadingChaptersFor] = useState<string | null>(null);

  const activeScene = scenes[selectedSceneIdx] || scenes[0];

  const fetchLibrary = async () => {
    setLoadingLibrary(true);
    try {
      const email = currentUser?.email ? `?email=${encodeURIComponent(currentUser.email)}` : '';
      const res = await fetch(`/api/eshrahly/videos${email}`);
      if (res.ok) {
        const data = await res.json();
        setLibraryVideos(data.videos || []);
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
    const next = createTemplateScene(tpl, scenes.length + 1);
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
    <div className="min-h-screen bg-[#FAF5FF] text-[#1E1B4B] py-8 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* HEADER BANNER */}
        <div className="bg-white border border-[#DDD6FE] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF5FF] border border-[#DDD6FE] text-[#7C3AED] text-xs font-black">
              <Wand2 className="w-3.5 h-3.5" />
              <span>استوديو اشرحلي — محرك Osera AI التفاعلي بقيادة المعلم</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1E1B4B]">
              صمّم فيديو الشرح بنفسك خطوة بخطوة
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] max-w-2xl font-medium">
              اختر تخطيط كل مشهد، حركة اليد، الأشكال، الأسهم، الصور، والسكربت الصوتي — ويقوم نفس محرك الفيديو المعتمد في المذكرات بإنتاجه وحفظه في مكتبتك برابط جاهز للمشاركة أو الإضافة لأي درس.
            </p>
          </div>

          {/* MODE SWITCHER */}
          <div className="inline-flex p-1.5 bg-[#FAF5FF] border border-[#DDD6FE] rounded-2xl shrink-0 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setActiveTab('builder')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'builder'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E1B4B]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>مصمم الفيديو</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('library'); fetchLibrary(); }}
              className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'library'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#0891B2] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#1E1B4B]'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>مكتبة فيديوهاتي ({libraryVideos.length})</span>
            </button>
          </div>
        </div>

        {activeTab === 'builder' ? (
          <div className="space-y-6">
            {/* STEP 1: GENERAL VIDEO CHOICES */}
            <div className="bg-white border border-[#DDD6FE] rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2 border-b border-[#DDD6FE] pb-3">
                <span className="w-7 h-7 rounded-xl bg-[#7C3AED] text-white font-black text-xs flex items-center justify-center">1</span>
                <h2 className="text-base font-black text-[#1E1B4B]">الإعدادات العامة للفيديو (اختر ما يناسبك)</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">عنوان الفيديو *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: شرح قانون أوم للدوائر الكهربائية"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">اسم المادة / المقرر</label>
                  <input
                    type="text"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="مثال: الفيزياء - الصف الثالث الثانوي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-[#1E1B4B] mb-1">اسم المعلم (يظهر أسفل الفيديو)</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="مثال: أ. محمد أحمد"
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
                    <span>مظهر السبورة (Theme)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THEME_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id)}
                        className={`p-2.5 rounded-2xl border-2 text-right transition cursor-pointer ${opt.swatch} ${
                          theme === opt.id ? 'ring-2 ring-[#7C3AED] ring-offset-1' : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="text-xs font-black">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect Ratio, Voice, Music, Motion */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Monitor className="w-3.5 h-3.5 text-[#0891B2]" />
                      <span>مقاس الفيديو</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAspectRatio('16:9')}
                        className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          aspectRatio === '16:9' ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-[#FAF5FF] border-[#DDD6FE]'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>16:9 عرضي</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAspectRatio('9:16')}
                        className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          aspectRatio === '9:16' ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-[#FAF5FF] border-[#DDD6FE]'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>9:16 ريلز</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>صوت الراوي</span>
                    </label>
                    <select
                      value={voice}
                      onChange={(e) => setVoice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Music className="w-3.5 h-3.5 text-[#0891B2]" />
                      <span>الموسيقى الخلفية</span>
                    </label>
                    <select
                      value={musicStyle}
                      onChange={(e) => setMusicStyle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                    >
                      {MUSIC_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1.5">
                      <Hand className="w-3.5 h-3.5 text-[#7C3AED]" />
                      <span>سرعة الحركة واليد</span>
                    </label>
                    <select
                      value={ambientIntensity}
                      onChange={(e) => setAmbientIntensity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF] text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                    >
                      {MOTION_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>{m.label}</option>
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
                      <h3 className="text-sm font-black text-[#1E1B4B]">مشاهد الفيديو ({scenes.length})</h3>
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
                            {idx + 1}. {sc.heading || 'مشهد بدون عنوان'}
                          </div>
                          <div className="text-[10px] text-[#475569] font-bold">
                            {LAYOUT_OPTIONS.find((l) => l.id === sc.layoutType)?.label || sc.layoutType}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => handleMoveScene(idx, -1)} className="p-1 hover:bg-white rounded-lg text-slate-500 cursor-pointer" title="أعلى">
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleMoveScene(idx, 1)} className="p-1 hover:bg-white rounded-lg text-slate-500 cursor-pointer" title="أسفل">
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {scenes.length > 1 && (
                            <button type="button" onClick={() => handleDeleteScene(idx)} className="p-1 hover:bg-rose-50 rounded-lg text-rose-500 cursor-pointer" title="حذف">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 1-Click Guided Templates */}
                  <div className="pt-3 border-t border-[#DDD6FE] space-y-2">
                    <div className="text-xs font-black text-[#7C3AED] flex items-center gap-1.5">
                      <Plus className="w-4 h-4" />
                      <span>أضف مشهداً جديداً من القوالب الجاهزة:</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'doodle_story', label: 'شرح مفهوم', icon: Lightbulb },
                        { id: 'causal_flow', label: 'خطوات ونتيجة', icon: Layers },
                        { id: 'spatial_hub', label: 'محور وتفرعات', icon: Compass },
                        { id: 'numeric_hero', label: 'رقم / قانون', icon: Calculator },
                        { id: 'split_comparison', label: 'مقارنة', icon: GitCompare },
                        { id: 'golden_alert', label: 'تنبيه خطأ شائع', icon: AlertTriangle },
                        { id: 'question_solution', label: 'سؤال وحل', icon: HelpCircle },
                        { id: 'booklet_crop_focus', label: 'شرح على صورة', icon: ImageIcon }
                      ].map((tpl) => {
                        const IconComp = tpl.icon;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleAddSceneFromTemplate(tpl.id)}
                            className="p-2 rounded-xl bg-[#FAF5FF] hover:bg-[#ECEEF9] border border-[#DDD6FE] text-[#1E1B4B] text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <IconComp className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                            <span className="truncate">{tpl.label}</span>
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
                        {selectedSceneIdx + 1}
                      </span>
                      <h3 className="text-base font-black text-[#1E1B4B]">تخصيص المشهد الحالي</h3>
                    </div>
                    <span className="text-[11px] font-bold text-[#0891B2] bg-[#FAF5FF] border border-[#DDD6FE] px-3 py-1 rounded-full">
                      {currentLayoutMeta.hint}
                    </span>
                  </div>

                  {/* Scene Heading + Layout */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">عنوان المشهد (يظهر أعلى السبورة)</label>
                      <input
                        type="text"
                        value={activeScene.heading}
                        onChange={(e) => updateActiveScene({ heading: e.target.value })}
                        placeholder="اكتب عنواناً مختصراً للمشهد..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">شكل وتخطيط المشهد (اختيار)</label>
                      <select
                        value={activeScene.layoutType}
                        onChange={(e) => updateActiveScene({ layoutType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold focus:outline-none focus:border-[#7C3AED]"
                      >
                        {LAYOUT_OPTIONS.map((l) => (
                          <option key={l.id} value={l.id}>{l.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Hand Pose + Doodle Icon + Arrow Label */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1">
                        <Hand className="w-3.5 h-3.5 text-[#7C3AED]" />
                        <span>حركة اليد / الشخصية</span>
                      </label>
                      <select
                        value={activeScene.stickmanPose}
                        onChange={(e) => updateActiveScene({ stickmanPose: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold"
                      >
                        {POSE_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B] mb-1">
                        <Shapes className="w-3.5 h-3.5 text-[#0891B2]" />
                        <span>الرسم / الشكل التوضيحي</span>
                      </label>
                      <select
                        value={activeScene.doodleId}
                        onChange={(e) => updateActiveScene({ doodleId: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold"
                      >
                        {DOODLE_OPTIONS.map((d) => (
                          <option key={d.id} value={d.id}>{d.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-black text-[#1E1B4B] mb-1">نص السهم الرابط بين المربعات</label>
                      <div className="flex gap-1.5">
                        <select
                          value={ARROW_PRESETS.includes(activeScene.arrowLabel) ? activeScene.arrowLabel : '__custom'}
                          onChange={(e) => {
                            if (e.target.value !== '__custom') updateActiveScene({ arrowLabel: e.target.value });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-[#FAF5FF]/50 text-xs font-bold"
                        >
                          {ARROW_PRESETS.map((a) => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                          <option value="__custom">نص مخصص...</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Conditional Guided Fields for Numeric Hero */}
                  {activeScene.layoutType === 'numeric_hero' && (
                    <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE]">
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">الرقم أو النسبة البارزة</label>
                        <input
                          type="text"
                          value={activeScene.heroNumber || ''}
                          onChange={(e) => updateActiveScene({ heroNumber: e.target.value })}
                          placeholder="مثال: 95% أو 3.14"
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-black"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">وصف / وحدة الرقم</label>
                        <input
                          type="text"
                          value={activeScene.heroUnit || ''}
                          onChange={(e) => updateActiveScene({ heroUnit: e.target.value })}
                          placeholder="مثال: نسبة النجاح"
                          className="w-full px-3 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                        />
                      </div>
                    </div>
                  )}

                  {/* Conditional Guided Fields for Question Solution */}
                  {activeScene.layoutType === 'question_solution' && (
                    <div className="p-4 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE] space-y-3">
                      <div>
                        <label className="block text-xs font-black text-[#7C3AED] mb-1">نص السؤال</label>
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
                              title="تحديد كإجابة صحيحة"
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const next = [...(activeScene.options || ['', '', '', ''])];
                                next[oIdx] = e.target.value;
                                updateActiveScene({ options: next });
                              }}
                              placeholder={`الخيار ${oIdx + 1}`}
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
                      <label className="text-xs font-black text-[#1E1B4B]">المربعات والنقاط التوضيحية داخل المشهد (حتى 4)</label>
                      {activeScene.boxes.length < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveScene({
                              boxes: [...activeScene.boxes, { label: 'نقطة توضيحية جديدة', icon: 'check', color: 'teal' }]
                            })
                          }
                          className="px-3 py-1 rounded-xl bg-[#FAF5FF] hover:bg-[#ECEEF9] border border-[#DDD6FE] text-[#7C3AED] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة مربع</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {activeScene.boxes.map((box, bIdx) => (
                        <div key={bIdx} className="p-3 rounded-2xl bg-[#FAF5FF]/70 border border-[#DDD6FE] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <div className="sm:col-span-6">
                            <input
                              type="text"
                              value={box.label}
                              onChange={(e) => {
                                const next = activeScene.boxes.map((b, i) => (i === bIdx ? { ...b, label: e.target.value } : b));
                                updateActiveScene({ boxes: next });
                              }}
                              placeholder={`نص المربع ${bIdx + 1}...`}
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
                              className="w-full px-2.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                            >
                              {BOX_COLORS.map((c) => (
                                <option key={c.id} value={c.id}>{c.label}</option>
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
                              className="w-full px-2.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-xs font-bold"
                            >
                              {BOX_ICONS.map((ic) => (
                                <option key={ic.id} value={ic.id}>{ic.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            {activeScene.boxes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => updateActiveScene({ boxes: activeScene.boxes.filter((_, i) => i !== bIdx) })}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Image Upload / Selection for Scene */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-black text-[#1E1B4B]">
                        <ImageIcon className="w-4 h-4 text-[#0891B2]" />
                        <span>إرفاق صورة أو مخطط داخل المشهد (اختياري)</span>
                      </label>
                      <label className="px-3 py-1.5 rounded-xl bg-white border border-[#DDD6FE] text-[#7C3AED] text-[11px] font-black cursor-pointer hover:bg-[#FAF5FF]">
                        <span>رفع صورة من جهازك</span>
                        <input type="file" accept="image/*" onChange={handleUploadImageFile} className="hidden" />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder="أو الصق رابط صورة مباشر (https://...)"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        className="px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-black cursor-pointer"
                      >
                        إضافة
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
                                <div className="text-[11px] font-black truncate">{fig.caption || `صورة ${fIdx + 1}`}</div>
                                <div className={`text-[10px] font-bold ${isLinked ? 'text-cyan-200' : 'text-[#0891B2]'}`}>
                                  {isLinked ? 'مربوطة بهذا المشهد ✓' : 'اضغط للربط بالمشهد'}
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
                      السكربت الصوتي (النص الذي سينطقه الراوي بالصوت البشري أثناء هذا المشهد)
                    </label>
                    <textarea
                      rows={3}
                      value={activeScene.narration}
                      onChange={(e) => updateActiveScene({ narration: e.target.value })}
                      placeholder="اكتب الشرح الذي تريده أن يُقرأ بصوت واضح ومسموع في هذا المشهد..."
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
                  <h3 className="text-base font-black text-[#1E1B4B]">توليد الفيديو عبر محرك Osera AI</h3>
                  <p className="text-xs text-[#475569]">
                    يتم توليد الصوت البشري والرسوم الحركية وحفظ الفيديو سحابياً مع رابط مباشر للمشاركة أو الإضافة لأي درس.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateVideo}
                  className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 disabled:opacity-60 text-white font-black text-sm shadow-lg shadow-violet-600/25 flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-white" />}
                  <span>{isGenerating ? 'جاري إنتاج الفيديو...' : 'إنتاج الفيديو الآن'}</span>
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
                      <span>تم إنتاج الفيديو بنجاح وحفظه في مكتبتك!</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyUrl('latest', latestVideoUrl)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === 'latest' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'latest' ? 'تم نسخ الرابط' : 'نسخ رابط الفيديو'}</span>
                    </button>
                  </div>
                  <video src={latestVideoUrl} controls className="w-full max-h-96 rounded-2xl bg-black" />
                </div>
              )}
            </div>
          </div>
        ) : (
          /* TEACHER VIDEO LIBRARY TAB */
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-[#DDD6FE] pb-3">
              <h2 className="text-lg font-black text-[#1E1B4B] flex items-center gap-2">
                <Video className="w-5 h-5 text-[#7C3AED]" />
                <span>مكتبة فيديوهات اشرحلي</span>
              </h2>
              <button
                type="button"
                onClick={fetchLibrary}
                className="px-3.5 py-1.5 rounded-xl bg-[#FAF5FF] border border-[#DDD6FE] text-xs font-bold text-[#7C3AED] cursor-pointer"
              >
                تحديث القائمة
              </button>
            </div>

            {loadingLibrary ? (
              <div className="py-12 text-center text-xs font-bold text-[#475569]">جاري تحميل مكتبة الفيديوهات...</div>
            ) : libraryVideos.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <Film className="w-10 h-10 text-[#7C3AED]/40 mx-auto" />
                <p className="text-sm font-bold text-[#475569]">لا توجد فيديوهات في مكتبتك بعد. ابدأ بتصميم أول فيديو من تبويب "مصمم الفيديو".</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {libraryVideos.map((vid) => {
                  const vidUrl = vid.videoUrl || vid.url;
                  const sel = attachState[vid.id] || { bookId: '', chapterId: '' };
                  const selectedBook = books.find((b) => b.id === sel.bookId);
                  const availableChapters =
                    (selectedBook?.chapters && selectedBook.chapters.length > 0
                      ? selectedBook.chapters
                      : chaptersByBookId[sel.bookId]) || [];

                  return (
                    <div key={vid.id} className="p-4 rounded-3xl bg-[#FAF5FF]/60 border border-[#DDD6FE] space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-black text-[#1E1B4B]">{vid.title}</h3>
                          <p className="text-[11px] text-[#475569] font-bold">
                            {vid.subjectName} • {vid.scenesCount || 1} مشاهد • {vid.aspectRatio || '16:9'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteLibraryVideo(vid.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-xl cursor-pointer"
                          title="حذف الفيديو"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {vidUrl && (
                        <video src={vidUrl} controls className="w-full h-52 rounded-2xl bg-black object-contain" />
                      )}

                      {/* Shareable Link */}
                      {vidUrl && (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#DDD6FE] text-[11px] font-mono text-[#475569] truncate">
                            {vidUrl}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(vid.id, vidUrl)}
                            className="px-3 py-1.5 rounded-xl bg-[#7C3AED] text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedId === vid.id ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                            <span>{copiedId === vid.id ? 'نُسخ' : 'نسخ الرابط'}</span>
                          </button>
                        </div>
                      )}

                      {/* Attach Directly to a Lesson/Chapter */}
                      <div className="p-3 rounded-2xl bg-white border border-[#DDD6FE] space-y-2">
                        <div className="text-[11px] font-black text-[#1E1B4B] flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-[#0891B2]" />
                          <span>إضافة هذا الفيديو مباشرة لدرس في مذكرة:</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={sel.bookId}
                            onChange={(e) => handleSelectBookForAttach(vid.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#DDD6FE] text-xs font-bold"
                          >
                            <option value="">اختر المذكرة...</option>
                            {books.map((b) => (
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
                            className="px-2.5 py-1.5 rounded-xl border border-[#DDD6FE] text-xs font-bold disabled:opacity-50"
                          >
                            <option value="">
                              {loadingChaptersFor === sel.bookId
                                ? 'جاري تحميل الدروس...'
                                : availableChapters.length === 0 && sel.bookId
                                  ? 'لا توجد دروس في هذه المذكرة'
                                  : 'اختر الدرس...'}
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
                          className="w-full py-2 rounded-xl bg-[#0891B2] hover:opacity-95 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                        >
                          {sel.saving ? 'جاري الربط...' : sel.done ? 'تمت الإضافة للدرس بنجاح ✓' : 'إضافة الفيديو للدرس'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
