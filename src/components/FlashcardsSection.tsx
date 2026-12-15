import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Trophy,
  Layers,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Shuffle,
  Inbox,
  Award,
  Zap,
  Check,
  Flame,
  Plus,
  X,
  Trash2,
  Edit
} from 'lucide-react';
import { Flashcard, Chapter } from '../types';
import MathRenderer from './MathRenderer';
import { useLanguage, AppLanguage } from '../i18n/LanguageContext';

interface FlashcardsSectionProps {
  chapter: Chapter;
  bookLanguage?: string;
  onUpdateFlashcards?: (updated: Flashcard[]) => void;
}

const FC_COPY: Record<AppLanguage, Record<string, string>> = {
  ar: {
    title: 'بطاقات الاستذكار (نظام لايتنر)',
    masteredOf: 'من',
    masteredCards: 'بطاقات متقنة',
    all: 'الكل',
    needsFocus: 'يحتاج تركيز',
    reviewing: 'قيد المراجعة',
    mastered: 'أتقنتها',
    smartInsightTitle: 'توليد تشبيه واقعي وكلمة سر ليلة الامتحان بالذكاء الاصطناعي',
    thinking: 'جاري التفكير...',
    smartInsight: 'إضاءة ذكية',
    stopAudio: 'إيقاف الاستماع التلقائي',
    startAudio: 'تشغيل وضع الاستماع التلقائي (Audio Flashcards)',
    speakingNow: 'جاري النطق التفاعلي والتنقل التلقائي...',
    addCard: 'إضافة بطاقة',
    shuffleTitle: 'خلط ترتيب البطاقات',
    shuffle: 'خلط البطاقات',
    cardWord: 'البطاقة',
    ofWord: 'من',
    nextCard: 'البطاقة التالية',
    waitingQueue: 'في انتظار دورها في التكرار المتباعد...',
    masteredStamp: 'أتقنته تماماً ✓',
    focusStamp: 'يحتاج تركيز ✕',
    answerBadge: 'الإجابة والشرح المعرفي',
    questionBadge: 'المفهوم أو السؤال',
    speakTitle: 'نطق بصوت المعلم',
    clickToFlip: 'انقر للقلب',
    rateHint: 'قيّم استيعابك لنقل البطاقة إلى الصندوق المناسب',
    swipeHint: 'انقر للقلب، أو اسحب يميناً (إتقان) ويساراً (صعب)',
    hardBtn: 'لم أتقنه (صعب)',
    box1Label: 'صندوق 1 (تركيز)',
    mediumBtn: 'تذكرته بصعوبة',
    box2Label: 'صندوق 2 (مراجعة)',
    easyBtn: 'أتقنته تماماً',
    box3Label: 'صندوق 3 (إتقان)',
    flipFront: 'قلب البطاقة للوجه الأول',
    prev: 'السابق',
    flipAnswer: 'اقلب البطاقة لرؤية الإجابة',
    next: 'التالي',
    doneTitle: 'أحسنت! أتممت مراجعة البطاقات',
    doneDesc: 'تم توزيع جميع البطاقات على صناديق لايتنر الثلاثة. يمكنك مراجعة بطاقات صندوق التركيز (صندوق 1) لرفع نسبة إتقانك إلى 100%!',
    reviewHard: 'مراجعة الصندوق الصعب',
    restartAll: 'إعادة الكل',
    addModalTitle: 'إضافة بطاقة استذكار جديدة',
    frontLabel: 'وجه البطاقة الأول (السؤال أو المفهوم):',
    frontPlaceholder: 'اكتب السؤال أو المفهوم الرئيسي...',
    backLabel: 'ظهر البطاقة (الإجابة والشرح المعرفي):',
    backPlaceholder: 'اكتب الإجابة النموذجية وشرح المفهوم...',
    cancel: 'إلغاء',
    saveCard: 'إضافة البطاقة وحفظ',
    insightTitle: 'إضاءة ذكية وتثبيت معرفي بالـ AI',
    insightSub: 'ربط واقعي وكلمة سر ليلة الامتحان',
    targetConcept: 'المفهوم المستهدف:',
    analogyTitle: 'تشبيه حسي من واقع الحياة اليومية (Real-life Analogy):',
    mnemonicTitle: 'كلمة سر ليلة الامتحان والرابط الذهني (Mnemonic Trigger):',
    examSecretTitle: 'سر التفوق وتجنب الفخ:',
    listenInsight: 'استمع للإضاءة الذكية بصوت المعلم',
    gotIt: 'تم الفهم ✓'
  },
  en: {
    title: 'Flashcards (Leitner System)',
    masteredOf: 'of',
    masteredCards: 'cards mastered',
    all: 'All',
    needsFocus: 'Needs Focus',
    reviewing: 'Reviewing',
    mastered: 'Mastered',
    smartInsightTitle: 'Generate a real-life analogy & exam-night mnemonic with AI',
    thinking: 'Thinking...',
    smartInsight: 'Smart Insight',
    stopAudio: 'Stop Auto-Audio',
    startAudio: 'Audio Flashcards Mode',
    speakingNow: 'Interactive narration & auto-advance active...',
    addCard: 'Add Card',
    shuffleTitle: 'Shuffle cards',
    shuffle: 'Shuffle',
    cardWord: 'Card',
    ofWord: 'of',
    nextCard: 'Next Card',
    waitingQueue: 'Queued in spaced repetition...',
    masteredStamp: 'Mastered ✓',
    focusStamp: 'Needs Focus ✕',
    answerBadge: 'Answer & Explanation',
    questionBadge: 'Concept or Question',
    speakTitle: 'Read aloud',
    clickToFlip: 'Click to flip',
    rateHint: 'Rate your recall to move this card to the right box',
    swipeHint: 'Click to flip, or swipe right (mastered) & left (hard)',
    hardBtn: 'Needs Practice',
    box1Label: 'Box 1 (Focus)',
    mediumBtn: 'Recalled with Effort',
    box2Label: 'Box 2 (Review)',
    easyBtn: 'Fully Mastered',
    box3Label: 'Box 3 (Mastered)',
    flipFront: 'Flip to Front',
    prev: 'Previous',
    flipAnswer: 'Flip to See Answer',
    next: 'Next',
    doneTitle: 'Great job! Deck review complete',
    doneDesc: 'All cards have been sorted into the 3 Leitner boxes. Review Box 1 cards to push your mastery to 100%!',
    reviewHard: 'Review Focus Box',
    restartAll: 'Restart All',
    addModalTitle: 'Add New Flashcard',
    frontLabel: 'Front (Question or Concept):',
    frontPlaceholder: 'Enter the question or key concept...',
    backLabel: 'Back (Answer & Explanation):',
    backPlaceholder: 'Enter the model answer and explanation...',
    cancel: 'Cancel',
    saveCard: 'Save Flashcard',
    insightTitle: 'AI Smart Insight & Memory Anchor',
    insightSub: 'Real-life analogy & exam-night trigger',
    targetConcept: 'Target Concept:',
    analogyTitle: 'Real-life Analogy:',
    mnemonicTitle: 'Exam-Night Mnemonic Trigger:',
    examSecretTitle: 'Top-Scorer Exam Secret:',
    listenInsight: 'Listen to Smart Insight',
    gotIt: 'Got It ✓'
  },
  fr: {
    title: 'Cartes mémoire (Système Leitner)',
    masteredOf: 'sur',
    masteredCards: 'cartes maîtrisées',
    all: 'Toutes',
    needsFocus: 'À revoir',
    reviewing: 'En cours',
    mastered: 'Maîtrisées',
    smartInsightTitle: 'Générer une analogie réelle et un mémo avec l’IA',
    thinking: 'Réflexion...',
    smartInsight: 'Éclairage IA',
    stopAudio: 'Arrêter l’audio auto',
    startAudio: 'Mode Audio Flashcards',
    speakingNow: 'Lecture interactive et passage automatique...',
    addCard: 'Ajouter une carte',
    shuffleTitle: 'Mélanger les cartes',
    shuffle: 'Mélanger',
    cardWord: 'Carte',
    ofWord: 'sur',
    nextCard: 'Carte suivante',
    waitingQueue: 'En attente dans la répétition espacée...',
    masteredStamp: 'Maîtrisée ✓',
    focusStamp: 'À revoir ✕',
    answerBadge: 'Réponse et explication',
    questionBadge: 'Concept ou question',
    speakTitle: 'Lire à haute voix',
    clickToFlip: 'Cliquer pour retourner',
    rateHint: 'Évaluez votre mémorisation pour classer cette carte',
    swipeHint: 'Cliquez pour retourner ou glissez à droite / gauche',
    hardBtn: 'À travailler',
    box1Label: 'Boîte 1 (Focus)',
    mediumBtn: 'Moyen',
    box2Label: 'Boîte 2 (Révision)',
    easyBtn: 'Maîtrisée',
    box3Label: 'Boîte 3 (Acquis)',
    flipFront: 'Voir le recto',
    prev: 'Précédent',
    flipAnswer: 'Retourner pour voir la réponse',
    next: 'Suivant',
    doneTitle: 'Bravo ! Révision terminée',
    doneDesc: 'Toutes les cartes ont été classées dans les 3 boîtes Leitner. Révisez la boîte 1 pour atteindre 100% !',
    reviewHard: 'Revoir la boîte difficile',
    restartAll: 'Tout recommencer',
    addModalTitle: 'Ajouter une carte mémoire',
    frontLabel: 'Recto (Question ou concept) :',
    frontPlaceholder: 'Saisissez la question ou le concept...',
    backLabel: 'Verso (Réponse et explication) :',
    backPlaceholder: 'Saisissez la réponse modèle...',
    cancel: 'Annuler',
    saveCard: 'Enregistrer',
    insightTitle: 'Éclairage IA et mémorisation',
    insightSub: 'Analogie réelle et astuce d’examen',
    targetConcept: 'Concept ciblé :',
    analogyTitle: 'Analogie concrète :',
    mnemonicTitle: 'Moyen mnémotechnique :',
    examSecretTitle: 'Secret d’examen :',
    listenInsight: 'Écouter l’éclairage IA',
    gotIt: 'Compris ✓'
  },
  de: {
    title: 'Lernkarten (Leitner-System)',
    masteredOf: 'von',
    masteredCards: 'Karten gemeistert',
    all: 'Alle',
    needsFocus: 'Fokus nötig',
    reviewing: 'In Prüfung',
    mastered: 'Gemeistert',
    smartInsightTitle: 'Alltagsanalogie & Merkhilfe mit KI erzeugen',
    thinking: 'Denke nach...',
    smartInsight: 'KI-Einblick',
    stopAudio: 'Auto-Audio stoppen',
    startAudio: 'Audio-Lernkarten',
    speakingNow: 'Interaktive Sprachausgabe aktiv...',
    addCard: 'Karte hinzufügen',
    shuffleTitle: 'Karten mischen',
    shuffle: 'Mischen',
    cardWord: 'Karte',
    ofWord: 'von',
    nextCard: 'Nächste Karte',
    waitingQueue: 'In der Warteschlange...',
    masteredStamp: 'Gemeistert ✓',
    focusStamp: 'Fokus nötig ✕',
    answerBadge: 'Antwort & Erklärung',
    questionBadge: 'Konzept oder Frage',
    speakTitle: 'Vorlesen',
    clickToFlip: 'Zum Umdrehen klicken',
    rateHint: 'Bewerte dein Wissen für die passende Box',
    swipeHint: 'Klicken zum Umdrehen oder wischen',
    hardBtn: 'Schwer',
    box1Label: 'Box 1 (Fokus)',
    mediumBtn: 'Mit Mühe',
    box2Label: 'Box 2 (Wiederholung)',
    easyBtn: 'Gemeistert',
    box3Label: 'Box 3 (Sicher)',
    flipFront: 'Vorderseite zeigen',
    prev: 'Zurück',
    flipAnswer: 'Antwort anzeigen',
    next: 'Weiter',
    doneTitle: 'Stark! Durchgang abgeschlossen',
    doneDesc: 'Alle Karten wurden in die 3 Leitner-Boxen einsortiert. Wiederhole Box 1 für 100%!',
    reviewHard: 'Box 1 wiederholen',
    restartAll: 'Alle neu starten',
    addModalTitle: 'Neue Lernkarte hinzufügen',
    frontLabel: 'Vorderseite (Frage oder Begriff):',
    frontPlaceholder: 'Frage oder Begriff eingeben...',
    backLabel: 'Rückseite (Antwort & Erklärung):',
    backPlaceholder: 'Musterantwort eingeben...',
    cancel: 'Abbrechen',
    saveCard: 'Karte speichern',
    insightTitle: 'KI-Einblick & Gedächtnisanker',
    insightSub: 'Alltagsanalogie & Prüfungstipp',
    targetConcept: 'Zielbegriff:',
    analogyTitle: 'Alltagsanalogie:',
    mnemonicTitle: 'Eselsbrücke:',
    examSecretTitle: 'Prüfungsgeheimnis:',
    listenInsight: 'KI-Einblick anhören',
    gotIt: 'Verstanden ✓'
  },
  it: {
    title: 'Flashcard (Sistema Leitner)',
    masteredOf: 'di',
    masteredCards: 'schede padroneggiate',
    all: 'Tutte',
    needsFocus: 'Da rivedere',
    reviewing: 'In revisione',
    mastered: 'Padroneggiate',
    smartInsightTitle: 'Genera analogia reale e trucco d’esame con IA',
    thinking: 'Elaborazione...',
    smartInsight: 'Spunto IA',
    stopAudio: 'Ferma audio auto',
    startAudio: 'Modalità Audio Flashcard',
    speakingNow: 'Narrazione interattiva attiva...',
    addCard: 'Aggiungi scheda',
    shuffleTitle: 'Mescola schede',
    shuffle: 'Mescola',
    cardWord: 'Scheda',
    ofWord: 'di',
    nextCard: 'Prossima scheda',
    waitingQueue: 'In coda per ripetizione spaziata...',
    masteredStamp: 'Padroneggiata ✓',
    focusStamp: 'Da rivedere ✕',
    answerBadge: 'Risposta e spiegazione',
    questionBadge: 'Concetto o domanda',
    speakTitle: 'Leggi ad alta voce',
    clickToFlip: 'Clicca per girare',
    rateHint: 'Valuta la tua risposta per spostare la scheda',
    swipeHint: 'Clicca per girare o scorri a destra/sinistra',
    hardBtn: 'Difficile',
    box1Label: 'Box 1 (Focus)',
    mediumBtn: 'Ricordata a fatica',
    box2Label: 'Box 2 (Ripasso)',
    easyBtn: 'Padroneggiata',
    box3Label: 'Box 3 (Sicura)',
    flipFront: 'Torna al fronte',
    prev: 'Precedente',
    flipAnswer: 'Gira per vedere la risposta',
    next: 'Successiva',
    doneTitle: 'Ottimo lavoro! Revisione completata',
    doneDesc: 'Tutte le schede sono state ordinate nei 3 box Leitner. Ripassa il Box 1 per arrivare al 100%!',
    reviewHard: 'Ripassa Box difficile',
    restartAll: 'Ricomincia tutto',
    addModalTitle: 'Aggiungi nuova flashcard',
    frontLabel: 'Fronte (Domanda o concetto):',
    frontPlaceholder: 'Scrivi la domanda o il concetto...',
    backLabel: 'Retro (Risposta e spiegazione):',
    backPlaceholder: 'Scrivi la risposta modello...',
    cancel: 'Annulla',
    saveCard: 'Salva scheda',
    insightTitle: 'Spunto IA e ancoraggio',
    insightSub: 'Analogia reale e segreto d’esame',
    targetConcept: 'Concetto:',
    analogyTitle: 'Analogia reale:',
    mnemonicTitle: 'Trucco mnemonico:',
    examSecretTitle: 'Segreto d’esame:',
    listenInsight: 'Ascolta spunto IA',
    gotIt: 'Capito ✓'
  }
};

type LeitnerBox = 'all' | 'box1' | 'box2' | 'box3';

export default function FlashcardsSection({ chapter, bookLanguage, onUpdateFlashcards }: FlashcardsSectionProps) {
  const { language, dir } = useLanguage();
  const c = FC_COPY[language] || FC_COPY.en;
  const isArabicBook = bookLanguage
    ? bookLanguage === 'ar'
    : /[\u0600-\u06FF]/.test(`${chapter.title || ''} ${chapter.summary || ''}`);

  const buildInitialCards = (): Flashcard[] =>
    Array.isArray(chapter.flashcards) && chapter.flashcards.length > 0
      ? chapter.flashcards
      : (Array.isArray(chapter.concepts) && chapter.concepts.length > 0
          ? chapter.concepts.map((conceptItem, i) => ({
              id: `fc-${chapter.id}-${i + 1}`,
              front: typeof conceptItem === 'string'
                ? conceptItem
                : (conceptItem as any).concept || (conceptItem as any).title || (isArabicBook ? `مفهوم ${i + 1}` : `Concept ${i + 1}`),
              back: typeof conceptItem === 'string'
                ? (isArabicBook ? 'شرح المفهوم وتطبيقاته التعليمية.' : 'Core concept explanation and practical applications.')
                : (conceptItem as any).explanation || (conceptItem as any).description || '',
              difficulty: 'medium'
            }))
          : [
              {
                id: `fc-${chapter.id}-1`,
                front: isArabicBook
                  ? `ما هي الفكرة الجوهرية لدرس "${chapter.title}"؟`
                  : `What is the core idea of "${chapter.title}"?`,
                back: chapter.summary || (isArabicBook ? 'استيعاب المفاهيم الأساسية وتطبيقها عملياً.' : 'Understanding the foundational concepts and applying them in practice.'),
                difficulty: 'medium'
              }
            ]);

  const [cards, setCards] = useState<Flashcard[]>(buildInitialCards);
  const [activeBoxFilter, setActiveBoxFilter] = useState<LeitnerBox>('all');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setCards(buildInitialCards());
    setCurrentIndex(0);
    setIsFlipped(false);
    setCompleted(false);
  }, [chapter.id]);
  const [isFlipped, setIsFlipped] = useState(false);
  const [completed, setCompleted] = useState(false);

  // Audio / Auto-Play Mode State
  const [isAudioMode, setIsAudioMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioTimerSeconds, setAudioTimerSeconds] = useState(3);
  const audioTimeoutRef = useRef<any>(null);

  // 📇 Stacked Tinder Swipe Gesture State
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [insightsMap, setInsightsMap] = useState<Record<string, { analogy: string; mnemonic: string; exam_secret: string }>>({});
  const [isLoadingInsight, setIsLoadingInsight] = useState<Record<string, boolean>>({});
  const [showInsightModal, setShowInsightModal] = useState(false);
  const [activeCardInsight, setActiveCardInsight] = useState<{ analogy: string; mnemonic: string; exam_secret: string } | null>(null);

  const handleFetchAiInsight = async (card: Flashcard) => {
    if (!card) return;
    if (insightsMap[card.id]) {
      setActiveCardInsight(insightsMap[card.id]);
      setShowInsightModal(true);
      return;
    }

    setIsLoadingInsight(prev => ({ ...prev, [card.id]: true }));
    try {
      const res = await fetch('/api/ai/flashcard-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          front: card.front,
          back: card.back,
          subject: chapter.title,
          bookLanguage: isArabicBook ? 'ar' : (bookLanguage || 'en')
        })
      });
      const data = await res.json();
      if (data && data.insight) {
        setInsightsMap(prev => ({ ...prev, [card.id]: data.insight }));
        setActiveCardInsight(data.insight);
        setShowInsightModal(true);
      }
    } catch (e) {
      console.error('Error fetching flashcard insight:', e);
    } finally {
      setIsLoadingInsight(prev => ({ ...prev, [card.id]: false }));
    }
  };
  const [isDragging, setIsDragging] = useState(false);

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    setDragStartX(clientX);
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isDragging || dragStartX === null) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    setDragOffset(clientX - dragStartX);
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragOffset > 70) {
      // Swiped Right -> Easy (أتقنته)
      handleRate('easy');
    } else if (dragOffset < -70) {
      // Swiped Left -> Hard (صعب)
      handleRate('hard');
    }
    setDragOffset(0);
    setDragStartX(null);
  };

  // ➕ Add Flashcard State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');

  const handleAddFlashcard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFront.trim() || !newBack.trim()) return;
    const newCard: Flashcard = {
      id: `fc-${Date.now()}`,
      front: newFront.trim(),
      back: newBack.trim(),
      difficulty: 'medium'
    };
    const nextCards = [...cards, newCard];
    setCards(nextCards);
    if (onUpdateFlashcards) {
      onUpdateFlashcards(nextCards);
    }
    setNewFront('');
    setNewBack('');
    setIsAddModalOpen(false);
  };

  // Filter cards according to Leitner Boxes
  const filteredCards = cards.filter(card => {
    if (activeBoxFilter === 'all') return true;
    if (activeBoxFilter === 'box1') return card.difficulty === 'hard' || !card.difficulty;
    if (activeBoxFilter === 'box2') return card.difficulty === 'medium';
    if (activeBoxFilter === 'box3') return card.difficulty === 'easy';
    return true;
  });

  const currentCard = filteredCards[currentIndex] || filteredCards[0];

  // Box statistics
  const box1Count = cards.filter(c => c.difficulty === 'hard' || !c.difficulty).length;
  const box2Count = cards.filter(c => c.difficulty === 'medium').length;
  const box3Count = cards.filter(c => c.difficulty === 'easy').length;
  const masteryPercentage = Math.round((box3Count / Math.max(1, cards.length)) * 100);

  // Play audio TTS
  const speakText = (text: string, onEnd?: () => void) => {
    if (!('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const isAr = /[\u0600-\u06FF]/.test(text);
    utterance.lang = isAr ? 'ar-SA' : 'en-US';
    utterance.rate = 1.0;
    utterance.onend = () => {
      setIsSpeaking(false);
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      if (onEnd) onEnd();
    };
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Auto-play audio loop for flashcards
  useEffect(() => {
    if (!isAudioMode || !currentCard || completed) return;

    // Speak front, wait, flip, speak back, then next
    setIsFlipped(false);
    speakText(currentCard.front, () => {
      audioTimeoutRef.current = setTimeout(() => {
        setIsFlipped(true);
        speakText(currentCard.back, () => {
          audioTimeoutRef.current = setTimeout(() => {
            if (currentIndex + 1 < filteredCards.length) {
              setCurrentIndex(prev => prev + 1);
            } else {
              setIsAudioMode(false);
              setCompleted(true);
            }
          }, 2500);
        });
      }, 1500);
    });

    return () => {
      if (audioTimeoutRef.current) clearTimeout(audioTimeoutRef.current);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [isAudioMode, currentIndex, activeBoxFilter]);

  const handleNext = () => {
    setIsFlipped(false);
    if (currentIndex + 1 < filteredCards.length) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setCompleted(true);
    }
  };

  const handlePrev = () => {
    setIsFlipped(false);
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      setCompleted(false);
    }
  };

  const handleRate = (difficulty: 'easy' | 'medium' | 'hard') => {
    if (!currentCard) return;
    const updated = cards.map(card =>
      card.id === currentCard.id ? { ...card, difficulty, lastReviewed: new Date().toISOString() } : card
    );
    setCards(updated);
    if (onUpdateFlashcards) onUpdateFlashcards(updated);

    handleNext();
  };

  const handleShuffle = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
    setCompleted(false);
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setCompleted(false);
  };

  const toggleAudioMode = () => {
    if (isAudioMode) {
      setIsAudioMode(false);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      if (audioTimeoutRef.current) clearTimeout(audioTimeoutRef.current);
    } else {
      setIsAudioMode(true);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" dir={dir}>
      
      {/* 🗂️ COMPACT LEITNER SYSTEM 3-BOX BAR */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-black text-xs shrink-0">
            {masteryPercentage}%
          </div>
          <div className={dir === 'rtl' ? 'text-right' : 'text-left'}>
            <span className="text-xs font-black text-gray-900 block">{c.title}</span>
            <span className="text-[10px] text-gray-500">{box3Count} {c.masteredOf} {cards.length} {c.masteredCards}</span>
          </div>
        </div>

        {/* 3-BOX PILLS */}
        <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto justify-start sm:justify-end">
          <button
            onClick={() => { setActiveBoxFilter('all'); setCurrentIndex(0); setIsFlipped(false); setCompleted(false); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
              activeBoxFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <span>{c.all} ({cards.length})</span>
          </button>

          <button
            onClick={() => { setActiveBoxFilter('box1'); setCurrentIndex(0); setIsFlipped(false); setCompleted(false); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
              activeBoxFilter === 'box1'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>{c.needsFocus} ({box1Count})</span>
          </button>

          <button
            onClick={() => { setActiveBoxFilter('box2'); setCurrentIndex(0); setIsFlipped(false); setCompleted(false); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
              activeBoxFilter === 'box2'
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>{c.reviewing} ({box2Count})</span>
          </button>

          <button
            onClick={() => { setActiveBoxFilter('box3'); setCurrentIndex(0); setIsFlipped(false); setCompleted(false); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
              activeBoxFilter === 'box3'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>{c.mastered} ({box3Count})</span>
          </button>
        </div>
      </div>

      {/* CONTROLS BAR: AUDIO MODE & SHUFFLE */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFetchAiInsight(currentCard);
                    }}
                    className="px-2.5 py-1.5 bg-gradient-to-r from-amber-50 to-amber-100 hover:from-amber-100 hover:to-amber-200 text-amber-900 border border-amber-300 rounded-xl transition flex items-center gap-1.5 text-[11px] font-black shadow-xs cursor-pointer active:scale-95"
                    title={c.smartInsightTitle}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 fill-amber-400 animate-pulse" />
                    <span>{isLoadingInsight[currentCard.id] ? c.thinking : c.smartInsight}</span>
                  </button>
          <button
            onClick={toggleAudioMode}
            className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-2 border cursor-pointer ${
              isAudioMode
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm animate-pulse'
                : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-gray-200'
            }`}
          >
            {isAudioMode ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <Play className="w-4 h-4 text-indigo-600" />}
            <span>{isAudioMode ? c.stopAudio : c.startAudio}</span>
          </button>

          {isAudioMode && (
            <span className="text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
              {c.speakingNow}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onUpdateFlashcards && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-3.5 py-2 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-teal-600" />
              <span>{c.addCard}</span>
            </button>
          )}

          <button
            onClick={handleShuffle}
            className="px-3 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            title={c.shuffleTitle}
          >
            <Shuffle className="w-3.5 h-3.5 text-gray-500" />
            <span>{c.shuffle}</span>
          </button>
        </div>
      </div>

      {!completed && currentCard ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Progress bar */}
          <div className="flex items-center justify-between text-xs font-bold text-gray-500 px-1">
            <span>{c.cardWord} {currentIndex + 1} {c.ofWord} {filteredCards.length}</span>
            <span>{Math.round(((currentIndex + 1) / filteredCards.length) * 100)}%</span>
          </div>
          <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-300 rounded-full"
              style={{ width: `${((currentIndex + 1) / filteredCards.length) * 100}%` }}
            />
          </div>

          {/* 📇 STACKED DECK CONTAINER */}
          <div className="relative min-h-[380px] w-full max-w-xl mx-auto py-2">
            
            {filteredCards[currentIndex + 2] && (
              <div 
                className="absolute inset-x-4 top-6 bottom-0 bg-white border border-gray-200 rounded-3xl shadow-xs pointer-events-none -z-20 transition-all"
                style={{ transform: 'scale(0.92) translateY(14px)', opacity: 0.35 }}
              />
            )}

            {filteredCards[currentIndex + 1] && (
              <div 
                className="absolute inset-x-2 top-3 bottom-0 bg-white border border-indigo-100 rounded-3xl shadow-sm pointer-events-none -z-10 p-6 flex flex-col justify-between transition-all"
                style={{ transform: 'scale(0.96) translateY(7px)', opacity: 0.65 }}
              >
                <div className="flex items-center justify-between text-[11px] text-gray-400 font-bold">
                  <span>{c.nextCard}</span>
                  <span>{currentIndex + 2} / {filteredCards.length}</span>
                </div>
                <h5 className="text-base font-black text-gray-400 text-center line-clamp-2 px-4">
                  <MathRenderer text={filteredCards[currentIndex + 1].front} />
                </h5>
                <div className="text-center text-[10px] text-gray-300">{c.waitingQueue}</div>
              </div>
            )}

            {/* Active Foreground Card */}
            <div
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleTouchStart}
              onMouseMove={handleTouchMove}
              onMouseUp={handleTouchEnd}
              onMouseLeave={handleTouchEnd}
              onClick={() => {
                if (Math.abs(dragOffset) < 10) {
                  setIsFlipped(!isFlipped);
                }
              }}
              style={{
                transform: `translateX(${dragOffset}px) rotate(${dragOffset * 0.05}deg)`,
                transition: isDragging ? 'none' : 'transform 0.25s ease-out'
              }}
              className="cursor-pointer group relative min-h-[350px] bg-gradient-to-br from-white via-indigo-50/10 to-gray-50 border-2 border-indigo-200 hover:border-indigo-400 rounded-3xl p-7 shadow-lg hover:shadow-2xl transition-shadow duration-300 flex flex-col justify-between select-none z-10"
            >
              {dragOffset > 35 && (
                <div className="absolute top-6 left-6 z-30 px-3.5 py-1.5 rounded-2xl bg-emerald-500 text-white font-black text-xs shadow-lg rotate-12 border-2 border-white animate-fade-in">
                  {c.masteredStamp}
                </div>
              )}
              {dragOffset < -35 && (
                <div className="absolute top-6 right-6 z-30 px-3.5 py-1.5 rounded-2xl bg-rose-500 text-white font-black text-xs shadow-lg -rotate-12 border-2 border-white animate-fade-in">
                  {c.focusStamp}
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-gray-400 font-bold">
                <span className={`px-3.5 py-1 rounded-full text-xs font-black ${
                  isFlipped
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                }`}>
                  {isFlipped ? c.answerBadge : c.questionBadge}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakText(isFlipped ? currentCard.back : currentCard.front);
                    }}
                    className="p-1.5 bg-gray-100 hover:bg-indigo-100 text-gray-600 hover:text-indigo-600 rounded-lg transition cursor-pointer"
                    title={c.speakTitle}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <span className="flex items-center gap-1 text-gray-400 group-hover:text-indigo-600 transition text-[11px]">
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{c.clickToFlip}</span>
                  </span>
                </div>
              </div>

              <div className="my-auto text-center py-6 px-2">
                {isFlipped ? (
                  <div className="space-y-3 animate-fade-in">
                    <h4 className="text-xl md:text-2xl font-black text-indigo-950 leading-relaxed font-sans">
                      <MathRenderer text={currentCard.back} />
                    </h4>
                  </div>
                ) : (
                  <div className="space-y-3 animate-fade-in">
                    <h4 className="text-2xl md:text-3xl font-black text-gray-900 leading-snug font-sans">
                      <MathRenderer text={currentCard.front} />
                    </h4>
                  </div>
                )}
              </div>

              <div className="text-center text-[11px] text-gray-400 font-medium">
                {isFlipped ? c.rateHint : c.swipeHint}
              </div>
            </div>
          </div>

          {isFlipped ? (
            <div className="space-y-3 animate-fade-in">
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  onClick={() => handleRate('hard')}
                  className="p-3 bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-800 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>{c.hardBtn}</span>
                  </div>
                  <span className="text-[10px] text-rose-600/80 font-normal">{c.box1Label}</span>
                </button>

                <button
                  onClick={() => handleRate('medium')}
                  className="p-3 bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-amber-900 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-amber-600" />
                    <span>{c.mediumBtn}</span>
                  </div>
                  <span className="text-[10px] text-amber-700/80 font-normal">{c.box2Label}</span>
                </button>

                <button
                  onClick={() => handleRate('easy')}
                  className="p-3 bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-200 text-emerald-900 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{c.easyBtn}</span>
                  </div>
                  <span className="text-[10px] text-emerald-700/80 font-normal">{c.box3Label}</span>
                </button>
              </div>

              <div className="flex items-center justify-center">
                <button
                  onClick={() => setIsFlipped(false)}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 p-1 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{c.flipFront}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="px-4 py-2.5 border border-gray-200 hover:bg-gray-50 disabled:opacity-40 text-gray-700 rounded-2xl text-xs font-bold transition flex items-center gap-2 cursor-pointer"
              >
                {dir === 'rtl' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                <span>{c.prev}</span>
              </button>

              <button
                onClick={() => setIsFlipped(true)}
                className="flex-1 max-w-xs py-2.5 px-4 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 rounded-2xl text-xs font-black transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <RotateCw className="w-4 h-4 text-indigo-600" />
                <span>{c.flipAnswer}</span>
              </button>

              <button
                onClick={handleNext}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-black transition flex items-center gap-2 shadow-xs active:scale-95 cursor-pointer"
              >
                <span>{c.next}</span>
                {dir === 'rtl' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Completion Screen */
        <div className="max-w-md mx-auto bg-white border border-gray-200 rounded-3xl p-8 text-center space-y-4 shadow-sm animate-fade-in">
          <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8" />
          </div>
          <h4 className="text-xl font-black text-gray-900">{c.doneTitle}</h4>
          <p className="text-xs text-gray-500 leading-relaxed">{c.doneDesc}</p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setActiveBoxFilter('box1'); handleRestart(); }}
              className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl text-xs font-black transition shadow-md cursor-pointer"
            >
              {c.reviewHard} ({box1Count})
            </button>
            <button
              onClick={() => { setActiveBoxFilter('all'); handleRestart(); }}
              className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-2xl text-xs font-bold transition cursor-pointer"
            >
              {c.restartAll} ({cards.length})
            </button>
          </div>
        </div>
      )}

      {/* ➕ ADD FLASHCARD MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4" dir={dir}>
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                  <Plus className="w-4 h-4" />
                </div>
                <h4 className="font-black text-sm text-slate-900">{c.addModalTitle}</h4>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddFlashcard} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-700 block">{c.frontLabel}</label>
                <textarea
                  value={newFront}
                  onChange={(e) => setNewFront(e.target.value)}
                  placeholder={c.frontPlaceholder}
                  rows={3}
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-teal-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-black text-slate-700 block">{c.backLabel}</label>
                <textarea
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  placeholder={c.backPlaceholder}
                  rows={4}
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:border-teal-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  {c.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-black shadow-md transition cursor-pointer"
                >
                  {c.saveCard}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* 💡 AI DEEP INSIGHT MODAL */}
      {showInsightModal && activeCardInsight && currentCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4" dir={dir}>
          <div className={`bg-white text-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl border-2 border-amber-300 animate-scale-up ${dir === 'rtl' ? 'text-right' : 'text-left'}`}>
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-amber-900 font-black text-sm sm:text-base">
                <span className="p-2 rounded-xl bg-amber-100 text-amber-700">💡</span>
                <div>
                  <h4 className="font-black text-slate-900">{c.insightTitle}</h4>
                  <span className="text-[10px] text-amber-700 font-bold">{c.insightSub}</span>
                </div>
              </div>

              <button
                onClick={() => setShowInsightModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-indigo-50/60 rounded-2xl border border-indigo-100 text-xs font-bold text-indigo-950">
              <strong>{c.targetConcept}</strong> {currentCard.front}
            </div>

            <div className="space-y-3.5 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/40 border border-amber-200/80 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-1.5 text-amber-900 font-black text-xs">
                  <span>{c.analogyTitle}</span>
                </div>
                <p className="text-slate-800 leading-relaxed font-medium">
                  "<MathRenderer text={activeCardInsight.analogy} />"
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50 to-indigo-50/40 border border-purple-200/80 space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-1.5 text-purple-900 font-black text-xs">
                  <span>{c.mnemonicTitle}</span>
                </div>
                <p className="text-purple-950 font-black leading-relaxed">
                  <MathRenderer text={activeCardInsight.mnemonic} />
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-900 font-black text-xs">
                  <span>{c.examSecretTitle}</span>
                </div>
                <p className="text-emerald-950 font-medium text-xs leading-relaxed">
                  <MathRenderer text={activeCardInsight.exam_secret} />
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                onClick={() => {
                  speakText(`${activeCardInsight.analogy}. ${activeCardInsight.mnemonic}`);
                }}
                className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{c.listenInsight}</span>
              </button>

              <button
                onClick={() => setShowInsightModal(false)}
                className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                {c.gotIt}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

