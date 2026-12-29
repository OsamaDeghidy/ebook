import React, { useEffect, useMemo, useState } from 'react';
import {
  Film,
  Sparkles,
  RefreshCw,
  Search,
  Check,
  Play,
  Download,
  Trash2,
  Layers,
  Music,
  Mic,
  Clock,
  Wand2,
  AlertCircle,
} from 'lucide-react';

interface RealsTemplate {
  id: string;
  ref?: string;
  name: string;
  name_en?: string;
  blurb?: string;
  blurb_en?: string;
  category: string;
  genre?: string;
  genre_en?: string;
  technique?: string[];
  thumb?: string;
  video?: string | null;
}

interface RealsAudioOption {
  id: string;
  name: string;
  desc?: string;
  lang?: string;
}

interface RealsJob {
  id: string;
  templateId: string;
  templateName?: string;
  status: string;
  phase?: string;
  error?: string;
  durationS?: number;
  chapterId?: string;
  chapterTitle?: string;
  createdAt?: string;
  videoUrl?: string;
  previewUrl?: string;
}

interface LessonReelIdea {
  id: string;
  type: 'idea' | 'question';
  title: string;
  hook: string;
  script: string;
  recommendedDurationS: number;
}

interface LumReelsBookPanelProps {
  bookId: string;
  bookTitle: string;
  chapterId: string;
  chapterTitle: string;
  chapterContent: string;
  language: string;
  dir: 'rtl' | 'ltr';
  onJobsCountChange?: (count: number) => void;
}

const PLATFORM_VOICES: RealsAudioOption[] = [
  { id: 'en-US-Chirp3-HD-Fenrir', name: '🇺🇸 Fenrir (English Male · Chirp3-HD)', lang: 'en' },
  { id: 'en-US-Chirp3-HD-Aoede', name: '🇺🇸 Aoede (English Female · Chirp3-HD)', lang: 'en' },
  { id: 'en-US-Chirp3-HD-Puck', name: '🇺🇸 Puck (English Energetic · Chirp3-HD)', lang: 'en' },
  { id: 'en-US-Chirp3-HD-Kore', name: '🇺🇸 Kore (English Clear · Chirp3-HD)', lang: 'en' },
  { id: 'ar-XA-Chirp3-HD-Fenrir', name: '🌟 كريم (عربي طبيعي · Chirp3-HD)', lang: 'ar' },
  { id: 'ar-XA-Chirp3-HD-Aoede', name: '🌟 فرح (عربي تعليمي · Chirp3-HD)', lang: 'ar' },
  { id: 'ar-XA-Chirp3-HD-Puck', name: '🌟 أحمد (عربي حماسي · Chirp3-HD)', lang: 'ar' },
  { id: 'ar-XA-Chirp3-HD-Kore', name: '🌟 سارة (عربي مبسط · Chirp3-HD)', lang: 'ar' },
  { id: 'ar-EG-ShakirNeural', name: '🇪🇬 شاكر (مصري · Neural)', lang: 'ar' },
  { id: 'ar-EG-SalmaNeural', name: '🇪🇬 سلمى (مصرية · Neural)', lang: 'ar' },
  { id: 'ar-SA-HamedNeural', name: '🇸🇦 حامد (سعودي · Neural)', lang: 'ar' },
  { id: 'en-US-AndrewNeural', name: '🇺🇸 Andrew (English Male · Neural)', lang: 'en' },
  { id: 'en-US-AvaMultilingualNeural', name: '🇺🇸 Ava (English Female · Neural)', lang: 'en' },
  { id: 'none', name: '🔇 بدون صوت (موسيقى ومؤثرات فقط)' },
];

function isArabicCompatibleTemplate(t: RealsTemplate): boolean {
  if (t.category === 'viet-nam') return false;
  const text = `${t.name_en || ''} ${t.blurb_en || ''} ${t.genre_en || ''}`.toLowerCase();
  if (/\b(vertical|calligraphy|pixel|8-bit|crt|typewriter|ascii|receipt)\b/.test(text)) return false;
  if (t.id === '012') return false; // vertical calligraphy scroll
  return true;
}

function computeAutoDuration(text: string, recommended?: number): number {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const byWords = Math.ceil(words / 2.4) + 4;
  return Math.max(recommended || 30, Math.min(45, Math.max(25, byWords)));
}

function stripHtmlAndMarkdown(raw: string): string {
  return String(raw || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1800);
}

const REALS_META_CACHE_KEY = 'lumreels_meta_cache_v1';

export const LumReelsBookPanel: React.FC<LumReelsBookPanelProps> = ({
  bookId,
  bookTitle,
  chapterId,
  chapterTitle,
  chapterContent,
  language,
  dir,
  onJobsCountChange,
}) => {
  const isAr = language === 'ar';

  const cachedMeta = useMemo(() => {
    try {
      const raw = localStorage.getItem(REALS_META_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const [templates, setTemplates] = useState<RealsTemplate[]>(() => Array.isArray(cachedMeta?.templates) ? cachedMeta.templates : []);
  const [musicOptions, setMusicOptions] = useState<RealsAudioOption[]>(() => Array.isArray(cachedMeta?.music) ? cachedMeta.music : []);
  const [voiceOptions, setVoiceOptions] = useState<RealsAudioOption[]>(() => Array.isArray(cachedMeta?.voices) ? cachedMeta.voices : []);
  const [configInfo, setConfigInfo] = useState<{ apiAvailable?: boolean; apiProviderLabel?: string } | null>(() => cachedMeta?.config || null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(24);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [multiMode, setMultiMode] = useState<boolean>(false);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>(['001']);

  const [content, setContent] = useState<string>(() => {
    const clean = stripHtmlAndMarkdown(chapterContent);
    return clean ? `${chapterTitle}\n\n${clean}` : chapterTitle;
  });
  const [durationS, setDurationS] = useState<number>(0);
  const [ideas, setIdeas] = useState<LessonReelIdea[]>([]);
  const [selectedIdeaIds, setSelectedIdeaIds] = useState<string[]>([]);
  const [isExtractingIdeas, setIsExtractingIdeas] = useState<boolean>(false);
  const [videoLang, setVideoLang] = useState<'en' | 'ar'>(() =>
    /[\u0600-\u06FF]/.test(chapterContent || chapterTitle) ? 'ar' : 'en'
  );
  const [music, setMusic] = useState<string>('auto');
  const [voice, setVoice] = useState<string>(() =>
    /[\u0600-\u06FF]/.test(chapterContent || chapterTitle)
      ? 'ar-XA-Chirp3-HD-Fenrir'
      : 'en-US-Chirp3-HD-Fenrir'
  );

  const [jobs, setJobs] = useState<RealsJob[]>(() => {
    try {
      const raw = localStorage.getItem(`lumreels_book_jobs_${bookId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    onJobsCountChange?.(jobs.length);
    try {
      localStorage.setItem(`lumreels_book_jobs_${bookId}`, JSON.stringify(jobs));
    } catch {}
  }, [jobs, bookId, onJobsCountChange]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [chapterFilterOnly, setChapterFilterOnly] = useState<boolean>(false);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRewriting, setIsRewriting] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Update content draft, ideas, and default language/voice when switching chapters
  useEffect(() => {
    const clean = stripHtmlAndMarkdown(chapterContent);
    setContent(clean ? `${chapterTitle}\n\n${clean}` : chapterTitle);
    setIdeas([]);
    setSelectedIdeaIds([]);
    const isChapterAr = /[\u0600-\u06FF]/.test(chapterContent || chapterTitle);
    const nextLang = isChapterAr ? 'ar' : 'en';
    setVideoLang(nextLang);
    setVoice((prev) => {
      if (prev === 'none') return prev;
      return nextLang === 'ar' ? 'ar-XA-Chirp3-HD-Fenrir' : 'en-US-Chirp3-HD-Fenrir';
    });
  }, [chapterId, chapterTitle, chapterContent]);

  // Load templates, audio options, config, and book jobs
  const loadInitialData = async () => {
    try {
      setServiceError(null);
      const [tplRes, audRes, cfgRes, jobsRes] = await Promise.all([
        fetch('/api/reals/templates'),
        fetch('/api/reals/audio/options'),
        fetch('/api/reals/config'),
        fetch(`/api/reals/book/${encodeURIComponent(bookId)}`),
      ]);

      if (!tplRes.ok) throw new Error('Reals service is not responding on port 4400');

      const [tplData, audData, cfgData, jobsData] = await Promise.all([
        tplRes.json(),
        audRes.ok ? audRes.json() : { music: [], voices: [] },
        cfgRes.ok ? cfgRes.json() : null,
        jobsRes.ok ? jobsRes.json() : { jobs: [] },
      ]);

      if (Array.isArray(tplData)) {
        setTemplates(tplData);
        if (tplData.length > 0 && !tplData.some((t) => selectedTemplateIds.includes(t.id))) {
          setSelectedTemplateIds([tplData[0].id]);
        }
      }
      if (Array.isArray(audData?.music)) setMusicOptions(audData.music);
      if (Array.isArray(audData?.voices)) setVoiceOptions(audData.voices);
      if (cfgData) setConfigInfo(cfgData);
      try {
        localStorage.setItem(
          REALS_META_CACHE_KEY,
          JSON.stringify({
            templates: Array.isArray(tplData) ? tplData : [],
            music: Array.isArray(audData?.music) ? audData.music : [],
            voices: Array.isArray(audData?.voices) ? audData.voices : [],
            config: cfgData || null,
          })
        );
      } catch {}
      if (Array.isArray(jobsData?.jobs)) {
        setJobs(jobsData.jobs);
        const firstDone = jobsData.jobs.find((j: RealsJob) => j.status === 'done') || jobsData.jobs[0];
        if (firstDone && !activeJobId) setActiveJobId(firstDone.id);
      }
    } catch (err: any) {
      setServiceError(
        isAr
          ? `خدمة reals غير متصلة حالياً (${err?.message || 'port 4400'}). تأكد من تشغيلها.`
          : `Reals service unreachable (${err?.message || 'port 4400'}).`
      );
    }
  };

  useEffect(() => {
    loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  // Poll jobs while any job is running
  const hasRunningJobs = useMemo(
    () => jobs.some((j) => !['done', 'error', 'failed', 'cancelled'].includes(String(j.status || '').toLowerCase())),
    [jobs]
  );

  useEffect(() => {
    if (!hasRunningJobs) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/reals/book/${encodeURIComponent(bookId)}`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.jobs)) {
            setJobs(data.jobs);
          }
        }
      } catch {
        // ignore transient poll error
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [hasRunningJobs, bookId]);

  const availableTemplates = useMemo(() => {
    if (videoLang !== 'ar') return templates;
    return templates.filter(isArabicCompatibleTemplate);
  }, [templates, videoLang]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    availableTemplates.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return ['all', ...Array.from(set)];
  }, [availableTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableTemplates.filter((t) => {
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${t.id} ${t.name} ${t.name_en || ''} ${t.blurb_en || ''} ${t.genre_en || ''} ${(t.technique || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [availableTemplates, selectedCategory, searchQuery]);

  // Keep selected templates valid when switching videoLang (e.g. to Arabic)
  useEffect(() => {
    if (availableTemplates.length === 0) return;
    const validIds = new Set(availableTemplates.map((t) => t.id));
    setSelectedTemplateIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      return kept.length > 0 ? kept : [availableTemplates[0].id];
    });
    if (selectedCategory !== 'all' && !availableTemplates.some((t) => t.category === selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [videoLang, availableTemplates, selectedCategory]);

  const templateMap = useMemo(() => {
    const m = new Map<string, RealsTemplate>();
    templates.forEach((t) => m.set(t.id, t));
    return m;
  }, [templates]);

  const toggleTemplate = (id: string) => {
    if (!multiMode) {
      setSelectedTemplateIds([id]);
      return;
    }
    setSelectedTemplateIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 12) return prev;
      return [...prev, id];
    });
  };

  const handleRewrite = async () => {
    if (!content.trim() || selectedTemplateIds.length === 0) return;
    setIsRewriting(true);
    setStatusMsg(isAr ? 'جاري إعادة صياغة المحتوى ليناسب الستايل...' : 'Rewriting script for selected style...');
    try {
      const res = await fetch('/api/reals/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: selectedTemplateIds[0],
          content,
          durationS,
          guidanceLang: 'en',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Rewrite failed');
      const rewrittenText = data?.script || data?.text;
      if (rewrittenText) {
        setContent(rewrittenText);
        setStatusMsg(isAr ? 'تمت إعادة الصياغة بنجاح!' : 'Script rewritten!');
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Rewrite error');
    } finally {
      setIsRewriting(false);
    }
  };

  const handleExtractIdeas = async () => {
    setIsExtractingIdeas(true);
    setStatusMsg(isAr ? 'جاري تحليل الدرس واستخراج الأفكار والأسئلة الشيقة...' : 'Extracting lesson ideas & questions...');
    try {
      const res = await fetch(`/api/reals/book/${encodeURIComponent(bookId)}/extract-ideas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapterTitle, chapterContent, videoLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Extraction failed');
      const list: LessonReelIdea[] = Array.isArray(data?.items) ? data.items : [];
      setIdeas(list);
      if (list.length > 0) {
        setSelectedIdeaIds([list[0].id]);
        setContent(`${list[0].title}\n\n${list[0].hook}\n${list[0].script}`);
        if (list[0].recommendedDurationS) setDurationS(Number(list[0].recommendedDurationS));
        setStatusMsg(isAr ? `تم استخراج ${list.length} أفكار وأسئلة من الدرس! اختر ما تريد توليده.` : `Extracted ${list.length} ideas & questions!`);
      } else {
        setStatusMsg(isAr ? 'لم يتم استخراج أفكار.' : 'No ideas extracted.');
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Error extracting ideas');
    } finally {
      setIsExtractingIdeas(false);
    }
  };

  const handleGenerateSelectedIdeas = async () => {
    const picked = ideas.filter((it) => selectedIdeaIds.includes(it.id));
    if (picked.length === 0) return;
    setIsGenerating(true);
    setStatusMsg(
      isAr
        ? `جاري توليد ${picked.length} ريلز للأفكار/الأسئلة المختارة بستايلات وأوقات مضبوطة تلقائياً...`
        : `Generating ${picked.length} Reels with auto-tuned timing & varied styles...`
    );
    try {
      const pool = selectedTemplateIds.length > 1
        ? selectedTemplateIds
        : (availableTemplates.length >= 6
            ? availableTemplates.slice(0, 6).map((t) => t.id)
            : selectedTemplateIds);
      const createdList: RealsJob[] = [];
      for (let i = 0; i < picked.length; i++) {
        const item = picked[i];
        const tplId = pool[i % pool.length];
        const tpl = templateMap.get(tplId);
        const effDuration = durationS > 0
          ? durationS
          : computeAutoDuration(`${item.hook} ${item.script}`, Number(item.recommendedDurationS) || 30);
        const res = await fetch(`/api/reals/book/${encodeURIComponent(bookId)}/jobs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: tplId,
            templateName: `${item.type === 'question' ? '❓' : '💡'} ${item.title} (${tpl?.name_en || tplId})`,
            chapterId,
            chapterTitle: `${chapterTitle} · ${item.title}`,
            content: `${item.title}\n\n${item.hook}\n${item.script}`,
            durationS: effDuration,
            aspect: '9:16',
            audio: { music, voice, sfx: true },
            guidanceLang: 'en',
            videoLang,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.id) createdList.push(data);
      }
      if (createdList.length) {
        setJobs((prev) => [...createdList.reverse(), ...prev]);
        setActiveJobId(createdList[0].id);
        setStatusMsg(isAr ? `تم إطلاق ${createdList.length} ريلز تغطي أفكار الدرس!` : `Started ${createdList.length} Reels!`);
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Batch ideas generation failed');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerate = async () => {
    if (!content.trim() || selectedTemplateIds.length === 0) return;
    setIsGenerating(true);
    setStatusMsg(
      isAr
        ? `جاري إرسال ${selectedTemplateIds.length} فيديو للتوليد عبر ${configInfo?.apiProviderLabel || 'Gemini'}...`
        : `Submitting ${selectedTemplateIds.length} video job(s)...`
    );

    try {
      const audio = { music, voice, sfx: true };
      const selectedIdea = ideas.find((it) => selectedIdeaIds.includes(it.id));
      const effectiveDurationS = durationS > 0
        ? durationS
        : computeAutoDuration(content, selectedIdea?.recommendedDurationS);
      if (selectedTemplateIds.length === 1) {
        const tplId = selectedTemplateIds[0];
        const tpl = templateMap.get(tplId);
        const res = await fetch(`/api/reals/book/${encodeURIComponent(bookId)}/jobs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateId: tplId,
            templateName: tpl?.name_en || tpl?.name || tplId,
            chapterId,
            chapterTitle,
            content,
            durationS: effectiveDurationS,
            aspect: '9:16',
            audio,
            guidanceLang: 'en',
            videoLang,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed to create job');
        setJobs((prev) => [data, ...prev]);
        setActiveJobId(data.id);
        setStatusMsg(isAr ? 'بدأ توليد الفيديو! تابع التقدم بالأسفل.' : 'Video generation started!');
      } else {
        const templateNames: Record<string, string> = {};
        selectedTemplateIds.forEach((id) => {
          const tpl = templateMap.get(id);
          templateNames[id] = tpl?.name_en || tpl?.name || id;
        });
        const res = await fetch(`/api/reals/book/${encodeURIComponent(bookId)}/batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            templateIds: selectedTemplateIds,
            templateNames,
            chapterId,
            chapterTitle,
            content,
            durationS: effectiveDurationS,
            aspect: '9:16',
            audio,
            guidanceLang: 'en',
            videoLang,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed to create batch');
        const created: RealsJob[] = Array.isArray(data?.jobs) ? data.jobs : [];
        setJobs((prev) => [...created.reverse(), ...prev]);
        if (created[0]) setActiveJobId(created[0].id);
        setStatusMsg(
          isAr
            ? `تم إطلاق ${created.length} فيديوهات بستايلات متنوعة!`
            : `Started ${created.length} videos in varied styles!`
        );
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Generation failed');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    try {
      await fetch(`/api/reals/book/${encodeURIComponent(bookId)}/jobs/${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
      });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (activeJobId === jobId) setActiveJobId(null);
    } catch {
      // ignore
    }
  };

  const visibleJobs = useMemo(() => {
    if (!chapterFilterOnly) return jobs;
    return jobs.filter((j) => j.chapterId === chapterId);
  }, [jobs, chapterFilterOnly, chapterId]);

  const activeJob = useMemo(
    () => visibleJobs.find((j) => j.id === activeJobId) || visibleJobs[0] || null,
    [visibleJobs, activeJobId]
  );

  return (
    <div className="space-y-6" dir={dir}>
      {/* PRO STUDIO HEADER BAR */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#0E7490] rounded-3xl p-5 sm:p-6 shadow-xl text-white space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#22D3EE] flex items-center justify-center text-white shadow-lg shadow-cyan-500/20 shrink-0">
              <Film className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-white text-lg">
                  {isAr ? 'استوديو ريلز الكتاب الاحترافي' : 'Pro Book Reels Studio'}
                </h3>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 border border-cyan-300/30 whitespace-nowrap">
                  PRO ENGINE
                </span>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 whitespace-nowrap">
                  {templates.length} {isAr ? 'ستايل' : 'Styles'}
                </span>
              </div>
              <p className="text-xs text-slate-300 font-medium mt-0.5 line-clamp-1">
                {bookTitle} — <span className="text-cyan-300 font-bold">{chapterTitle}</span>
              </p>
            </div>
          </div>

          <button
            onClick={loadInitialData}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-slate-100">
            ✨ {isAr ? '5 مشاهد متغيرة تلقائياً' : '5 Dynamic Acts'}
          </span>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-slate-100">
            🎤 {isAr ? 'كابشن كاريوكي كلمة بكلمة' : 'Word-by-Word Karaoke Captions'}
          </span>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-slate-100">
            🔤 {isAr ? 'خط Cairo & Tajawal مدمج' : 'Bundled Cairo & Tajawal'}
          </span>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-slate-100">
            ⏱️ {isAr ? 'ضبط مدة تلقائي بدون قص' : 'Zero-Cutoff Auto Duration'}
          </span>
        </div>
      </div>

      {serviceError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-xs font-bold">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{serviceError}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 bg-gradient-to-r from-[#FAF5FF] via-indigo-50 to-cyan-50 border border-[#DDD6FE] rounded-2xl flex items-center justify-between text-xs font-black text-[#1E1B4B] shadow-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <span>
              {/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(statusMsg)
                ? (isAr ? 'جاري معالجة وتجهيز الريل...' : 'Processing Reel...')
                : statusMsg}
            </span>
          </div>
          {(isGenerating || hasRunningJobs) && <RefreshCw className="w-4 h-4 animate-spin text-[#7C3AED] shrink-0" />}
        </div>
      )}

      {/* MAIN STUDIO GRID: LEFT = CONTROLS & STYLES, RIGHT = 9:16 VIDEO PLAYER & GALLERY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: IDEAS EXTRACTOR + STYLE PICKER + SCRIPT + AUDIO */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* LESSON IDEAS & QUESTIONS EXTRACTOR */}
          <div className="bg-gradient-to-br from-[#FAF5FF] to-white border border-[#DDD6FE] rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-black text-sm text-[#1E1B4B] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                  <span>{isAr ? 'تقسيم الدرس إلى أفكار وأسئلة (للمدرس)' : 'Lesson Ideas & Questions'}</span>
                </h4>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  {isAr
                    ? 'يقسّم الدرس لأفكار وأسئلة شيقة؛ اختر ما تريد وسيُضبط الوقت والستايل تلقائياً.'
                    : 'Split the lesson into bite-sized ideas & questions with auto-tuned pacing.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleExtractIdeas}
                disabled={isExtractingIdeas}
                className="px-4 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isExtractingIdeas ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{isExtractingIdeas ? (isAr ? 'جاري التحليل...' : 'Analyzing...') : (isAr ? 'استخراج أفكار وأسئلة الدرس' : 'Extract Ideas & Questions')}</span>
              </button>
            </div>

            {ideas.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ideas.map((item) => {
                    const checked = selectedIdeaIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedIdeaIds((prev) =>
                            prev.includes(item.id)
                              ? (prev.length > 1 ? prev.filter((x) => x !== item.id) : prev)
                              : [...prev, item.id]
                          );
                          setContent(`${item.title}\n\n${item.hook}\n${item.script}`);
                          if (item.recommendedDurationS) setDurationS(Number(item.recommendedDurationS));
                        }}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition-all space-y-1.5 ${
                          checked
                            ? 'border-[#7C3AED] bg-white ring-2 ring-[#7C3AED]/20 shadow-xs'
                            : 'border-slate-200 bg-white/80 hover:border-[#7C3AED]/40 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                            item.type === 'question' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {item.type === 'question' ? (isAr ? '❓ سؤال' : '❓ Question') : (isAr ? '💡 فكرة' : '💡 Idea')}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">~{item.recommendedDurationS}s</span>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="accent-[#7C3AED] w-3.5 h-3.5"
                            />
                          </div>
                        </div>
                        <div className="text-xs font-black text-slate-900 line-clamp-1">{item.title}</div>
                        <div className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">{item.hook}</div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleGenerateSelectedIdeas}
                  disabled={isGenerating || selectedIdeaIds.length === 0 || !!serviceError}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>
                    {isAr
                      ? `توليد ${selectedIdeaIds.length} ريلز للأفكار/الأسئلة المختارة (بوقت تلقائي وستايلات متنوعة)`
                      : `Generate ${selectedIdeaIds.length} Reel(s) for Selected Ideas`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* STYLE GALLERY */}
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Layers className="w-4 h-4 text-[#7C3AED] shrink-0" />
                <h4 className="font-black text-sm text-[#1E1B4B] whitespace-nowrap">
                  {isAr ? 'اختيار الستايل البصري' : 'Pick Visual Style(s)'}
                </h4>
                <span className="text-xs font-bold text-[#7C3AED] whitespace-nowrap">
                  ({selectedTemplateIds.length} {isAr ? 'مختار' : 'selected'})
                </span>
                {videoLang === 'ar' && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 whitespace-nowrap">
                    {isAr ? `متوافق مع العربي (${availableTemplates.length})` : `Arabic-ready (${availableTemplates.length})`}
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-black text-slate-700 cursor-pointer bg-[#FAF5FF] border border-[#DDD6FE] px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={multiMode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setMultiMode(checked);
                    if (!checked && selectedTemplateIds.length > 1) {
                      setSelectedTemplateIds([selectedTemplateIds[0]]);
                    }
                  }}
                  className="accent-[#7C3AED]"
                />
                <span>{isAr ? 'توليد عدة ستايلات معاً (حتى 12)' : 'Pick multiple (up to 12)'}</span>
              </label>
            </div>

            {/* SEARCH & CATEGORIES */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث في 163 ستايل (shader, 3d, terminal...)' : 'Search 163 styles...'}
                  className="w-full ps-9 pe-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-[#7C3AED]"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer transition ${
                      selectedCategory === cat
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* TEMPLATES GRID */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pe-1">
              {(searchQuery.trim() ? filteredTemplates : filteredTemplates.slice(0, visibleCount)).map((tpl) => {
                const isSelected = selectedTemplateIds.includes(tpl.id);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => toggleTemplate(tpl.id)}
                    className={`group text-start rounded-2xl border overflow-hidden transition cursor-pointer flex flex-col ${
                      isSelected
                        ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/30 bg-[#FAF5FF]'
                        : 'border-slate-200 hover:border-[#7C3AED]/50 bg-white'
                    }`}
                  >
                    <div className="relative aspect-[9/12] w-full bg-slate-900 overflow-hidden">
                      {tpl.thumb ? (
                        <img
                          src={`/reals-media${tpl.thumb}`}
                          alt={tpl.name_en || tpl.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : null}
                      <div className="absolute top-1.5 start-1.5 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-black">
                        #{tpl.id}
                      </div>
                      {isSelected && (
                        <div className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                    <div className="p-2 space-y-0.5">
                      <div className="text-[11px] font-black text-slate-900 line-clamp-1">
                        {tpl.name_en || tpl.name}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 line-clamp-1">
                        {tpl.genre_en || tpl.category}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {!searchQuery.trim() && filteredTemplates.length > visibleCount && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 24)}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs rounded-xl cursor-pointer"
                >
                  {isAr
                    ? `عرض المزيد (${filteredTemplates.length - visibleCount} متبقي)`
                    : `Show more (${filteredTemplates.length - visibleCount} left)`}
                </button>
              </div>
            )}
          </div>

          {/* CONTENT & AUDIO CONTROLS */}
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <label className="text-xs font-black text-[#1E1B4B]">
                  {isAr ? 'محتوى الفكرة / السكربت:' : 'Reel Idea / Script:'}
                </label>
                {(() => {
                  const wc = content.trim().split(/\s+/).filter(Boolean).length;
                  const est = Math.max(8, Math.round(wc / 2.2));
                  const tooLong = wc > 95;
                  return (
                    <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      tooLong ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {tooLong
                        ? (isAr ? `⚠️ ${wc} كلمة (~${est}ث) — قسّم الدرس لأفكار أعلاه` : `⚠️ ${wc} words (~${est}s) — extract ideas above`)
                        : (isAr ? `✅ ${wc} كلمة (~${est}ث) — يكتمل بالكامل` : `✅ ${wc} words (~${est}s)`)}
                    </span>
                  );
                })()}
              </div>
              <button
                type="button"
                onClick={handleRewrite}
                disabled={isRewriting || !content.trim()}
                className="px-3 py-1.5 bg-[#FAF5FF] hover:bg-purple-100 border border-[#DDD6FE] text-[#7C3AED] font-black text-[11px] rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{isRewriting ? (isAr ? 'جاري الصياغة...' : 'Rewriting...') : (isAr ? 'إعادة صياغة للستايل' : 'Rewrite for Style')}</span>
              </button>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 leading-relaxed outline-none focus:ring-2 focus:ring-[#7C3AED] focus:bg-white transition"
              placeholder={isAr ? 'اكتب فكرة الريل أو اضغط "استخراج أفكار وأسئلة الدرس" أعلاه...' : 'Enter reel idea or extract ideas above...'}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] font-black text-slate-700 mb-1.5">
                  <span>🌐 {isAr ? 'لغة الكتابة والشرح' : 'Video Language'}</span>
                </label>
                <select
                  value={videoLang}
                  onChange={(e) => {
                    const next = e.target.value === 'ar' ? 'ar' : 'en';
                    setVideoLang(next);
                    if (voice !== 'none') {
                      setVoice(next === 'ar' ? 'ar-XA-Chirp3-HD-Fenrir' : 'en-US-Chirp3-HD-Fenrir');
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none"
                >
                  <option value="en">🇺🇸 English</option>
                  <option value="ar">🇪🇬 العربية (Arabic)</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-black text-slate-700 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>{isAr ? 'المدة (ثانية)' : 'Duration'}</span>
                </label>
                <select
                  value={durationS}
                  onChange={(e) => setDurationS(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none"
                >
                  <option value={0}>{isAr ? 'تلقائي ذكي (حسب الفكرة)' : 'Auto (Smart)'}</option>
                  <option value={15}>15s</option>
                  <option value={30}>30s</option>
                  <option value={45}>45s</option>
                  <option value={60}>60s</option>
                  <option value={90}>90s</option>
                  <option value={120}>120s (2m)</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-black text-slate-700 mb-1.5">
                  <Music className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>{isAr ? 'الموسيقى' : 'Music'}</span>
                </label>
                <select
                  value={music}
                  onChange={(e) => setMusic(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none"
                >
                  {musicOptions.length === 0 && <option value="auto">{isAr ? 'تلقائي حسب الستايل' : 'Auto (Match Style)'}</option>}
                  {musicOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id === 'auto'
                        ? (isAr ? 'تلقائي حسب الستايل' : 'Auto (Match Style)')
                        : m.id === 'none'
                        ? (isAr ? 'بدون موسيقى' : 'No Music')
                        : m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="flex items-center gap-1 text-[11px] font-black text-slate-700 mb-1.5">
                  <Mic className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>{isAr ? 'التعليق الصوتي' : 'Voice'}</span>
                </label>
                <select
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none"
                >
                  {PLATFORM_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating || !content.trim() || selectedTemplateIds.length === 0 || !!serviceError}
              className="w-full py-3.5 px-5 bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white font-black text-sm rounded-2xl shadow-md transition active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {selectedTemplateIds.length > 1
                  ? isAr
                    ? `توليد ${selectedTemplateIds.length} فيديوهات بستايلات متنوعة`
                    : `Generate ${selectedTemplateIds.length} Videos`
                  : isAr
                  ? 'توليد الريل بالستايل المختار'
                  : 'Build Video'}
              </span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: 9:16 PLAYER + BOOK VIDEOS LIST */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4 min-w-0">
          <div className="bg-slate-950 rounded-3xl p-4 text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Play className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-xs font-black truncate">
                  {activeJob
                    ? `${activeJob.templateName || activeJob.templateId} (${activeJob.status})`
                    : isAr
                    ? 'مشغل الريلز 9:16'
                    : '9:16 Reels Player'}
                </span>
              </div>

              {activeJob?.status === 'done' && (
                <a
                  href={activeJob.videoUrl || `/reals-media/jobs/${activeJob.id}/out.mp4`}
                  download={`reel-${activeJob.templateId}-${activeJob.id}.mp4`}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>MP4</span>
                </a>
              )}
            </div>

            <div className="w-full max-w-[340px] mx-auto aspect-[9/16] bg-black rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center">
              {activeJob?.status === 'done' ? (
                <video
                  key={activeJob.id}
                  src={activeJob.videoUrl || `/reals-media/jobs/${activeJob.id}/out.mp4`}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : activeJob ? (
                <div className="p-6 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
                  <div className="text-xs font-black">
                    {activeJob.status === 'error' || activeJob.status === 'failed'
                      ? isAr
                        ? 'فشل التوليد'
                        : 'Generation Failed'
                      : isAr
                      ? `جاري المعالجة (${activeJob.phase || activeJob.status})...`
                      : `Processing (${activeJob.phase || activeJob.status})...`}
                  </div>
                  {activeJob.error && (
                    <p className="text-[11px] text-rose-400 break-words">{activeJob.error}</p>
                  )}
                </div>
              ) : (
                <div className="p-6 text-center space-y-2 text-slate-400">
                  <Film className="w-10 h-10 mx-auto opacity-50" />
                  <p className="text-xs font-bold">
                    {isAr
                      ? 'اختر ستايل أو عدة ستايلات واضغط توليد لمشاهدة الفيديو هنا'
                      : 'Select style(s) and click Build Video'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* GENERATED VIDEOS LIST FOR THIS BOOK */}
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-xs text-[#1E1B4B]">
                {isAr ? `فيديوهات الكتاب (${visibleJobs.length})` : `Book Videos (${visibleJobs.length})`}
              </h4>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chapterFilterOnly}
                  onChange={(e) => setChapterFilterOnly(e.target.checked)}
                  className="accent-[#7C3AED]"
                />
                <span>{isAr ? 'هذا الفصل فقط' : 'This chapter only'}</span>
              </label>
            </div>

            {visibleJobs.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4 font-bold">
                {isAr ? 'لا توجد فيديوهات مولدة بعد' : 'No generated videos yet'}
              </p>
            ) : (
              <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
                {visibleJobs.map((job) => {
                  const isCurrent = activeJob?.id === job.id;
                  return (
                    <div
                      key={job.id}
                      onClick={() => setActiveJobId(job.id)}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                        isCurrent
                          ? 'border-[#7C3AED] bg-[#FAF5FF]'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          #{job.templateId} · {job.templateName || job.templateId}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500 truncate">
                          {job.chapterTitle || bookTitle} ·{' '}
                          <span
                            className={
                              job.status === 'done'
                                ? 'text-emerald-600'
                                : job.status === 'error' || job.status === 'failed'
                                ? 'text-rose-600'
                                : 'text-amber-600'
                            }
                          >
                            {job.status}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteJob(job.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title={isAr ? 'حذف من القائمة' : 'Remove'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
