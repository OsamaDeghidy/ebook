import React, { useState } from 'react';
import {
  HelpCircle,
  Send,
  X,
  AlertCircle,
  Phone,
  Mail,
  User,
  Clock,
  Paperclip,
  Lightbulb,
  CreditCard,
  Bug,
  AlertTriangle,
  Ticket,
  Check,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: any;
  userRole?: string;
}

export type TicketCategory = 'technical' | 'payment_wallet' | 'feature_request' | 'content_report' | 'general';
export type TicketPriority = 'normal' | 'medium' | 'urgent';

const CATEGORIES: Array<{
  id: TicketCategory;
  labelKey: string;
  labelFallback: string;
  descKey: string;
  descFallback: string;
  icon: any;
  color: string;
}> = [
  {
    id: 'technical',
    labelKey: 'modals.support.types_technical_label',
    labelFallback: 'Technical Issue',
    descKey: 'modals.support.types_technical_desc',
    descFallback: 'Problem playing courses, audio, podcasts, or quizzes',
    icon: Bug,
    color: 'text-rose-500 bg-rose-50 border-rose-200',
  },
  {
    id: 'payment_wallet',
    labelKey: 'modals.support.types_payment_label',
    labelFallback: 'Payment or Wallet Issue',
    descKey: 'modals.support.types_payment_desc',
    descFallback: 'Top-up, access cards, or payout inquiries',
    icon: CreditCard,
    color: 'text-emerald-500 bg-emerald-50 border-emerald-200',
  },
  {
    id: 'feature_request',
    labelKey: 'modals.support.types_feature_label',
    labelFallback: 'Feature Suggestion',
    descKey: 'modals.support.types_feature_desc',
    descFallback: 'New ideas to improve teacher or student experience',
    icon: Lightbulb,
    color: 'text-amber-500 bg-amber-50 border-amber-200',
  },
  {
    id: 'content_report',
    labelKey: 'modals.support.types_report_label',
    labelFallback: 'Content or Policy Report',
    descKey: 'modals.support.types_report_desc',
    descFallback: 'Report copyright or inappropriate content',
    icon: AlertTriangle,
    color: 'text-purple-500 bg-purple-50 border-purple-200',
  },
  {
    id: 'general',
    labelKey: 'modals.support.types_general_label',
    labelFallback: 'General Inquiry',
    descKey: 'modals.support.types_general_desc',
    descFallback: 'Questions on how to use platform features',
    icon: HelpCircle,
    color: 'text-sky-500 bg-sky-50 border-sky-200',
  },
];

export const SupportModal: React.FC<SupportModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  userRole = 'student',
}) => {
  const { t, dir } = useLanguage();
  const [fullName, setFullName] = useState(
    currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || ''
  );
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState(
    currentUser?.user_metadata?.phone || ''
  );
  const [category, setCategory] = useState<TicketCategory>('general');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<any | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fullName.trim() || !email.trim() || !phoneWhatsapp.trim() || !message.trim()) {
      setErrorMsg(
        t(
          'modals.support.err_required',
          'Please fill in all required fields (Name, Email, WhatsApp number, and Details).'
        )
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone_whatsapp: phoneWhatsapp.trim(),
          category,
          priority,
          subject: subject.trim() || undefined,
          message: message.trim(),
          attachment_url: attachmentUrl.trim() || undefined,
          user_id: currentUser?.id,
          role: userRole,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.error || t('modals.support.err_submit_failed', 'Failed to submit ticket. Please try again.')
        );
      }

      setSubmittedTicket(data.ticket);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          t('modals.support.err_unexpected', 'An unexpected error occurred while submitting your ticket.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setSubmittedTicket(null);
    setSubject('');
    setMessage('');
    setAttachmentUrl('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-4 overflow-y-auto animate-fade-in text-start"
      dir={dir}
    >
      <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* HEADER */}
        <div className="bg-gradient-to-r from-teal-700 via-indigo-900 to-teal-800 p-5 sm:p-6 text-white relative shrink-0">
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label={t('common.close', 'Close')}
            className="absolute top-4 end-4 min-h-[36px] min-w-[36px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3 pe-10">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shadow-inner shrink-0">
              <Ticket className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-2xl font-black tracking-tight">
                  {t('modals.support.title', 'Complaints, Suggestions & Support Center')}
                </h2>
                <span className="px-2 py-0.5 bg-teal-400/20 text-teal-200 border border-teal-400/30 rounded-full text-[10px] font-black whitespace-nowrap">
                  {t('modals.support.badge_24_7', '24/7 Live Support')}
                </span>
              </div>
              <p className="text-xs text-teal-100/90 mt-1 font-medium">
                {t(
                  'modals.support.subtitle',
                  'We are here to help! Your ticket goes directly to our operations team for fast follow-up.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* BODY */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {submittedTicket ? (
            /* SUCCESS CONFIRMATION VIEW */
            <div className="text-center py-6 space-y-5 animate-scale-up">
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                <Check className="w-10 h-10" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-slate-900">
                  {t('modals.support.success_title', 'Your Request Was Received Successfully!')}
                </h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  {t(
                    'modals.support.success_desc',
                    'Thank you for contacting us. Your ticket has been routed to our team under reference:'
                  )}
                </p>
                <div className="inline-block px-4 py-2 bg-slate-100 border border-slate-300 rounded-xl font-mono text-sm font-black text-slate-800 mt-2">
                  #{submittedTicket.id}
                </div>
              </div>

              <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl text-xs text-teal-900 max-w-lg mx-auto text-start space-y-2">
                <div className="flex items-center gap-2 font-black">
                  <Clock className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.support.next_steps_title', 'Next Steps:')}</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-teal-800 text-[11px] font-medium ps-2">
                  <li>{t('modals.support.step1', 'A support specialist will review your ticket details.')}</li>
                  <li>
                    {t(
                      'modals.support.step2',
                      'We will contact you directly via WhatsApp at {phone} or email.',
                      { phone: submittedTicket.phone_whatsapp || '' }
                    )}
                  </li>
                  <li>
                    {t(
                      'modals.support.step3',
                      'You can check your ticket status anytime using the reference number above.'
                    )}
                  </li>
                </ul>
              </div>

              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="min-h-[40px] px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                >
                  {t('modals.support.close_window', 'Close Window')}
                </button>
              </div>
            </div>
          ) : (
            /* SUBMISSION FORM */
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* 1. CATEGORY SELECTION */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-800 block">
                  {t('modals.support.choose_type', '1. Choose Ticket or Request Type:')}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const isSelected = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`min-h-[56px] p-3 rounded-2xl border text-start transition flex items-start gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                          isSelected
                            ? 'bg-indigo-50/80 border-indigo-500 ring-2 ring-indigo-500/20'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100/80'
                        }`}
                      >
                        <div className={`p-2 rounded-xl border shrink-0 ${cat.color}`}>
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className={`text-xs font-black ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>
                            {t(cat.labelKey, cat.labelFallback)}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium leading-snug mt-0.5">
                            {t(cat.descKey, cat.descFallback)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. CONTACT INFO */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {t('modals.support.full_name', 'Full Name:')} <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('modals.support.name_placeholder', 'e.g. Ahmed Mohamed')}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {t('modals.support.email', 'Email Address:')} <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 text-start focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>
                      {t('modals.support.whatsapp_number', 'Phone / WhatsApp Number:')} <span className="text-rose-500">*</span>
                    </span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={phoneWhatsapp}
                    onChange={(e) => setPhoneWhatsapp(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 text-start focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* 3. PRIORITY & SUBJECT */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    {t('modals.support.subject_label', 'Short Subject / Summary:')}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t(
                      'modals.support.subject_placeholder',
                      'e.g. Issue generating Chapter 3 chemistry questions'
                    )}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    {t('modals.support.priority_label', 'Priority Level:')}
                  </label>
                  <div className="relative">
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as TicketPriority)}
                      className="w-full appearance-none ps-3.5 pe-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                    >
                      <option value="normal">{t('modals.support.priority_normal', 'Normal (Question / Suggestion)')}</option>
                      <option value="medium">{t('modals.support.priority_medium', 'Medium (Recurring Issue)')}</option>
                      <option value="urgent">{t('modals.support.priority_urgent', 'Urgent (Service or Payment Blocked)')}</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute top-1/2 -translate-y-1/2 end-2.5" aria-hidden="true" />
                  </div>
                </div>
              </div>

              {/* 4. DETAILS / MESSAGE */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex flex-wrap items-center justify-between gap-1">
                  <span>
                    {t('modals.support.details_label', 'Complaint or Suggestion Details:')}{' '}
                    <span className="text-rose-500">*</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {t('modals.support.details_hint', 'Explain the issue in detail for faster help')}
                  </span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t(
                    'modals.support.details_placeholder',
                    'Describe the issue or idea clearly, including course name, transaction ID, or error message...'
                  )}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
                />
              </div>

              {/* 5. ATTACHMENT / LINK (OPTIONAL) */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{t('modals.support.screenshot_label', 'Screenshot Image URL (optional):')}</span>
                </label>
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder={t('modals.support.screenshot_placeholder', 'https://imgur.com/... or image link')}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:border-indigo-500 outline-none text-start"
                  dir="ltr"
                />
              </div>

              {/* FOOTER ACTIONS & SUBMISSION */}
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />
                  <span>
                    {t(
                      'modals.support.privacy_note',
                      'All your data is protected and shared exclusively with support & admin staff.'
                    )}
                  </span>
                </p>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="min-h-[38px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition w-full sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    {t('modals.support.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[38px] px-6 py-2.5 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-teal-500/25 transition active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>{t('modals.support.sending', 'Sending...')}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>{t('modals.support.submit', 'Submit Ticket to Support')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
