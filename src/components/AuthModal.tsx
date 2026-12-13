import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { X, User, AlertCircle, GraduationCap, Zap } from 'lucide-react';
import { UserRole } from '../types';
import { TermsOfUseModal } from './legal/TermsOfUseModal';
import { getPlatformConfig, PlatformConfig } from '../services/platformConfigService';
import { useLanguage } from '../i18n/LanguageContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: any, role: UserRole) => void;
}

const DEFAULT_AR_SUBTITLE = 'منظومة التعليم التفاعلي وإدارة المقررات الذكية';

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { t, language, dir } = useLanguage();
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(getPlatformConfig());

  useEffect(() => {
    const handleConfigChange = (e: any) => {
      setPlatformConfig(e.detail || getPlatformConfig());
    };
    window.addEventListener('platform-config-changed', handleConfigChange);
    return () => window.removeEventListener('platform-config-changed', handleConfigChange);
  }, []);

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTermsOpen, setIsTermsOpen] = useState(false);

  if (!isOpen) return null;

  const brandName = platformConfig.brandName || 'Osera AI';
  const resolvedSubtitle =
    !platformConfig.brandSubtitle || (language !== 'ar' && platformConfig.brandSubtitle.trim() === DEFAULT_AR_SUBTITLE)
      ? t('modals.auth.subtitle', 'Interactive Learning & Smart Course Management System')
      : platformConfig.brandSubtitle;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: selectedRole,
            },
          },
        });

        if (signUpError) {
          throw new Error(
            signUpError.message || t('modals.auth.err_signup', 'Account creation failed. Please try again.')
          );
        }

        if (data.user) {
          try {
            const { error: profErr } = await supabase.from('profiles').upsert({
              id: data.user.id,
              email: email,
              full_name: fullName || email.split('@')[0],
              role: selectedRole,
            });
            if (profErr) console.warn('Profile upsert DB notice:', profErr.message);
          } catch (e) {
            console.warn('Profile upsert notice:', e);
          }

          localStorage.setItem('osera_auth_role', selectedRole);
          localStorage.setItem('osera_auth_user', JSON.stringify(data.user));
          localStorage.setItem('simplest_auth_role', selectedRole);
          localStorage.setItem('simplest_auth_user', JSON.stringify(data.user));
          onSuccess(data.user, selectedRole);
          onClose();
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          throw new Error(
            t(
              'modals.auth.err_invalid_credentials',
              'Invalid login credentials. Please check your email and password or create a new account.'
            )
          );
        }

        if (data.user) {
          let userRole: UserRole = 'student';

          try {
            // Read strictly from Supabase profiles table
            const { data: profile, error: profFetchErr } = await supabase
              .from('profiles')
              .select('role, full_name')
              .eq('id', data.user.id)
              .maybeSingle();

            if (profFetchErr) {
              console.warn('Profile fetch notice:', profFetchErr.message);
            }

            if (profile && profile.role) {
              userRole = profile.role as UserRole;
            } else {
              // Profile not in database yet: initialize it with user metadata or fallback
              const metaRole = (data.user.user_metadata?.role as UserRole) || selectedRole || 'student';
              userRole = metaRole;

              const { error: profUpsertErr } = await supabase.from('profiles').upsert({
                id: data.user.id,
                email: email,
                full_name: data.user.user_metadata?.full_name || email.split('@')[0],
                role: userRole,
              });
              if (profUpsertErr) {
                console.warn('Profile fallback upsert notice:', profUpsertErr.message);
              }
            }
          } catch (e) {
            console.warn('Profile sync notice:', e);
          }

          localStorage.setItem('osera_auth_role', userRole);
          localStorage.setItem('osera_auth_user', JSON.stringify(data.user));
          localStorage.setItem('simplest_auth_role', userRole);
          localStorage.setItem('simplest_auth_user', JSON.stringify(data.user));
          onSuccess(data.user, userRole);
          onClose();
        }
      }
    } catch (err: any) {
      setError(err?.message || t('modals.auth.err_auth_generic', 'An authentication error occurred'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-4 animate-fade-in text-start" dir={dir}>
      <div className="bg-white border border-gray-200 rounded-3xl p-5 sm:p-8 max-w-lg w-full shadow-2xl relative max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close', 'Close')}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] flex items-center justify-center text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="text-center space-y-2 mb-6 pt-2">
          <div className="w-12 h-12 bg-teal-50 border border-teal-200 rounded-2xl flex items-center justify-center mx-auto text-teal-600 font-black text-2xl shadow-sm">
            {platformConfig.brandName ? (
              platformConfig.brandName.charAt(0)
            ) : (
              <Zap className="w-6 h-6 text-teal-600" aria-hidden="true" />
            )}
          </div>
          <h2 className="text-2xl font-black text-slate-900">
            {isSignUp
              ? t('modals.auth.create_title', 'Create a New Account on {brand}', { brand: brandName })
              : t('modals.auth.signin_title', 'Sign In to {brand}', { brand: brandName })}
          </h2>
          <p className="text-xs text-slate-500 font-medium">{resolvedSubtitle}</p>
        </div>

        {/* ROLE SELECTION TABS (Sign Up Only) */}
        {isSignUp && (
          <div className="space-y-2 mb-6">
            <label className="block text-xs font-bold text-slate-700">
              {t('modals.auth.account_type_label', 'Select Account Type:')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedRole('student')}
                className={`min-h-[44px] p-3 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                  selectedRole === 'student'
                    ? 'bg-teal-50 border-teal-500 text-teal-950 shadow-2xs font-black'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
                <span>{t('modals.auth.student_role', 'Student Account')}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('instructor')}
                className={`min-h-[44px] p-3 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                  selectedRole === 'instructor'
                    ? 'bg-indigo-50 border-indigo-500 text-indigo-950 shadow-2xs font-black'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <User className="w-4 h-4 text-indigo-600 shrink-0" aria-hidden="true" />
                <span>{t('modals.auth.instructor_role', 'Teacher / Lecturer Account')}</span>
              </button>
            </div>
          </div>
        )}

        {/* ERROR MESSAGE */}
        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* AUTH FORM */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('modals.auth.full_name_label', 'Full Name')}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('modals.auth.full_name_placeholder', 'e.g. Dr. Karim Kamel / Ahmed')}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('modals.auth.email_label', 'Email Address')}
            </label>
            <input
              type="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 text-start focus:bg-white outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('modals.auth.password_label', 'Password')}
            </label>
            <input
              type="password"
              dir="ltr"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 text-start focus:bg-white outline-none"
            />
          </div>

          {isSignUp && (
            <div className="flex items-start gap-2 pt-1 text-[11px] text-slate-600">
              <input
                type="checkbox"
                required
                id="terms_agree"
                className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer shrink-0"
              />
              <label htmlFor="terms_agree" className="cursor-pointer leading-tight">
                {t('modals.auth.agree_prefix', 'I agree to the')}{' '}
                <button
                  type="button"
                  onClick={() => setIsTermsOpen(true)}
                  className="text-sky-600 hover:text-sky-700 underline font-bold cursor-pointer"
                >
                  {t('modals.auth.terms_link', 'Terms of Use & Intellectual Property Policy')}
                </button>{' '}
                {t('modals.auth.agree_suffix', 'and the platform legal disclaimer.')}
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[42px] py-3 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            {loading
              ? t('modals.auth.verifying', 'Verifying...')
              : isSignUp
              ? t('modals.auth.create_submit', 'Create Account & Activate Access')
              : t('modals.auth.signin_submit', 'Sign In')}
          </button>
        </form>

        <TermsOfUseModal
          isOpen={isTermsOpen}
          onClose={() => setIsTermsOpen(false)}
        />

        <div className="mt-5 pt-4 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="min-h-[36px] px-2 text-xs font-bold text-teal-600 hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            {isSignUp
              ? t('modals.auth.have_account', 'Already have an account? Sign In')
              : t('modals.auth.no_account', "Don't have an account? Create one")}
          </button>
        </div>
      </div>
    </div>
  );
};
