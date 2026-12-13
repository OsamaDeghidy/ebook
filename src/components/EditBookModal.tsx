import React, { useState } from 'react';
import {
  X,
  Save,
  BookOpen,
  GraduationCap,
  DollarSign,
  ChevronDown,
  Mic,
  Layers,
  FlaskConical,
  HelpCircle,
  GitBranch,
  Video,
  Globe,
} from 'lucide-react';
import { MarketplaceBook, BookCategory, BookTrack } from '../types';
import {
  MAIN_CATEGORIES,
  EDUCATION_LEVELS,
  ACADEMIC_SYSTEMS,
  ACADEMIC_SUBJECTS,
  GENERAL_SUBJECTS,
  UNIVERSITY_FACULTIES,
  SEMESTERS,
  ACADEMIC_YEARS,
  getGradesForSystem,
  getCategoryLabel,
  getEducationLevelLabel,
  getAcademicSystemLabel,
  getSemesterLabel,
  localizeTaxonomyValue,
} from '../constants/taxonomy';
import { useLanguage } from '../i18n/LanguageContext';

// Re-export for compatibility
export { ACADEMIC_SUBJECTS, GENERAL_SUBJECTS, SEMESTERS, ACADEMIC_YEARS };
export const SUBCATEGORIES = GENERAL_SUBJECTS;
export const GRADE_LEVELS = getGradesForSystem('pre_university', 'general_arabic');
export const BOOK_TRACKS: { id: BookTrack; label: string }[] = [
  { id: 'academic', label: 'مناهج دراسية ومقررات تعليمية' },
  { id: 'self_help', label: 'تطوير الذات والمهارات القيادية' },
  { id: 'business_finance', label: 'المالية والأعمال والاستثمار' },
  { id: 'programming_tech', label: 'البرمجة وهندسة البرمجيات والذكاء الاصطناعي' },
  { id: 'science_math', label: 'الرياضيات والعلوم والفيزياء' },
  { id: 'languages', label: 'اللغات والترجمة والأدب' },
  { id: 'general_literature', label: 'كتب عامة وروايات وفكر عالمي' },
];

const COURSE_LANGUAGES = [
  { code: 'ar', labelKey: 'languages.ar', fallback: 'العربية' },
  { code: 'en', labelKey: 'languages.en', fallback: 'English' },
  { code: 'it', labelKey: 'languages.it', fallback: 'Italiano' },
  { code: 'fr', labelKey: 'languages.fr', fallback: 'Français' },
  { code: 'de', labelKey: 'languages.de', fallback: 'Deutsch' },
] as const;

const GENERAL_AUDIENCES = [
  'عام / للقراء والمهتمين ورواد الأعمال',
  'مستوى مبتدئ / تأسيسي',
  'مستوى متوسط وتطبيقي',
  'مستوى متقدم وتخصصي',
] as const;

interface EditBookModalProps {
  isOpen: boolean;
  book: MarketplaceBook | null;
  onClose: () => void;
  onSave: (updatedBook: MarketplaceBook) => Promise<void>;
}

export const EditBookModal: React.FC<EditBookModalProps> = ({
  isOpen,
  book,
  onClose,
  onSave,
}) => {
  if (!isOpen || !book) return null;

  return (
    <EditBookModalContent
      book={book}
      onClose={onClose}
      onSave={onSave}
    />
  );
};

interface EditBookModalContentProps {
  book: MarketplaceBook;
  onClose: () => void;
  onSave: (updatedBook: MarketplaceBook) => Promise<void>;
}

const EditBookModalContent: React.FC<EditBookModalContentProps> = ({
  book,
  onClose,
  onSave,
}) => {
  const { dir, t } = useLanguage();

  const [title, setTitle] = useState(book.title || '');
  const [description, setDescription] = useState(book.description || '');
  const [authorName, setAuthorName] = useState(book.author_name || t('store.default_author', 'Subject Expert'));
  const [category, setCategory] = useState<BookCategory>(book.category || 'academic_curriculum');

  // Cascading Academic states
  const [educationLevel, setEducationLevel] = useState<string>(book.education_level || 'pre_university');
  const [academicSystem, setAcademicSystem] = useState<string>(book.academic_system || 'general_arabic');
  const [gradeLevel, setGradeLevel] = useState<string>(book.grade_level || 'الصف الأول الثانوي');
  const [subcategory, setSubcategory] = useState(book.subcategory || ACADEMIC_SUBJECTS[0]);
  const [universityFaculty, setUniversityFaculty] = useState(book.subcategory || UNIVERSITY_FACULTIES[0]);
  const [semester, setSemester] = useState(book.semester || SEMESTERS[0]);
  const [academicYear] = useState(book.academic_year || ACADEMIC_YEARS[0]);

  const [externalUrl] = useState(book.external_url || '');
  const [tagsInput] = useState((book.tags || []).filter(tag => !tag.includes(':')).join(', '));
  const [price, setPrice] = useState<number>(book.price || 0);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string>(() => {
    if (book.preview_video_url) return book.preview_video_url;
    const vTag = book.tags?.find(tag => tag.startsWith('video:'));
    return vTag ? vTag.replace('video:', '') : '';
  });
  const [thumbnailUrl] = useState(book.thumbnail_url || '');
  const [showPodcast, setShowPodcast] = useState(book.feature_toggles?.show_podcast !== false);
  const [showFlashcards, setShowFlashcards] = useState(book.feature_toggles?.show_flashcards !== false);
  const [showSandbox, setShowSandbox] = useState(book.feature_toggles?.show_sandbox !== false);
  const [showQuiz, setShowQuiz] = useState(book.feature_toggles?.show_quiz !== false);
  const [showMindmap, setShowMindmap] = useState(book.feature_toggles?.show_mindmap !== false);
  const [showVideos, setShowVideos] = useState(book.feature_toggles?.show_videos !== false);
  const [isSaving, setIsSaving] = useState(false);
  const [language, setLanguage] = useState<string>(book.language || 'ar');
  const [isLanguageLearning, setIsLanguageLearning] = useState<boolean>(Boolean(book.is_language_learning));
  const [targetLearningLanguage, setTargetLearningLanguage] = useState<string>(book.target_learning_language || 'en');

  const isAcademic = category === 'academic_curriculum' || book.track === 'academic';

  const handleEducationLevelChange = (level: string) => {
    setEducationLevel(level);
    const validGrades = getGradesForSystem(level, academicSystem);
    if (validGrades.length > 0) setGradeLevel(validGrades[0]);
  };

  const handleAcademicSystemChange = (system: string) => {
    setAcademicSystem(system);
    const validGrades = getGradesForSystem(educationLevel, system);
    if (validGrades.length > 0) setGradeLevel(validGrades[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const cleanTags = tagsInput
        .split(',')
        .map(tag => tag.trim().replace(/^#/, ''))
        .filter(Boolean);

      const activeSubcategory = isAcademic
        ? (educationLevel === 'university' ? universityFaculty : subcategory)
        : subcategory;

      const structuredTags = [
        ...cleanTags,
        `track:${isAcademic ? 'academic' : 'general_literature'}`,
        `sub:${activeSubcategory}`,
        `grade:${gradeLevel}`,
        `term:${semester}`,
        `year:${academicYear}`,
        ...(previewVideoUrl.trim() ? [`video:${previewVideoUrl.trim()}`] : []),
      ];

      const updated: MarketplaceBook = {
        ...book,
        title,
        description,
        author_name: authorName,
        category,
        track: isAcademic ? 'academic' : 'general_literature',
        education_level: isAcademic ? educationLevel : undefined,
        academic_system: isAcademic ? (educationLevel === 'university' ? 'تعليم جامعي' : academicSystem) : undefined,
        subcategory: activeSubcategory,
        grade_level: gradeLevel,
        semester,
        academic_year: academicYear,
        tags: structuredTags,
        price: Number(price) || 0,
        external_url: book.is_external ? externalUrl.trim() : book.external_url,
        preview_video_url: previewVideoUrl.trim() || undefined,
        thumbnail_url: thumbnailUrl || book.thumbnail_url,
        language,
        is_language_learning: isLanguageLearning,
        target_learning_language: isLanguageLearning ? targetLearningLanguage : undefined,
        feature_toggles: {
          show_podcast: showPodcast,
          show_flashcards: showFlashcards,
          show_sandbox: showSandbox,
          show_quiz: showQuiz,
          show_mindmap: showMindmap,
          show_videos: showVideos,
        },
      };

      await onSave(updated);
      onClose();
    } catch (err: any) {
      console.error(err);
      alert(t('modals.edit_book.save_error', 'Error saving changes: {message}', { message: err?.message || '' }));
    } finally {
      setIsSaving(false);
    }
  };

  const currencyLabel = t('store.currency', 'EGP');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto text-start" dir={dir}>
      <div className="bg-white border border-gray-200 rounded-3xl p-4 sm:p-6 max-w-2xl w-full shadow-2xl my-auto max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-150">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-100 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-black text-gray-900 truncate">
                {t('modals.edit_book.title', 'Edit Course Details & Classification')}
              </h3>
              <p className="text-[11px] text-gray-500 font-medium truncate">
                {t('modals.edit_book.subtitle', 'Customize taxonomy, pricing, and interactive features')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close', 'Close')}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* TITLE & AUTHOR ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-black text-gray-700 mb-1">
                {t('modals.edit_book.course_title', 'Course Title')}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500 focus:bg-white transition"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-gray-700 mb-1">
                {t('modals.edit_book.author_name', 'Author or Teacher Name')}
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500 focus:bg-white transition"
              />
            </div>
          </div>

          {/* CATEGORY & DESCRIPTION */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-black text-gray-700 mb-1">
                {t('modals.edit_book.category_label', 'Library Category (10 Categories)')}
              </label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BookCategory)}
                  className="w-full appearance-none ps-3 pe-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-teal-500 cursor-pointer"
                >
                  {MAIN_CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>
                      {getCategoryLabel(c.id, t)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-black text-gray-700 mb-1">
                {t('modals.edit_book.description', 'Short Course Description')}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('modals.edit_book.description_placeholder', 'Brief overview of the course content...')}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-teal-500 focus:bg-white transition"
              />
            </div>
          </div>

          {/* COMPACT PRICE & VIDEO PREVIEW */}
          <div className="p-3 bg-amber-50/50 border border-amber-200/60 rounded-2xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black text-amber-950 flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>{t('modals.edit_book.pricing_label', 'Course Pricing (0 = Free)')}</span>
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {[0, 50, 100, 150].map((preset) => (
                  <button
                    type="button"
                    key={preset}
                    onClick={() => setPrice(preset)}
                    className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      price === preset
                        ? 'bg-amber-500 text-amber-950 font-black shadow-xs'
                        : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {preset === 0 ? t('modals.edit_book.free_preset', 'Free') : `${preset} ${currencyLabel}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
                placeholder={t('modals.edit_book.price_placeholder', 'Price in EGP')}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 outline-none focus:border-teal-500"
              />
              <input
                type="url"
                dir="ltr"
                value={previewVideoUrl}
                onChange={(e) => setPreviewVideoUrl(e.target.value)}
                placeholder={t('modals.edit_book.promo_video_placeholder', 'Introductory YouTube video URL (optional)...')}
                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900 text-start outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {/* COMPACT LANGUAGE & COURSE SETTINGS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                {t('modals.edit_book.primary_language', 'Primary Course Language')}
              </label>
              <div className="relative">
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-teal-500 cursor-pointer"
                >
                  {COURSE_LANGUAGES.map((langOption) => (
                    <option key={langOption.code} value={langOption.code}>
                      {t(langOption.labelKey, langOption.fallback)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
              </div>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition w-full select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={isLanguageLearning}
                  onChange={(e) => setIsLanguageLearning(e.target.checked)}
                  className="w-4 h-4 text-teal-600 rounded-sm focus:ring-teal-500 cursor-pointer shrink-0"
                />
                <Globe className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold text-slate-800">
                  {t('modals.edit_book.is_language_learning', 'Language Learning Course (Bilingual)')}
                </span>
              </label>
            </div>

            {isLanguageLearning && (
              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  {t('modals.add_external.target_language_question', 'Which foreign language is being taught?')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {COURSE_LANGUAGES.map((langOption) => (
                    <button
                      key={langOption.code}
                      type="button"
                      onClick={() => setTargetLearningLanguage(langOption.code)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        targetLearningLanguage === langOption.code
                          ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t(langOption.labelKey, langOption.fallback)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* DYNAMIC ACADEMIC TAXONOMY */}
          {isAcademic ? (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                <span className="text-[11px] font-black text-slate-800 flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.edit_book.academic_structure', 'Academic Structure & Stage')}</span>
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {EDUCATION_LEVELS.map((lvl) => (
                    <button
                      type="button"
                      key={lvl.id}
                      onClick={() => handleEducationLevelChange(lvl.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        educationLevel === lvl.id
                          ? 'bg-teal-600 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {getEducationLevelLabel(lvl.id, t)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {educationLevel === 'pre_university' ? (
                  <>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        {t('modals.edit_book.academic_system', 'Academic System')}
                      </label>
                      <div className="relative">
                        <select
                          value={academicSystem}
                          onChange={(e) => handleAcademicSystemChange(e.target.value)}
                          className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                        >
                          {ACADEMIC_SYSTEMS.map((sys) => (
                            <option key={sys.id} value={sys.id}>
                              {getAcademicSystemLabel(sys.id, t)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        {t('modals.edit_book.grade', 'Grade Level')}
                      </label>
                      <div className="relative">
                        <select
                          value={gradeLevel}
                          onChange={(e) => setGradeLevel(e.target.value)}
                          className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                        >
                          {getGradesForSystem('pre_university', academicSystem).map((g) => (
                            <option key={g} value={g}>
                              {localizeTaxonomyValue(g, t)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        {t('modals.edit_book.faculty', 'Faculty / Major')}
                      </label>
                      <div className="relative">
                        <select
                          value={universityFaculty}
                          onChange={(e) => setUniversityFaculty(e.target.value)}
                          className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                        >
                          {UNIVERSITY_FACULTIES.map((fac) => (
                            <option key={fac} value={fac}>
                              {localizeTaxonomyValue(fac, t)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        {t('modals.edit_book.uni_year', 'Academic Year / Level')}
                      </label>
                      <div className="relative">
                        <select
                          value={gradeLevel}
                          onChange={(e) => setGradeLevel(e.target.value)}
                          className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                        >
                          {getGradesForSystem('university').map((g) => (
                            <option key={g} value={g}>
                              {localizeTaxonomyValue(g, t)}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    {t('modals.edit_book.subject', 'Subject')}
                  </label>
                  <div className="relative">
                    <select
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      {ACADEMIC_SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {localizeTaxonomyValue(s, t)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    {t('modals.edit_book.semester', 'Semester / Edition')}
                  </label>
                  <div className="relative">
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full appearance-none ps-2.5 pe-7 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {getSemesterLabel(s, t)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  {t('modals.edit_book.subtopic', 'Subtopic')}
                </label>
                <div className="relative">
                  <select
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full appearance-none ps-3 pe-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {GENERAL_SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {localizeTaxonomyValue(s, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  {t('modals.edit_book.audience_level', 'Level & Target Audience')}
                </label>
                <div className="relative">
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full appearance-none ps-3 pe-8 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    {GENERAL_AUDIENCES.map((aud) => (
                      <option key={aud} value={aud}>
                        {localizeTaxonomyValue(aud, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                </div>
              </div>
            </div>
          )}

          {/* COMPACT FEATURE TOGGLES */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
            <span className="text-[11px] font-black text-slate-800 block">
              {t('modals.edit_book.feature_toggles_label', 'Enabled Interactive Modules:')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-0.5">
              {[
                { label: t('modals.edit_book.toggle_podcast', 'Podcast Lounge'), Icon: Mic, state: showPodcast, setter: setShowPodcast },
                { label: t('modals.edit_book.toggle_flashcards', 'Flashcards'), Icon: Layers, state: showFlashcards, setter: setShowFlashcards },
                { label: t('modals.edit_book.toggle_sandbox', 'Interactive Lab'), Icon: FlaskConical, state: showSandbox, setter: setShowSandbox },
                { label: t('modals.edit_book.toggle_quiz', 'Question Bank'), Icon: HelpCircle, state: showQuiz, setter: setShowQuiz },
                { label: t('modals.edit_book.toggle_mindmap', 'Mind Map'), Icon: GitBranch, state: showMindmap, setter: setShowMindmap },
                { label: t('modals.edit_book.toggle_videos', 'Video Lessons'), Icon: Video, state: showVideos, setter: setShowVideos },
              ].map((item, idx) => {
                const Icon = item.Icon;
                return (
                  <label key={idx} className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 text-[11px] font-bold text-slate-700 select-none min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={item.state}
                      onChange={(e) => item.setter(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500 w-3.5 h-3.5 shrink-0 cursor-pointer"
                    />
                    <Icon className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* MODAL ACTIONS */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[36px] px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white font-black text-xs rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isSaving
                  ? t('modals.edit_book.saving', 'Saving...')
                  : t('modals.edit_book.save_button', 'Save Changes to Library')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
