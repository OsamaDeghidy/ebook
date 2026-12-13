import React, { useState, useEffect } from 'react';
import {
  X,
  Link2,
  GraduationCap,
  BookMarked,
  School,
  Building2,
  Globe,
  Lock,
  ChevronDown,
} from 'lucide-react';
import { BookCategory, BookTrack } from '../types';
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

interface AddExternalBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: (bookData: {
    title: string;
    description: string;
    authorName: string;
    category: BookCategory;
    track?: BookTrack;
    education_level?: string;
    academic_system?: string;
    subcategory?: string;
    grade_level?: string;
    semester?: string;
    academic_year?: string;
    tags: string[];
    price: number;
    externalUrl: string;
    thumbnailUrl: string;
    previewVideoUrl?: string;
    language?: string;
    is_language_learning?: boolean;
    target_learning_language?: string;
  }) => void;
}

export const AddExternalBookModal: React.FC<AddExternalBookModalProps> = ({
  isOpen,
  onClose,
  onAddBook,
}) => {
  const { dir, t, language: uiLanguage } = useLanguage();
  const [isAcademicMode, setIsAcademicMode] = useState<boolean>(true);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [bookLanguage, setBookLanguage] = useState<string>(uiLanguage || 'ar');
  const [isLanguageLearning, setIsLanguageLearning] = useState<boolean>(false);
  const [targetLearningLanguage, setTargetLearningLanguage] = useState<string>('en');

  // Cascading Academic metadata states (canonical values)
  const [educationLevel, setEducationLevel] = useState<string>('pre_university');
  const [academicSystem, setAcademicSystem] = useState<string>('general_arabic');
  const [gradeLevel, setGradeLevel] = useState<string>('الصف الأول الثانوي');
  const [subcategory, setSubcategory] = useState<string>(ACADEMIC_SUBJECTS[0]);
  const [universityFaculty, setUniversityFaculty] = useState<string>(UNIVERSITY_FACULTIES[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [academicYear, setAcademicYear] = useState<string>(ACADEMIC_YEARS[0]);

  // General Library metadata states (9 Non-academic Categories)
  const [generalCategory, setGeneralCategory] = useState<BookCategory>('programming_ai');
  const [generalSubcategory, setGeneralSubcategory] = useState<string>(GENERAL_SUBJECTS[0]);
  const [generalAudience, setGeneralAudience] = useState<string>(GENERAL_AUDIENCES[0]);

  const [tagsInput, setTagsInput] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [externalUrl, setExternalUrl] = useState('');
  const [previewVideoUrl, setPreviewVideoUrl] = useState('');
  const [thumbnailUrl] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBookLanguage(uiLanguage || 'ar');
    }
  }, [isOpen, uiLanguage]);

  if (!isOpen) return null;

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTags = tagsInput
      .split(',')
      .map(tag => tag.trim().replace(/^#/, ''))
      .filter(tag => tag.length > 0);

    const activeSubcategory = isAcademicMode
      ? (educationLevel === 'university' ? universityFaculty : subcategory)
      : generalSubcategory;

    const activeGrade = isAcademicMode ? gradeLevel : generalAudience;
    const activeSemester = isAcademicMode ? semester : 'كتاب عام مستمر';

    const structuredTags = [
      ...cleanTags,
      `track:${isAcademicMode ? 'academic' : 'general_literature'}`,
      `sub:${activeSubcategory}`,
      `grade:${activeGrade}`,
      `term:${activeSemester}`,
      `year:${academicYear}`,
      ...(previewVideoUrl.trim() ? [`video:${previewVideoUrl.trim()}`] : []),
    ];

    onAddBook({
      title,
      description,
      authorName: authorName.trim() || t('store.default_author', 'Subject Expert'),
      category: isAcademicMode ? 'academic_curriculum' : generalCategory,
      track: isAcademicMode ? 'academic' : 'general_literature',
      education_level: isAcademicMode ? educationLevel : undefined,
      academic_system: isAcademicMode ? (educationLevel === 'university' ? 'تعليم جامعي' : academicSystem) : undefined,
      subcategory: activeSubcategory,
      grade_level: activeGrade,
      semester: activeSemester,
      academic_year: academicYear,
      tags: structuredTags,
      price: Number(price) || 0,
      externalUrl,
      thumbnailUrl: thumbnailUrl || 'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=800&q=80',
      previewVideoUrl: previewVideoUrl.trim() || undefined,
      language: bookLanguage,
      is_language_learning: isLanguageLearning,
      target_learning_language: isLanguageLearning ? targetLearningLanguage : undefined,
    });

    // Reset
    setTitle('');
    setDescription('');
    setExternalUrl('');
    setPreviewVideoUrl('');
    setTagsInput('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto text-start" dir={dir}>
      <div className="bg-white border border-gray-200 rounded-3xl p-4 sm:p-8 max-w-2xl w-full shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close', 'Close')}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] flex items-center justify-center text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="text-center space-y-2 mb-6 pt-2">
          <div className="w-12 h-12 bg-teal-50 border border-teal-100 text-teal-600 rounded-2xl flex items-center justify-center mx-auto">
            <Link2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-black text-gray-900">
            {t('modals.add_external.title', 'Add Embedded Interactive Course')}
          </h2>
          <p className="text-xs text-gray-500">
            {t('modals.add_external.subtitle', 'Embed cloud-hosted interactive packages securely inside the platform player')}
          </p>
        </div>

        {/* PROMINENT TOGGLE: ACADEMIC VS GENERAL LIBRARY */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-1.5 mb-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsAcademicMode(true)}
              className={`min-h-[40px] p-2.5 rounded-xl flex items-center justify-center gap-2 transition font-black text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                isAcademicMode
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-gray-700 hover:bg-white'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('modals.add_external.tab_academic', 'Academic Curriculum Course')}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAcademicMode(false)}
              className={`min-h-[40px] p-2.5 rounded-xl flex items-center justify-center gap-2 transition font-black text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                !isAcademicMode
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-gray-700 hover:bg-white'
              }`}
            >
              <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('modals.add_external.tab_general', 'General Digital Book (Business / Self-Help)')}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-start">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              {t('modals.add_external.course_title', 'Interactive Book or Course Title')}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('modals.add_external.course_title_placeholder', 'e.g. Advanced Mathematics — Secondary Grade 1')}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>

          {/* MULTILINGUAL & LANGUAGE LEARNING SETTINGS */}
          <div className="p-4 bg-sky-50/60 border border-sky-200/70 rounded-2xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.add_external.language_section_title', 'Audio & Interactive Content Language')}</span>
                </label>
                <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                  {t('modals.add_external.language_section_desc', 'Set the language for AI explanations and natural voice studios')}
                </p>
              </div>

              {/* Language Selector */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {COURSE_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setBookLanguage(l.code)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      bookLanguage === l.code
                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t(l.labelKey, l.fallback)}
                  </button>
                ))}
              </div>
            </div>

            {/* Language Learning Mode Toggle */}
            <div className="pt-2 border-t border-sky-200/60 flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={isLanguageLearning}
                  onChange={(e) => setIsLanguageLearning(e.target.checked)}
                  className="w-4 h-4 text-sky-600 rounded-md focus:ring-sky-500 cursor-pointer shrink-0"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-black text-slate-800">
                    {t('modals.add_external.is_language_learning', 'Language Learning Course')}
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold">
                    {t('modals.add_external.is_language_learning_desc', 'Bilingual guidance with native pronunciation & audio practice')}
                  </span>
                </div>
              </label>
            </div>

            {isLanguageLearning && (
              <div className="pt-2 border-t border-sky-200/60 animate-in fade-in duration-150">
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  {t('modals.add_external.target_language_question', 'Which foreign language is being taught?')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {COURSE_LANGUAGES.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setTargetLearningLanguage(item.code)}
                      className={`min-h-[36px] p-2 rounded-xl text-xs font-extrabold transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        targetLearningLanguage === item.code
                          ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {t(item.labelKey, item.fallback)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              {t('modals.add_external.package_url_label', 'Cloud Interactive Package URL (securely embedded inside the platform)')}
            </label>
            <input
              type="url"
              dir="ltr"
              required
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs text-start focus:outline-none focus:border-teal-500 focus:bg-white"
            />
            <p className="text-[10px] text-teal-700 mt-1 font-bold flex items-center gap-1">
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {t('modals.add_external.security_notice', 'Content plays exclusively inside the integrated platform player for enrolled learners without exposing the raw URL.')}
              </span>
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              {t('modals.add_external.promo_video_label', 'Introductory / Preview Video URL (visible before purchase)')}
            </label>
            <input
              type="url"
              dir="ltr"
              value={previewVideoUrl}
              onChange={(e) => setPreviewVideoUrl(e.target.value)}
              placeholder={t('modals.add_external.promo_video_placeholder', 'https://www.youtube.com/watch?v=... or direct URL')}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs text-start focus:outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {t('modals.add_external.author_label', 'Author / Instructor Name')}
              </label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder={t('store.default_author', 'Subject Expert')}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {t('modals.add_external.price_label', 'Price (0 for Free)')}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
          </div>

          {/* DYNAMIC CASCADING TAXONOMY */}
          {isAcademicMode ? (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
                <span className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.add_external.academic_structure_title', 'Academic Course Structure')}</span>
                </span>
                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100/70 px-2 py-0.5 rounded-full">
                  {getCategoryLabel('academic_curriculum', t)}
                </span>
              </div>

              {/* 1. Education Level */}
              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">
                  {t('modals.add_external.step_edu_level', '1. Education Level')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EDUCATION_LEVELS.map((lvl) => (
                    <button
                      type="button"
                      key={lvl.id}
                      onClick={() => handleEducationLevelChange(lvl.id)}
                      className={`min-h-[38px] p-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        educationLevel === lvl.id
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {lvl.id === 'pre_university' ? (
                        <School className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{getEducationLevelLabel(lvl.id, t)}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Cascading Fields */}
              {educationLevel === 'pre_university' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      {t('modals.add_external.step_academic_system', '2. Academic System')}
                    </label>
                    <div className="relative">
                      <select
                        value={academicSystem}
                        onChange={(e) => handleAcademicSystemChange(e.target.value)}
                        className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {ACADEMIC_SYSTEMS.map((sys) => (
                          <option key={sys.id} value={sys.id}>
                            {getAcademicSystemLabel(sys.id, t)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      {t('modals.add_external.step_grade', '3. Grade Level')}
                    </label>
                    <div className="relative">
                      <select
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {getGradesForSystem('pre_university', academicSystem).map((g) => (
                          <option key={g} value={g}>
                            {localizeTaxonomyValue(g, t)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      {t('modals.add_external.step_faculty', '2. Faculty / University Major')}
                    </label>
                    <div className="relative">
                      <select
                        value={universityFaculty}
                        onChange={(e) => setUniversityFaculty(e.target.value)}
                        className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {UNIVERSITY_FACULTIES.map((fac) => (
                          <option key={fac} value={fac}>
                            {localizeTaxonomyValue(fac, t)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      {t('modals.add_external.step_uni_year', '3. University Year')}
                    </label>
                    <div className="relative">
                      <select
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {getGradesForSystem('university').map((g) => (
                          <option key={g} value={g}>
                            {localizeTaxonomyValue(g, t)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    {t('modals.add_external.subject_label', 'Subject')}
                  </label>
                  <div className="relative">
                    <select
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      {ACADEMIC_SUBJECTS.map((s) => (
                        <option key={s} value={s}>
                          {localizeTaxonomyValue(s, t)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    {t('modals.add_external.semester_label', 'Semester')}
                  </label>
                  <div className="relative">
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      {SEMESTERS.map((sem) => (
                        <option key={sem} value={sem}>
                          {getSemesterLabel(sem, t)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    {t('modals.add_external.year_label', 'Year / Edition')}
                  </label>
                  <div className="relative">
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {localizeTaxonomyValue(y, t)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-gray-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3">
              <label className="block text-xs font-black text-gray-800">
                {t('modals.add_external.general_category_label', 'Choose Digital Library Category')}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MAIN_CATEGORIES.filter(c => !c.isAcademic).map(c => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setGeneralCategory(c.id as BookCategory)}
                    className={`min-h-[38px] p-2.5 rounded-xl text-xs font-bold transition text-start border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                      generalCategory === c.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {getCategoryLabel(c.id, t)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    {t('modals.add_external.field_topic_label', 'Field / Topic')}
                  </label>
                  <div className="relative">
                    <select
                      value={generalSubcategory}
                      onChange={(e) => setGeneralSubcategory(e.target.value)}
                      className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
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
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    {t('modals.add_external.audience_label', 'Level & Audience')}
                  </label>
                  <div className="relative">
                    <select
                      value={generalAudience}
                      onChange={(e) => setGeneralAudience(e.target.value)}
                      className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-gray-200 rounded-xl text-gray-900 text-xs font-bold focus:outline-none focus:border-indigo-500 cursor-pointer"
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
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              {t('modals.add_external.tags_label', 'Tags & Keywords (comma-separated)')}
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder={t('modals.add_external.tags_placeholder', 'e.g. math, calculus, high_school')}
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              {t('modals.add_external.description_label', 'Course Summary Description')}
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('modals.add_external.description_placeholder', 'Write a brief summary of what learners will gain...')}
              className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm rounded-xl shadow-md transition active:scale-98 mt-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            {t('modals.add_external.submit_button', 'Publish to Digital Library')}
          </button>
        </form>
      </div>
    </div>
  );
};
