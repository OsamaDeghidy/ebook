import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck,
  Sparkles,
  Printer,
  Clock,
  CheckCircle2,
  XCircle,
  BookOpen,
  Award,
  Send,
  Play,
  Plus,
  Layers,
  Eye,
  RotateCcw,
  CheckSquare,
  AlertCircle,
  GraduationCap,
  X
} from 'lucide-react';
import { Ebook, Chapter, QuizQuestion } from '../types';
import { useLanguage, AppLanguage } from '../i18n/LanguageContext';
import { resolveBookLanguage } from '../utils/storeFilters';
import MathRenderer from './MathRenderer';

export interface BookExamRecord {
  id: string;
  book_id: string;
  title: string;
  language?: string;
  scope?: 'lesson' | 'unit' | 'full_curriculum';
  target_title?: string;
  target_chapter_ids?: string[];
  teacher_name?: string;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  questions: (QuizQuestion & { points?: number })[];
  essay_questions?: { id?: string; question: string; modelAnswer?: string }[];
  instructions?: string[];
  submissions?: {
    id: string;
    studentName: string;
    score: number;
    totalMarks: number;
    percentage: number;
    submittedAt: string;
  }[];
  created_at: string;
}

interface BookExamsCenterProps {
  book: Ebook;
  activeChapter: Chapter;
  currentUser?: { id?: string; name?: string; email?: string } | null;
  onExamsUpdated?: (exams: BookExamRecord[]) => void;
}

const EXAM_COPY: Record<AppLanguage, Record<string, string>> = {
  ar: {
    headerBadge: 'مركز الامتحانات التفاعلية وتوليد الاختبارات',
    headerTitle: 'مكتبة وبنك الامتحانات المعتمدة',
    headerSub: 'ولّد امتحانات مخصصة حسب الفصول ونوع الأسئلة، اختبر نفسك تفاعلياً مع التصحيح الفوري ونموذج الإجابة وإرسال الدرجة لصاحب الكتاب، أو اطبع ورقة الامتحان.',
    tabLibrary: 'مكتبة الامتحانات',
    tabBuilder: 'إنشاء وتوليد امتحان (لوحة المعلم)',
    filterChapter: 'امتحانات هذا الفصل',
    filterAll: 'كل امتحانات الكتاب',
    noExamsTitle: 'لا توجد امتحانات محفوظة لهذا الفصل بعد',
    noExamsDesc: 'استخدم أداة توليد الامتحانات لاختيار الفصول وعدد الأسئلة ونوعها، وسيتم حفظ الامتحان تلقائياً في المكتبة والفصول المرتبطة به.',
    createFirstBtn: 'توليد امتحان جديد الآن',
    questionsLabel: 'سؤال',
    marksLabel: 'درجة',
    minutesLabel: 'دقيقة',
    essayLabel: 'مقالي',
    takeExamBtn: 'بدء الامتحان التفاعلي',
    printBtn: 'طباعة الامتحان',
    previewKeyBtn: 'نموذج الإجابة',
    submissionsCount: 'محاولات مسجلة',
    builderTitle: 'استوديو بناء وتوليد الامتحانات',
    builderSub: 'اختر الفصول المستهدفة، وحدد عدد ونوع الأسئلة بدقة ليتم حفظها في المكتبة وربطها بالفصول.',
    examTitleLabel: 'عنوان الامتحان:',
    durationLabel: 'الزمن (بالدقائق):',
    chaptersLabel: 'اختر الفصول المستهدفة:',
    selectAll: 'تحديد الكل',
    clearAll: 'إلغاء الكل',
    mcqCountLabel: 'أسئلة الاختيار من متعدد (MCQ):',
    tfCountLabel: 'أسئلة صواب وخطأ (True/False):',
    essayCountLabel: 'الأسئلة المقالية والتطبيقية:',
    generateSaveBtn: 'توليد وحفظ الامتحان في المكتبة',
    generatingBtn: 'جاري توليد الامتحان بالـ AI...',
    studentNameLabel: 'اسم الطالب (لإرسال النتيجة لصاحب الكتاب):',
    studentNamePlaceholder: 'اكتب اسمك الكامل...',
    submitExamBtn: 'تسليم الامتحان والتصحيح الفوري',
    submittingBtn: 'جاري التصحيح وإرسال الدرجة...',
    backToLibrary: 'العودة للمكتبة',
    timeLeft: 'الوقت المتبقي',
    essaySectionTitle: 'القسم المقالي والتطبيقي',
    essayPlaceholder: 'اكتب إجابتك هنا للمقارنة مع نموذج الإجابة بعد التسليم...',
    resultBannerPass: 'أحسنت! اجتزت الامتحان بنجاح',
    resultBannerReview: 'تم التسليم! راجع التعليمات ونموذج الإجابة لتحسين مستواك',
    scoreSentOk: 'تم إرسال درجتك وتسجيلها لدى صاحب الكتاب بنجاح',
    yourScore: 'درجتك',
    teachingFeedbackTitle: 'التوجيه التعليمي ونموذج الإجابة التفصيلي',
    yourAnswer: 'إجابتك:',
    notAnswered: 'لم تجب',
    correctAnswer: 'الإجابة النموذجية:',
    explanationLabel: 'التعليل والشرح:',
    modelAnswerLabel: 'نموذج الإجابة المعتمد:',
    retakeBtn: 'إعادة الامتحان',
    printTitle: 'معاينة وطباعة ورقة الامتحان',
    includeKey: 'تضمين نموذج الإجابة في الطباعة',
    printNow: 'طباعة فورية (A4 / PDF)',
    close: 'إغلاق',
    mcqSection: 'أسئلة الاختيار من متعدد والصواب والخطأ',
    studentRowName: 'اسم الطالب:',
    studentRowDate: 'التاريخ:'
  },
  en: {
    headerBadge: 'Interactive Exams & Assessment Studio',
    headerTitle: 'Official Exams Library & Generator',
    headerSub: 'Generate custom exams by chapter and question type, take them interactively with instant grading, teaching feedback, model answers, score reporting to the book owner, or print A4 sheets.',
    tabLibrary: 'Exams Library',
    tabBuilder: 'Build & Generate Exam',
    filterChapter: 'This Chapter',
    filterAll: 'All Book Exams',
    noExamsTitle: 'No saved exams for this chapter yet',
    noExamsDesc: 'Use the Exam Builder to choose chapters, question counts, and types. Generated exams are saved to the library and linked automatically to their chapters.',
    createFirstBtn: 'Generate New Exam',
    questionsLabel: 'Questions',
    marksLabel: 'Marks',
    minutesLabel: 'min',
    essayLabel: 'Essay',
    takeExamBtn: 'Take Interactive Exam',
    printBtn: 'Print Exam',
    previewKeyBtn: 'Answer Key',
    submissionsCount: 'attempts',
    builderTitle: 'Exam Builder & AI Generator',
    builderSub: 'Select target chapters, question counts, and question formats. Saved exams appear automatically in their related chapters.',
    examTitleLabel: 'Exam Title:',
    durationLabel: 'Duration (minutes):',
    chaptersLabel: 'Select Target Chapters:',
    selectAll: 'Select All',
    clearAll: 'Clear All',
    mcqCountLabel: 'Multiple Choice (MCQ):',
    tfCountLabel: 'True / False Questions:',
    essayCountLabel: 'Essay / Open-ended:',
    generateSaveBtn: 'Generate & Save Exam to Library',
    generatingBtn: 'Generating Exam with AI...',
    studentNameLabel: 'Student Name (to report score to book owner):',
    studentNamePlaceholder: 'Enter your full name...',
    submitExamBtn: 'Submit Exam & Grade Instantly',
    submittingBtn: 'Grading & Sending Score...',
    backToLibrary: 'Back to Library',
    timeLeft: 'Time Remaining',
    essaySectionTitle: 'Essay & Applied Questions',
    essayPlaceholder: 'Write your answer here to compare against the model answer after submission...',
    resultBannerPass: 'Well done! You passed the exam',
    resultBannerReview: 'Submitted! Review the teaching feedback & model answers below',
    scoreSentOk: 'Your score has been recorded and sent to the book owner',
    yourScore: 'Your Score',
    teachingFeedbackTitle: 'Teaching Feedback & Model Answer Key',
    yourAnswer: 'Your Answer:',
    notAnswered: 'Not answered',
    correctAnswer: 'Model Answer:',
    explanationLabel: 'Teaching Explanation:',
    modelAnswerLabel: 'Official Model Answer:',
    retakeBtn: 'Retake Exam',
    printTitle: 'Printable Exam Sheet (A4 / PDF)',
    includeKey: 'Include Model Answer Key',
    printNow: 'Print Now',
    close: 'Close',
    mcqSection: 'Objective Questions (MCQ & True/False)',
    studentRowName: 'Student Name:',
    studentRowDate: 'Date:'
  },
  fr: {
    headerBadge: 'Centre d’examens interactifs',
    headerTitle: 'Bibliothèque et générateur d’examens',
    headerSub: 'Créez des examens par chapitre et type de question, passez-les avec correction instantanée, corrigé type et envoi de la note à l’auteur, ou imprimez-les.',
    tabLibrary: 'Bibliothèque d’examens',
    tabBuilder: 'Créer un examen',
    filterChapter: 'Ce chapitre',
    filterAll: 'Tous les examens',
    noExamsTitle: 'Aucun examen enregistré pour ce chapitre',
    noExamsDesc: 'Utilisez le générateur pour choisir les chapitres et types de questions.',
    createFirstBtn: 'Générer un examen',
    questionsLabel: 'Questions',
    marksLabel: 'Points',
    minutesLabel: 'min',
    essayLabel: 'Rédaction',
    takeExamBtn: 'Passer l’examen',
    printBtn: 'Imprimer',
    previewKeyBtn: 'Corrigé',
    submissionsCount: 'tentatives',
    builderTitle: 'Générateur d’examens IA',
    builderSub: 'Sélectionnez les chapitres, le nombre et le type de questions.',
    examTitleLabel: 'Titre de l’examen :',
    durationLabel: 'Durée (minutes) :',
    chaptersLabel: 'Chapitres ciblés :',
    selectAll: 'Tout sélectionner',
    clearAll: 'Tout effacer',
    mcqCountLabel: 'Choix multiple (QCM) :',
    tfCountLabel: 'Vrai / Faux :',
    essayCountLabel: 'Questions ouvertes :',
    generateSaveBtn: 'Générer et enregistrer',
    generatingBtn: 'Génération en cours...',
    studentNameLabel: 'Nom de l’étudiant (pour l’envoi à l’auteur) :',
    studentNamePlaceholder: 'Votre nom complet...',
    submitExamBtn: 'Soumettre et corriger',
    submittingBtn: 'Correction et envoi...',
    backToLibrary: 'Retour à la bibliothèque',
    timeLeft: 'Temps restant',
    essaySectionTitle: 'Questions ouvertes',
    essayPlaceholder: 'Rédigez votre réponse ici...',
    resultBannerPass: 'Bravo ! Examen réussi',
    resultBannerReview: 'Soumis ! Consultez les explications et le corrigé',
    scoreSentOk: 'Votre note a été transmise au propriétaire du livre',
    yourScore: 'Votre note',
    teachingFeedbackTitle: 'Retour pédagogique et corrigé type',
    yourAnswer: 'Votre réponse :',
    notAnswered: 'Sans réponse',
    correctAnswer: 'Réponse attendue :',
    explanationLabel: 'Explication :',
    modelAnswerLabel: 'Corrigé officiel :',
    retakeBtn: 'Recommencer',
    printTitle: 'Aperçu imprimable (A4 / PDF)',
    includeKey: 'Inclure le corrigé',
    printNow: 'Imprimer',
    close: 'Fermer',
    mcqSection: 'Questions objectives',
    studentRowName: 'Étudiant :',
    studentRowDate: 'Date :'
  },
  de: {
    headerBadge: 'Interaktives Prüfungszentrum',
    headerTitle: 'Prüfungsbibliothek & Generator',
    headerSub: 'Erstelle Prüfungen nach Kapiteln und Fragetypen, absolviere sie interaktiv mit Sofortbewertung, Musterlösung und Ergebnisübermittlung an den Buchbesitzer.',
    tabLibrary: 'Prüfungsbibliothek',
    tabBuilder: 'Prüfung erstellen',
    filterChapter: 'Dieses Kapitel',
    filterAll: 'Alle Prüfungen',
    noExamsTitle: 'Noch keine Prüfungen für dieses Kapitel',
    noExamsDesc: 'Nutze den Generator, um Kapitel und Fragetypen auszuwählen.',
    createFirstBtn: 'Neue Prüfung erstellen',
    questionsLabel: 'Fragen',
    marksLabel: 'Punkte',
    minutesLabel: 'Min.',
    essayLabel: 'Freitext',
    takeExamBtn: 'Prüfung starten',
    printBtn: 'Drucken',
    previewKeyBtn: 'Lösungsschlüssel',
    submissionsCount: 'Versuche',
    builderTitle: 'KI-Prüfungsgenerator',
    builderSub: 'Wähle Kapitel, Anzahl und Fragetypen aus.',
    examTitleLabel: 'Prüfungstitel:',
    durationLabel: 'Dauer (Minuten):',
    chaptersLabel: 'Zielkapitel auswählen:',
    selectAll: 'Alle auswählen',
    clearAll: 'Auswahl aufheben',
    mcqCountLabel: 'Multiple Choice (MCQ):',
    tfCountLabel: 'Wahr / Falsch:',
    essayCountLabel: 'Offene Fragen:',
    generateSaveBtn: 'Erstellen & Speichern',
    generatingBtn: 'KI erstellt Prüfung...',
    studentNameLabel: 'Name des Schülers (für Ergebnisbericht):',
    studentNamePlaceholder: 'Vollständigen Namen eingeben...',
    submitExamBtn: 'Abgeben & Sofort bewerten',
    submittingBtn: 'Wird bewertet...',
    backToLibrary: 'Zurück zur Bibliothek',
    timeLeft: 'Restzeit',
    essaySectionTitle: 'Offene Fragen',
    essayPlaceholder: 'Antwort hier eingeben...',
    resultBannerPass: 'Stark! Prüfung bestanden',
    resultBannerReview: 'Abgegeben! Prüfe das Feedback und die Musterlösungen',
    scoreSentOk: 'Dein Ergebnis wurde an den Buchbesitzer gesendet',
    yourScore: 'Dein Ergebnis',
    teachingFeedbackTitle: 'Lernfeedback & Musterlösung',
    yourAnswer: 'Deine Antwort:',
    notAnswered: 'Keine Antwort',
    correctAnswer: 'Musterlösung:',
    explanationLabel: 'Erklärung:',
    modelAnswerLabel: 'Offizielle Musterlösung:',
    retakeBtn: 'Wiederholen',
    printTitle: 'Druckvorschau (A4 / PDF)',
    includeKey: 'Lösungsschlüssel beifügen',
    printNow: 'Jetzt drucken',
    close: 'Schließen',
    mcqSection: 'Objektive Fragen',
    studentRowName: 'Name:',
    studentRowDate: 'Datum:'
  },
  it: {
    headerBadge: 'Centro Esami Interattivo',
    headerTitle: 'Libreria e Generatore Esami',
    headerSub: 'Genera esami per capitolo e tipo di domanda, svolgili online con correzione immediata, soluzioni modello e invio del punteggio al proprietario del libro.',
    tabLibrary: 'Libreria Esami',
    tabBuilder: 'Crea Esame',
    filterChapter: 'Questo Capitolo',
    filterAll: 'Tutti gli Esami',
    noExamsTitle: 'Nessun esame salvato per questo capitolo',
    noExamsDesc: 'Usa il generatore per scegliere capitoli, numero e tipo di domande.',
    createFirstBtn: 'Genera Nuovo Esame',
    questionsLabel: 'Domande',
    marksLabel: 'Punti',
    minutesLabel: 'min',
    essayLabel: 'Aperta',
    takeExamBtn: 'Inizia Esame Interattivo',
    printBtn: 'Stampa Esame',
    previewKeyBtn: 'Soluzioni',
    submissionsCount: 'tentativi',
    builderTitle: 'Generatore Esami IA',
    builderSub: 'Seleziona i capitoli, il numero e il formato delle domande.',
    examTitleLabel: 'Titolo Esame:',
    durationLabel: 'Durata (minuti):',
    chaptersLabel: 'Seleziona Capitoli:',
    selectAll: 'Seleziona tutti',
    clearAll: 'Deseleziona',
    mcqCountLabel: 'Scelta Multipla (MCQ):',
    tfCountLabel: 'Vero / Falso:',
    essayCountLabel: 'Domande Aperte:',
    generateSaveBtn: 'Genera e Salva Esame',
    generatingBtn: 'Generazione IA...',
    studentNameLabel: 'Nome Studente (per inviare il voto):',
    studentNamePlaceholder: 'Inserisci il tuo nome...',
    submitExamBtn: 'Consegna e Correggi Ora',
    submittingBtn: 'Correzione e invio...',
    backToLibrary: 'Torna alla Libreria',
    timeLeft: 'Tempo Rimanente',
    essaySectionTitle: 'Domande Aperte',
    essayPlaceholder: 'Scrivi qui la tua risposta...',
    resultBannerPass: 'Ottimo! Esame superato',
    resultBannerReview: 'Consegnato! Controlla il feedback e le soluzioni modello',
    scoreSentOk: 'Il tuo punteggio è stato inviato al proprietario del libro',
    yourScore: 'Il tuo punteggio',
    teachingFeedbackTitle: 'Feedback Didattico e Soluzioni Modello',
    yourAnswer: 'La tua risposta:',
    notAnswered: 'Non risposto',
    correctAnswer: 'Risposta Modello:',
    explanationLabel: 'Spiegazione:',
    modelAnswerLabel: 'Soluzione Modello Ufficiale:',
    retakeBtn: 'Ripeti Esame',
    printTitle: 'Anteprima Stampa (A4 / PDF)',
    includeKey: 'Includi Soluzioni Modello',
    printNow: 'Stampa Ora',
    close: 'Chiudi',
    mcqSection: 'Domande Oggettive',
    studentRowName: 'Studente:',
    studentRowDate: 'Data:'
  }
};

export default function BookExamsCenter({
  book,
  activeChapter,
  currentUser,
  onExamsUpdated
}: BookExamsCenterProps) {
  const { language, dir } = useLanguage();
  const c = EXAM_COPY[language] || EXAM_COPY.en;
  const bookLang = resolveBookLanguage({ language: book.language, tags: (book as any).tags || [] });
  const isArabicBook = bookLang === 'ar';

  const [exams, setExams] = useState<BookExamRecord[]>(Array.isArray(book.exams) ? (book.exams as any) : []);
  const [viewMode, setViewMode] = useState<'library' | 'builder' | 'taking'>('library');
  const [chapterFilter, setChapterFilter] = useState<'chapter' | 'all'>('chapter');

  // Builder State (brought from Teacher Dashboard)
  const [examTitle, setExamTitle] = useState(() =>
    isArabicBook ? `امتحان تقييمي: ${activeChapter.title}` : `Assessment Exam: ${activeChapter.title}`
  );
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([activeChapter.id]);
  const [mcqCount, setMcqCount] = useState<number>(6);
  const [trueFalseCount, setTrueFalseCount] = useState<number>(2);
  const [essayCount, setEssayCount] = useState<number>(2);
  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [isGenerating, setIsGenerating] = useState(false);

  // Interactive Taking State
  const [activeExam, setActiveExam] = useState<BookExamRecord | null>(null);
  const [studentName, setStudentName] = useState<string>(currentUser?.name || '');
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState<number>(1500);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scoreSent, setScoreSent] = useState(false);

  // Print Modal State
  const [examToPrint, setExamToPrint] = useState<BookExamRecord | null>(null);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);

  useEffect(() => {
    setSelectedChapterIds([activeChapter.id]);
    setExamTitle(isArabicBook ? `امتحان تقييمي: ${activeChapter.title}` : `Assessment Exam: ${activeChapter.title}`);
  }, [activeChapter.id, activeChapter.title, isArabicBook]);

  useEffect(() => {
    fetch(`/api/ebooks/${book.id}/exams`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.exams) {
          setExams(data.exams);
        }
      })
      .catch(() => {});
  }, [book.id]);

  // Countdown timer during active exam
  useEffect(() => {
    if (viewMode !== 'taking' || isSubmitted || !activeExam) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [viewMode, isSubmitted, activeExam]);

  const filteredExams = useMemo(() => {
    if (chapterFilter === 'all') return exams;
    return exams.filter((ex) => {
      if (Array.isArray(ex.target_chapter_ids) && ex.target_chapter_ids.length > 0) {
        return ex.target_chapter_ids.includes(activeChapter.id);
      }
      if (ex.scope === 'full_curriculum') return true;
      return ex.target_title?.includes(activeChapter.title) || ex.title?.includes(activeChapter.title);
    });
  }, [exams, chapterFilter, activeChapter.id, activeChapter.title]);

  const handleGenerateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    try {
      const res = await fetch('/api/exams/generate-custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          chapterIds: selectedChapterIds.length > 0 ? selectedChapterIds : [activeChapter.id],
          mcqCount,
          trueFalseCount,
          essayCount,
          examTitle,
          durationMinutes,
          teacherName: currentUser?.name || book.author_name,
          bookLanguage: bookLang
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.exams)) {
          setExams(data.exams);
          onExamsUpdated?.(data.exams);
        } else if (data.exam) {
          const next = [data.exam, ...exams];
          setExams(next);
          onExamsUpdated?.(next);
        }
        setViewMode('library');
        setChapterFilter('chapter');
      }
    } catch (err) {
      console.error('Exam generation error:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartExam = (exam: BookExamRecord, showKeyImmediately = false) => {
    setActiveExam(exam);
    setAnswers({});
    setEssayAnswers({});
    setIsSubmitted(showKeyImmediately);
    setScoreSent(false);
    setTimeLeft((exam.duration_minutes || 25) * 60);
    setViewMode('taking');
  };

  const objectiveResults = useMemo(() => {
    if (!activeExam) return { correct: 0, totalObj: 0, earnedMarks: 0, totalObjMarks: 0, pct: 0 };
    const qs = activeExam.questions || [];
    let correct = 0;
    let earnedMarks = 0;
    let totalObjMarks = 0;
    qs.forEach((q, idx) => {
      const pts = q.points || 2;
      totalObjMarks += pts;
      if (answers[idx] === q.correctOptionIndex) {
        correct += 1;
        earnedMarks += pts;
      }
    });
    const pct = totalObjMarks > 0 ? Math.round((earnedMarks / totalObjMarks) * 100) : 0;
    return { correct, totalObj: qs.length, earnedMarks, totalObjMarks, pct };
  }, [activeExam, answers]);

  const handleSubmitExam = async () => {
    if (!activeExam || isSubmitting) return;
    setIsSubmitting(true);
    setIsSubmitted(true);
    try {
      const res = await fetch(`/api/ebooks/${book.id}/exams/${activeExam.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: currentUser?.id || `student-${Date.now()}`,
          studentName: studentName.trim() || currentUser?.name || (isArabicBook ? 'طالب مسجل' : 'Student'),
          studentEmail: currentUser?.email || '',
          chapterId: activeChapter.id,
          chapterTitle: activeChapter.title,
          score: objectiveResults.earnedMarks,
          totalMarks: objectiveResults.totalObjMarks,
          percentage: objectiveResults.pct,
          answers,
          essayAnswers
        })
      });
      if (res.ok) {
        setScoreSent(true);
        const data = await res.json();
        if (data.exam) {
          setExams((prev) => prev.map((ex) => (ex.id === data.exam.id ? data.exam : ex)));
        }
      }
    } catch (err) {
      console.warn('Exam submit notice:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isExamArabic = (ex: BookExamRecord) =>
    ex.language ? ex.language === 'ar' : /[\u0600-\u06FF]/.test(ex.title || '');

  const getSafeExamOptions = (q: QuizQuestion, isArQ: boolean): string[] => {
    if (q.questionType === 'true_false') {
      return isArQ ? ['صواب', 'خطأ'] : ['True', 'False'];
    }
    const opts = Array.isArray(q.options) ? q.options : [];
    const allBareLetters = opts.length === 0 || opts.every(o => /^(أ|ب|ج|د|هـ|a|b|c|d)$/i.test(String(o || '').trim()));
    if (allBareLetters) {
      return isArQ ? ['صواب', 'خطأ'] : ['True', 'False'];
    }
    return opts.map((opt, idx) => {
      const s = String(opt || '').trim();
      if (/^(أ|ب|ج|د|هـ|a|b|c|d)$/i.test(s)) {
        return isArQ ? `الاختيار (${idx + 1})` : `Choice ${String.fromCharCode(65 + idx)}`;
      }
      return s;
    });
  };

  return (
    <div className="space-y-6" dir={dir}>
      {/* TOP HEADER */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 mb-1">
            <GraduationCap className="w-5 h-5" />
            <span className="text-xs font-black uppercase tracking-wider">{c.headerBadge}</span>
          </div>
          <h3 className="text-xl font-black text-slate-900">{c.headerTitle}</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">{c.headerSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setViewMode('library')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'library'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{c.tabLibrary} ({exams.length})</span>
          </button>

          <button
            onClick={() => setViewMode('builder')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'builder'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{c.tabBuilder}</span>
          </button>
        </div>
      </div>

      {/* 1. EXAMS LIBRARY VIEW */}
      {viewMode === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xs">
              <button
                onClick={() => setChapterFilter('chapter')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  chapterFilter === 'chapter'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {c.filterChapter}
              </button>
              <button
                onClick={() => setChapterFilter('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  chapterFilter === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {c.filterAll} ({exams.length})
              </button>
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 text-center space-y-4 shadow-xs">
              <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto">
                <FileCheck className="w-7 h-7" />
              </div>
              <h4 className="text-base font-black text-slate-900">{c.noExamsTitle}</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">{c.noExamsDesc}</p>
              <button
                onClick={() => setViewMode('builder')}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{c.createFirstBtn}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredExams.map((exam) => {
                const essayLen = exam.essay_questions?.length || 0;
                const objLen = exam.questions?.length || 0;
                return (
                  <div
                    key={exam.id}
                    className="bg-white border border-slate-200 hover:border-indigo-300 rounded-3xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-base font-black text-slate-900 leading-snug">{exam.title}</h4>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-black shrink-0">
                          {exam.duration_minutes || 25} {c.minutesLabel}
                        </span>
                      </div>

                      {exam.target_title && (
                        <p className="text-xs text-slate-500 font-bold line-clamp-1">{exam.target_title}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600 pt-1">
                        <span className="px-2.5 py-1 bg-slate-100 rounded-lg">
                          {objLen} {c.questionsLabel}
                        </span>
                        {essayLen > 0 && (
                          <span className="px-2.5 py-1 bg-amber-50 text-amber-800 rounded-lg">
                            {essayLen} {c.essayLabel}
                          </span>
                        )}
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg">
                          {exam.total_marks || objLen * 2} {c.marksLabel}
                        </span>
                        {(exam.submissions?.length || 0) > 0 && (
                          <span className="px-2.5 py-1 bg-purple-50 text-purple-700 rounded-lg">
                            {exam.submissions?.length} {c.submissionsCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => handleStartExam(exam, false)}
                        className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{c.takeExamBtn}</span>
                      </button>

                      <button
                        onClick={() => handleStartExam(exam, true)}
                        className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{c.previewKeyBtn}</span>
                      </button>

                      <button
                        onClick={() => setExamToPrint(exam)}
                        className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-700" />
                        <span>{c.printBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. EXAM BUILDER (TEACHER DASHBOARD GENERATOR) */}
      {viewMode === 'builder' && (
        <form onSubmit={handleGenerateExam} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>{c.builderTitle}</span>
            </h4>
            <p className="text-xs text-slate-500 mt-1">{c.builderSub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{c.examTitleLabel}</label>
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{c.durationLabel}</label>
              <input
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 25)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* CHAPTERS MULTI-SELECT */}
          {book.chapters && book.chapters.length > 0 && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800">{c.chaptersLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedChapterIds.length === book.chapters.length) {
                      setSelectedChapterIds([]);
                    } else {
                      setSelectedChapterIds(book.chapters.map((ch) => ch.id));
                    }
                  }}
                  className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  {selectedChapterIds.length === book.chapters.length ? c.clearAll : c.selectAll}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {book.chapters.map((ch) => {
                  const checked = selectedChapterIds.includes(ch.id);
                  return (
                    <label
                      key={ch.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        checked
                          ? 'bg-white border-indigo-400 text-indigo-950 shadow-2xs'
                          : 'bg-slate-100/70 border-slate-200 text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedChapterIds((prev) =>
                            checked ? prev.filter((id) => id !== ch.id) : [...prev, ch.id]
                          );
                        }}
                        className="w-4 h-4 rounded text-indigo-600"
                      />
                      <span className="truncate">{ch.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* QUESTION TYPE & COUNTS */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{c.mcqCountLabel}</label>
              <select
                value={mcqCount}
                onChange={(e) => setMcqCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
              >
                {[0, 3, 5, 6, 10, 15, 20, 30].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{c.tfCountLabel}</label>
              <select
                value={trueFalseCount}
                onChange={(e) => setTrueFalseCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
              >
                {[0, 2, 4, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">{c.essayCountLabel}</label>
              <select
                value={essayCount}
                onChange={(e) => setEssayCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
              >
                {[0, 1, 2, 3, 4, 6].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setViewMode('library')}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              {c.backToLibrary}
            </button>
            <button
              type="submit"
              disabled={isGenerating || (mcqCount + trueFalseCount + essayCount === 0)}
              className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-500 hover:to-teal-500 text-white rounded-xl text-xs font-black shadow-md transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{isGenerating ? c.generatingBtn : c.generateSaveBtn}</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. INTERACTIVE EXAM TAKING & MODEL ANSWER / FEEDBACK VIEW */}
      {viewMode === 'taking' && activeExam && (
        <div className="space-y-5">
          {/* Exam Sticky Header */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
            <div>
              <h4 className="text-base font-black">{activeExam.title}</h4>
              <p className="text-xs text-slate-300">{activeExam.target_title || book.title}</p>
            </div>

            <div className="flex items-center gap-3">
              {!isSubmitted && (
                <div className="px-3.5 py-1.5 bg-slate-800 rounded-xl flex items-center gap-2 text-xs font-mono font-black">
                  <Clock className="w-4 h-4 text-rose-400" />
                  <span>{c.timeLeft}: {formatTimer(timeLeft)}</span>
                </div>
              )}
              <button
                onClick={() => setExamToPrint(activeExam)}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{c.printBtn}</span>
              </button>
              <button
                onClick={() => setViewMode('library')}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {c.backToLibrary}
              </button>
            </div>
          </div>

          {/* Result & Teaching Feedback Summary Banner */}
          {isSubmitted && (
            <div className={`rounded-3xl p-6 border-2 space-y-4 ${
              objectiveResults.pct >= 60
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-black text-base">
                    <Award className="w-5 h-5 text-emerald-600" />
                    <span>{objectiveResults.pct >= 60 ? c.resultBannerPass : c.resultBannerReview}</span>
                  </div>
                  {scoreSent && (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <Send className="w-3.5 h-3.5" />
                      <span>{c.scoreSentOk}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="bg-white px-4 py-2 rounded-2xl border border-slate-200 text-center">
                    <span className="text-[10px] font-bold text-slate-500 block">{c.yourScore}</span>
                    <span className="text-lg font-black text-indigo-700">
                      {objectiveResults.earnedMarks} / {objectiveResults.totalObjMarks} ({objectiveResults.pct}%)
                    </span>
                  </div>
                  <button
                    onClick={() => handleStartExam(activeExam, false)}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{c.retakeBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Student Name Input before submit */}
          {!isSubmitted && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="text-xs font-black text-slate-700 shrink-0">{c.studentNameLabel}</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder={c.studentNamePlaceholder}
                className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>
          )}

          {/* Objective Questions (MCQ & True/False) */}
          <div className="space-y-4">
            {(activeExam.questions || []).map((q, qIdx) => {
              const selected = answers[qIdx];
              const isArQ = isExamArabic(activeExam) || /[\u0600-\u06FF]/.test(q.question || '');
              const letters = isArQ ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
              const isCorrect = selected === q.correctOptionIndex;

              return (
                <div key={q.id || qIdx} className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h5 className="text-sm sm:text-base font-black text-slate-900 leading-relaxed">
                      <span className="text-indigo-600 me-2">{qIdx + 1}.</span>
                      <MathRenderer text={q.question} />
                    </h5>
                    <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black shrink-0">
                      {q.points || 2} {c.marksLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {getSafeExamOptions(q, isArQ).map((opt, oIdx) => {
                      const isSel = selected === oIdx;
                      const isAns = oIdx === q.correctOptionIndex;
                      let cls = 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-indigo-50/40';
                      if (isSubmitted) {
                        if (isAns) cls = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-black';
                        else if (isSel) cls = 'bg-rose-50 border-rose-500 text-rose-950 font-black';
                        else cls = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60';
                      } else if (isSel) {
                        cls = 'bg-indigo-50 border-indigo-600 text-indigo-950 font-black';
                      }

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={isSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                          className={`p-3.5 rounded-2xl border-2 text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                            dir === 'rtl' ? 'text-right' : 'text-left'
                          } ${cls}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-[11px] font-black shrink-0">
                              {letters[oIdx] || oIdx + 1}
                            </span>
                            <MathRenderer text={opt} />
                          </div>
                          {isSubmitted && isAns && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          {isSubmitted && isSel && !isAns && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {isSubmitted && (
                    <div className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                      isCorrect ? 'bg-emerald-50/60 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
                    }`}>
                      <div className="font-black text-slate-900">
                        {c.correctAnswer} ({letters[q.correctOptionIndex]}) {q.options?.[q.correctOptionIndex]}
                      </div>
                      {q.explanation && (
                        <div className="text-slate-700 leading-relaxed">
                          <strong className="text-slate-900">{c.explanationLabel} </strong>
                          <MathRenderer text={q.explanation} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Essay Questions */}
          {activeExam.essay_questions && activeExam.essay_questions.length > 0 && (
            <div className="space-y-4">
              <h4 className="text-sm font-black text-slate-900 px-1">{c.essaySectionTitle}</h4>
              {activeExam.essay_questions.map((eq, eIdx) => (
                <div key={eq.id || eIdx} className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3 shadow-xs">
                  <h5 className="text-sm font-black text-slate-900">
                    <span className="text-indigo-600 me-2">{(activeExam.questions?.length || 0) + eIdx + 1}.</span>
                    <MathRenderer text={eq.question} />
                  </h5>
                  <textarea
                    rows={3}
                    disabled={isSubmitted}
                    value={essayAnswers[eIdx] || ''}
                    onChange={(e) => setEssayAnswers((prev) => ({ ...prev, [eIdx]: e.target.value }))}
                    placeholder={c.essayPlaceholder}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-indigo-500"
                  />
                  {isSubmitted && eq.modelAnswer && (
                    <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs space-y-1">
                      <span className="font-black text-indigo-900 block">{c.modelAnswerLabel}</span>
                      <p className="text-indigo-950 leading-relaxed">
                        <MathRenderer text={eq.modelAnswer} />
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isSubmitted && (
            <div className="flex justify-end pt-2">
              <button
                onClick={handleSubmitExam}
                disabled={isSubmitting}
                className="px-7 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-black shadow-lg flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? c.submittingBtn : c.submitExamBtn}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. PRINTABLE A4 MODAL */}
      {examToPrint && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs overflow-y-auto p-4 print:static print:bg-white print:p-0" dir={isExamArabic(examToPrint) ? 'rtl' : 'ltr'}>
          <div className="max-w-3xl mx-auto bg-white rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6 print:shadow-none print:rounded-none print:p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
              <h4 className="font-black text-sm text-slate-900">{c.printTitle}</h4>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAnswerKey}
                    onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>{c.includeKey}</span>
                </label>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{c.printNow}</span>
                </button>
                <button
                  onClick={() => setExamToPrint(null)}
                  className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Print Sheet Header */}
            <div className="border-2 border-slate-900 rounded-2xl p-5 space-y-3 text-slate-900">
              <div className="flex items-center justify-between text-xs font-bold border-b border-slate-300 pb-2">
                <span>Osera AI LMS</span>
                <span>{book.title}</span>
              </div>
              <h2 className="text-lg font-black text-center">{examToPrint.title}</h2>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                <div>{c.studentRowName} ...................................</div>
                <div>{c.studentRowDate} .... / .... / ........</div>
              </div>
            </div>

            {/* Questions */}
            <div className="space-y-4">
              <h5 className="text-xs font-black uppercase text-slate-700">{c.mcqSection}</h5>
              {(examToPrint.questions || []).map((q, idx) => {
                const letters = isExamArabic(examToPrint) ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
                return (
                  <div key={idx} className="pb-3 border-b border-slate-200 space-y-2 text-xs">
                    <div className="font-black text-slate-900">{idx + 1}. {q.question}</div>
                    <div className="grid grid-cols-2 gap-2 ps-4">
                      {getSafeExamOptions(q, isExamArabic(examToPrint)).map((opt, oIdx) => (
                        <div key={oIdx}>({letters[oIdx] || oIdx + 1}) {opt}</div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {examToPrint.essay_questions && examToPrint.essay_questions.length > 0 && (
                <div className="space-y-4 pt-3">
                  <h5 className="text-xs font-black uppercase text-slate-700">{c.essaySectionTitle}</h5>
                  {examToPrint.essay_questions.map((eq, idx) => (
                    <div key={idx} className="pb-6 border-b border-dashed border-slate-300 text-xs font-black text-slate-900">
                      {(examToPrint.questions?.length || 0) + idx + 1}. {eq.question}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {includeAnswerKey && (
              <div className="pt-6 border-t-2 border-slate-900 space-y-2 text-xs">
                <h5 className="font-black text-slate-900 underline">{c.modelAnswerLabel}</h5>
                {(examToPrint.questions || []).map((q, idx) => {
                  const letters = isExamArabic(examToPrint) ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
                  return (
                    <div key={idx} className="text-slate-800">
                      <strong>{idx + 1}:</strong> ({letters[q.correctOptionIndex]}) {q.options?.[q.correctOptionIndex]} — {q.explanation}
                    </div>
                  );
                })}
                {examToPrint.essay_questions?.map((eq, idx) => (
                  <div key={idx} className="text-slate-800">
                    <strong>{(examToPrint.questions?.length || 0) + idx + 1}:</strong> {eq.modelAnswer}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
