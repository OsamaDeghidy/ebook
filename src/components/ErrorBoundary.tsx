import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import arDict from '../i18n/locales/ar.json';
import enDict from '../i18n/locales/en.json';
import itDict from '../i18n/locales/it.json';
import frDict from '../i18n/locales/fr.json';
import deDict from '../i18n/locales/de.json';

const ERROR_DICTS: Record<string, typeof enDict> = {
  ar: arDict,
  en: enDict,
  it: itDict,
  fr: frDict,
  de: deDict,
};

function getErrorBoundaryLocale() {
  let lang = 'ar';
  try {
    const docLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('app_preferred_language') : '';
    const candidate = (docLang || saved || 'ar').slice(0, 2).toLowerCase();
    if (candidate in ERROR_DICTS) lang = candidate;
  } catch {}
  const dict = ERROR_DICTS[lang] || enDict;
  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';
  return { dict, dir };
}

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode | ((error: Error | null, reset: () => void) => ReactNode);
  title?: string;
  message?: string;
  onReset?: () => void;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary caught error in sub-tree]:', error, errorInfo);
  }

  handleReset() {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  }

  render() {
    if (this.state.hasError) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(this.state.error, this.handleReset);
      }
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { dict, dir } = getErrorBoundaryLocale();

      if (this.props.compact) {
        return (
          <div
            className="p-4 rounded-2xl bg-rose-50/90 border border-rose-200 text-rose-800 text-xs flex flex-col sm:flex-row items-center justify-between gap-3 my-3 shadow-xs text-start"
            dir={dir}
            role="alert"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <div>
                <p className="font-bold text-rose-900">
                  {this.props.title || dict.routes.error_boundary_section}
                </p>
                {this.state.error?.message && (
                  <p className="text-[11px] text-rose-600 font-mono mt-0.5 line-clamp-1" dir="ltr">
                    {this.state.error.message}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3 py-1.5 min-h-[36px] bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer text-[11px] shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{dict.common.retry}</span>
            </button>
          </div>
        );
      }

      return (
        <div
          className="p-6 sm:p-8 text-center text-rose-600 bg-rose-50/80 border border-rose-200 rounded-3xl m-4 max-w-lg mx-auto shadow-sm"
          dir={dir}
          role="alert"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3 shadow-inner">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h2 className="text-base font-black mb-1.5 text-rose-900">
            {this.props.title || dict.routes.error_boundary_title}
          </h2>
          <p className="text-xs text-rose-700 mb-4">
            {this.props.message || dict.routes.error_boundary_message}
          </p>
          {this.state.error?.message && (
            <pre className="text-start bg-white p-3 rounded-xl text-[11px] font-mono border border-rose-100 overflow-auto max-h-28 text-slate-700 mb-4 shadow-inner" dir="ltr">
              {this.state.error.message}
            </pre>
          )}
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 min-h-[40px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{dict.common.retry}</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-2 min-h-[40px] bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {dict.routes.reload_page}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
