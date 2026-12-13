export interface CategoryItem {
  id: string;
  label: string;
  description: string;
  iconName: string;
  isAcademic?: boolean;
}

// 1️⃣ 10 Main Categories from Image 3 (أقسام المكتبة والمقررات)
export const MAIN_CATEGORIES: CategoryItem[] = [
  {
    id: 'academic_curriculum',
    label: 'مناهج ومقررات دراسية',
    description: 'المناهج المدرسية، الدبلومات الدولية، والمقررات الجامعية',
    iconName: 'GraduationCap',
    isAcademic: true
  },
  {
    id: 'quiz_bank',
    label: 'بنوك أسئلة وامتحانات',
    description: 'نماذج امتحانات تفاعلية وبنوك أسئلة شاملة مع التصحيح الفوري',
    iconName: 'HelpCircle'
  },
  {
    id: 'training_packages',
    label: 'حقائب تدريبية تفاعلية',
    description: 'حقائب مهنية وكورسات تطبيقية وورش عمل متخصصة',
    iconName: 'Layers'
  },
  {
    id: 'programming_ai',
    label: 'البرمجة والذكاء الاصطناعي',
    description: 'هندسة البرمجيات، الذكاء الاصطناعي، وتحليل البيانات',
    iconName: 'Terminal'
  },
  {
    id: 'self_help',
    label: 'تطوير الذات والمهارات الحياتية',
    description: 'القيادة، الإنتاجية، الذكاء العاطفي، وعادات النجاح',
    iconName: 'Sparkles'
  },
  {
    id: 'languages_translation',
    label: 'اللغات والترجمة',
    description: 'إتقان اللغات الأجنبية، القواعد، المحادثات والترجمة',
    iconName: 'Globe'
  },
  {
    id: 'literature_novels',
    label: 'الأدب والروايات والفكر الإنساني',
    description: 'أمهات الكتب، الروايات العالمية، والفكر الفلسفي والإنساني',
    iconName: 'BookOpen'
  },
  {
    id: 'medicine_health',
    label: 'الطب والعلوم الصحية والصيدلية',
    description: 'المراجع الطبية، الصيدلة، التمريض، والعلوم الصحية',
    iconName: 'Activity'
  },
  {
    id: 'law_political_science',
    label: 'القانون والعلوم السياسية والإدارية',
    description: 'التشريعات، القوانين، الإدارة العامة، والعلوم السياسية',
    iconName: 'Scale'
  },
  {
    id: 'business_marketing',
    label: 'إدارة الأعمال والتسويق والقيادة',
    description: 'ريادة الأعمال، التسويق، التمويل، وإدارة الشركات',
    iconName: 'TrendingUp'
  }
];

// 2️⃣ Education Levels (المرحلة الدراسية: قبل جامعي vs جامعي)
export const EDUCATION_LEVELS = [
  { id: 'pre_university', label: 'قبل جامعي (تعليم مدرسي ودولي)' },
  { id: 'university', label: 'جامعي (تعليم عالي وكليات)' }
];

// 3️⃣ Academic Systems (نوع ومسار التعليم في قبل الجامعي)
export const ACADEMIC_SYSTEMS = [
  { id: 'general_arabic', label: 'تعليم عام (عربي)' },
  { id: 'general_languages', label: 'تعليم عام (لغات / تجريبي / رسمي)' },
  { id: 'international_american', label: 'دولي - الشهادة الأمريكية (American Diploma)' },
  { id: 'international_british', label: 'دولي - الشهادة البريطانية (IGCSE / British)' },
  { id: 'international_french', label: 'دولي - الشهادة الفرنسية (French)' },
  { id: 'technical', label: 'تعليم فني (صناعي / تجاري / زراعي / فندقي)' }
];

// 4️⃣ Grade Levels Mapping (الصفوف والمراحل حسب نوع التعليم)
export const GENERAL_GRADES = [
  // رياض الأطفال
  'أولى حضانة (KG1)',
  'ثانية حضانة (KG2)',
  // الابتدائي
  'الصف الأول الابتدائي',
  'الصف الثاني الابتدائي',
  'الصف الثالث الابتدائي',
  'الصف الرابع الابتدائي',
  'الصف الخامس الابتدائي',
  'الصف السادس الابتدائي',
  // الإعدادي
  'الصف الأول الإعدادي',
  'الصف الثاني الإعدادي',
  'الصف الثالث الإعدادي',
  // الثانوي
  'الصف الأول الثانوي',
  'الصف الثاني الثانوي',
  'الصف الثالث الثانوي'
];

export const INTERNATIONAL_GRADES = [
  'Grade 1 (Year 1)',
  'Grade 2 (Year 2)',
  'Grade 3 (Year 3)',
  'Grade 4 (Year 4)',
  'Grade 5 (Year 5)',
  'Grade 6 (Year 6)',
  'Grade 7 (Year 7)',
  'Grade 8 (Year 8)',
  'Grade 9 (Year 9)',
  'Grade 10 (Year 10)',
  'Grade 11 (Year 11)',
  'Grade 12 (Year 12)'
];

export const TECHNICAL_GRADES = [
  'الصف الأول الفني',
  'الصف الثاني الفني',
  'الصف الثالث الفني',
  'الصف الرابع الفني (نظام 5 سنوات)',
  'الصف الخامس الفني (نظام 5 سنوات)'
];

export const UNIVERSITY_GRADES = [
  'الفرقة الأولى (السنة الأولى)',
  'الفرقة الثانية',
  'الفرقة الثالثة',
  'الفرقة الرابعة (سنة التخرج)',
  'الفرقة الخامسة / دراسات عليا وماجستير'
];

export const UNIVERSITY_FACULTIES = [
  'الحاسبات والمعلومات والذكاء الاصطناعي',
  'الطب البشري والعلوم الطبية',
  'الهندسة والعلوم التطبيقية',
  'الصيدلة والتكنولوجيا الحيوية',
  'إدارة الأعمال والتجارة والاقتصاد',
  'الحقوق والقانون',
  'الآداب والعلوم الإنسانية واللغات',
  'التربية والعلوم الأساسية'
];

export const ACADEMIC_SUBJECTS = [
  'الرياضيات والإحصاء',
  'العلوم والفيزياء والكيمياء',
  'اللغة العربية واللغويات',
  'اللغة الإنجليزية (English)',
  'اللغات الأجنبية الثانية (فرنسي / ألماني / إيطالي)',
  'الدراسات الاجتماعية والجغرافيا والتاريخ',
  'الأحياء والجيولوجيا',
  'الفلسفة وعلم النفس والمنطق',
  'التربية الوطنية والدينية',
  'تكنولوجيا المعلومات والحاسب الآلي',
  'Mathematics & Statistics (Math)',
  'Physics & Chemistry',
  'Biology & Science',
  'Computer Science & ICT',
  'Business Studies & Economics'
];

export const GENERAL_SUBJECTS = [
  'البرمجة وتطوير البرمجيات',
  'الذكاء الاصطناعي والبيانات',
  'ريادة الأعمال والمشاريع الناشئة',
  'التسويق الرقمي والمبيعات',
  'الإدارة والقيادة المؤسسية',
  'التنمية الذاتية وإدارة الوقت',
  'المالية والاستثمار الشخصي',
  'التصميم وتجربة المستخدم (UI/UX)',
  'الصحة والطب الوقائي',
  'الترجمة واللغويات التطبيقية',
  'الفكر الفلسفي والنقد الأدبي',
  'التشريع والاستشارات القانونية'
];

export const SEMESTERS = [
  'الفصل الدراسي الأول (ترم أول)',
  'الفصل الدراسي الثاني (ترم ثاني)',
  'مقرر سنوي مستمر (كامل السنة)',
  'مقرر صيفي (Summer Course)'
];

export const ACADEMIC_YEARS = [
  'إصدار عام 2026 - 2027',
  'إصدار عام 2025 - 2026',
  'إصدار عام 2024 - 2025',
  'طبعة عامة محدثة'
];

// Helper to get grade list based on level & system
export function getGradesForSystem(educationLevel: string, academicSystem?: string): string[] {
  if (educationLevel === 'university') {
    return UNIVERSITY_GRADES;
  }
  if (academicSystem === 'technical') {
    return TECHNICAL_GRADES;
  }
  if (academicSystem?.startsWith('international_')) {
    return INTERNATIONAL_GRADES;
  }
  return GENERAL_GRADES;
}

export type TaxonomyTranslateFn = (
  key: string,
  fallback?: string,
  params?: Record<string, string | number>
) => string;

const CATEGORY_KEY_ALIASES: Record<string, string> = {
  academic_curriculum: 'academic_curriculum',
  quiz_bank: 'quiz_bank',
  training_packages: 'training_packages',
  programming_ai: 'programming_ai',
  self_help: 'self_help',
  languages_translation: 'languages_translation',
  literature_novels: 'literature_novels',
  medicine_health: 'medicine_health',
  law_political_science: 'law_political_science',
  business_marketing: 'business_marketing',
  // Legacy / track aliases
  digital_book: 'digital_book',
  training_kit: 'training_packages',
  academic_paper: 'academic_paper',
  business: 'business_marketing',
  technology: 'programming_ai',
  classics: 'literature_novels',
  academic: 'academic_curriculum',
  programming_tech: 'programming_ai',
  business_finance: 'business_marketing',
  science_math: 'science_math',
  languages: 'languages_translation',
  general_literature: 'literature_novels',
  // Arabic stored labels
  'مناهج ومقررات دراسية': 'academic_curriculum',
  'بنوك أسئلة وامتحانات': 'quiz_bank',
  'حقائب تدريبية تفاعلية': 'training_packages',
  'البرمجة والذكاء الاصطناعي': 'programming_ai',
  'تطوير الذات والمهارات الحياتية': 'self_help',
  'اللغات والترجمة': 'languages_translation',
  'الأدب والروايات والفكر الإنساني': 'literature_novels',
  'الطب والعلوم الصحية والصيدلية': 'medicine_health',
  'القانون والعلوم السياسية والإدارية': 'law_political_science',
  'إدارة الأعمال والتسويق والقيادة': 'business_marketing',
};

const EDUCATION_LEVEL_KEY_MAP: Record<string, string> = {
  pre_university: 'pre_university',
  university: 'university',
  'قبل جامعي (تعليم مدرسي ودولي)': 'pre_university',
  'جامعي (تعليم عالي وكليات)': 'university',
};

const ACADEMIC_SYSTEM_KEY_MAP: Record<string, string> = {
  general_arabic: 'general_arabic',
  general_languages: 'general_languages',
  international_american: 'international_american',
  international_british: 'international_british',
  international_french: 'international_french',
  technical: 'technical',
  university: 'university',
  'تعليم جامعي': 'university',
  'تعليم عام (عربي)': 'general_arabic',
  'تعليم عام (لغات / تجريبي / رسمي)': 'general_languages',
  'دولي - الشهادة الأمريكية (American Diploma)': 'international_american',
  'دولي - الشهادة البريطانية (IGCSE / British)': 'international_british',
  'دولي - الشهادة الفرنسية (French)': 'international_french',
  'تعليم فني (صناعي / تجاري / زراعي / فندقي)': 'technical',
};

const SEMESTER_KEY_MAP: Record<string, string> = {
  'الفصل الدراسي الأول (ترم أول)': 'first_term',
  'الفصل الدراسي الثاني (ترم ثاني)': 'second_term',
  'مقرر سنوي مستمر (كامل السنة)': 'full_year',
  'مقرر صيفي (Summer Course)': 'summer_course',
  'كتاب عام مستمر': 'general_continuous',
};

const TAXONOMY_VALUE_KEY_MAP: Record<string, string> = {
  // General grades
  'أولى حضانة (KG1)': 'taxonomy.grades.kg1',
  'ثانية حضانة (KG2)': 'taxonomy.grades.kg2',
  'الصف الأول الابتدائي': 'taxonomy.grades.primary_1',
  'الصف الثاني الابتدائي': 'taxonomy.grades.primary_2',
  'الصف الثالث الابتدائي': 'taxonomy.grades.primary_3',
  'الصف الرابع الابتدائي': 'taxonomy.grades.primary_4',
  'الصف الخامس الابتدائي': 'taxonomy.grades.primary_5',
  'الصف السادس الابتدائي': 'taxonomy.grades.primary_6',
  'الصف الأول الإعدادي': 'taxonomy.grades.prep_1',
  'الصف الثاني الإعدادي': 'taxonomy.grades.prep_2',
  'الصف الثالث الإعدادي': 'taxonomy.grades.prep_3',
  'الصف الأول الثانوي': 'taxonomy.grades.sec_1',
  'الصف الثاني الثانوي': 'taxonomy.grades.sec_2',
  'الصف الثالث الثانوي': 'taxonomy.grades.sec_3',
  // Technical grades
  'الصف الأول الفني': 'taxonomy.grades.tech_1',
  'الصف الثاني الفني': 'taxonomy.grades.tech_2',
  'الصف الثالث الفني': 'taxonomy.grades.tech_3',
  'الصف الرابع الفني (نظام 5 سنوات)': 'taxonomy.grades.tech_4',
  'الصف الخامس الفني (نظام 5 سنوات)': 'taxonomy.grades.tech_5',
  // University grades
  'الفرقة الأولى (السنة الأولى)': 'taxonomy.grades.uni_1',
  'الفرقة الثانية': 'taxonomy.grades.uni_2',
  'الفرقة الثالثة': 'taxonomy.grades.uni_3',
  'الفرقة الرابعة (سنة التخرج)': 'taxonomy.grades.uni_4',
  'الفرقة الخامسة / دراسات عليا وماجستير': 'taxonomy.grades.uni_5',
  // Faculties
  'الحاسبات والمعلومات والذكاء الاصطناعي': 'taxonomy.faculties.cs_ai',
  'الطب البشري والعلوم الطبية': 'taxonomy.faculties.medicine',
  'الهندسة والعلوم التطبيقية': 'taxonomy.faculties.engineering',
  'الصيدلة والتكنولوجيا الحيوية': 'taxonomy.faculties.pharmacy',
  'إدارة الأعمال والتجارة والاقتصاد': 'taxonomy.faculties.business',
  'الحقوق والقانون': 'taxonomy.faculties.law',
  'الآداب والعلوم الإنسانية واللغات': 'taxonomy.faculties.arts_humanities',
  'التربية والعلوم الأساسية': 'taxonomy.faculties.education_science',
  // Academic subjects
  'الرياضيات والإحصاء': 'taxonomy.subjects.math_stats',
  'العلوم والفيزياء والكيمياء': 'taxonomy.subjects.science_physics_chem',
  'اللغة العربية واللغويات': 'taxonomy.subjects.arabic_linguistics',
  'اللغة الإنجليزية (English)': 'taxonomy.subjects.english',
  'اللغات الأجنبية الثانية (فرنسي / ألماني / إيطالي)': 'taxonomy.subjects.second_languages',
  'الدراسات الاجتماعية والجغرافيا والتاريخ': 'taxonomy.subjects.social_studies',
  'الأحياء والجيولوجيا': 'taxonomy.subjects.biology_geology',
  'الفلسفة وعلم النفس والمنطق': 'taxonomy.subjects.philosophy_psych',
  'التربية الوطنية والدينية': 'taxonomy.subjects.religious_civic',
  'تكنولوجيا المعلومات والحاسب الآلي': 'taxonomy.subjects.ict_cs',
  // General subjects
  'البرمجة وتطوير البرمجيات': 'taxonomy.subjects.software_dev',
  'الذكاء الاصطناعي والبيانات': 'taxonomy.subjects.ai_data',
  'ريادة الأعمال والمشاريع الناشئة': 'taxonomy.subjects.entrepreneurship',
  'التسويق الرقمي والمبيعات': 'taxonomy.subjects.digital_marketing',
  'الإدارة والقيادة المؤسسية': 'taxonomy.subjects.management_leadership',
  'التنمية الذاتية وإدارة الوقت': 'taxonomy.subjects.self_dev_time',
  'المالية والاستثمار الشخصي': 'taxonomy.subjects.finance_investing',
  'التصميم وتجربة المستخدم (UI/UX)': 'taxonomy.subjects.ui_ux',
  'الصحة والطب الوقائي': 'taxonomy.subjects.health_preventive',
  'الترجمة واللغويات التطبيقية': 'taxonomy.subjects.translation_applied',
  'الفكر الفلسفي والنقد الأدبي': 'taxonomy.subjects.philosophical_criticism',
  'التشريع والاستشارات القانونية': 'taxonomy.subjects.legislation_legal',
  // Academic years
  'إصدار عام 2026 - 2027': 'taxonomy.years.y2026_2027',
  'إصدار عام 2025 - 2026': 'taxonomy.years.y2025_2026',
  'إصدار عام 2024 - 2025': 'taxonomy.years.y2024_2025',
  'طبعة عامة محدثة': 'taxonomy.years.updated_edition',
  // Audience levels
  'عام / للقراء والمهتمين ورواد الأعمال': 'taxonomy.audiences.general',
  'مستوى مبتدئ / تأسيسي': 'taxonomy.audiences.beginner',
  'مستوى متوسط وتطبيقي': 'taxonomy.audiences.intermediate',
  'مستوى متقدم وتخصصي': 'taxonomy.audiences.advanced',
};

export function getCategoryLabel(idOrRaw: string | undefined, t: TaxonomyTranslateFn): string {
  if (!idOrRaw) return t('taxonomy.categories.default_course', 'Course');
  const trimmed = idOrRaw.trim();
  const key = CATEGORY_KEY_ALIASES[trimmed];
  if (key) {
    return t(`taxonomy.categories.${key}`, trimmed);
  }
  return trimmed;
}

export function getEducationLevelLabel(idOrRaw: string | undefined, t: TaxonomyTranslateFn): string {
  if (!idOrRaw) return '';
  const trimmed = idOrRaw.trim();
  const key = EDUCATION_LEVEL_KEY_MAP[trimmed];
  if (key) {
    return t(`taxonomy.education_levels.${key}`, trimmed);
  }
  return trimmed;
}

export function getAcademicSystemLabel(idOrRaw: string | undefined, t: TaxonomyTranslateFn): string {
  if (!idOrRaw) return '';
  const trimmed = idOrRaw.trim();
  const key = ACADEMIC_SYSTEM_KEY_MAP[trimmed];
  if (key) {
    return t(`taxonomy.academic_systems.${key}`, trimmed);
  }
  return trimmed;
}

export function getSemesterLabel(idOrRaw: string | undefined, t: TaxonomyTranslateFn): string {
  if (!idOrRaw) return '';
  const trimmed = idOrRaw.trim();
  const key = SEMESTER_KEY_MAP[trimmed];
  if (key) {
    return t(`taxonomy.semesters.${key}`, trimmed);
  }
  return trimmed;
}

export function localizeTaxonomyValue(rawValue: string | undefined, t: TaxonomyTranslateFn): string {
  if (!rawValue) return '';
  const trimmed = rawValue.trim();

  if (CATEGORY_KEY_ALIASES[trimmed]) {
    return getCategoryLabel(trimmed, t);
  }
  if (EDUCATION_LEVEL_KEY_MAP[trimmed]) {
    return getEducationLevelLabel(trimmed, t);
  }
  if (ACADEMIC_SYSTEM_KEY_MAP[trimmed]) {
    return getAcademicSystemLabel(trimmed, t);
  }
  if (SEMESTER_KEY_MAP[trimmed]) {
    return getSemesterLabel(trimmed, t);
  }

  const mappedKey = TAXONOMY_VALUE_KEY_MAP[trimmed];
  if (mappedKey) {
    return t(mappedKey, trimmed);
  }

  return trimmed;
}
