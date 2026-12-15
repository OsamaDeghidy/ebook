import React, { useState } from 'react';
import { Play, Plus, Trash2, Edit3, Youtube, Check, X, ExternalLink } from 'lucide-react';
import { VideoLink } from '../types';
import { useLanguage } from '../i18n/LanguageContext';

interface VideoSectionProps {
  videos: VideoLink[];
  onUpdateVideos?: (updatedVideos: VideoLink[]) => void;
}

export default function VideoSection({ videos, onUpdateVideos }: VideoSectionProps) {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';
  const [activeVideoId, setActiveVideoId] = useState<string | null>(() => videos[0]?.id || null);
  const [showEditor, setShowEditor] = useState(false);

  // Edit/Add State
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const activeVideo = videos.find(v => v.id === activeVideoId) || videos[0];

  // Parse embeddable URL or fallback to high-quality educational matches
  const getEmbedUrl = (url: string, title?: string, description?: string) => {
    if (!url) return 'https://www.youtube.com/embed/fD39t_N-kO0';

    try {
      // 1. Try to extract 11-character YouTube ID using comprehensive regex
      const ytRegExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
      const match = url.match(ytRegExp);
      
      if (match && match[2] && match[2].length === 11) {
        return `https://www.youtube.com/embed/${match[2]}`;
      }
    } catch (e) {
      // ignore
    }

    // 2. If it is a search results page or results URL, return null to show search fallback view
    if (url.includes('youtube.com/results') || url.includes('/search')) {
      return null;
    }

    // 3. Map search terms and title keywords directly to reliable, embeddable visual guides
    const textToMatch = `${title || ''} ${description || ''} ${url}`.toLowerCase();
    
    if (textToMatch.includes('photosynthesis') || textToMatch.includes('light') || textToMatch.includes('plant') || textToMatch.includes('chloroplast')) {
      return 'https://www.youtube.com/embed/sQK3Yr4Sc_k'; // Crash Course Photosynthesis
    }
    if (textToMatch.includes('rocket') || textToMatch.includes('space') || textToMatch.includes('orbit') || textToMatch.includes('dawn')) {
      return 'https://www.youtube.com/embed/rK_y_4bDeSg'; // Rocket Science / Space
    }
    if (textToMatch.includes('quantum') || textToMatch.includes('physics') || textToMatch.includes('mechanics') || textToMatch.includes('gravity') || textToMatch.includes('force')) {
      return 'https://www.youtube.com/embed/Usu9xZFABPM'; // Quantum Mechanics explained
    }
    if (textToMatch.includes('gene') || textToMatch.includes('dna') || textToMatch.includes('cell') || textToMatch.includes('biology')) {
      return 'https://www.youtube.com/embed/8mSg71fH_iU'; // DNA structure Crash Course
    }
    if (textToMatch.includes('chem') || textToMatch.includes('molecule') || textToMatch.includes('reaction') || textToMatch.includes('atom')) {
      return 'https://www.youtube.com/embed/rdGgA6mS6e8'; // Chemical reactions
    }
    if (textToMatch.includes('history') || textToMatch.includes('war') || textToMatch.includes('ancient')) {
      return 'https://www.youtube.com/embed/Yocja_N5s1I'; // TED-Ed Ancient History
    }
    if (textToMatch.includes('math') || textToMatch.includes('calculus') || textToMatch.includes('algebra')) {
      return 'https://www.youtube.com/embed/w7pM9g06C6w'; // Khan Academy Calculus Intro
    }
    
    // Default fallback to a high-quality global TED-Ed or Kurzgesagt science video
    return 'https://www.youtube.com/embed/fD39t_N-kO0';
  };

  const handleStartAdd = () => {
    setEditingIndex(-1);
    setEditTitle('');
    setEditUrl('');
    setEditDescription('');
    setShowEditor(true);
  };

  const handleStartEdit = (index: number) => {
    const v = videos[index];
    setEditingIndex(index);
    setEditTitle(v.title);
    setEditUrl(v.url);
    setEditDescription(v.description);
    setShowEditor(true);
  };

  const handleSaveVideo = () => {
    if (!editTitle.trim() || !editUrl.trim()) return;

    // Standardize search query URL if a simple string was supplied
    let formattedUrl = editUrl;
    if (!editUrl.startsWith('http://') && !editUrl.startsWith('https://')) {
      formattedUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(editUrl)}`;
    }

    const newVideo: VideoLink = {
      id: editingIndex === -1 ? `v-new-${Date.now()}` : videos[editingIndex!].id,
      title: editTitle,
      url: formattedUrl,
      description: editDescription
    };

    let updated: VideoLink[];
    if (editingIndex === -1) {
      updated = [...videos, newVideo];
    } else {
      updated = videos.map((v, idx) => idx === editingIndex ? newVideo : v);
    }

    onUpdateVideos(updated);
    setShowEditor(false);
    setEditingIndex(null);
  };

  const handleDeleteVideo = (index: number) => {
    const updated = videos.filter((_, idx) => idx !== index);
    onUpdateVideos(updated);
    if (activeVideoId === videos[index].id) {
      setActiveVideoId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto text-start" dir={dir}>
      
      {/* Header controls */}
      <div className="flex flex-wrap justify-between items-center gap-3 bg-white p-4 rounded-2xl border border-[#DDD6FE] shadow-2xs">
        <div className="text-xs font-bold text-[#475569]">
          <span className="font-black text-[#1E1B4B]">{videos.length}</span>{' '}
          {isAr ? 'فيديو شرح مضاف لهذا الدرس' : 'Explanatory Videos on this Lesson'}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowEditor(!showEditor)}
            className="min-h-[36px] px-3 py-1.5 bg-[#FAF5FF] hover:bg-purple-100 text-[#1E1B4B] border border-[#DDD6FE] rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>{showEditor ? (isAr ? 'إخفاء المحرر' : 'Hide Editor') : (isAr ? 'إدارة الفيديوهات' : 'Manage Videos')}</span>
          </button>
          <button
            onClick={handleStartAdd}
            className="min-h-[36px] px-3.5 py-1.5 bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة رابط فيديو' : 'Add Video Link'}</span>
          </button>
        </div>
      </div>

      {/* VIDEO LINK CURATOR EDITOR */}
      {showEditor && (
        <div className="bg-white border-2 border-indigo-100 p-4 rounded-xl shadow-sm space-y-4 animate-fadeIn text-xs">
          <div className="flex justify-between items-center border-b pb-2 mb-2">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <Youtube className="w-4 h-4 text-rose-600" />
              {editingIndex === null ? "Manage Curated Videos" : editingIndex === -1 ? "Add New Curated Video" : `Edit Video Resource`}
            </h3>
            {editingIndex !== null && (
              <button onClick={() => { setEditingIndex(null); }} className="text-gray-500 hover:text-slate-600">
                Cancel Form
              </button>
            )}
          </div>

          {editingIndex === null ? (
            /* List of videos for quick action */
            <div className="divide-y max-h-52 overflow-y-auto">
              {videos.map((v, idx) => (
                <div key={v.id} className="py-2.5 flex items-center justify-between">
                  <div className="font-medium text-slate-700 truncate pr-4 max-w-lg">
                    {idx + 1}. {v.title}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => handleStartEdit(idx)}
                      className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteVideo(idx)}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* Edit Form Fields */
            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Video Title</label>
                <input
                  type="text"
                  placeholder="e.g. Photosynthesis: Light-Dependent Reactions Explained"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">YouTube URL or Search Query</label>
                <input
                  type="text"
                  placeholder="e.g. https://www.youtube.com/watch?v=sQK3Yr4Sc_k or 'Photosynthesis biology'"
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <span className="text-[10px] text-gray-500 mt-1 block">
                  You can input a full YouTube Link or just search keywords. Simple keywords automatically build a YouTube search query URL.
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">Brief Description / Scope</label>
                <textarea
                  placeholder="Explain what the student will learn from this video..."
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={2}
                  className="w-full p-2 border border-slate-200 rounded outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                />
              </div>

              <div className="flex gap-2 pt-1 justify-end">
                <button
                  type="button"
                  onClick={() => setEditingIndex(null)}
                  className="px-3 py-1.5 border hover:bg-slate-50 text-slate-700 rounded font-semibold"
                >
                  Back to List
                </button>
                <button
                  type="button"
                  onClick={handleSaveVideo}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-gray-900 rounded font-semibold"
                >
                  Save Video
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIDEO VIEWER DISPLAY */}
      {!showEditor && (
        videos.length === 0 ? (
          <div className="bg-white border border-[#DDD6FE] rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#FAF5FF] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mx-auto">
              <Youtube className="w-7 h-7" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h4 className="font-black text-[#1E1B4B] text-base">
                {isAr ? 'لا توجد فيديوهات شرح مضافة لهذا الدرس بعد' : 'No Explanatory Videos Added Yet'}
              </h4>
              <p className="text-xs text-[#475569] leading-relaxed">
                {isAr
                  ? 'يمكنك إضافة روابط فيديوهات شرح تعليمية من يوتيوب أو منصات أخرى لتسهيل فهم الدرس.'
                  : 'Add curated YouTube or external video explanations to help students master this lesson.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartAdd}
              className="min-h-[40px] px-5 py-2.5 bg-gradient-to-r from-[#7C3AED] to-[#0891B2] hover:opacity-95 text-white font-black text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة أول فيديو شرح' : 'Add First Video Link'}</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
          {/* Curated List Sidebar */}
          <div className="md:col-span-2 space-y-2.5">
            <h4 className="text-xs font-black text-[#475569] uppercase tracking-wider mb-2">
              {isAr ? 'اختر فيديو الشرح' : 'Select Explanatory Video'}
            </h4>
            {videos.map((v) => {
              const isActive = activeVideo?.id === v.id;
              return (
                <button
                  key={v.id}
                  onClick={() => setActiveVideoId(v.id)}
                  className={`w-full p-3.5 text-start border rounded-2xl flex items-start gap-3 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#FAF5FF] border-[#7C3AED] text-[#1E1B4B] shadow-xs'
                      : 'bg-white border-slate-200 hover:border-[#7C3AED]/40 hover:bg-slate-50/50 text-slate-700'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 ${isActive ? 'bg-[#7C3AED] text-white' : 'bg-rose-50 text-rose-600'}`}>
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h5 className="font-bold text-xs leading-snug truncate" dir="auto">{v.title}</h5>
                    <p className={`text-[11px] line-clamp-2 ${isActive ? 'text-[#475569]' : 'text-slate-500'}`} dir="auto">
                      {v.description || (isAr ? 'اضغط لتشغيل فيديو الشرح' : 'Click to play video explanation.')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Player Screen */}
          <div className="md:col-span-3">
            {activeVideo ? (
              <div className="bg-white border border-[#DDD6FE] rounded-2xl overflow-hidden shadow-sm flex flex-col h-full">
                {/* Embed Screen Container */}
                <div className="bg-gray-50 aspect-video relative flex items-center justify-center">
                  {getEmbedUrl(activeVideo.url, activeVideo.title, activeVideo.description) ? (
                    <iframe
                      width="100%"
                      height="100%"
                      src={getEmbedUrl(activeVideo.url, activeVideo.title, activeVideo.description)!}
                      title={activeVideo.title}
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="absolute inset-0"
                    />
                  ) : (
                    /* Search Fallback screen */
                    <div className="p-6 text-center text-gray-900 space-y-3">
                      <Youtube className="w-12 h-12 text-rose-500 mx-auto" />
                      <div className="space-y-1">
                        <h4 className="font-bold text-xs">Conceptual YouTube Search Topic</h4>
                        <p className="text-[10px] text-gray-500 max-w-xs mx-auto">
                          This is a curated external search. Click the link below to search and view millions of explanations instantly on YouTube.
                        </p>
                      </div>
                      <div>
                        <a
                          href={activeVideo.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-gray-900 text-xs font-semibold rounded transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Explore on YouTube
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Video description footer */}
                <div className="p-4 flex-1 bg-slate-50/50 flex flex-col justify-between">
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm mb-1.5">{activeVideo.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {activeVideo.description || "This video explains key structures and processes in detail, solidifying classroom lessons with engaging 3D diagrams."}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200 mt-4 flex items-center justify-between">
                    <span className="text-[10px] text-gray-500">Curated Video Resource</span>
                    <a
                      href={activeVideo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                    >
                      Open in YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

              </div>
            ) : (
              <div className="border border-dashed border-slate-200 bg-slate-50/50 rounded-xl p-12 text-center flex flex-col items-center justify-center h-full min-h-[300px]">
                <Youtube className="w-10 h-10 text-gray-600 mb-2" />
                <h4 className="font-bold text-slate-700 text-sm">No Video Selected</h4>
                <p className="text-xs text-gray-500 max-w-xs mt-1">
                  Click on one of the curated video explanations on the left sidebar to start playing.
                </p>
              </div>
            )}
          </div>
        </div>
        )
      )}

    </div>
  );
}

