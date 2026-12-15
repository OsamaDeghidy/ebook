import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Play, Pause, RefreshCw, Sparkles, CheckCircle2, AlertTriangle, 
  Video, BookOpen, Download, Monitor, Smartphone,
  User, Palette, ChevronDown, ChevronUp, Layers, Music,
  Zap, ListVideo, Search, FileText, Settings, Clock, Check,
  Volume2, VolumeX, Maximize, ExternalLink
} from 'lucide-react';
import { MarketplaceBook, Chapter } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';

interface ExplainrooStudioViewProps {
  book: MarketplaceBook;
  chapter: Chapter;
  onSelectChapter?: (chapterId: string) => void;
  onNavigateTab?: (tab: string) => void;
}

// Generates a crisp SVG poster to completely prevent the 0:00 black frozen screen
function generateVideoPosterSvg(title: string, bookTitle: string, theme: string, ratio: string): string {
  const bgColors: Record<string, [string, string]> = {
    paper: ['#231d16', '#17120e'],
    chalk: ['#0f281d', '#071610'],
    midnight: ['#0b1329', '#030712'],
    clean: ['#0f172a', '#020617'],
  };
  const [c1, c2] = bgColors[theme] || bgColors.paper;
  const safeTitle = (title || 'فيديو شرح الدرس').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeBook = (bookTitle || 'المقرر الدراسي').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  
  const isVertical = ratio === '9:16';
  const width = isVertical ? 720 : 1280;
  const height = isVertical ? 1280 : 720;
  const cx = width / 2;
  const cy = height / 2;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
      <radialGradient id="glowGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#6366f1" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#6366f1" stop-opacity="0"/>
      </radialGradient>
      <pattern id="gridPat" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
    <rect width="${width}" height="${height}" fill="url(#gridPat)"/>
    <circle cx="${cx}" cy="${cy}" r="${isVertical ? 260 : 280}" fill="url(#glowGrad)"/>
    <circle cx="${cx}" cy="${cy - 30}" r="50" fill="rgba(99,102,241,0.25)" stroke="#818cf8" stroke-width="2.5"/>
    <polygon points="${cx - 10},${cy - 48} ${cx + 18},${cy - 30} ${cx - 10},${cy - 12}" fill="#ffffff"/>
    <text x="${cx}" y="${cy + 55}" font-family="Cairo, system-ui, sans-serif" font-size="${isVertical ? 32 : 30}" font-weight="900" fill="#ffffff" text-anchor="middle">${safeTitle}</text>
    <text x="${cx}" y="${cy + 95}" font-family="Cairo, system-ui, sans-serif" font-size="${isVertical ? 22 : 18}" font-weight="600" fill="#94a3b8" text-anchor="middle">${safeBook} • استوديو الشرح التفاعلي</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Helper to extract clean key takeaways from chapter content / summary (strips markdown & image URLs)
function cleanTakeawayText(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^[-*•]+\s*/, '')
    .replace(/^\d+\.\s*/, '')
    .replace(/^#{1,6}\s+/, '')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTakeawayLineValid(raw: string): boolean {
  if (!raw) return false;
  if (/!\[/.test(raw) || /https?:\/\//i.test(raw) || /storage\/v1\/object/i.test(raw)) return false;
  const cleaned = cleanTakeawayText(raw);
  return cleaned.length > 8 && !/^[*_\-=:]+$/.test(cleaned);
}

function extractKeyTakeaways(content?: string, summary?: string): string[] {
  const points: string[] = [];

  if (summary) {
    const lines = summary.split('\n').map(l => l.trim()).filter(l => l.length > 5);
    for (const line of lines) {
      if (!isTakeawayLineValid(line)) continue;
      if (/^[-*•]\s+|\d+\.\s+/.test(line)) {
        const cleaned = cleanTakeawayText(line);
        if (cleaned && !points.includes(cleaned)) points.push(cleaned);
      }
    }
  }

  if (content && points.length < 4) {
    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 10);
    for (const line of lines) {
      if (!isTakeawayLineValid(line)) continue;
      if (/^[-*•]\s+|\d+\.\s+/.test(line)) {
        const cleaned = cleanTakeawayText(line);
        if (cleaned && !points.includes(cleaned)) {
          points.push(cleaned);
          if (points.length >= 5) break;
        }
      } else if (/^#{2,4}\s+/.test(line)) {
        const heading = cleanTakeawayText(line);
        if (heading.length > 5 && !points.includes(heading)) {
          points.push(heading);
          if (points.length >= 5) break;
        }
      }
    }
  }

  if (points.length === 0) {
    if (summary && summary.length > 20) {
      const sentences = cleanTakeawayText(summary).split(/[.،!؟]\s+/).map(s => s.trim()).filter(s => s.length > 15);
      if (sentences.length > 0) return sentences.slice(0, 4);
    }
    return [
      'فهم المفاهيم الأساسية والقواعد النظرية للدرس واستيعابها بدقة',
      'تطبيق القوانين الرياضية والعلمية على أمثلة ونماذج تدريبية',
      'الاستعداد لحل الأسئلة والتمارين بنظام الاستبعاد الذكي',
      'مراجعة واستذكار الأفكار الجوهرية قبل الانتقال للتقييم'
    ];
  }

  return points.slice(0, 5);
}

function isRealVideoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.includes('youtube.com/results') || trimmed.includes('search_query=') || trimmed.includes('/search')) {
    return false;
  }
  return true;
}

function isRealVideoItem(v: any): boolean {
  if (!v || typeof v !== 'object') return false;
  const rawUrl = v.videoUrl || v.url;
  return isRealVideoUrl(rawUrl);
}

export const ExplainrooStudioView: React.FC<ExplainrooStudioViewProps> = ({
  book,
  chapter,
  onSelectChapter,
  onNavigateTab
}) => {
  const { t, dir, language } = useLanguage();
  const isAr = language === 'ar';
  const videoRef = useRef<HTMLVideoElement>(null);

  // Active Controls Tab below the player: 'summary' | 'customize' | 'versions'
  const [activeControlTab, setActiveControlTab] = useState<'summary' | 'customize' | 'versions'>('summary');

  // Player & Ratio State
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  
  // Whiteboard theme: defaults to 'paper' (كراسة مسطرة)
  const [selectedTheme, setSelectedTheme] = useState<'paper' | 'chalk' | 'midnight' | 'clean'>(() => {
    return (localStorage.getItem('osera_video_theme') as any) || 'paper';
  });

  // Background Music Style
  const [musicStyle, setMusicStyle] = useState<string>(() => {
    return localStorage.getItem('osera_music_style') || 'warm';
  });

  // Video topic focus & pedagogical depth
  const [videoTopicOption, setVideoTopicOption] = useState<'masterclass' | 'exercises' | 'concepts' | 'reels' | 'shakhbata'>('shakhbata');

  // Ambient motion intensity (a studied beat every few seconds) and a target
  // length hint. Ambient runs by default; these tune it and how dense a long
  // video is, without ever truncating it.
  const [ambientIntensity, setAmbientIntensity] = useState<'calm' | 'normal' | 'lively' | 'off'>(() => {
    return (localStorage.getItem('osera_ambient_intensity') as any) || 'normal';
  });
  const [targetDurationMin, setTargetDurationMin] = useState<number>(() => {
    return Number(localStorage.getItem('osera_target_duration_min')) || 0;
  });

  // Teacher Personalization State
  const [showBranding, setShowBranding] = useState<boolean>(false);
  const [teacherName, setTeacherName] = useState<string>(() => {
    return localStorage.getItem('osera_teacher_name') || '';
  });
  const [teacherPhone, setTeacherPhone] = useState<string>(() => {
    return localStorage.getItem('osera_teacher_phone') || '';
  });
  const [subjectName, setSubjectName] = useState<string>(() => {
    return localStorage.getItem('osera_subject_name') || (book?.title || '');
  });

  // Save teacher branding to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('osera_video_theme', selectedTheme);
      localStorage.setItem('osera_music_style', musicStyle);
      localStorage.setItem('osera_teacher_name', teacherName);
      localStorage.setItem('osera_teacher_phone', teacherPhone);
      localStorage.setItem('osera_subject_name', subjectName);
      localStorage.setItem('osera_ambient_intensity', ambientIntensity);
      localStorage.setItem('osera_target_duration_min', String(targetDurationMin || 0));
    } catch (e) {}
  }, [selectedTheme, musicStyle, teacherName, teacherPhone, subjectName, ambientIntensity, targetDurationMin]);

  // Video Library & Playback State
  const [chapterVideos, setChapterVideos] = useState<any[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<any | null>(null);
  const [lessonVideoUrl, setLessonVideoUrl] = useState<string | null>(null);
  const [lessonVideoSizeMb, setLessonVideoSizeMb] = useState<number>(0);

  // 🚀 Realtime Multi-Chapter State Maps (Enables live badge updates with ZERO F5 refresh)
  const [chaptersVideoMap, setChaptersVideoMap] = useState<Record<string, any[]>>({});
  const [generatingChapterIds, setGeneratingChapterIds] = useState<Set<string>>(new Set());
  const activePollersRef = useRef<Map<string, ReturnType<typeof setInterval>>>(new Map());

  // Initialize and keep chaptersVideoMap updated from book.chapters + fresh server book state
  useEffect(() => {
    if (Array.isArray(book?.chapters)) {
      const initMap: Record<string, any[]> = {};
      for (const ch of book.chapters) {
        if (Array.isArray(ch.videos) && ch.videos.length > 0) {
          initMap[ch.id] = ch.videos.filter(isRealVideoItem);
        }
      }
      setChaptersVideoMap(prev => ({ ...initMap, ...prev }));
    }
    if (book?.id) {
      fetch(`/api/ebooks/${book.id}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          const freshChapters = data?.ebook?.chapters || data?.chapters;
          if (Array.isArray(freshChapters)) {
            const freshMap: Record<string, any[]> = {};
            for (const ch of freshChapters) {
              const list = Array.isArray(ch.videos) ? ch.videos.filter(isRealVideoItem) : [];
              if (list.length > 0) freshMap[ch.id] = list;
            }
            if (Object.keys(freshMap).length > 0) {
              setChaptersVideoMap(prev => ({ ...prev, ...freshMap }));
            }
          }
        })
        .catch(() => {});
    }
  }, [book?.id, book?.chapters]);

  // Clean up all active pollers on unmount
  useEffect(() => {
    return () => {
      activePollersRef.current.forEach((intervalId) => clearInterval(intervalId));
      activePollersRef.current.clear();
    };
  }, []);

  // Batch Video Generation State
  const [batchJob, setBatchJob] = useState<any | null>(null);
  const [isStartingBatch, setIsStartingBatch] = useState<boolean>(false);
  const [totalChaptersCount, setTotalChaptersCount] = useState<number>(0);
  const [chaptersWithVideoCount, setChaptersWithVideoCount] = useState<number>(0);

  // Live generation state
  const [isGeneratingLesson, setIsGeneratingLesson] = useState<boolean>(false);
  const [currentGeneratingChapterId, setCurrentGeneratingChapterId] = useState<string | null>(null);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [lessonProgress, setLessonProgress] = useState<number>(0);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Search input for chapters playlist
  const [searchQuery, setSearchQuery] = useState<string>('');

  const cleanChapterId = String(chapter?.id || 'chapter').replace(/[^a-zA-Z0-9_-]/g, '_');

  const posterSvg = useMemo(() => {
    return generateVideoPosterSvg(chapter?.title || '', book?.title || '', selectedTheme, aspectRatio);
  }, [chapter?.title, book?.title, selectedTheme, aspectRatio]);

  const fetchBatchStatus = async () => {
    try {
      const res = await fetch(`/api/osera-ai/batch-status/${book.id}`);
      if (res.ok) {
        const data = await res.json();
        setTotalChaptersCount(data.totalChaptersInBook || (book.chapters?.length || 0));
        setChaptersWithVideoCount(data.chaptersWithVideo || 0);
        if (data.job) {
          setBatchJob(data.job);
        }
      }
    } catch (e) {
      console.warn('Error fetching batch status:', e);
    }
  };

  const fetchChapterVideos = async (targetChapterId?: string) => {
    const chId = targetChapterId || chapter?.id;
    if (!chId) return;
    try {
      const res = await fetch(`/api/ebooks/${book.id}/chapters/${chId}/videos`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.videos)) {
          const realVideos = data.videos.filter(isRealVideoItem);
          setChaptersVideoMap(prev => ({
            ...prev,
            [chId]: realVideos
          }));
          if (chId === chapter?.id) {
            setChapterVideos(realVideos);
          }
          if (realVideos.length > 0) {
            const first = realVideos[0];
            const candidateUrl = first.videoUrl || first.url;
            if (isRealVideoUrl(candidateUrl)) {
              setSelectedVideo(first);
              setLessonVideoUrl(candidateUrl);
              if (first.aspectRatio) setAspectRatio(first.aspectRatio);
            } else {
              setSelectedVideo(null);
              setLessonVideoUrl(null);
            }
          } else {
            setSelectedVideo(null);
            setLessonVideoUrl(prev => (isRealVideoUrl(prev) ? prev : null));
          }
        }
      }
    } catch (e) {
      console.warn('Error fetching chapter videos:', e);
    }
  };

  const checkLessonVideoStatus = async () => {
    try {
      const res = await fetch(`/api/osera-ai/chapter-status/${cleanChapterId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.isReady && data.videoUrl && isRealVideoUrl(data.videoUrl)) {
          setLessonVideoUrl(data.videoUrl);
          setLessonVideoSizeMb(data.sizeMb || 0);
          setLessonProgress(100);
        } else if (!data.isReady || !data.videoUrl || !isRealVideoUrl(data.videoUrl)) {
          setLessonVideoUrl(prev => (isRealVideoUrl(prev) ? prev : null));
        }
      }
    } catch (e) {}
  };

  // Reset player and reload video upon chapter change
  useEffect(() => {
    setIsPlaying(false);
    setSelectedVideo(null);
    setLessonVideoUrl(null);
    setLessonProgress(0);
    setGenerationError(null);

    checkLessonVideoStatus();
    fetchChapterVideos();
    fetchBatchStatus();
  }, [chapter?.id, book?.id]);

  // Polling for batch status
  useEffect(() => {
    if (batchJob?.status === 'running') {
      const interval = setInterval(() => {
        fetchBatchStatus();
        fetchChapterVideos();
      }, 3500);
      return () => clearInterval(interval);
    }
  }, [batchJob?.status, book?.id]);

  // Trigger Playback safely without browser autoplay freezing
  const handleTogglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch((err) => {
        console.warn('Autoplay unmuted blocked, trying muted preview:', err);
        if (videoRef.current) {
          videoRef.current.muted = true;
          setIsMuted(true);
          videoRef.current.play().then(() => {
            setIsPlaying(true);
          }).catch(() => {});
        }
      });
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleUnmute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = false;
      setIsMuted(false);
    }
  };

  const handleSelectVideoFromLibrary = (vid: any) => {
    if (!isRealVideoItem(vid)) return;
    setSelectedVideo(vid);
    const url = vid.videoUrl || vid.url;
    if (url && isRealVideoUrl(url)) {
      setLessonVideoUrl(url);
      setLessonVideoSizeMb(vid.sizeMb || 0);
      if (vid.aspectRatio) setAspectRatio(vid.aspectRatio);
      setIsPlaying(false);
    }
  };

  const handleStartBatchVideoGeneration = async (forceAll = false) => {
    setIsStartingBatch(true);
    try {
      const computedTopic = videoTopicOption === 'shakhbata'
        ? 'أسلوب شخبطة والسبورة البيضاء: قصة تفاعلية وصور دلالية ومخططات وشرح عميق من 15 إلى 20 مشهداً يوضح كافة المفاهيم'
        : videoTopicOption === 'masterclass'
        ? 'حصة تدريسية شاملة وكاملة من 6 إلى 10 مشاهد تغطي كافة المفاهيم والقوانين والتمارين بالتفصيل الأكاديمي'
        : videoTopicOption === 'exercises' 
          ? 'حل بنك الأسئلة والتمارين بنظام الاستبعاد الذكي وتطبيق القوانين بالتفصيل' 
          : videoTopicOption === 'reels' 
            ? 'ملخص سريع ومركز للدرس كبسولة سريعة' 
            : 'شرح مفاهيم الدرس الأساسية والمصطلحات العلمية';

      const computedType = videoTopicOption === 'shakhbata' ? 'shakhbata' : videoTopicOption === 'reels' ? 'reels' : videoTopicOption === 'exercises' ? 'solutions' : 'explainer';

      const res = await fetch('/api/osera-ai/batch-generate-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          aspectRatio,
          videoTopic: computedTopic,
          videoType: computedType,
          theme: selectedTheme,
          musicStyle,
          teacherName,
          teacherPhone,
          subjectName,
          isDraft: true,
          onlyMissing: !forceAll,
          ambientIntensity,
          targetDurationMin: targetDurationMin || undefined
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.job) {
          setBatchJob(data.job);
        }
      }
    } catch (e) {
      console.error('Failed to trigger batch video generation:', e);
    } finally {
      setIsStartingBatch(false);
      fetchBatchStatus();
    }
  };

  const handleCancelBatchVideo = async () => {
    try {
      const res = await fetch(`/api/osera-ai/batch-cancel/${book.id}`, { method: 'POST' });
      if (res.ok) {
        fetchBatchStatus();
      }
    } catch (e) {}
  };

  // Trigger One-Click Generation for the current or a targeted chapter
  const handleGenerateLessonVideo = async (targetChapter?: Chapter) => {
    const target = targetChapter || chapter;
    if (!target) return;
    const targetId = target.id;

    // 🚀 Multi-Chapter Queue: Track generating chapters independently so buttons are NEVER globally locked
    setGeneratingChapterIds(prev => new Set(prev).add(targetId));

    if (targetId === chapter?.id) {
      setIsGeneratingLesson(true);
      setCurrentGeneratingChapterId(targetId);
      setGenerationError(null);
      setLessonProgress(15);
      setGenerationStep('جاري تحليل الدرس وتأليف الشرح البصري والسبورة...');
    }

    const clientRunId = `run_${Date.now()}`;

    const computedTopic = videoTopicOption === 'shakhbata'
      ? 'أسلوب شخبطة والسبورة البيضاء: قصة تفاعلية وصور دلالية ومخططات وشرح عميق من 15 إلى 20 مشهداً يوضح كافة المفاهيم'
      : videoTopicOption === 'masterclass'
      ? 'حصة تدريسية شاملة وكاملة من 6 إلى 10 مشاهد تغطي كافة المفاهيم والقوانين والتمارين بالتفصيل الأكاديمي'
      : videoTopicOption === 'exercises' 
        ? 'حل بنك الأسئلة والتمارين بنظام الاستبعاد الذكي وتطبيق القوانين بالتفصيل' 
        : videoTopicOption === 'reels' 
          ? 'ملخص سريع ومركز للدرس كبسولة سريعة' 
          : 'شرح مفاهيم الدرس الأساسية والمصطلحات العلمية';

    const computedType = videoTopicOption === 'shakhbata' ? 'shakhbata' : videoTopicOption === 'reels' ? 'reels' : videoTopicOption === 'exercises' ? 'solutions' : 'explainer';

    const handleJobComplete = async (chId: string, videoUrl: string, sizeMb: number) => {
      // Clear this chapter's active poller
      const pollerId = activePollersRef.current.get(chId);
      if (pollerId) {
        clearInterval(pollerId);
        activePollersRef.current.delete(chId);
      }

      const matchedCh = (book.chapters || []).find((c: any) => c.id === chId);
      const newVideoObj = {
        id: `vid_${Date.now()}`,
        title: matchedCh?.title || 'فيديو الشرح التفاعلي',
        description: 'فيديو شرح وتلخيص الدرس بأسلوب الشخبطة والسبورة البيضاء',
        url: videoUrl,
        videoUrl: videoUrl,
        sizeMb: sizeMb || 0,
        createdAt: new Date().toISOString()
      };

      // 1. Immediately update chaptersVideoMap in state so the badge turns to green "معروض | 200 ثانية" instantly with ZERO F5
      setChaptersVideoMap(prev => ({
        ...prev,
        [chId]: [newVideoObj, ...(prev[chId] || [])]
      }));

      // 2. Also update in-place in book.chapters
      if (matchedCh) {
        matchedCh.videos = [newVideoObj, ...(matchedCh.videos || []).filter((v: any) => v.id !== newVideoObj.id)];
      }

      // 3. Remove chapter from generatingChapterIds so "توليد... 🔄" disappears immediately
      setGeneratingChapterIds(prev => {
        const next = new Set(prev);
        next.delete(chId);
        return next;
      });

      // 4. If current active chapter is this target, update the player
      if (chId === chapter?.id) {
        setLessonVideoUrl(videoUrl + '?t=' + Date.now());
        setLessonVideoSizeMb(sizeMb || 0);
        setLessonProgress(100);
        setGenerationStep('اكتمل توليد فيديو الحصة بنجاح! 🎉');
        setIsGeneratingLesson(false);
        setCurrentGeneratingChapterId(null);
        await fetchChapterVideos(chId);
      }
      await fetchBatchStatus();
    };

    const handleJobFailed = (chId: string, message: string) => {
      const pollerId = activePollersRef.current.get(chId);
      if (pollerId) {
        clearInterval(pollerId);
        activePollersRef.current.delete(chId);
      }

      setGeneratingChapterIds(prev => {
        const next = new Set(prev);
        next.delete(chId);
        return next;
      });

      if (chId === chapter?.id) {
        setGenerationError(message || 'تعذر توليد الفيديو، يرجى المحاولة مرة أخرى.');
        setGenerationStep('حدث خطأ أثناء العملية.');
        setIsGeneratingLesson(false);
        setCurrentGeneratingChapterId(null);
      }
    };

    // Poll the dedicated async job endpoint independently per chapter
    const pollJob = (chId: string, jobId: string) => {
      const existing = activePollersRef.current.get(chId);
      if (existing) clearInterval(existing);

      const pollIntervalId = setInterval(async () => {
        try {
          const statusRes = await fetch(`/api/video-jobs/${encodeURIComponent(jobId)}`);
          const contentType = statusRes.headers.get('content-type') || '';
          if (!statusRes.ok || !contentType.includes('application/json')) return;
          const statusData = await statusRes.json();
          if (!statusData || typeof statusData !== 'object') return;

          if (chId === chapter?.id) {
            if (typeof statusData.step === 'string' && statusData.step) setGenerationStep(statusData.step);
            if (typeof statusData.progress === 'number' && statusData.progress > 0) {
              setLessonProgress(statusData.progress);
            }
          }

          if (statusData.status === 'completed' && statusData.videoUrl) {
            await handleJobComplete(chId, statusData.videoUrl, statusData.sizeMb);
          } else if (statusData.status === 'failed') {
            handleJobFailed(chId, statusData.error || statusData.step);
          } else if (book?.id) {
            // Also probe chapter videos endpoint in case Inngest finished and saved directly to disk/Supabase
            const chVidRes = await fetch(`/api/ebooks/${book.id}/chapters/${chId}/videos`).catch(() => null);
            if (chVidRes && chVidRes.ok) {
              const chVidData = await chVidRes.json().catch(() => null);
              const firstVid = Array.isArray(chVidData?.videos) ? chVidData.videos.find(isRealVideoItem) : null;
              if (firstVid) {
                await handleJobComplete(chId, firstVid.videoUrl || firstVid.url, firstVid.sizeMb);
              }
            }
          }
        } catch (pollErr) {
          // Transient network/proxy hiccup — keep polling, never crash
        }
      }, 2500);

      activePollersRef.current.set(chId, pollIntervalId);
    };

    try {
      const response = await fetch('/api/osera-ai/generate-lesson-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          chapterId: target.id,
          chapterTitle: target.title,
          chapterContent: target.content,
          aspectRatio,
          videoTopic: computedTopic,
          videoType: computedType,
          theme: selectedTheme,
          musicStyle,
          teacherName,
          teacherPhone,
          subjectName,
          isDraft: true,
          force: true,
          ambientIntensity,
          targetDurationMin: targetDurationMin || undefined,
          runId: clientRunId
        })
      });

      // 🛡️ Guard: only parse JSON when the server actually returned JSON
      const respContentType = response.headers.get('content-type') || '';
      if (!response.ok || !respContentType.includes('application/json')) {
        handleJobFailed(targetId, 'تعذر بدء توليد الفيديو على الخادم، يرجى المحاولة مرة أخرى.');
        return;
      }

      const data = await response.json();

      // Legacy synchronous shape (defensive fallback): server returned the finished video directly
      if (data && data.success && data.videoUrl) {
        await handleJobComplete(targetId, data.videoUrl, data.video?.sizeMb || 0);
        return;
      }

      // Async job shape: { jobId } was returned immediately → begin polling
      if (data && data.jobId) {
        pollJob(targetId, data.jobId);
        return;
      }

      handleJobFailed(targetId, (data && data.error) || 'تعذر توليد الفيديو، يرجى المحاولة مرة أخرى.');
    } catch (err: any) {
      handleJobFailed(targetId, err?.message || 'تعذر الاتصال بالخادم.');
    }
  };

  // Helper to determine chapter video readiness (using live chaptersVideoMap state)
  const isChapterReady = (ch: Chapter) => {
    const list = chaptersVideoMap[ch.id];
    if (Array.isArray(list) && list.some(isRealVideoItem)) return true;
    if (ch.id === chapter?.id && lessonVideoUrl && isRealVideoUrl(lessonVideoUrl)) return true;
    if (Array.isArray(ch.videos) && ch.videos.some((v: any) => isRealVideoItem(v))) return true;
    if (batchJob?.videosCreated?.some((v: any) => v.chapterId === ch.id)) return true;
    return false;
  };

  // Helper to check if chapter is actively generating
  const isChapterGenerating = (ch: Chapter) => {
    if (generatingChapterIds.has(ch.id)) {
      return true;
    }
    if (batchJob?.status === 'running' && (batchJob.currentChapterId === ch.id || batchJob.currentChapterTitle === ch.title)) {
      return true;
    }
    return false;
  };

  const getChapterDurationBadge = (ch: Chapter) => {
    const list = chaptersVideoMap[ch.id] || ch.videos || [];
    const realVideos = Array.isArray(list) ? list.filter(isRealVideoItem) : [];
    if (realVideos.length > 0) {
      const rawDur = realVideos[0].duration || (realVideos[0].aspectRatio === '9:16' ? '1:30' : '3:45');
      return isAr ? rawDur : String(rawDur).replace(/\s*ثانية/g, 's').replace(/\s*د$/g, 'm');
    }
    const created = batchJob?.videosCreated?.find((v: any) => v.chapterId === ch.id);
    if (created?.sizeMb) {
      return `${created.sizeMb} MB`;
    }
    return isAr ? '3:45 د' : '3:45m';
  };

  // Filtered chapters for playlist
  const filteredChapters = useMemo(() => {
    const list = book?.chapters || [];
    if (!searchQuery.trim()) return list;
    return list.filter(c => c.title.toLowerCase().includes(searchQuery.trim().toLowerCase()));
  }, [book?.chapters, searchQuery]);

  const currentChapterIndex = useMemo(() => {
    return (book?.chapters || []).findIndex(c => c.id === chapter?.id);
  }, [book?.chapters, chapter?.id]);

  const keyTakeaways = useMemo(() => {
    return extractKeyTakeaways(chapter?.content, chapter?.summary);
  }, [chapter?.content, chapter?.summary]);

  const isCurrentGenerating = isGeneratingLesson && (!currentGeneratingChapterId || currentGeneratingChapterId === chapter?.id);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 pb-16 pt-1 text-start" dir={dir}>
      
      {/* ========================================================= */}
      {/* 1. TOP BAR: TITLE, DURATION/STATUS, DOWNLOAD, BATCH PROG */}
      {/* ========================================================= */}
      <header className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold text-indigo-700 bg-indigo-50/80 px-2.5 py-1 rounded-xl border border-indigo-100">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>{book?.title || 'المقرر الدراسي'}</span>
            </span>
            <span className="text-slate-300 font-bold">•</span>
            <span className="font-bold text-slate-500 text-[11px]">
              {isAr
                ? `الفصل ${(currentChapterIndex >= 0 ? currentChapterIndex + 1 : 1)} من ${(totalChaptersCount || book?.chapters?.length || 1)}`
                : `Lesson ${(currentChapterIndex >= 0 ? currentChapterIndex + 1 : 1)} of ${(totalChaptersCount || book?.chapters?.length || 1)}`}
            </span>
            <span className="text-slate-300 font-bold">•</span>

            {/* Video Status Badge */}
            {isCurrentGenerating ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-700 text-[11px] font-black animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin text-amber-600" />
                <span>{isAr ? `جاري التوليد (${lessonProgress}%)` : `Generating (${lessonProgress}%)`}</span>
              </span>
            ) : lessonVideoUrl ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-black">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isAr ? 'جاهز للمشاهدة' : 'Ready'} {selectedVideo?.duration ? `(${selectedVideo.duration})` : ''}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-500 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span>{isAr ? 'في انتظار التوليد' : 'Pending'}</span>
              </span>
            )}
          </div>

          <h1 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight leading-snug" dir="auto">
            {chapter?.title || (isAr ? 'عنوان الفصل الدراسي' : 'Lesson Title')}
          </h1>
        </div>

        {/* Right Section: Batch Progress & MP4 Download */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Batch progress indicator pill */}
          <div 
            onClick={() => setActiveControlTab('customize')}
            className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-indigo-50/50 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>{isAr ? 'إنجاز المقرر:' : 'Progress:'}</span>
            <span className="font-mono text-emerald-600 font-black">
              {chaptersWithVideoCount}/{totalChaptersCount || book?.chapters?.length || 0}
            </span>
            <span className="text-slate-400 text-[11px]">{isAr ? 'فيديو' : 'videos'}</span>
          </div>

          {/* MP4 Download Button */}
          {lessonVideoUrl && (
            <a
              href={lessonVideoUrl}
              download={`شرح_${chapter?.title || 'الدرس'}.mp4`}
              className="px-4 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition flex items-center gap-1.5 shadow-sm active:scale-98 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-300" />
              <span>تحميل MP4</span>
            </a>
          )}
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2. SPLIT STAGE: CINEMA PLAYER (70%) + PLAYLIST (30%)     */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT / HERO: CINEMA VIDEO PLAYER (Col 1 to 8: ~67-70%) */}
        <section className="lg:col-span-8 space-y-4">
          
          <div className="bg-slate-950 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl relative">
            
            {/* Player Top Utility Overlay */}
            <div className="px-4 py-2.5 bg-slate-900/90 border-b border-white/5 flex items-center justify-between text-xs font-bold text-slate-300">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] text-slate-300 font-mono">1080p FHD Cinema</span>
                {lessonVideoSizeMb > 0 && (
                  <span className="text-[10px] text-slate-500 font-mono">({lessonVideoSizeMb} MB)</span>
                )}
              </div>

              {/* Aspect ratio toggle: 16:9 Whiteboard vs 9:16 Mobile Reels */}
              <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                <button
                  type="button"
                  onClick={() => setAspectRatio('16:9')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                    aspectRatio === '16:9'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  <span>16:9 سبورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio('9:16')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                    aspectRatio === '9:16'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  <span>9:16 ريلز</span>
                </button>
              </div>
            </div>

            {/* Video Canvas Stage */}
            <div className={`w-full ${
              aspectRatio === '9:16' 
                ? 'min-h-[460px] sm:min-h-[540px] flex items-center justify-center p-4 bg-radial from-slate-900 via-slate-950 to-black' 
                : 'aspect-video bg-black'
            } flex items-center justify-center relative`}>
              
              {lessonVideoUrl && isRealVideoUrl(lessonVideoUrl) ? (
                <div className={`relative ${aspectRatio === '9:16' ? 'w-full max-w-[320px] aspect-[9/16] rounded-2xl overflow-hidden shadow-2xl border border-slate-700 ring-2 ring-indigo-500/20' : 'w-full h-full'}`}>
                  <video 
                    ref={videoRef}
                    key={`${lessonVideoUrl}_${aspectRatio}`}
                    controls 
                    playsInline
                    preload="metadata"
                    poster={posterSvg}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    className="w-full h-full object-contain"
                  >
                    <source src={lessonVideoUrl} type="video/mp4" />
                    متصفحك لا يدعم تشغيل الفيديو.
                  </video>

                  {/* Custom Play Overlay (eliminates the frozen black 0:00 screen & solves unmuted autoplay policy) */}
                  {!isPlaying && (
                    <div 
                      onClick={handleTogglePlay}
                      className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/45 hover:bg-black/35 backdrop-blur-[1.5px] transition-all cursor-pointer group"
                    >
                      <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-2xl shadow-indigo-500/50 group-hover:scale-110 group-hover:shadow-indigo-500/80 transition-all duration-300">
                        <Play className="w-8 h-8 sm:w-9 sm:h-9 fill-white translate-x-0.5" />
                      </div>
                      
                      <div className="mt-4 text-center px-4">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/60 text-white text-xs font-black backdrop-blur-md border border-white/10 shadow-lg">
                          <span>انقر لتشغيل فيديو الحصة بالصوت الكامل ▶</span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Audio unmute floating prompt if browser forced muted preview */}
                  {isPlaying && isMuted && (
                    <button
                      type="button"
                      onClick={handleUnmute}
                      className="absolute bottom-16 right-4 z-20 px-3 py-1.5 rounded-full bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xl backdrop-blur-sm animate-bounce cursor-pointer"
                    >
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>انقر لتفعيل الصوت 🔊</span>
                    </button>
                  )}
                </div>
              ) : (
                /* Clean branded state with poster and inviting CTA */
                <div className={`relative ${aspectRatio === '9:16' ? 'w-full max-w-[320px] aspect-[9/16] rounded-2xl' : 'w-full h-full'} overflow-hidden flex items-center justify-center`}>
                  {posterSvg && (
                    <img 
                      src={posterSvg} 
                      alt={chapter?.title || 'غلاف الفصل'} 
                      className="absolute inset-0 w-full h-full object-cover opacity-35 filter blur-[1px]"
                    />
                  )}
                  <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px]" />
                  <div className="relative z-10 text-center p-6 space-y-4 max-w-md animate-fade-in">
                    <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-3xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center mx-auto text-indigo-300 shadow-xl backdrop-blur-md">
                      <Video className="w-8 h-8 sm:w-9 sm:h-9" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base sm:text-lg font-black text-white drop-shadow-sm">
                        {isAr ? 'لم يتم توليد فيديو لهذا الفصل بعد — اضغط للتوليد الفوري' : 'No video generated for this lesson yet'}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
                        {isAr
                          ? 'استخدم استوديو الشخبطة والسبورة الذكية لإنتاج فيديو شرح احترافي يربط المفاهيم والتمارين.'
                          : 'Use the AI Whiteboard Studio to generate an animated explainer video connecting key concepts and exercises.'}
                      </p>
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleGenerateLessonVideo()}
                        disabled={isGeneratingLesson}
                        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs sm:text-sm font-black shadow-xl shadow-indigo-600/40 transition active:scale-98 flex items-center justify-center gap-2 mx-auto cursor-pointer disabled:opacity-50"
                      >
                        <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                        <span>{isAr ? 'توليد فيديو الشرح الآن' : 'Generate Explainer Video Now'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* 3. TABBED CONTROLS BAR (ELIMINATES 1500px VERTICAL SCROLL) */}
          {/* ========================================================= */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
            
            {/* Tabs Navigation Header */}
            <div className="flex border-b border-slate-100 bg-slate-50/70 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveControlTab('summary')}
                className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeControlTab === 'summary'
                    ? 'bg-white text-indigo-600 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>{isAr ? 'ملخص ونقاط الدرس' : 'Lesson Summary & Points'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveControlTab('customize')}
                className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeControlTab === 'customize'
                    ? 'bg-white text-indigo-600 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>{isAr ? 'استوديو تخصيص التوليد' : 'Customize Studio'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveControlTab('versions')}
                className={`flex-1 py-2.5 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                  activeControlTab === 'versions'
                    ? 'bg-white text-indigo-600 shadow-xs border border-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>{isAr ? 'إصدارات الفيديو' : 'Video Versions'} ({chapterVideos.length})</span>
              </button>
            </div>

            {/* TAB 1: LESSON OUTLINE / KEY TAKEAWAYS */}
            {activeControlTab === 'summary' && (
              <div className="p-5 sm:p-6 space-y-5 animate-fade-in">
                {/* Chapter Summary Box */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-indigo-600" />
                    <span>{isAr ? 'مستخلص وموجز الدرس:' : 'Lesson Summary:'}</span>
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-200/70" dir="auto">
                    {chapter?.summary || (isAr ? 'يستعرض هذا الفصل المفاهيم العلمية الأساسية، مع تطبيق أمثلة توضيحية وتمارين تدريبية لترسيخ الفهم والاستيعاب الكامل.' : 'This lesson covers the core scientific concepts with illustrative examples and practice exercises.')}
                  </p>
                </div>

                {/* Key Takeaways & Core Concepts */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{isAr ? 'أبرز النقاط المستفادة والمفاهيم الجوهرية:' : 'Key Takeaways & Core Concepts:'}</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {keyTakeaways.map((point, idx) => (
                      <div 
                        key={idx}
                        className="p-3 rounded-2xl bg-white border border-slate-200/80 hover:border-indigo-300 transition flex items-start gap-2.5 shadow-2xs"
                      >
                        <span className="w-5 h-5 rounded-lg bg-indigo-50 text-indigo-700 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-xs font-bold text-slate-800 leading-snug break-words min-w-0" dir="auto">
                          {point}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Navigation Action Buttons */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{isAr ? 'الوقت المقدر للشرح: ~3 إلى 5 دقائق' : 'Est. explanation time: ~3–5 min'}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {onNavigateTab && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('read')}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-600" />
                          <span>{isAr ? 'قراءة نص الفصل' : 'Read Lesson Text'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('practice')}
                          className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{isAr ? 'حل تمارين الدرس' : 'Solve Lesson Exercises'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: GENERATOR SETTINGS & WHITEBOARD THEMES */}
            {activeControlTab === 'customize' && (
              <div className="p-5 sm:p-6 space-y-6 animate-fade-in">
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* A. Whiteboard Theme Selection */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-indigo-600" />
                      <span>{isAr ? 'مظهر السبورة وطريقة العرض:' : 'Whiteboard Theme & Visual Style:'}</span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTheme('paper')}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          selectedTheme === 'paper'
                            ? 'bg-amber-50 text-amber-950 border-amber-400 ring-2 ring-amber-300 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-xl bg-amber-100 flex items-center justify-center text-sm shrink-0">📜</span>
                        <div>
                          <div className="text-xs font-bold">{isAr ? 'كراسة مسطرة' : 'Lined Notebook'}</div>
                          <div className="text-[10px] text-amber-700/80 font-normal">{isAr ? 'دفتر مدرسي مريح ⭐' : 'Warm study paper'}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTheme('chalk')}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          selectedTheme === 'chalk'
                            ? 'bg-emerald-50 text-emerald-950 border-emerald-500 ring-2 ring-emerald-300 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-xl bg-emerald-800 text-emerald-100 flex items-center justify-center text-xs shrink-0 font-bold">✎</span>
                        <div>
                          <div className="text-xs font-bold">{isAr ? 'سبورة خضراء' : 'Green Chalkboard'}</div>
                          <div className="text-[10px] text-emerald-700 font-normal">{isAr ? 'طباشير كلاسيك' : 'Classic chalk'}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTheme('midnight')}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          selectedTheme === 'midnight'
                            ? 'bg-slate-900 text-cyan-200 border-cyan-500 ring-2 ring-cyan-400 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-xl bg-slate-800 text-cyan-300 flex items-center justify-center text-xs shrink-0 font-bold">⚡</span>
                        <div>
                          <div className="text-xs font-bold">{isAr ? 'شاشة آيباد داكنة' : 'Dark iPad Screen'}</div>
                          <div className="text-[10px] opacity-80 font-normal">{isAr ? 'عصري ومضيء' : 'Modern & crisp'}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTheme('clean')}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          selectedTheme === 'clean'
                            ? 'bg-blue-50 text-blue-950 border-blue-400 ring-2 ring-blue-300 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-xs shrink-0 font-bold">💎</span>
                        <div>
                          <div className="text-xs font-bold">{isAr ? 'رقمي ناصع' : 'Crisp Digital'}</div>
                          <div className="text-[10px] text-blue-600 font-normal">{isAr ? 'خلفية بيضاء نقية' : 'Pure white canvas'}</div>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* B. Pedagogical Depth */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-purple-600" />
                        <span>{isAr ? 'العمق التدريسي وعدد المشاهد:' : 'Teaching Depth & Scenes:'}</span>
                      </label>
                      <span className="text-[10px] text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                        {isAr
                          ? (videoTopicOption === 'shakhbata' ? '🎨 15 - 20 مشهداً' : videoTopicOption === 'masterclass' ? '🔥 6 - 10 مشاهد' : videoTopicOption === 'exercises' ? '🎯 4 - 6 أسئلة' : videoTopicOption === 'concepts' ? '📺 6 - 8 مشاهد' : '⚡ 3 - 5 مشاهد')
                          : (videoTopicOption === 'shakhbata' ? '15 - 20 scenes' : videoTopicOption === 'masterclass' ? '6 - 10 scenes' : videoTopicOption === 'exercises' ? '4 - 6 questions' : '6 - 8 scenes')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => { setAspectRatio('16:9'); setVideoTopicOption('shakhbata'); setSelectedTheme('paper'); setMusicStyle('warm'); }}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 sm:col-span-2 ${
                          aspectRatio === '16:9' && videoTopicOption === 'shakhbata'
                            ? 'bg-amber-600 text-white border-amber-600 ring-2 ring-amber-400 font-black shadow-xs'
                            : 'bg-amber-50/70 text-amber-950 border-amber-200 font-bold hover:bg-amber-100/80'
                        }`}
                      >
                        <span className="text-xl shrink-0">🎨</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black">{isAr ? 'أسلوب شخبطة والسبورة (Storytelling)' : 'Doodle & Whiteboard Storytelling'}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${aspectRatio === '16:9' && videoTopicOption === 'shakhbata' ? 'bg-white/20 text-white' : 'bg-amber-200 text-amber-900'}`}>{isAr ? 'الأفضل ✨' : 'Best'}</span>
                          </div>
                          <div className="text-[10px] opacity-90 font-normal">{isAr ? 'سرد قصصي ومخططات ورسم متحرك (15-20 مشهداً)' : 'Visual storytelling, diagrams & animation (15-20 scenes)'}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setAspectRatio('16:9'); setVideoTopicOption('masterclass'); }}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          aspectRatio === '16:9' && videoTopicOption === 'masterclass'
                            ? 'bg-purple-700 text-white border-purple-700 ring-2 ring-purple-400 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-base shrink-0">🏆</span>
                        <div>
                          <div className="text-xs font-black">{isAr ? 'حصة كاملة مركزة' : 'Focused Masterclass'}</div>
                          <div className="text-[10px] opacity-85 font-normal">{isAr ? '6 إلى 10 مشاهد أكاديمية' : '6 to 10 academic scenes'}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setAspectRatio('16:9'); setVideoTopicOption('exercises'); }}
                        className={`p-3 rounded-2xl border text-start transition cursor-pointer flex items-center gap-2.5 ${
                          aspectRatio === '16:9' && videoTopicOption === 'exercises'
                            ? 'bg-emerald-600 text-white border-emerald-600 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-base shrink-0">🎯</span>
                        <div>
                          <div className="text-xs font-bold">{isAr ? 'حل بنك الأسئلة' : 'Question Bank Walkthrough'}</div>
                          <div className="text-[10px] opacity-85 font-normal">{isAr ? 'استبعاد ذكي وتظليل الإجابة' : 'Smart elimination & highlights'}</div>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* C. Soundtrack Selection */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Music className="w-4 h-4 text-amber-600" />
                      <span>{isAr ? 'الموسيقى التصويرية المصاحبة:' : 'Background Soundtrack:'}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { id: 'warm', label: isAr ? 'كلاسيكي دافئ' : 'Warm Classic', desc: isAr ? 'كمان وبيانو' : 'Strings & Piano', icon: '🎻' },
                      { id: 'calm', label: isAr ? 'هادئ تأملي' : 'Calm Focus', desc: isAr ? 'استرخاء' : 'Relaxing', icon: '🎹' },
                      { id: 'upbeat', label: isAr ? 'حماسي نشط' : 'Upbeat Energy', desc: isAr ? 'إيقاع تحفيزي' : 'Motivating', icon: '⚡' },
                      { id: 'tech', label: isAr ? 'تقني عصري' : 'Modern Tech', desc: isAr ? 'إلكتروني' : 'Electronic', icon: '💻' },
                      { id: 'none', label: isAr ? 'بدون موسيقى' : 'No Music', desc: isAr ? 'صوت الإلقاء فقط' : 'Voice only', icon: '🔇' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMusicStyle(m.id)}
                        className={`p-2.5 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                          musicStyle === m.id
                            ? 'bg-amber-500/10 text-amber-900 border-amber-500 ring-2 ring-amber-400 font-black shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-sm">{m.icon}</span>
                        <span className="text-xs font-bold">{m.label}</span>
                        <span className="text-[9px] opacity-75 font-normal">{m.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* C2. Ambient motion intensity & target length */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>{isAr ? 'حيوية الحركة والخلفية (نبضة كل بضع ثوانٍ):' : 'Motion Intensity:'}</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'calm', label: isAr ? 'هادئة' : 'Calm', desc: isAr ? 'نبضة كل 4ث' : '4s pulse', icon: '🌙' },
                      { id: 'normal', label: isAr ? 'متوازنة' : 'Balanced', desc: isAr ? 'نبضة كل 3ث' : '3s pulse', icon: '✨' },
                      { id: 'lively', label: isAr ? 'حيوية' : 'Lively', desc: isAr ? 'نبضة كل 2ث' : '2s pulse', icon: '⚡' },
                      { id: 'off', label: isAr ? 'بدون' : 'Static', desc: isAr ? 'حركة ثابتة' : 'No pulse', icon: '⏸️' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAmbientIntensity(m.id as any)}
                        className={`p-2.5 rounded-2xl border text-center transition cursor-pointer flex flex-col items-center justify-center gap-0.5 ${ambientIntensity === m.id ? 'bg-indigo-500/10 text-indigo-900 border-indigo-500 ring-2 ring-indigo-400 font-black shadow-xs' : 'bg-white text-slate-700 border-slate-200 font-bold hover:bg-slate-50'}`}
                      >
                        <span className="text-sm">{m.icon}</span>
                        <span className="text-xs font-bold">{m.label}</span>
                        <span className="text-[9px] opacity-75 font-normal">{m.desc}</span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <label className="text-xs font-black text-slate-800 flex items-center gap-1.5 shrink-0">
                      <Clock className="w-4 h-4 text-indigo-600" />
                      <span>{isAr ? 'الطول المستهدف (اختياري):' : 'Target Duration (optional):'}</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={targetDurationMin}
                        onChange={(e) => setTargetDurationMin(Number(e.target.value))}
                        className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value={0}>{isAr ? 'تلقائي (حسب الدرس)' : 'Auto (by lesson)'}</option>
                        <option value={3}>{isAr ? '٣ دقائق' : '3 min'}</option>
                        <option value={5}>{isAr ? '٥ دقائق' : '5 min'}</option>
                        <option value={8}>{isAr ? '٨ دقائق' : '8 min'}</option>
                        <option value={10}>{isAr ? '١٠ دقائق' : '10 min'}</option>
                      </select>
                      <span className="text-[10px] text-slate-500 font-normal">{isAr ? 'يزيد كثافة المحتوى ولا يقطع الفيديو' : 'Adjusts content depth'}</span>
                    </div>
                  </div>
                </div>

                {/* D. Teacher Branding (Collapsible) */}
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowBranding(!showBranding)}
                    className="text-xs font-bold text-slate-600 hover:text-indigo-600 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{isAr ? 'إضافة هوية المعلم ورقم التواصل أسفل الفيديو (اختياري)' : 'Add Teacher Branding & Contact (optional)'}</span>
                    {showBranding ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showBranding && (
                    <div className="mt-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">{isAr ? 'اسم المعلم:' : 'Teacher Name:'}</label>
                        <input
                          type="text"
                          value={teacherName}
                          onChange={(e) => setTeacherName(e.target.value)}
                          placeholder={isAr ? 'مثال: أ/ أسامة مصطفى' : 'e.g. Mr. Osama'}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">{isAr ? 'المادة أو المقرر:' : 'Subject / Course:'}</label>
                        <input
                          type="text"
                          value={subjectName}
                          onChange={(e) => setSubjectName(e.target.value)}
                          placeholder={book?.title || (isAr ? 'رياضيات' : 'ICT / Math')}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">{isAr ? 'رقم التواصل / الحجز:' : 'Contact Phone:'}</label>
                        <input
                          type="text"
                          value={teacherPhone}
                          onChange={(e) => setTeacherPhone(e.target.value)}
                          placeholder="010XXXXXXXX"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500 text-left ltr font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* E. Live Progress Indicator */}
                {isGeneratingLesson && (
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between text-xs font-black text-indigo-950">
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
                        <span>{generationStep || 'جاري إنتاج فيديو الحصة...'}</span>
                      </div>
                      <span className="font-mono text-indigo-600">{lessonProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-indigo-200/60 overflow-hidden">
                      <div 
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{ width: `${lessonProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {generationError && (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{generationError}</span>
                  </div>
                )}

                {/* F. The Primary Hero Generate Button */}
                <div>
                  <button
                    type="button"
                    onClick={() => handleGenerateLessonVideo()}
                    disabled={isGeneratingLesson}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-sm shadow-xl shadow-indigo-600/20 transition active:scale-98 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingLesson ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin text-amber-300" />
                        <span>{isAr ? 'جاري معالجة فيديو الحصة والريندر... يرجى الانتظار' : 'Rendering lesson video... Please wait'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5 text-amber-300" />
                        <span>{isAr ? 'توليد فيديو هذا الفصل بالخيارات المحددة 🚀' : 'Generate Lesson Video with Selected Options'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* G. Background Batch Video Queue Accordion */}
                <div className="pt-3 border-t border-slate-100">
                  <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 rounded-2xl p-4 text-white space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                        <div>
                          <h5 className="text-xs sm:text-sm font-black">
                            {isAr ? 'توليد فيديوهات المنهج كاملاً في الخلفية (Batch Video Engine)' : 'Batch Video Engine — Generate All Lessons'}
                          </h5>
                          <p className="text-[10px] text-slate-300">
                            {isAr
                              ? `معالجة متتابعة للفصول دون استهلاك موارد جهازك، جاهز: ${chaptersWithVideoCount} من ${totalChaptersCount || book?.chapters?.length || 0}`
                              : `Sequential cloud rendering • Ready: ${chaptersWithVideoCount} / ${totalChaptersCount || book?.chapters?.length || 0}`}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStartBatchVideoGeneration(false)}
                        disabled={isStartingBatch || isGeneratingLesson}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shrink-0"
                      >
                        {isStartingBatch ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        <span>{isAr ? 'توليد باقي الفصول' : 'Generate Remaining'}</span>
                      </button>
                    </div>

                    {batchJob?.status === 'running' && (
                      <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                          <span className="line-clamp-1">{batchJob.currentStep || (isAr ? 'جاري معالجة الفصول...' : 'Processing chapters...')}</span>
                          <span>{batchJob.progressPercent || 0}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div 
                            className="h-full bg-amber-400 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(5, batchJob.progressPercent || 0)}%` }}
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={handleCancelBatchVideo}
                            className="text-[10px] text-rose-400 hover:text-rose-300 font-bold"
                          >
                            {isAr ? 'إيقاف مؤقت للدفعة' : 'Pause Batch'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: VIDEO VERSIONS HISTORY */}
            {activeControlTab === 'versions' && (
              <div className="p-5 sm:p-6 space-y-4 animate-fade-in">
                {chapterVideos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {chapterVideos.map((vid: any, idx: number) => {
                      const isCurrent = (vid.videoUrl || vid.url) === lessonVideoUrl;
                      const isVertical = vid.aspectRatio === '9:16';
                      return (
                        <div
                          key={vid.id || idx}
                          onClick={() => handleSelectVideoFromLibrary(vid)}
                          className={`p-3.5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                            isCurrent
                              ? 'border-indigo-600 bg-indigo-50/50 shadow-xs ring-2 ring-indigo-500/20'
                              : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                              isVertical ? 'bg-purple-100 text-purple-700' : 'bg-indigo-100 text-indigo-700'
                            }`}>
                              {isVertical ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                              <span>{isVertical ? (isAr ? '9:16 ريلز' : '9:16 Reels') : (isAr ? '16:9 سبورة' : '16:9 Board')}</span>
                            </span>

                            {vid.theme && (
                              <span className="text-[10px] font-bold text-slate-500">
                                {vid.theme}
                              </span>
                            )}

                            <span className="text-[10px] text-slate-400 font-mono">
                              {vid.duration || (isAr ? '3:45 د' : '3:45m')}
                            </span>
                          </div>

                          <h5 className="text-xs font-bold text-slate-900 line-clamp-1">
                            {vid.title || (isAr ? `إصدار الشرح ${idx + 1}` : `Video Version ${idx + 1}`)}
                          </h5>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                            <span className="text-[10px] text-slate-400">
                              {vid.sizeMb ? `${vid.sizeMb} MB` : ''}
                            </span>

                            <button
                              type="button"
                              className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                                isCurrent
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-600 hover:text-white'
                              }`}
                            >
                              {isCurrent ? (isAr ? 'معروض الآن' : 'Playing') : (isAr ? 'عرض بالمشغل ▶' : 'Play ▶')}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <Layers className="w-6 h-6" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-slate-700">{isAr ? 'لا توجد إصدارات فيديو محفوظة بعد' : 'No saved video versions yet'}</h5>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isAr ? 'سيظهر هنا أرشيف كافة الفيديوهات المولدة لهذا الفصل بعد توليدها.' : 'All generated video versions for this lesson will appear here.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveControlTab('customize')}
                      className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
                    >
                      {isAr ? 'الانتقال إلى تبويب التخصيص ⚙️' : 'Go to Customize Studio'}
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>

        </section>

        {/* ========================================================= */}
        {/* RIGHT: SMART CHAPTER VIDEO PLAYLIST (Col 9 to 12: ~30-33%)*/}
        {/* ========================================================= */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-4">
          
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-xs space-y-4">
            
            {/* Playlist Header */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <ListVideo className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      {isAr ? 'قائمة فصول المقرر' : 'Course Chapters'}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-bold">
                      {isAr
                        ? `${chaptersWithVideoCount} من ${totalChaptersCount || book?.chapters?.length || 0} فيديوهات جاهزة`
                        : `${chaptersWithVideoCount} of ${totalChaptersCount || book?.chapters?.length || 0} videos ready`}
                    </p>
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-xs font-mono font-black">
                  {book?.chapters?.length || 0} {isAr ? 'فصول' : 'lessons'}
                </span>
              </div>

              {/* Progress mini-bar */}
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.round(((chaptersWithVideoCount) / Math.max(1, totalChaptersCount || book?.chapters?.length || 1)) * 100)}%` }}
                />
              </div>
            </div>

            {/* Chapter Search Bar (if > 3 chapters) */}
            {(book?.chapters?.length || 0) > 3 && (
              <div className="relative">
                <Search className={`w-3.5 h-3.5 text-slate-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'بحث في فصول المقرر...' : 'Search course lessons...'}
                  className={`w-full ${isAr ? 'pr-8 pl-3' : 'pl-8 pr-3'} py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white focus:ring-2 focus:ring-indigo-500 transition`}
                />
              </div>
            )}

            {/* Chapters Scrollable List */}
            <div className="max-h-[540px] overflow-y-auto space-y-2 pr-0.5 custom-scrollbar">
              {filteredChapters.map((ch, idx) => {
                const isCurrent = ch.id === chapter?.id;
                const isReady = isChapterReady(ch);
                const isGenerating = isChapterGenerating(ch);
                const durationBadge = getChapterDurationBadge(ch);

                return (
                  <div
                    key={ch.id}
                    onClick={() => {
                      if (onSelectChapter && ch.id !== chapter?.id) {
                        onSelectChapter(ch.id);
                      }
                    }}
                    className={`p-3 rounded-2xl border text-start transition flex items-center justify-between gap-2.5 cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-50/80 border-indigo-500/80 ring-2 ring-indigo-400/20 shadow-xs'
                        : isReady
                        ? 'bg-slate-50/60 hover:bg-indigo-50/30 border-slate-200/90 hover:border-slate-300'
                        : 'bg-white hover:bg-slate-50 border-slate-200/70 hover:border-slate-300'
                    }`}
                  >
                    {/* Chapter Title & Number */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-6 h-6 rounded-xl flex items-center justify-center text-[10px] font-black shrink-0 ${
                        isCurrent
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : isReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className={`text-xs font-black truncate ${isCurrent ? 'text-indigo-950 font-black' : 'text-slate-800'}`}>
                            {ch.title}
                          </h4>
                          {isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-indigo-600 text-white font-bold shrink-0">
                              {isAr ? 'معروض' : 'Active'}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 truncate">
                          {ch.summary ? ch.summary.slice(0, 36) + '...' : (isAr ? 'شرح مفاهيم وتمارين' : 'Lesson concepts & practice')}
                        </p>
                      </div>
                    </div>

                    {/* Right Explicit Status Badge */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {isGenerating ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black flex items-center gap-1 animate-pulse">
                          <RefreshCw className="w-2.5 h-2.5 animate-spin text-amber-700" />
                          <span>{isAr ? 'توليد...' : 'Generating...'}</span>
                        </span>
                      ) : isReady ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black flex items-center gap-1">
                          <Play className="w-2.5 h-2.5 fill-emerald-800" />
                          <span>{durationBadge}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerateLessonVideo(ch);
                          }}
                          disabled={generatingChapterIds.has(ch.id)}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-indigo-600 hover:text-white text-indigo-700 border border-slate-200 hover:border-indigo-600 text-[10px] font-black transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title={isAr ? 'توليد فيديو سريع لهذا الفصل' : 'Quick generate video for this lesson'}
                        >
                          <Zap className="w-2.5 h-2.5 text-amber-500 fill-current" />
                          <span>{isAr ? 'توليد' : 'Generate'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Batch Action Footer in Playlist */}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setActiveControlTab('customize');
                  handleStartBatchVideoGeneration(false);
                }}
                disabled={isStartingBatch || isGeneratingLesson}
                className="w-full py-2.5 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{isAr ? 'توليد كل فصول المقرر في الخلفية' : 'Generate All Lessons in Background'}</span>
              </button>
            </div>

          </div>

        </aside>

      </div>

    </div>
  );
};
