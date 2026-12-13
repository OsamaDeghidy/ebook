import React from 'react';
import { Target } from 'lucide-react';
import { Chapter, MarketplaceBook } from '../types';
import AuthenticExerciseBank from './AuthenticExerciseBank';
import { useLanguage } from '../i18n/LanguageContext';

interface InteractiveLabViewProps {
  chapter: Chapter;
  book: MarketplaceBook;
}

export default function InteractiveLabView({ chapter, book }: InteractiveLabViewProps) {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';

  return (
    <div className="space-y-6 animate-fade-in text-start" dir={dir}>
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <span className="text-[11px] font-black text-indigo-600 block mb-1">
            {isAr ? 'منظومة التمارين والتطبيقات العملية المنهجية' : 'Curriculum Practice & Exercise System'}
          </span>
          <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight truncate">
            {chapter.title}
          </h2>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-xs sm:text-sm font-black shadow-sm shrink-0 self-start sm:self-auto">
          <Target className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'توليد أسئلة المذكرة وحلها' : 'Booklet Questions & Smart Grading'}</span>
        </div>
      </div>

      {/* Authentic Exercise Bank */}
      <div className="animate-fade-in">
        <AuthenticExerciseBank
          bookId={book.id}
          chapterId={chapter.id}
          chapterTitle={chapter.title}
          gradeLevel={(book as any).grade_level || (isAr ? 'مرحلة دراسية' : 'Grade Level')}
          subject={book.category || (isAr ? 'مادة تعليمية' : 'Subject')}
        />
      </div>
    </div>
  );
}
