import React from 'react';

export interface RouteLoadingFallbackProps {
  message?: string;
  minHeight?: string;
}

export const RouteLoadingFallback: React.FC<RouteLoadingFallbackProps> = ({
  message = 'جاري التحميل...',
  minHeight = 'min-h-[360px]'
}) => {
  return (
    <div
      className={`p-8 sm:p-12 ${minHeight} flex flex-col items-center justify-center text-center space-y-4 w-full`}
      role="status"
      aria-live="polite"
      dir="rtl"
    >
      <div className="relative flex items-center justify-center" aria-hidden="true">
        <div className="w-12 h-12 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
        <div className="absolute w-3.5 h-3.5 bg-gradient-to-tr from-indigo-600 to-teal-500 rounded-full animate-ping opacity-75" />
      </div>
      <p className="text-xs font-bold text-slate-500 tracking-wide animate-pulse">
        {message}
      </p>
      <span className="sr-only">جاري تحميل المحتوى، يرجى الانتظار</span>
    </div>
  );
};

export default RouteLoadingFallback;
