import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  FileText,
  Sparkles,
  X,
  GraduationCap,
  School,
  BookOpen,
  RefreshCw,
  AlertCircle,
  Shield,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Edit2,
  Globe,
  Cloud,
  Gift,
  Lightbulb,
  SlidersHorizontal,
} from 'lucide-react';
import { BookCategory, BookTrack } from '../types';
import {
  EDUCATION_LEVELS,
  ACADEMIC_SUBJECTS,
  GENERAL_SUBJECTS,
  UNIVERSITY_FACULTIES,
  SEMESTERS,
  ACADEMIC_YEARS,
  getGradesForSystem,
  getEducationLevelLabel,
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

interface ContentUploaderProps {
  currentUser?: any;
  userRole?: string;
  onConvert: (payload: {
    promptText: string;
    fileUrl?: string;
    fileBase64?: string;
    fileName?: string;
    fileType?: string;
    category?: BookCategory;
    track?: BookTrack;
    education_level?: string;
    academic_system?: string;
    subcategory?: string;
    grade_level?: string;
    semester?: string;
    academic_year?: string;
    price?: number;
    preview_video_url?: string;
    language?: string;
  }) => void;
  isConverting: boolean;
  progressPercent?: number;
  progressStep?: string;
}

interface AiQuotaInfo {
  usedCount: number;
  freeLimit: number;
  remainingFree: number;
  isFree: boolean;
  costPerBook: number;
  walletBalance: number;
  canGenerate: boolean;
}

interface AiSuggestedMetadata {
  title: string;
  education_level?: string;
  academic_system?: string;
  grade_level?: string;
  subcategory?: string;
  semester?: string;
  academic_year?: string;
  language?: string;
  summaryNotes?: string;
}

export default function ContentUploader({
  currentUser,
  userRole = 'instructor',
  onConvert,
  isConverting,
  progressPercent,
  progressStep,
}: ContentUploaderProps) {
  const { t, dir, language: uiLanguage } = useLanguage();
  const [promptText, setPromptText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string>('');
  const [cloudPdfUrl, setCloudPdfUrl] = useState<string>('');
  const [showCloudInput, setShowCloudInput] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    type: string;
    base64?: string;
    rawFile?: File;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isUploadingCloud, setIsUploadingCloud] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadedCloudUrl, setUploadedCloudUrl] = useState<string | null>(null);
  const uploadPromiseRef = useRef<Promise<string> | null>(null);
  const debounceTimerRef = useRef<any>(null);

  const uploadFileWithProgress = async (file: File): Promise<string> => {
    // Direct-to-GCS Signed URL Upload (supports large files without intermediate server payload limits)
    try {
      const signedRes = await fetch('/api/gcp/signed-upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type || 'application/pdf',
        }),
      });

      if (signedRes.ok) {
        const signedData = await signedRes.json();
        if (signedData.signedUrl && signedData.publicUrl) {
          return await new Promise<string>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.upload.onprogress = (e) => {
              if (e.lengthComputable) {
                const pct = Math.round((e.loaded / e.total) * 100);
                setUploadProgress(pct);
              }
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(signedData.publicUrl);
              } else {
                reject(new Error(`GCS upload returned status ${xhr.status}`));
              }
            };
            xhr.onerror = () => reject(new Error('Direct GCS network error.'));
            xhr.open('PUT', signedData.signedUrl);
            xhr.setRequestHeader('Content-Type', file.type || 'application/pdf');
            xhr.send(file);
          });
        }
      }
    } catch (directErr) {
      console.warn('[Direct Uploader] Direct GCS upload bypassed, attempting standard server upload...', directErr);
    }

    // Standard multipart upload fallback to /api/upload-to-gcp
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('file', file);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(pct);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data.fileUrl) {
              resolve(data.fileUrl);
            } else {
              reject(new Error(data.error || t('modals.uploader.err_no_server_url', 'Server did not return a file URL.')));
            }
          } catch {
            reject(
              new Error(
                t('modals.uploader.err_invalid_server_response', 'Invalid server response during upload.')
              )
            );
          }
        } else {
          reject(
            new Error(
              t('modals.uploader.err_upload_status', 'File upload failed (status {status})', {
                status: xhr.status,
              })
            )
          );
        }
      };

      xhr.onerror = () =>
        reject(new Error(t('modals.uploader.err_upload_network', 'Network interruption occurred while uploading.')));
      xhr.open('POST', '/api/upload-to-gcp');
      xhr.send(formData);
    });
  };

  // AI Automatic Suggestion states
  const [isAnalyzingAi, setIsAnalyzingAi] = useState<boolean>(false);
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestedMetadata | null>(null);
  const [showManualClassification, setShowManualClassification] = useState<boolean>(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState<boolean>(false);

  // AI Quota & Pricing State
  const [quotaInfo, setQuotaInfo] = useState<AiQuotaInfo | null>(null);

  useEffect(() => {
    const fetchQuota = async () => {
      if (!currentUser?.id) return;
      try {
        const res = await fetch(`/api/user/ai-quota/${currentUser.id}?role=${userRole}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.quota) setQuotaInfo(data.quota);
        }
      } catch (err) {
        console.warn('Could not fetch AI quota:', err);
      }
    };
    fetchQuota();
  }, [currentUser?.id, userRole]);

  // Main Mode: Academic Curriculum vs General Digital Library Book
  const [isAcademicMode] = useState<boolean>(true);

  // Cascading Academic metadata states (canonical values)
  const [educationLevel, setEducationLevel] = useState<string>('pre_university');
  const [academicSystem, setAcademicSystem] = useState<string>('general_arabic');
  const [bookLanguage, setBookLanguage] = useState<string>(uiLanguage || 'ar');
  const [gradeLevel, setGradeLevel] = useState<string>('الصف الأول الثانوي');
  const [subcategory, setSubcategory] = useState<string>(ACADEMIC_SUBJECTS[0]);
  const [universityFaculty] = useState<string>(UNIVERSITY_FACULTIES[0]);
  const [semester, setSemester] = useState<string>(SEMESTERS[0]);
  const [academicYear] = useState<string>(ACADEMIC_YEARS[0]);

  // General Library metadata states
  const [generalCategory] = useState<BookCategory>('programming_ai');
  const [generalSubcategory] = useState<string>(GENERAL_SUBJECTS[0]);
  const [generalAudience] = useState<string>('عام / للقراء والمهتمين ورواد الأعمال');

  useEffect(() => {
    setBookLanguage(uiLanguage || 'ar');
  }, [uiLanguage]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // 🤖 Trigger AI Metadata & Category Inference
  const fetchAiSuggestions = async (fileName: string, snippet = '') => {
    setIsAnalyzingAi(true);
    try {
      const res = await fetch('/api/ai/suggest-book-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, snippet, promptText })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.suggestion) {
          const sug = data.suggestion as AiSuggestedMetadata;
          setAiSuggestion(sug);
          if (sug.title) setCustomTitle(sug.title);
          if (sug.education_level) setEducationLevel(sug.education_level);
          if (sug.academic_system) setAcademicSystem(sug.academic_system);
          if (sug.grade_level) setGradeLevel(sug.grade_level);
          if (sug.subcategory) setSubcategory(sug.subcategory);
          if (sug.semester) setSemester(sug.semester);
          if (sug.language) setBookLanguage(sug.language);
        }
      }
    } catch (err) {
      console.warn('AI suggestions error:', err);
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const processFile = (file: File) => {
    setErrorMsg(null);
    const validMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/webp'
    ];
    const fileNameLower = file.name.toLowerCase();
    const isValidExt = 
      fileNameLower.endsWith('.pdf') ||
      fileNameLower.endsWith('.docx') ||
      fileNameLower.endsWith('.doc') ||
      fileNameLower.endsWith('.txt') ||
      fileNameLower.endsWith('.png') ||
      fileNameLower.endsWith('.jpg') ||
      fileNameLower.endsWith('.jpeg') ||
      fileNameLower.endsWith('.webp');
    
    if (!validMimes.includes(file.type) && !isValidExt) {
      setErrorMsg(
        t('modals.uploader.err_unsupported_format', 'Unsupported file format. Please upload PDF, Word (DOCX), TXT, or an image.')
      );
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setErrorMsg(t('modals.uploader.err_file_too_large', 'File exceeds 500 MB limit. Please choose a smaller file.'));
      return;
    }

    // For small files (< 5MB), read base64 as immediate fallback; for larger files, keep base64 empty to avoid payload overflows
    if (file.size <= 5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const base64String = (reader.result as string).split(',')[1];
        setSelectedFile({
          name: file.name,
          size: formatBytes(file.size),
          type: file.type,
          base64: base64String,
          rawFile: file,
        });
      };
      reader.onerror = () => {
        setErrorMsg(t('modals.uploader.err_read_file', 'Failed to read file. Please try again.'));
      };
      reader.readAsDataURL(file);
    } else {
      setSelectedFile({
        name: file.name,
        size: formatBytes(file.size),
        type: file.type,
        base64: '',
        rawFile: file
      });
    }

    // Instantly trigger AI analysis on the selected file name!
    fetchAiSuggestions(file.name);

    // 🚀 ZERO-FRICTION AUTOMATION: Start background cloud storage upload immediately!
    setUploadedCloudUrl(null);
    setIsUploadingCloud(true);
    setUploadProgress(2);
    setErrorMsg(null);

    const uploadTask = uploadFileWithProgress(file)
      .then((url) => {
        console.log("[Auto-Uploader] Seamless background upload finished:", url);
        setUploadedCloudUrl(url);
        setIsUploadingCloud(false);
        setUploadProgress(100);
        return url;
      })
      .catch((err) => {
        console.warn("[Auto-Uploader] Background upload error:", err);
        setIsUploadingCloud(false);
        // Do not block yet, handleSubmit will retry or report cleanly
        return '';
      });

    uploadPromiseRef.current = uploadTask;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const clearSelectedFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFile(null);
    setUploadedCloudUrl(null);
    uploadPromiseRef.current = null;
    setIsUploadingCloud(false);
    setUploadProgress(0);
    setAiSuggestion(null);
    setCustomTitle('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const triggerFileSelect = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleEducationLevelChange = (level: string) => {
    setEducationLevel(level);
    const validGrades = getGradesForSystem(level, academicSystem);
    if (validGrades.length > 0) setGradeLevel(validGrades[0]);
  };

  const handleAcademicSystemChange = (system: string) => {
    setAcademicSystem(system);
    const validGrades = getGradesForSystem(educationLevel, system);
    if (validGrades.length > 0) setGradeLevel(validGrades[0]);
    if (system === 'general_arabic' || system === 'technical') {
      setBookLanguage('ar');
    } else if (system === 'international_french') {
      setBookLanguage('fr');
    } else if (system === 'international_american' || system === 'international_british' || system === 'general_languages') {
      setBookLanguage('en');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCloudUrl = cloudPdfUrl.trim();
    if (!selectedFile && !trimmedCloudUrl && !promptText.trim()) {
      setErrorMsg(
        t('modals.uploader.err_missing_input', 'Please upload a PDF/Word file or enter a course title/topic to begin.')
      );
      return;
    }

    let fileUrl: string | undefined = trimmedCloudUrl || (uploadedCloudUrl || undefined);
    let resolvedFileName: string | undefined = selectedFile?.name;
    let resolvedFileType: string | undefined = selectedFile?.type;

    if (!resolvedFileName && trimmedCloudUrl) {
      const rawTail = decodeURIComponent(trimmedCloudUrl.split('?')[0].split('/').pop() || 'cloud_curriculum.pdf');
      resolvedFileName = rawTail.replace(/^\d+-/, '') || 'cloud_curriculum.pdf';
      resolvedFileType = 'application/pdf';
    }

    // 1. Ensure file is uploaded to GCS (Wait for background upload or trigger now)
    if (selectedFile?.rawFile && !fileUrl) {
      try {
        setIsUploadingCloud(true);
        if (uploadPromiseRef.current) {
          fileUrl = await uploadPromiseRef.current;
        }
        if (!fileUrl) {
          setUploadProgress(5);
          fileUrl = await uploadFileWithProgress(selectedFile.rawFile);
          setUploadedCloudUrl(fileUrl);
          setUploadProgress(100);
        }
      } catch (uploadErr: any) {
        console.warn('Direct storage upload warning:', uploadErr);
      } finally {
        setIsUploadingCloud(false);
      }

      if (!fileUrl && !selectedFile.base64) {
        setErrorMsg(
          t(
            'modals.uploader.err_upload_failed',
            'Failed to upload booklet to cloud storage. Check your connection and retry.'
          )
        );
        setIsUploadingCloud(false);
        return;
      }
    }

    const activeSubcategory = isAcademicMode
      ? (educationLevel === 'university' ? universityFaculty : subcategory)
      : generalSubcategory;

    const activeGrade = isAcademicMode ? gradeLevel : generalAudience;

    // Use customTitle or aiSuggestion or promptText
    const finalPromptText =
      customTitle.trim() || promptText.trim() || resolvedFileName || t('store.type_interactive_course', 'Interactive Course');

    onConvert({
      promptText: finalPromptText,
      fileUrl,
      fileBase64: fileUrl ? undefined : (selectedFile?.rawFile && selectedFile.rawFile.size <= 5 * 1024 * 1024 ? selectedFile?.base64 : undefined),
      fileName: customTitle.trim() || resolvedFileName,
      fileType: resolvedFileType,
      category: isAcademicMode ? 'academic_curriculum' : generalCategory,
      track: isAcademicMode ? 'academic' : 'general_literature',
      education_level: isAcademicMode ? educationLevel : undefined,
      academic_system: isAcademicMode ? (educationLevel === 'university' ? 'تعليم جامعي' : academicSystem) : undefined,
      subcategory: activeSubcategory,
      grade_level: activeGrade,
      semester: isAcademicMode ? semester : 'كتاب عام مستمر',
      academic_year: academicYear,
      price: Number(price) || 0,
      preview_video_url: previewVideoUrl.trim() || undefined,
      language: bookLanguage,
    });
  };

  const currencyLabel = t('store.currency', 'EGP');

  return (
    <div className="w-full max-w-2xl mx-auto space-y-5 text-start" dir={dir}>
      {/* STREAMLINED HEADER */}
      <div className="text-center space-y-1.5 pt-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-black">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-spin-slow" aria-hidden="true" />
          <span>{t('modals.uploader.badge', 'Smart Course Upload & AI Generation')}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          {t('modals.uploader.title', 'Upload your notes, and AI handles the rest')}
        </h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
          {t(
            'modals.uploader.subtitle',
            'Drop your PDF or Word file and AI will automatically detect the subject and grade to build an interactive audio & quiz course.'
          )}
        </p>
      </div>

      {/* MINIMAL ACCOUNT BADGE */}
      {quotaInfo && (
        userRole === 'admin' ? (
          <div className="px-3.5 py-2 bg-slate-900 text-white rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold border border-slate-800">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('modals.uploader.admin_unlimited', 'Admin Mode: 100% Unlimited Generation')}</span>
            </span>
            <span className="text-emerald-400 font-black text-[11px]">
              {t('modals.uploader.always_available', 'Always Available')}
            </span>
          </div>
        ) : quotaInfo.remainingFree > 0 ? (
          <div className="px-3.5 py-2 bg-emerald-50 text-emerald-800 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold border border-emerald-200">
            <span className="flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                {t('modals.uploader.free_quota_label', 'Free quota: {remaining} of {limit} courses remaining', {
                  remaining: quotaInfo.remainingFree,
                  limit: quotaInfo.freeLimit,
                })}
              </span>
            </span>
            <span className="text-[11px] bg-emerald-200/70 text-emerald-900 px-2 py-0.5 rounded-full font-black">
              {t('modals.uploader.free_badge', 'Free')}
            </span>
          </div>
        ) : null
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* DRAG AND DROP ZONE (PRIMARY INTERACTION) */}
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={triggerFileSelect}
          className={`relative border-2 border-dashed rounded-3xl p-5 sm:p-7 text-center cursor-pointer transition-all duration-200 ${
            dragActive
              ? 'border-indigo-600 bg-indigo-50/70 scale-[1.01]'
              : selectedFile
              ? 'border-emerald-500 bg-emerald-50/40'
              : 'border-slate-300 hover:border-indigo-500 bg-slate-50/70 hover:bg-white'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/pdf"
            onChange={handleFileInputChange}
            disabled={isConverting}
            className="hidden"
          />

          <div className="flex flex-col items-center justify-center space-y-2.5">
            {selectedFile ? (
              <>
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-xs transition ${
                    uploadedCloudUrl
                      ? 'bg-emerald-100 text-emerald-700'
                      : isUploadingCloud
                      ? 'bg-indigo-100 text-indigo-700 animate-pulse'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {isUploadingCloud ? (
                    <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" aria-hidden="true" />
                  ) : (
                    <FileText className="w-6 h-6" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1.5 max-w-sm w-full text-center">
                  <div className="font-black text-sm text-slate-800 flex items-center justify-center gap-2">
                    <span className="truncate">{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      aria-label={t('modals.uploader.remove_file_tooltip', 'Remove file and choose another')}
                      title={t('modals.uploader.remove_file_tooltip', 'Remove file and choose another')}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center hover:bg-slate-200 rounded-full text-slate-400 hover:text-rose-600 transition cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {isUploadingCloud ? (
                    <div className="space-y-1 px-4">
                      <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700">
                        <span>{t('modals.uploader.cloud_saving', 'Auto-saving to cloud...')}</span>
                        <span className="font-mono">{uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-indigo-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-600 h-full rounded-full transition-all duration-200"
                          style={{ width: `${Math.max(5, uploadProgress)}%` }}
                        />
                      </div>
                    </div>
                  ) : uploadedCloudUrl ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>
                        {t('modals.uploader.cloud_saved_ready', '{size} • Saved to cloud and ready to build', {
                          size: selectedFile.size,
                        })}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 font-bold">
                      {t('modals.uploader.file_prepared', '{size} • File prepared', { size: selectedFile.size })}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:scale-105 transition shadow-xs">
                  <Upload className="w-6 h-6 text-indigo-600" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-800">
                    {t('modals.uploader.dropzone_prompt', 'Drag and drop your booklet or PDF here, or')}{' '}
                    <span className="text-indigo-600 underline">
                      {t('modals.uploader.browse_device', 'browse device')}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {t(
                      'modals.uploader.supported_formats',
                      'Supports PDF and Word up to 250 MB (including scanned booklets)'
                    )}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* TOGGLE CLOUD STORAGE URL */}
        <div className="text-center">
          {!showCloudInput ? (
            <button
              type="button"
              onClick={() => setShowCloudInput(true)}
              className="min-h-[36px] text-xs font-bold text-slate-500 hover:text-indigo-600 inline-flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-lg px-2"
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t('modals.uploader.gcs_toggle', 'Already uploaded to Google Cloud Storage? Paste its link here')}
              </span>
            </button>
          ) : (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-start animate-fade-in">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  {t('modals.uploader.gcs_url_label', 'Cloud PDF URL (GCS):')}
                </label>
                <button
                  type="button"
                  onClick={() => setShowCloudInput(false)}
                  className="min-h-[32px] px-2 text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {t('modals.uploader.gcs_hide', 'Hide')}
                </button>
              </div>
              <input
                type="text"
                dir="ltr"
                value={cloudPdfUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setCloudPdfUrl(val);
                  if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
                  if (val.trim().length > 10) {
                    debounceTimerRef.current = setTimeout(() => {
                      fetchAiSuggestions(val.trim());
                    }, 300);
                  }
                }}
                disabled={isConverting}
                placeholder={t('modals.uploader.gcs_placeholder', 'https://storage.googleapis.com/...')}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono text-start focus:outline-none focus:border-indigo-500"
              />
            </div>
          )}
        </div>

        {/* AI ANALYZING PULSE */}
        {isAnalyzingAi && (
          <div className="p-4 bg-gradient-to-r from-indigo-50 via-teal-50 to-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-center gap-3 text-xs text-indigo-900 font-bold animate-pulse">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 shrink-0" aria-hidden="true" />
            <span>
              {t(
                'modals.uploader.analyzing_ai',
                'Analyzing file title and detecting subject, grade, and level with AI...'
              )}
            </span>
          </div>
        )}

        {/* AI SMART DETECTION & CLASSIFICATION CARD */}
        {(selectedFile || cloudPdfUrl.trim() || aiSuggestion) && !isAnalyzingAi && (
          <div className="p-4 sm:p-5 bg-gradient-to-br from-indigo-50/70 via-white to-teal-50/50 border-2 border-indigo-200/80 rounded-3xl shadow-sm space-y-3.5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-teal-500/20 text-teal-700 flex items-center justify-center font-black text-xs shrink-0">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 truncate">
                    {t('modals.uploader.ai_detected_title', 'AI-Detected Course Metadata')}
                  </h4>
                  <p className="text-[10px] text-teal-700 font-bold truncate">
                    {t('modals.uploader.ai_detected_subtitle', 'Automatically matched subject and classification')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowManualClassification(!showManualClassification)}
                className="min-h-[34px] text-[11px] font-bold text-indigo-700 bg-white hover:bg-indigo-50 px-2.5 py-1 rounded-xl border border-indigo-200 transition flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                <Edit2 className="w-3 h-3 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>
                  {showManualClassification
                    ? t('modals.uploader.hide_manual', 'Hide Editor')
                    : t('modals.uploader.edit_manual', 'Edit Classification Manually')}
                </span>
              </button>
            </div>

            {/* EDITABLE TITLE & GENERATION LANGUAGE CONTROLS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.uploader.suggested_title_label', 'Suggested Course Title (editable):')}</span>
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={t(
                    'modals.uploader.suggested_title_placeholder',
                    'e.g. High School Biology Notes — Term 1'
                  )}
                  className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 shadow-2xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.uploader.generation_language_label', uiLanguage === 'ar' ? 'لغة توليد المذكرة:' : 'Generation Language:')}</span>
                </label>
                <select
                  value={bookLanguage}
                  onChange={(e) => {
                    const nextLang = e.target.value;
                    setBookLanguage(nextLang);
                    if (nextLang !== 'ar' && (academicSystem === 'general_arabic' || academicSystem === 'technical')) {
                      setAcademicSystem('general_languages');
                    } else if (nextLang === 'ar' && academicSystem === 'general_languages') {
                      setAcademicSystem('general_arabic');
                    }
                  }}
                  className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-black text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 shadow-2xs cursor-pointer"
                >
                  {COURSE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {t(l.labelKey, l.fallback)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SMART TAXONOMY BADGES */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="px-3 py-1 rounded-xl bg-indigo-100/90 text-indigo-900 text-xs font-black flex items-center gap-1.5">
                <School className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                <span>{getEducationLevelLabel(educationLevel, t)}</span>
              </span>

              <span className="px-3 py-1 rounded-xl bg-teal-100/90 text-teal-900 text-xs font-black flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>{localizeTaxonomyValue(gradeLevel, t)}</span>
              </span>

              <span className="px-3 py-1 rounded-xl bg-amber-100/90 text-amber-900 text-xs font-black flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                <span>{localizeTaxonomyValue(subcategory, t)}</span>
              </span>

              <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 text-[11px] font-bold">
                {getSemesterLabel(semester, t)}
              </span>

              <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                <span>{t(`languages.${bookLanguage}`, bookLanguage)}</span>
              </span>
            </div>

            {aiSuggestion?.summaryNotes && (
              <p className="text-[11px] text-slate-600 bg-white/70 p-2.5 rounded-xl border border-indigo-100/80 leading-relaxed font-medium flex items-start gap-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>{t('modals.uploader.ai_summary_prefix', 'AI Summary:')}</strong> {aiSuggestion.summaryNotes}
                </span>
              </p>
            )}
          </div>
        )}

        {/* MANUAL CLASSIFICATION OVERRIDE (EXPANDABLE) */}
        {showManualClassification && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-3xl space-y-3.5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200">
              <span className="text-xs font-black text-slate-800">
                {t('modals.uploader.manual_section_title', 'Manual Taxonomy & Stage Customization')}
              </span>
              <span className="text-[10px] text-slate-500 font-bold">
                {t('modals.uploader.manual_section_subtitle', 'Aligned with official curriculum standards')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {t('modals.uploader.edu_level_label', 'Education Level')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {EDUCATION_LEVELS.map((lvl) => (
                    <button
                      type="button"
                      key={lvl.id}
                      onClick={() => handleEducationLevelChange(lvl.id)}
                      className={`min-h-[38px] p-2 rounded-xl text-xs font-black transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        educationLevel === lvl.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {getEducationLevelLabel(lvl.id, t)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {t('modals.uploader.grade_label', 'Grade Level')}
                </label>
                <div className="relative">
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer"
                  >
                    {getGradesForSystem(educationLevel, academicSystem).map((g) => (
                      <option key={g} value={g}>
                        {localizeTaxonomyValue(g, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {t('modals.uploader.subject_label', 'Subject')}
                </label>
                <div className="relative">
                  <select
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer"
                  >
                    {ACADEMIC_SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {localizeTaxonomyValue(s, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {t('modals.uploader.semester_label', 'Semester')}
                </label>
                <div className="relative">
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full appearance-none ps-3 pe-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer"
                  >
                    {SEMESTERS.map((sem) => (
                      <option key={sem} value={sem}>
                        {getSemesterLabel(sem, t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRIMARY CALL TO ACTION BUTTON */}
        <button
          type="submit"
          disabled={isConverting || isUploadingCloud || (quotaInfo !== null && !quotaInfo.canGenerate)}
          className={`w-full min-h-[48px] py-4 rounded-2xl font-black text-sm text-white transition flex items-center justify-center gap-2.5 shadow-lg active:scale-98 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
            isConverting || isUploadingCloud
              ? 'bg-slate-800 cursor-not-allowed'
              : quotaInfo !== null && !quotaInfo.canGenerate
              ? 'bg-slate-400 cursor-not-allowed opacity-60'
              : 'bg-gradient-to-r from-teal-600 via-indigo-600 to-indigo-700 hover:from-teal-500 hover:to-indigo-600 shadow-indigo-500/25'
          }`}
        >
          {isConverting || isUploadingCloud ? (
            <>
              <RefreshCw className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
              <span>
                {isUploadingCloud
                  ? t('modals.uploader.uploading_progress', 'Securely uploading booklet to cloud... ({percent}%)', {
                      percent: uploadProgress,
                    })
                  : t('modals.uploader.building_ai', 'Analyzing and building with AI...')}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                {quotaInfo?.isFree
                  ? t('modals.uploader.generate_free_btn', 'Generate Interactive Course Now (Free)')
                  : t('modals.uploader.generate_paid_btn', 'Generate Interactive Course ({cost} EGP)', {
                      cost: quotaInfo?.costPerBook || 50,
                    })}
              </span>
            </>
          )}
        </button>

        {isUploadingCloud && (
          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2 animate-fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-indigo-950 gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <RefreshCw className="w-3.5 h-3.5 text-indigo-600 animate-spin shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {t('modals.uploader.sending_doc', 'Uploading document ({name})...', {
                    name: selectedFile?.name || '',
                  })}
                </span>
              </span>
              <span className="font-mono text-indigo-600 font-black shrink-0">{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-indigo-200/60 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-200"
                style={{ width: `${Math.max(5, uploadProgress)}%` }}
              />
            </div>
          </div>
        )}

        {/* COLLAPSIBLE ADVANCED SETTINGS (PRICE, PROMPT, LANGUAGE) */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <button
            type="button"
            onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
            className="w-full min-h-[44px] p-3.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <span className="flex items-center gap-1.5 text-start">
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
              <span>
                {t('modals.uploader.advanced_options', 'Advanced Options (Pricing, Content Language, AI Instructions)')}
              </span>
            </span>
            {showAdvancedSettings ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showAdvancedSettings && (
            <div className="p-4 pt-2 border-t border-slate-100 space-y-4 animate-fade-in bg-slate-50/50">
              {/* PRICE SETTINGS */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  {t('modals.uploader.pricing_label', 'Course Price for Students:')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {[0, 50, 100, 150].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setPrice(preset)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        price === preset
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset === 0 ? t('modals.uploader.free_badge', 'Free') : `${preset} ${currencyLabel}`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
                    placeholder={t('modals.uploader.custom_price_placeholder', 'Custom price')}
                    className="w-24 min-h-[36px] p-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 text-center"
                  />
                </div>
              </div>

              {/* LANGUAGE SELECTION (All 5 supported languages) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  {t('modals.uploader.content_lang_label', 'Primary Content & Narration Language:')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {COURSE_LANGUAGES.map((langOption) => (
                    <button
                      type="button"
                      key={langOption.code}
                      onClick={() => setBookLanguage(langOption.code)}
                      className={`min-h-[38px] p-2 rounded-xl text-xs font-black transition border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                        bookLanguage === langOption.code
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t(langOption.labelKey, langOption.fallback)}
                    </button>
                  ))}
                </div>
              </div>

              {/* CUSTOM AI PROMPT / INSTRUCTIONS */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  {t('modals.uploader.extra_instructions_label', 'Additional AI Instructions (optional):')}
                </label>
                <textarea
                  placeholder={t(
                    'modals.uploader.extra_instructions_placeholder',
                    'e.g. Focus on exam questions and formulas, or use beginner-friendly examples...'
                  )}
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  disabled={isConverting}
                  rows={2}
                  className="w-full text-xs p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 transition resize-none leading-relaxed"
                />
              </div>

              {/* PROMOTIONAL VIDEO URL */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  {t('modals.uploader.promo_video_label', 'Introductory / YouTube Video URL (optional):')}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={previewVideoUrl}
                  onChange={(e) => setPreviewVideoUrl(e.target.value)}
                  disabled={isConverting}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs text-start focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* ACTIVE CONVERSION PROGRESS DISPLAY */}
        {isConverting && <ConversionProgressTracker percent={progressPercent} step={progressStep} />}

        {/* ERROR MESSAGES */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700 font-bold animate-shake">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
            <p>{errorMsg}</p>
          </div>
        )}
      </form>
    </div>
  );
}

// Sub-component to show live AI conversion progress steps
interface ProgressTrackerProps {
  percent?: number;
  step?: string;
}

function ConversionProgressTracker({ percent, step }: ProgressTrackerProps) {
  const { t } = useLanguage();
  const [localStep, setLocalStep] = React.useState(0);

  const steps = [
    {
      label: t('modals.uploader.step1_label', 'Scanning PDF document and extracting chapters & concepts'),
      desc: t('modals.uploader.step1_desc', 'Deep structural scan and digital outline creation'),
    },
    {
      label: t('modals.uploader.step2_label', 'Splitting textbook into detailed chapters without truncation'),
      desc: t('modals.uploader.step2_desc', 'Extracting core text and key concept explanations'),
    },
    {
      label: t('modals.uploader.step3_label', 'Generating summaries, worked examples, and mind maps'),
      desc: t('modals.uploader.step3_desc', 'Crafting structured lessons and study notes'),
    },
    {
      label: t('modals.uploader.step4_label', 'Building interactive question banks with explanations'),
      desc: t('modals.uploader.step4_desc', 'Generating MCQs with instant answer feedback'),
    },
    {
      label: t('modals.uploader.step5_label', 'Saving and indexing course in cloud database'),
      desc: t('modals.uploader.step5_desc', 'Linking resources and persisting chapter records'),
    },
  ];

  React.useEffect(() => {
    if (percent === undefined) {
      const timer = setInterval(() => {
        setLocalStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
      }, 3500);
      return () => clearInterval(timer);
    }
  }, [percent, steps.length]);

  const displayPercent = percent !== undefined ? percent : Math.round(((localStep + 1) / steps.length) * 100);
  const displayStepText = step || steps[Math.min(localStep, steps.length - 1)].label;

  return (
    <div className="p-5 border border-indigo-100 bg-indigo-50/40 rounded-3xl space-y-3.5 animate-fade-in text-start">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-indigo-700 flex items-center gap-1.5 animate-pulse min-w-0">
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
          <span className="truncate">{displayStepText}</span>
        </span>
        <span className="text-xs font-black text-indigo-900 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200 shadow-2xs shrink-0">
          {displayPercent}%
        </span>
      </div>

      <div className="w-full bg-slate-200/80 rounded-full h-2 overflow-hidden">
        <div
          className="bg-gradient-to-r from-teal-500 to-indigo-600 h-full transition-all duration-500 rounded-full"
          style={{ width: `${displayPercent}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-indigo-100/60 text-[10px] text-slate-500 font-bold">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span>{t('modals.uploader.accuracy_badge', 'Academic Structure Accuracy: 100%')}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:justify-end">
          <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
          <span>{t('modals.uploader.engine_active', 'AI Engine: Active')}</span>
        </div>
      </div>
    </div>
  );
}
