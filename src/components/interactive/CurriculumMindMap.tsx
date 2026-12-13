import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  GitBranch,
  Sparkles,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Layers,
  CheckCircle,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Lightbulb,
  Search,
  Copy,
  Check,
  Compass,
  ArrowRight,
  ArrowLeft,
  X,
  LayoutGrid,
  Network,
} from 'lucide-react';
import { MarketplaceBook, CurriculumMindMapPayload, CurriculumMindMapNode } from '../../types';
import { fireConfetti } from '../../utils/confetti';
import { useLanguage } from '../../i18n/LanguageContext';

interface CurriculumMindMapProps {
  book: MarketplaceBook;
  onNavigateToChapter?: (chapterId: string) => void;
  onMindMapUpdated?: (updatedMindMap: CurriculumMindMapPayload) => void;
}

export const CurriculumMindMap: React.FC<CurriculumMindMapProps> = ({
  book,
  onNavigateToChapter,
  onMindMapUpdated,
}) => {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';

  const [mindmapData, setMindmapData] = useState<CurriculumMindMapPayload | null>(
    book.curriculum_mindmap || null
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // View states
  const [viewMode, setViewMode] = useState<'visual_map' | 'concepts_grid' | 'learning_path' | 'visual_diagram'>('visual_map');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState<CurriculumMindMapNode | null>(null);
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>({});
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [copiedMermaid, setCopiedMermaid] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Mermaid SVG state
  const [mermaidSvg, setMermaidSvg] = useState<string | null>(null);
  const [mermaidError, setMermaidError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const chaptersCount = book.chapters?.length || 0;

  // Instant client-side fallback mind map built directly from book.chapters
  // Ensures Visual Map, Concepts Grid, Learning Path, and Diagram View ALWAYS work even if AI mindmap is empty/unavailable.
  const synthesizedMindmap = useMemo<CurriculumMindMapPayload | null>(() => {
    const chList = book.chapters || [];
    if (chList.length === 0) return null;

    const nodes: CurriculumMindMapNode[] = [
      {
        id: 'root',
        label: book.title || 'Course',
        parentId: null,
        level: 'root',
        description: book.description || '',
      },
    ];

    const mermaidLines: string[] = ['flowchart TD', `  root["${(book.title || 'Course').replace(/"/g, "'")}"]`];

    chList.forEach((ch, idx) => {
      const chNodeId = `ch-${idx + 1}`;
      nodes.push({
        id: chNodeId,
        label: ch.title || `Lesson ${idx + 1}`,
        parentId: 'root',
        chapterTitle: ch.title,
        chapterIndex: idx,
        level: 'chapter',
        description: ch.summary || '',
      });
      mermaidLines.push(`  root --> ${chNodeId}["${(ch.title || `Lesson ${idx + 1}`).replace(/"/g, "'")}"]`);

      const concepts = Array.isArray(ch.concepts) && ch.concepts.length > 0
        ? ch.concepts
        : Array.isArray((ch as any).learning_outcomes)
        ? (ch as any).learning_outcomes
        : [];

      concepts.slice(0, 5).forEach((c: any, cIdx: number) => {
        const label = typeof c === 'string' ? c : (c?.title || c?.term || c?.label || '');
        if (!label) return;
        const desc = typeof c === 'string' ? '' : (c?.description || c?.explanation || c?.detail || '');
        const leafId = `${chNodeId}-c-${cIdx + 1}`;
        nodes.push({
          id: leafId,
          label,
          parentId: chNodeId,
          chapterTitle: ch.title,
          chapterIndex: idx,
          level: 'concept',
          description: desc,
        });
        mermaidLines.push(`  ${chNodeId} --> ${leafId}["${String(label).replace(/"/g, "'")}"]`);
      });
    });

    return {
      nodes,
      mermaidSyntax: mermaidLines.join('\n'),
      totalChapters: chList.length,
    } as CurriculumMindMapPayload;
  }, [book.id, book.title, book.description, book.chapters]);

  const effectiveMindmap = useMemo(() => {
    const hasSavedChapters = Boolean(
      mindmapData?.nodes?.some((n) => n.level === 'chapter' || n.id.startsWith('ch-'))
    );
    if (hasSavedChapters && mindmapData) {
      return {
        ...mindmapData,
        mermaidSyntax: mindmapData.mermaidSyntax || synthesizedMindmap?.mermaidSyntax || '',
      };
    }
    return synthesizedMindmap;
  }, [mindmapData, synthesizedMindmap]);

  const isOutdated = useMemo(() => {
    if (!mindmapData) return false;
    return (mindmapData.totalChapters || 0) < chaptersCount;
  }, [mindmapData, chaptersCount]);

  // Expand chapters by default when data loads
  useEffect(() => {
    if (effectiveMindmap?.nodes) {
      const initialExpanded: Record<string, boolean> = {};
      effectiveMindmap.nodes.forEach((n) => {
        if (n.level === 'chapter' || n.id.startsWith('ch-')) {
          initialExpanded[n.id] = true;
        }
      });
      setExpandedChapterIds(initialExpanded);
    }
  }, [effectiveMindmap]);

  // Fetch initial saved mind map if not present in book prop
  useEffect(() => {
    if (!mindmapData && book.id) {
      fetch(`/api/v2/curriculum-mindmap/${book.id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.mindmap) {
            setMindmapData(data.mindmap);
          }
        })
        .catch(() => {});
    }
  }, [book.id, mindmapData]);

  // Render Mermaid diagram lazily when switching to visual_diagram
  useEffect(() => {
    const syntax = effectiveMindmap?.mermaidSyntax;
    if (!syntax || viewMode !== 'visual_diagram') return;
    let cancelled = false;

    const renderMermaid = async () => {
      try {
        setMermaidError(null);
        const mermaidMod = await import('mermaid');
        const mermaid = mermaidMod.default;
        mermaid.initialize({
          startOnLoad: false,
          theme: 'default',
          securityLevel: 'loose',
          flowchart: { useMaxWidth: true, htmlLabels: true, curve: 'basis' },
        });
        const uniqueId = `curr-mindmap-${Date.now()}`;
        const { svg } = await mermaid.render(uniqueId, syntax);
        if (!cancelled) setMermaidSvg(svg);
      } catch (err: any) {
        if (!cancelled) {
          setMermaidError(err?.message || (isAr ? 'تعذر رسم المخطط التفاعلي' : 'Failed to render diagram'));
        }
      }
    };

    renderMermaid();
    return () => {
      cancelled = true;
    };
  }, [effectiveMindmap?.mermaidSyntax, viewMode, isAr]);

  const handleGenerateMindMap = async () => {
    setIsGenerating(true);
    setGenerationError(null);
    try {
      const res = await fetch('/api/v2/curriculum-mindmap/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: book.id, force: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || (isAr ? 'فشل توليد الخريطة الذهنية' : 'Failed to generate mind map'));
      }
      setMindmapData(data.mindmap);
      if (onMindMapUpdated) onMindMapUpdated(data.mindmap);
      fireConfetti();
    } catch (err: any) {
      setGenerationError(err?.message || (isAr ? 'حدث خطأ أثناء بناء الخريطة' : 'Error building mind map'));
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleExpand = (nodeId: string) => {
    setExpandedChapterIds((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const handleCopyMermaid = () => {
    const syntax = effectiveMindmap?.mermaidSyntax;
    if (!syntax) return;
    navigator.clipboard.writeText(syntax);
    setCopiedMermaid(true);
    setTimeout(() => setCopiedMermaid(false), 2000);
  };

  const chapterNodes = useMemo(() => {
    if (!effectiveMindmap?.nodes) return [];
    return effectiveMindmap.nodes.filter((n) => n.level === 'chapter' || n.id.startsWith('ch-'));
  }, [effectiveMindmap]);

  const nodesByParent = useMemo(() => {
    const map: Record<string, CurriculumMindMapNode[]> = {};
    if (!effectiveMindmap?.nodes) return map;
    effectiveMindmap.nodes.forEach((n) => {
      if (n.parentId) {
        if (!map[n.parentId]) map[n.parentId] = [];
        map[n.parentId].push(n);
      }
    });
    return map;
  }, [effectiveMindmap]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapterNodes.filter((ch) => {
      if (selectedChapterFilter !== 'all' && ch.id !== selectedChapterFilter) return false;
      if (!q) return true;
      const children = nodesByParent[ch.id] || [];
      const selfMatch = `${ch.label} ${ch.description || ''}`.toLowerCase().includes(q);
      const childMatch = children.some((c) => `${c.label} ${c.description || ''}`.toLowerCase().includes(q));
      return selfMatch || childMatch;
    });
  }, [chapterNodes, nodesByParent, searchQuery, selectedChapterFilter]);

  const rootNode = useMemo(() => {
    return effectiveMindmap?.nodes?.find((n) => n.level === 'root') || null;
  }, [effectiveMindmap]);

  const BranchArrow = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const ActionArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  // Empty State (only when book has 0 chapters and no mindmap)
  if (!effectiveMindmap) {
    return (
      <div
        className="bg-white border border-[#DDD6FE] rounded-3xl p-8 sm:p-12 text-center space-y-5 shadow-sm"
        dir={dir}
      >
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#0891B2] text-white flex items-center justify-center mx-auto shadow-md">
          <GitBranch className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="space-y-2 max-w-lg mx-auto">
          <h3 className="text-xl font-black text-[#1E1B4B]">
            {isAr ? 'الخريطة الذهنية الشاملة للمنهج' : 'Master Curriculum Mind Map'}
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {isAr
              ? 'حوّل فصول المقرر ومفاهيمه إلى خريطة بصرية تفاعلية مترابطة تساعدك على استيعاب المنهج بالكامل والمراجعة السريعة قبل الامتحان.'
              : 'Transform all course chapters and concepts into an interactive visual knowledge map for fast comprehension and exam review.'}
          </p>
        </div>

        {generationError && (
          <div className="max-w-md mx-auto p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            {generationError}
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerateMindMap}
          disabled={isGenerating || chaptersCount === 0}
          className="min-h-[44px] px-6 py-3 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 disabled:opacity-50 text-white font-black text-xs sm:text-sm shadow-md inline-flex items-center gap-2 cursor-pointer transition"
        >
          <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
          <span>
            {isGenerating
              ? isAr
                ? 'جاري بناء الخريطة الذهنية...'
                : 'Building Mind Map...'
              : isAr
                ? 'توليد الخريطة الذهنية الآن'
                : 'Generate Curriculum Mind Map'}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      dir={dir}
      className={`bg-white border border-[#DDD6FE] rounded-3xl shadow-sm overflow-hidden transition-all text-start ${
        isFullScreen ? 'fixed inset-3 z-50 flex flex-col shadow-2xl' : ''
      }`}
    >
      {/* 1. CLEAN LIGHT HEADER & VIEW MODE SWITCHER */}
      <div className="bg-gradient-to-r from-[#FAF5FF] via-white to-cyan-50/60 border-b border-[#DDD6FE] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#0891B2] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Network className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-[#1E1B4B]">
                  {isAr ? 'الخريطة الذهنية التفاعلية للمنهج' : 'Interactive Curriculum Mind Map'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-[#7C3AED] text-[11px] font-black">
                  {isAr ? `${chapterNodes.length} فصول` : `${chapterNodes.length} Lessons`}
                </span>
                {isOutdated && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                    {isAr ? 'يوجد فصول جديدة' : 'New chapters available'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#475569] truncate" dir="auto">
                {book.title}
              </p>
            </div>
          </div>

          {/* Actions: Regenerate + Fullscreen */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGenerateMindMap}
              disabled={isGenerating}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FAF5FF] hover:bg-purple-100 border border-[#DDD6FE] text-[#7C3AED] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>
                {isGenerating
                  ? isAr
                    ? 'جاري التحديث...'
                    : 'Updating...'
                  : isAr
                    ? 'تحديث الخريطة'
                    : 'Refresh Map'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullScreen(!isFullScreen)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              title={isAr ? 'ملء الشاشة' : 'Toggle Fullscreen'}
            >
              {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {isFullScreen ? (isAr ? 'تصغير' : 'Exit') : (isAr ? 'تكبير' : 'Expand')}
              </span>
            </button>
          </div>
        </div>

        {/* 2. VIEW MODE TABS + SEARCH + CHAPTER FILTER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'visual_map', label: isAr ? 'الخريطة البصرية' : 'Visual Map', icon: GitBranch },
              { id: 'concepts_grid', label: isAr ? 'شبكة المفاهيم' : 'Concepts Grid', icon: LayoutGrid },
              { id: 'learning_path', label: isAr ? 'مسار التعلم' : 'Learning Path', icon: Compass },
              { id: 'visual_diagram', label: isAr ? 'مخطط Mermaid' : 'Diagram View', icon: Layers },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id as any)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition ${
                    isActive
                      ? 'bg-[#1E1B4B] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'ابحث في المفاهيم...' : 'Search concepts...'}
                className="w-full min-h-[38px] ps-8 pe-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <select
              value={selectedChapterFilter}
              onChange={(e) => setSelectedChapterFilter(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#1E1B4B] max-w-[180px] truncate cursor-pointer"
            >
              <option value="all">{isAr ? 'كل الفصول' : 'All Lessons'}</option>
              {chapterNodes.map((ch, idx) => (
                <option key={ch.id} value={ch.id}>
                  {idx + 1}. {ch.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3. MAIN MIND MAP WORKSPACE */}
      <div className={`p-4 sm:p-6 bg-[#FAF5FF]/40 ${isFullScreen ? 'flex-1 overflow-y-auto' : ''}`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT / MAIN CANVAS */}
          <div className={selectedNode ? 'lg:col-span-8 min-w-0' : 'lg:col-span-12 min-w-0'}>
            {/* VIEW 1: INTERACTIVE VISUAL MIND MAP */}
            {viewMode === 'visual_map' && (
              <div className="space-y-5">
                {/* Root Course Hub Node */}
                <div className="flex justify-center">
                  <div className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#0F172A] text-white shadow-md border border-indigo-900/40 text-center max-w-xl w-full">
                    <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 mb-0.5">
                      {isAr ? 'المحور الرئيسي للمنهج' : 'Course Central Hub'}
                    </div>
                    <div className="text-sm sm:text-base font-black truncate" dir="auto">
                      {rootNode?.label || book.title}
                    </div>
                  </div>
                </div>

                {/* Vertical Connector Stem */}
                <div className="flex justify-center -my-3">
                  <div className="w-0.5 h-6 bg-gradient-to-b from-[#7C3AED] to-[#0891B2]" />
                </div>

                {/* Chapter Branches Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredChapters.map((ch, idx) => {
                    const children = nodesByParent[ch.id] || [];
                    const isExpanded = expandedChapterIds[ch.id] ?? true;
                    const isSelected = selectedNode?.id === ch.id;

                    return (
                      <div
                        key={ch.id}
                        className={`rounded-2xl border bg-white p-4 shadow-2xs transition ${
                          isSelected ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20' : 'border-[#DDD6FE] hover:border-[#0891B2]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedNode(ch)}
                            className="flex items-start gap-2.5 text-start min-w-0 flex-1 cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#0891B2] text-white text-xs font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-xs sm:text-sm font-black text-[#1E1B4B] line-clamp-2" dir="auto">
                                {ch.label}
                              </h4>
                              {ch.description && (
                                <p className="text-[11px] text-[#475569] line-clamp-2 mt-1 leading-relaxed" dir="auto">
                                  {ch.description}
                                </p>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleExpand(ch.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
                            aria-label={isExpanded ? 'Collapse' : 'Expand'}
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <BranchArrow className="w-4 h-4" />}
                          </button>
                        </div>

                        {/* Connected Concept Leaves */}
                        {isExpanded && children.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {children.map((leaf) => {
                              const leafSelected = selectedNode?.id === leaf.id;
                              return (
                                <button
                                  key={leaf.id}
                                  type="button"
                                  onClick={() => setSelectedNode(leaf)}
                                  dir="auto"
                                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer inline-flex items-center gap-1 max-w-full ${
                                    leafSelected
                                      ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                      : 'bg-[#FAF5FF] hover:bg-purple-100/80 text-[#1E1B4B] border-[#DDD6FE]'
                                  }`}
                                >
                                  <Lightbulb className={`w-3 h-3 shrink-0 ${leafSelected ? 'text-amber-200' : 'text-[#0891B2]'}`} />
                                  <span className="truncate">{leaf.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VIEW 2: CONCEPTS GRID */}
            {viewMode === 'concepts_grid' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredChapters.flatMap((ch) =>
                  (nodesByParent[ch.id] || []).map((concept) => (
                    <button
                      key={concept.id}
                      type="button"
                      onClick={() => setSelectedNode(concept)}
                      className={`p-4 rounded-2xl border bg-white text-start transition cursor-pointer space-y-2 shadow-2xs ${
                        selectedNode?.id === concept.id
                          ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20'
                          : 'border-[#DDD6FE] hover:border-[#0891B2]'
                      }`}
                    >
                      <span className="inline-block px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-800 text-[10px] font-bold truncate max-w-full" dir="auto">
                        {ch.label}
                      </span>
                      <h4 className="text-xs sm:text-sm font-black text-[#1E1B4B]" dir="auto">
                        {concept.label}
                      </h4>
                      {concept.description && (
                        <p className="text-[11px] text-[#475569] line-clamp-3 leading-relaxed" dir="auto">
                          {concept.description}
                        </p>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {/* VIEW 3: LEARNING PATH TIMELINE */}
            {viewMode === 'learning_path' && (
              <div className="space-y-3 max-w-3xl mx-auto">
                {filteredChapters.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="flex items-start gap-3 p-4 rounded-2xl bg-white border border-[#DDD6FE] shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#0891B2] text-white font-black text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="text-sm font-black text-[#1E1B4B]" dir="auto">
                        {ch.label}
                      </h4>
                      {ch.description && (
                        <p className="text-xs text-[#475569] leading-relaxed" dir="auto">
                          {ch.description}
                        </p>
                      )}
                      {onNavigateToChapter && typeof ch.chapterIndex === 'number' && book.chapters?.[ch.chapterIndex]?.id && (
                        <button
                          type="button"
                          onClick={() => onNavigateToChapter(book.chapters![ch.chapterIndex!].id)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-black text-[#7C3AED] hover:underline cursor-pointer"
                        >
                          <span>{isAr ? 'فتح الدرس' : 'Open Lesson'}</span>
                          <ActionArrow className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* VIEW 4: MERMAID DIAGRAM */}
            {viewMode === 'visual_diagram' && (
              <div className="bg-white border border-[#DDD6FE] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.15))}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-slate-600 font-mono px-1">
                      {Math.round(zoomLevel * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(2, z + 0.15))}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyMermaid}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF5FF] border border-[#DDD6FE] text-[#7C3AED] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedMermaid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMermaid ? (isAr ? 'تم النسخ' : 'Copied') : 'Mermaid'}</span>
                  </button>
                </div>

                {mermaidError ? (
                  <div className="p-6 text-center text-xs font-bold text-rose-600">{mermaidError}</div>
                ) : mermaidSvg ? (
                  <div className="overflow-auto max-h-[520px] flex justify-center p-2">
                    <div
                      style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                      dangerouslySetInnerHTML={{ __html: mermaidSvg }}
                    />
                  </div>
                ) : (
                  <div className="p-10 text-center text-xs font-bold text-slate-500">
                    {isAr ? 'جاري رسم المخطط...' : 'Rendering diagram...'}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT / NODE INSPECTOR SIDEBAR */}
          {selectedNode && (
            <aside className="lg:col-span-4 bg-white border border-[#DDD6FE] rounded-2xl p-4 shadow-sm space-y-3 sticky top-20">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase text-[#7C3AED] block">
                    {selectedNode.level === 'chapter'
                      ? isAr
                        ? 'تفاصيل الفصل'
                        : 'Lesson Details'
                      : isAr
                        ? 'مفهوم رئيسي'
                        : 'Key Concept'}
                  </span>
                  <h4 className="text-sm font-black text-[#1E1B4B] mt-0.5" dir="auto">
                    {selectedNode.label}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedNode.description && (
                <p className="text-xs text-[#475569] leading-relaxed" dir="auto">
                  {selectedNode.description}
                </p>
              )}

              {onNavigateToChapter && typeof selectedNode.chapterIndex === 'number' && book.chapters?.[selectedNode.chapterIndex]?.id && (
                <button
                  type="button"
                  onClick={() => onNavigateToChapter(book.chapters![selectedNode.chapterIndex!].id)}
                  className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#0891B2] hover:bg-[#0E7490] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isAr ? 'انتقل لقراءة الدرس' : 'Go to Lesson'}</span>
                </button>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};

export default CurriculumMindMap;
