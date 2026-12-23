import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, BookOpen, TrendingUp, Award, Printer, Ticket, Sparkles, 
  BarChart3, CheckCircle2, Download, Copy, RefreshCw, FileText, ArrowLeft, Shield, Clock, Flame, 
  Eye, EyeOff, Edit, Trash2, Plus, Lock, Check, Layers, AlertCircle, HelpCircle, Search, Filter,
  Calendar, CreditCard, ChevronDown, CheckSquare, Zap, Smartphone, QrCode, CheckCheck, Wallet,
  RotateCcw, Send, CheckCircle, XCircle, Info, DollarSign, ArrowUpRight, ArrowDownLeft, ShieldCheck,
  Building2, MessageSquare, Play, Film, Video, Sliders, Globe, AlertTriangle, Radio, Mic, MessageCircle
} from 'lucide-react';
import { MarketplaceBook, UserRole, EduReel, EduReelStyle, InstructorCockpitAnalytics, TeacherTicket, InstructorWallet } from '../../types';
import MathRenderer from '../MathRenderer';
import { supabase } from '../../lib/supabase';
import { EduReelPlayer } from '../reels/EduReelPlayer';
import { ErrorBoundary } from '../ErrorBoundary';
import { PlatformSettingsTab } from './PlatformSettingsTab';
import { UsersManagementTab } from './UsersManagementTab';
import { SupportTicketsTab } from './SupportTicketsTab';
import { exportReelToVideo, downloadReelBlob } from '../../utils/reelVideoExporter';
import { useLanguage, AppLanguage, SUPPORTED_LANGUAGES } from '../../i18n/LanguageContext';
import { filterBooksByUiLanguage, resolveBookLanguage } from '../../utils/storeFilters';
import { localizeTaxonomyValue } from '../../constants/taxonomy';
import { FlagIcon } from '../common/FlagIcon';
import { CP_COPY, cpPick, cpDateLocale } from './controlPanelI18n';

interface AdminInstructorHubProps {
  books: MarketplaceBook[];
  userRole?: UserRole;
  isAdminMode?: boolean;
  currentUser?: any;
  onBackToMarketplace: () => void;
  onLaunchBook?: (id: string) => void;
  onTogglePublish?: (id: string) => void;
  onDeleteBook?: (id: string) => void;
  onOpenCreateModal?: () => void;
  onOpenExternalModal?: () => void;
}

export const AdminInstructorHub: React.FC<AdminInstructorHubProps> = ({
  books: initialBooks,
  userRole = 'admin',
  isAdminMode = true,
  currentUser,
  onBackToMarketplace,
  onLaunchBook,
  onTogglePublish,
  onDeleteBook,
  onOpenCreateModal,
  onOpenExternalModal
}) => {
  const { t, dir, language } = useLanguage();
  const cp = CP_COPY[language] || CP_COPY.en;
  const isAr = language === 'ar';
  const tx = (ar: string, en: string, fr?: string, de?: string, it?: string) => cpPick(language, ar, en, fr, de, it);
  const dateLocale = cpDateLocale(language);
  const [langFilter, setLangFilter] = useState<'all' | AppLanguage>('all');
  const [activeTab, setActiveTab] = useState<'analytics' | 'learning_radar' | 'teacher_sos' | 'users' | 'support' | 'exams' | 'vouchers' | 'approvals' | 'wallet' | 'reels' | 'settings'>('analytics');
  const [booksList, setBooksList] = useState<MarketplaceBook[]>(initialBooks);

  // ==========================================
  // 🎯 COCKPIT ANALYTICS & LEARNING RADAR STATE
  // ==========================================
  const [cockpitData, setCockpitData] = useState<InstructorCockpitAnalytics | null>(null);
  const [isLoadingCockpit, setIsLoadingCockpit] = useState(false);

  // ==========================================
  // 🙋‍♂️ TEACHER SOS HELPDESK TICKETS STATE
  // ==========================================
  const [sosTickets, setSosTickets] = useState<TeacherTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<'all' | 'pending' | 'answered'>('pending');
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [replyAudioMap, setReplyAudioMap] = useState<Record<string, string>>({});
  const [isSubmittingReply, setIsSubmittingReply] = useState<Record<string, boolean>>({});

  // ==========================================
  // 💰 HARDENED INSTRUCTOR WALLET & PAYOUTS STATE
  // ==========================================
  const [instructorWallet, setInstructorWallet] = useState<InstructorWallet | null>(null);
  const [payoutAmount, setPayoutAmount] = useState<number>(500);
  const [payoutMethod, setPayoutMethod] = useState<'vodafone_cash' | 'instapay' | 'bank_transfer'>('vodafone_cash');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [isRequestingPayout, setIsRequestingPayout] = useState(false);


  useEffect(() => {
    setBooksList(initialBooks);
  }, [initialBooks]);

  // Determine effective access level
  const isAdmin = userRole === 'admin' || isAdminMode;
  const currentAuthorName = currentUser?.user_metadata?.full_name || currentUser?.email?.split('@')[0] || '';

  // Filter books: role-scoped first, then strict UI language filter (non-Arabic shows only matching language; Arabic shows all + optional filter)
  const roleScopedBooks = useMemo(() => {
    if (isAdmin) return booksList;
    return booksList.filter(b => {
      if (currentUser?.id && b.author_id === currentUser.id) return true;
      if (currentUser?.email && (b as any).author_email === currentUser.email) return true;
      if (currentAuthorName && b.author_name && b.author_name.toLowerCase().includes(currentAuthorName.toLowerCase())) return true;
      return false;
    });
  }, [booksList, isAdmin, currentAuthorName, currentUser]);

  const visibleBooks = useMemo(() => {
    if (isAr) {
      if (langFilter === 'all') return roleScopedBooks;
      return roleScopedBooks.filter((b) => resolveBookLanguage(b) === langFilter);
    }
    return filterBooksByUiLanguage(roleScopedBooks, language);
  }, [roleScopedBooks, language, isAr, langFilter]);

  const submittedExamScores = useMemo(() => {
    const rows: { id: string; studentName: string; bookTitle: string; examTitle: string; score: number; totalMarks: number; percentage: number; submittedAt: string }[] = [];
    for (const b of visibleBooks) {
      const exList = Array.isArray((b as any).exams) ? (b as any).exams : [];
      for (const ex of exList) {
        const subs = Array.isArray(ex.submissions) ? ex.submissions : [];
        for (const sub of subs) {
          rows.push({
            id: sub.id || `${ex.id}-${sub.submittedAt}`,
            studentName: sub.studentName || 'Student',
            bookTitle: b.title,
            examTitle: ex.title || 'Exam',
            score: Number(sub.score) || 0,
            totalMarks: Number(sub.totalMarks) || 0,
            percentage: Number(sub.percentage) || 0,
            submittedAt: sub.submittedAt || ''
          });
        }
      }
    }
    return rows.sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt))).slice(0, 50);
  }, [visibleBooks]);

  // ==========================================
  // 📊 LIVE REAL DATABASE ANALYTICS (0% FAKE DATA)
  // ==========================================
  const [dbPurchases, setDbPurchases] = useState<any[]>([]);
  const [dbQuizAttempts, setDbQuizAttempts] = useState<any[]>([]);
  const [dbProfiles, setDbProfiles] = useState<any[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletTransactions, setWalletTransactions] = useState<any[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(false);

  // Load real data from Supabase & Backend in parallel for fast initial load
  const reloadWalletAndData = async () => {
    setIsLoadingDb(true);
    try {
      const [pRes, qRes, prRes, wRes] = await Promise.all([
        supabase.from('purchases').select('*').limit(200),
        supabase.from('quiz_attempts').select('*').limit(200),
        supabase.from('profiles').select('*').limit(200),
        currentUser?.id ? fetch(`/api/wallet/balance/${currentUser.id}`).catch(() => null) : Promise.resolve(null)
      ]);

      if (pRes.data) setDbPurchases(pRes.data);
      if (qRes.data) setDbQuizAttempts(qRes.data);
      if (prRes.data) setDbProfiles(prRes.data);

      if (wRes && wRes.ok) {
        const wData = await wRes.json();
        setWalletBalance(wData.balance || 0);
        setWalletTransactions(wData.transactions || []);
      }
    } catch (err) {
      console.warn('Real database load notice:', err);
    } finally {
      setIsLoadingDb(false);
    }
  };

  useEffect(() => {
    reloadWalletAndData();
    loadCockpitAndTickets();
  }, [currentUser]);

  const loadCockpitAndTickets = async () => {
    try {
      setIsLoadingCockpit(true);
      const instructorId = currentUser?.id || 'inst-1';
      const roleParam = encodeURIComponent(isAdmin ? 'admin' : userRole);
      const [resCockpit, resTickets, resWallet] = await Promise.all([
        fetch(`/api/instructor/analytics?instructorId=${encodeURIComponent(instructorId)}&role=${roleParam}`),
        fetch(`/api/helpdesk/tickets?instructorId=${encodeURIComponent(instructorId)}&role=${roleParam}`),
        fetch(`/api/instructor/wallet?instructorId=${encodeURIComponent(instructorId)}&role=${roleParam}`)
      ]);

      if (resCockpit.ok) {
        const cData = await resCockpit.json();
        setCockpitData(cData);
      }
      if (resTickets.ok) {
        const tData = await resTickets.json();
        setSosTickets(tData.tickets || []);
      }
      if (resWallet.ok) {
        const wData = await resWallet.json();
        setInstructorWallet(wData);
      }
    } catch (e) {
      console.warn('Error loading cockpit/tickets:', e);
    } finally {
      setIsLoadingCockpit(false);
    }
  };

  const handleSendTicketReply = async (ticketId: string) => {
    const text = (replyTextMap[ticketId] || '').trim();
    const audio = (replyAudioMap[ticketId] || '').trim();
    if (!text && !audio) {
      alert('يرجى كتابة نص الإجابة أو رابط الملاحظة الصوتية');
      return;
    }
    setIsSubmittingReply(prev => ({ ...prev, [ticketId]: true }));
    try {
      const res = await fetch('/api/helpdesk/reply-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId,
          teacherAnswer: text,
          teacherAudioUrl: audio || undefined
        })
      });
      if (res.ok) {
        const data = await res.json();
        setSosTickets(prev => prev.map(t => t.id === ticketId ? data.ticket : t));
        setStatusMsg('تم إرسال الرد النموذجي للطالب بنجاح! 🎉');
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert('حدث خطأ أثناء إرسال الرد');
      }
    } catch (e) {
      alert('تعذر الاتصال بالخادم لإرسال الرد');
    } finally {
      setIsSubmittingReply(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutAccount.trim()) {
      alert('يرجى إدخال رقم المحفظة أو الحساب');
      return;
    }
    const available = instructorWallet?.availableBalance || walletBalance || 0;
    if (payoutAmount > available) {
      alert(`الرصيد المتاح للسحب هو ${available} ج.م فقط`);
      return;
    }
    setIsRequestingPayout(true);
    try {
      const res = await fetch('/api/instructor/payout-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructorId: currentUser?.id || 'inst-1',
          amount: payoutAmount,
          method: payoutMethod,
          accountDetails: payoutAccount
        })
      });
      if (res.ok) {
        setStatusMsg('تم تقديم طلب السحب بنجاح بنسبة استحقاق 85% وسيتم التحويل خلال دقائق! 🚀');
        setTimeout(() => setStatusMsg(null), 5000);
        loadCockpitAndTickets();
      } else {
        const err = await res.json();
        alert(err.error || 'فشل تقديم طلب السحب');
      }
    } catch (e) {
      alert('تعذر تقديم طلب السحب');
    } finally {
      setIsRequestingPayout(false);
    }
  };

  // ==========================================
  // 🖨️ SCALABLE CUSTOM EXAM BUILDER STATE
  // ==========================================
  const [selectedBookId, setSelectedBookId] = useState<string>(visibleBooks[0]?.id || '');
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [examTitle, setExamTitle] = useState('امتحان التقييم والمراجعة الشاملة');
  const [centerName, setCenterName] = useState('سنتر التميز الأكاديمي');
  const [teacherName, setTeacherName] = useState(currentAuthorName || 'د. كريم كامل');
  const [examDuration, setExamDuration] = useState('60 دقيقة');
  const [mcqCount, setMcqCount] = useState<number>(20);
  const [essayCount, setEssayCount] = useState<number>(4);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [isGeneratingExam, setIsGeneratingExam] = useState(false);
  const [generatedExam, setGeneratedExam] = useState<{ mcq: any[]; essay: any[] } | null>(null);

  const currentTargetBook = useMemo(() => {
    return visibleBooks.find(b => b.id === selectedBookId) || visibleBooks[0];
  }, [visibleBooks, selectedBookId]);

  useEffect(() => {
    if (visibleBooks.length > 0 && (!selectedBookId || !visibleBooks.some(b => b.id === selectedBookId))) {
      setSelectedBookId(visibleBooks[0].id);
    }
  }, [visibleBooks, selectedBookId]);

  useEffect(() => {
    if (currentTargetBook && currentTargetBook.chapters) {
      setSelectedChapterIds(currentTargetBook.chapters.map((c: any) => c.id));
    }
  }, [selectedBookId, currentTargetBook]);

  // ==========================================
  // 🎟️ VOUCHER FACTORY & COMMISSION CALCULATION
  // ==========================================
  const [voucherType, setVoucherType] = useState<'book_access' | 'wallet_credit'>('book_access');
  const [voucherCount, setVoucherCount] = useState(8);
  const [voucherBookId, setVoucherBookId] = useState<string>('');
  const [voucherPrice, setVoucherPrice] = useState(150);
  const [generatedVouchers, setGeneratedVouchers] = useState<any[]>([]);
  const [isGeneratingVouchers, setIsGeneratingVouchers] = useState(false);
  const [voucherFilter, setVoucherFilter] = useState<'all' | 'active' | 'used' | 'cancelled'>('all');
  const [copiedAll, setCopiedAll] = useState(false);
  const [isPrintSheetMode, setIsPrintSheetMode] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Commission dynamic calculation
  const commissionRate = voucherCount >= 100 ? 5 : (voucherCount >= 50 ? 7 : 10);
  const totalCommissionAmount = Math.round((voucherPrice * (commissionRate / 100) * voucherCount) * 10) / 10;

  // Load vouchers from backend / Supabase
  useEffect(() => {
    const fetchVouchers = async () => {
      try {
        const queryParam = isAdmin ? '' : `?createdBy=${encodeURIComponent(currentAuthorName)}`;
        const res = await fetch(`/api/vouchers${queryParam}`);
        if (res.ok) {
          const data = await res.json();
          if (data.vouchers) setGeneratedVouchers(data.vouchers);
        } else {
          const { data, error: vErr } = await supabase.from('vouchers').select('*');
          if (vErr) console.warn('Vouchers fallback select notice:', vErr.message);
          if (data) setGeneratedVouchers(data);
        }
      } catch (e) {
        try {
          const { data, error: vErr2 } = await supabase.from('vouchers').select('*');
          if (vErr2) console.warn('Vouchers catch select notice:', vErr2.message);
          if (data) setGeneratedVouchers(data);
        } catch (dbE) {}
      }
    };
    fetchVouchers();
  }, [isAdmin, currentAuthorName]);

  // ==========================================
  // 🛡️ COURSE APPROVAL & MODERATION STATE
  // ==========================================
  const [rejectionModalBookId, setRejectionModalBookId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [editRequestModalBookId, setEditRequestModalBookId] = useState<string | null>(null);
  const [editRequestNotes, setEditRequestNotes] = useState('');
  const [approvalFilter, setApprovalFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'edit_requested'>('all');
  const [isProcessingApproval, setIsProcessingApproval] = useState(false);

  const pendingApprovalsCount = useMemo(() => {
    return booksList.filter(b => b.approval_status === 'pending_approval' || b.approval_status === 'edit_requested').length;
  }, [booksList]);

  const filteredApprovalBooks = useMemo(() => {
    return visibleBooks.filter(b => {
      if (approvalFilter === 'all') return true;
      if (approvalFilter === 'pending') return b.approval_status === 'pending_approval';
      if (approvalFilter === 'approved') return b.approval_status === 'approved' || (!b.approval_status && b.is_published);
      if (approvalFilter === 'rejected') return b.approval_status === 'rejected';
      if (approvalFilter === 'edit_requested') return b.approval_status === 'edit_requested';
      return true;
    });
  }, [visibleBooks, approvalFilter]);

  const handleApproveBook = async (bookId: string) => {
    setIsProcessingApproval(true);
    try {
      const res = await fetch(`/api/books/${bookId}/approve`, { method: 'POST' });
      if (res.ok) {
        setBooksList(prev => prev.map(b => b.id === bookId ? { ...b, approval_status: 'approved', is_published: true } : b));
        setStatusMsg('تم اعتماد ونشر المقرر بنجاح للطلاب! 🎉');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (e) {
      alert('حدث خطأ أثناء اعتماد المقرر');
    } finally {
      setIsProcessingApproval(false);
    }
  };

  const handleRejectBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectionModalBookId) return;

    setIsProcessingApproval(true);
    try {
      const res = await fetch(`/api/books/${rejectionModalBookId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectionReason })
      });
      if (res.ok) {
        setBooksList(prev => prev.map(b => b.id === rejectionModalBookId ? { ...b, approval_status: 'rejected', admin_rejection_reason: rejectionReason } : b));
        setStatusMsg('تم رفض المقرر مع إرسال الملاحظات للمعلم.');
        setRejectionModalBookId(null);
        setRejectionReason('');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (e) {
      alert('حدث خطأ أثناء معالجة الرفض');
    } finally {
      setIsProcessingApproval(false);
    }
  };

  const handleSubmitForApproval = async (bookId: string) => {
    setIsProcessingApproval(true);
    try {
      const res = await fetch(`/api/books/${bookId}/submit-approval`, { method: 'POST' });
      if (res.ok) {
        setBooksList(prev => prev.map(b => b.id === bookId ? { ...b, approval_status: 'pending_approval' } : b));
        setStatusMsg('تم إرسال المقرر لإدارة المنصة للمراجعة والاعتماد ✓');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (e) {
      alert('حدث خطأ أثناء إرسال طلب الاعتماد');
    } finally {
      setIsProcessingApproval(false);
    }
  };

  const handleRequestEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRequestModalBookId) return;

    setIsProcessingApproval(true);
    try {
      const res = await fetch(`/api/books/${editRequestModalBookId}/request-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: editRequestNotes })
      });
      if (res.ok) {
        setBooksList(prev => prev.map(b => b.id === editRequestModalBookId ? { ...b, approval_status: 'edit_requested', edit_request_notes: editRequestNotes } : b));
        setStatusMsg('تم إرسال طلب التعديل للأدمن بنجاح 📝');
        setEditRequestModalBookId(null);
        setEditRequestNotes('');
        setTimeout(() => setStatusMsg(null), 4000);
      }
    } catch (e) {
      alert('حدث خطأ أثناء إرسال طلب التعديل');
    } finally {
      setIsProcessingApproval(false);
    }
  };

  // ==========================================
  // 💳 WALLET RECHARGE, WITHDRAWAL & ADMIN CREDIT STATES
  // ==========================================
  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState(100);
  const [rechargeGateway, setRechargeGateway] = useState<'vodafone_cash'>('vodafone_cash');
  const [isProcessingRecharge, setIsProcessingRecharge] = useState(false);

  // 💸 WITHDRAWAL REQUEST STATES
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState(100);
  const [withdrawMethod, setWithdrawMethod] = useState<'vodafone_cash' | 'instapay'>('vodafone_cash');
  const [payoutDetails, setPayoutDetails] = useState('');
  const [isProcessingWithdraw, setIsProcessingWithdraw] = useState(false);

  // Withdrawals list & Admin credit states
  const [withdrawalsList, setWithdrawalsList] = useState<any[]>([]);
  const [isLoadingWithdrawals, setIsLoadingWithdrawals] = useState(false);
  const [adminTargetEmail, setAdminTargetEmail] = useState('');
  const [adminCreditAmount, setAdminCreditAmount] = useState(100);
  const [adminCreditType, setAdminCreditType] = useState<'credit' | 'debit'>('credit');
  const [adminCreditReason, setAdminCreditReason] = useState(
    cpPick(language, 'مكافأة تميز / تسوية رصيد', 'Bonus / Balance Adjustment', 'Bonus / Ajustement', 'Bonus / Anpassung', 'Bonus / Regolazione')
  );
  const [isAdjustingCredit, setIsAdjustingCredit] = useState(false);

  const loadWithdrawals = async () => {
    setIsLoadingWithdrawals(true);
    try {
      const queryParam = isAdmin ? '?role=admin' : `?userId=${currentUser?.id}&role=instructor`;
      const res = await fetch(`/api/withdrawals/list${queryParam}`);
      if (res.ok) {
        const data = await res.json();
        if (data.withdrawals) setWithdrawalsList(data.withdrawals);
      }
    } catch (e) {
      console.warn('Withdrawals load notice:', e);
    } finally {
      setIsLoadingWithdrawals(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'wallet') {
      loadWithdrawals();
    }
  }, [activeTab, currentUser, isAdmin]);

  const handleRechargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id) {
      alert('يرجى تسجيل الدخول أولاً');
      return;
    }

    const walletNumber = prompt('أدخل رقم محفظة الكاش للدفع (فودافون / أورنج / اتصالات / وي كاش):', '01000000000');
    if (!walletNumber || !walletNumber.trim()) return;

    setIsProcessingRecharge(true);
    try {
      const paymobRes = await fetch('/api/payment/paymob/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: rechargeAmount,
          method: 'wallet',
          userId: currentUser.id,
          userEmail: currentUser.email,
          userName: currentUser.user_metadata?.full_name || 'معلم المنصة',
          walletMobileNumber: walletNumber.trim()
        })
      });

      const paymobData = await paymobRes.json();
      if (paymobRes.ok && paymobData.redirectUrl) {
        window.location.href = paymobData.redirectUrl;
        return;
      }

      if (paymobRes.ok && paymobData.message) {
        alert(paymobData.message);
        setIsRechargeModalOpen(false);
      } else {
        alert(paymobData.error || paymobData.message || 'تعذر بدء جلسة الدفع عبر المحفظة. يرجى المحاولة لاحقاً.');
      }
    } catch (err) {
      alert('حدث خطأ أثناء معالجة الشحن');
    } finally {
      setIsProcessingRecharge(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id) return;
    if (!payoutDetails.trim()) {
      alert('يرجى كتابة تفاصيل الحساب أو رقم المحفظة');
      return;
    }

    setIsProcessingWithdraw(true);
    try {
      const res = await fetch('/api/withdrawals/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          amount: withdrawAmount,
          payoutMethod: withdrawMethod,
          payoutDetails: payoutDetails.trim()
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message);
        setIsWithdrawModalOpen(false);
        setPayoutDetails('');
        await reloadWalletAndData();
        await loadWithdrawals();
        setTimeout(() => setStatusMsg(null), 5000);
      } else {
        alert(data.message || 'فشل معالجة طلب السحب');
      }
    } catch (err) {
      alert('حدث خطأ أثناء إرسال طلب السحب');
    } finally {
      setIsProcessingWithdraw(false);
    }
  };

  const handleApproveWithdrawal = async (withdrawalId: string) => {
    const ref = prompt('أدخل رقم مرجع أو إيصال التحويل (اختياري):', `TX-${Date.now().toString().slice(-6)}`);
    if (ref === null) return;

    // Optimistically update local state immediately so buttons disappear right away
    setWithdrawalsList(prev => prev.map(w => w.id === withdrawalId ? { 
      ...w, 
      status: 'completed', 
      reference_number: ref, 
      processed_at: new Date().toISOString() 
    } : w));

    try {
      const res = await fetch('/api/withdrawals/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          withdrawalId,
          referenceNumber: ref,
          note: 'تم التحويل واعتماد السحب بواسطة إدارة المنصة'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message || 'تم اعتماد وتحويل المبلغ بنجاح! ✓');
        await loadWithdrawals();
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert(data.message || 'فشل اعتماد السحب');
        await loadWithdrawals();
      }
    } catch (e) {
      alert('حدث خطأ أثناء الاعتماد');
      await loadWithdrawals();
    }
  };

  const handleRejectWithdrawal = async (withdrawalId: string) => {
    const reason = prompt('أدخل سبب رفض طلب السحب (سيتم إرجاع الرصيد للمعلم):', 'بيانات المحفظة أو الحساب غير صحيحة');
    if (!reason) return;

    // Optimistically update local state immediately so buttons disappear right away
    setWithdrawalsList(prev => prev.map(w => w.id === withdrawalId ? { 
      ...w, 
      status: 'rejected', 
      admin_notes: reason, 
      processed_at: new Date().toISOString() 
    } : w));

    try {
      const res = await fetch('/api/withdrawals/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          withdrawalId,
          rejectReason: reason
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message || 'تم رفض الطلب وإرجاع الرصيد للمعلم.');
        await loadWithdrawals();
        await reloadWalletAndData();
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert(data.message || 'فشل رفض الطلب');
        await loadWithdrawals();
      }
    } catch (e) {
      alert('حدث خطأ أثناء معالجة الرفض');
      await loadWithdrawals();
    }
  };

  const handleAdjustCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminTargetEmail.trim()) {
      alert('يرجى إدخال البريد الإلكتروني للمستخدم');
      return;
    }

    setIsAdjustingCredit(true);
    try {
      const res = await fetch('/api/admin/wallet/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail: adminTargetEmail.trim(),
          amount: adminCreditAmount,
          type: adminCreditType,
          reason: adminCreditReason
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message);
        setAdminTargetEmail('');
        await reloadWalletAndData();
        setTimeout(() => setStatusMsg(null), 5000);
      } else {
        alert(data.message || 'فشل تعديل الرصيد');
      }
    } catch (e) {
      alert('حدث خطأ أثناء الاتصال بالسيرفر');
    } finally {
      setIsAdjustingCredit(false);
    }
  };

  // ==========================================
  // 🎬 REELS STUDIO & INTERACTIVE TIKTOK ENGINE
  // ==========================================
  const [reelsBookId, setReelsBookId] = useState<string>(visibleBooks[0]?.id || '');
  const [allReels, setAllReels] = useState<EduReel[]>([]);
  const [isLoadingReels, setIsLoadingReels] = useState<boolean>(false);
  const [isGeneratingAllReels, setIsGeneratingAllReels] = useState<boolean>(false);
  const [generatingChapterId, setGeneratingChapterId] = useState<string | null>(null);
  const [chapterStyles, setChapterStyles] = useState<Record<string, EduReelStyle>>({});
  const [chapterVoices, setChapterVoices] = useState<Record<string, string>>({});
  const [reelsVoice, setReelsVoice] = useState<string>('ar-XA-Chirp3-HD-Fenrir');
  const [reelsGlobalStyle, setReelsGlobalStyle] = useState<EduReelStyle>('chalkboard');
  const [previewReel, setPreviewReel] = useState<EduReel | null>(null);
  const [exportingReelId, setExportingReelId] = useState<string | null>(null);

  useEffect(() => {
    if (visibleBooks.length > 0 && (!reelsBookId || !visibleBooks.some(b => b.id === reelsBookId))) {
      setReelsBookId(visibleBooks[0].id);
    }
  }, [visibleBooks, reelsBookId]);

  const loadAllReels = async () => {
    setIsLoadingReels(true);
    try {
      const res = await fetch('/api/reels/feed');
      if (res.ok) {
        const data = await res.json();
        if (data.reels) setAllReels(data.reels);
      }
    } catch (e) {
      console.warn('Failed to load reels list:', e);
    } finally {
      setIsLoadingReels(false);
    }
  };

  useEffect(() => {
    loadAllReels();
  }, []);

  const selectedReelsBook = useMemo(() => {
    return visibleBooks.find(b => b.id === reelsBookId) || visibleBooks[0];
  }, [visibleBooks, reelsBookId]);

  const bookReels = useMemo(() => {
    return allReels.filter(r => r.book_id === reelsBookId);
  }, [allReels, reelsBookId]);

  const handleGenerateAllReelsForBook = async () => {
    if (!reelsBookId || !selectedReelsBook) return;
    setIsGeneratingAllReels(true);
    try {
      const res = await fetch('/api/reels/generate-for-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: reelsBookId,
          customStyle: reelsGlobalStyle,
          voice: reelsVoice,
          forceRegenerate: true,
          chapters: selectedReelsBook.chapters
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message || `تم توليد وتحديث ريلز كافة فصول المقرر (${data.generatedCount || 0} ريل) بنجاح! 🎬✨`);
        await loadAllReels();
        setTimeout(() => setStatusMsg(null), 5000);
      } else {
        alert(data.message || 'فشل توليد الريلز للمقرر');
      }
    } catch (e) {
      alert('حدث خطأ أثناء الاتصال بمحرك توليد الريلز');
    } finally {
      setIsGeneratingAllReels(false);
    }
  };

  const handleGenerateSingleChapterReel = async (chapter: any) => {
    if (!reelsBookId) return;
    setGeneratingChapterId(chapter.id);
    const style = chapterStyles[chapter.id] || reelsGlobalStyle;
    const voice = chapterVoices[chapter.id] || reelsVoice;
    try {
      const res = await fetch('/api/reels/generate-single-chapter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: reelsBookId,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          chapterContent: chapter.content,
          style: style,
          voice: voice
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(`تم توليد ريل فصل "${chapter.title}" بنجاح! 🚀`);
        await loadAllReels();
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert(data.message || 'فشل توليد الريل');
      }
    } catch (e) {
      alert('حدث خطأ أثناء التوليد');
    } finally {
      setGeneratingChapterId(null);
    }
  };

  const handleDeleteReel = async (reelId: string, chapterTitle?: string) => {
    if (!confirm(`هل أنت متأكد من حذف ريل (${chapterTitle || 'الفصل'})؟ يمكنك إعادة توليده لاحقاً.`)) return;
    try {
      const res = await fetch(`/api/reels/${reelId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg('تم حذف الريل بنجاح 🗑️');
        setAllReels(prev => prev.filter(r => r.id !== reelId));
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert(data.message || 'فشل حذف الريل');
      }
    } catch (e) {
      alert('حدث خطأ أثناء حذف الريل');
    }
  };

  const handleDownloadReelVideo = async (reel: EduReel, chapterTitle?: string) => {
    if (exportingReelId) return;
    setExportingReelId(reel.id);
    setStatusMsg(`جاري تصيير وتوليد فيديو ريل "${chapterTitle || 'الفصل'}" بدقة 1080p عمودية... 🎬`);

    try {
      const style = chapterStyles[reel.chapter_id] || reel.style_type || reel.style || 'chalkboard';
      const blob = await exportReelToVideo(reel, style, (percent, status) => {
        setStatusMsg(`${status} (${percent}%)`);
      });

      const cleanBook = (reel.book_title || 'مقرر').replace(/[\\/:*?"<>|]/g, '_');
      const cleanChapter = (chapterTitle || reel.chapter_title || 'فصل').replace(/[\\/:*?"<>|]/g, '_');
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const fileName = `${cleanBook}_${cleanChapter}_Reel.${ext}`;

      downloadReelBlob(blob, fileName);
      setStatusMsg(`تم تنزيل فيديو ريل "${cleanChapter}" بنجاح! 🎉`);
      setTimeout(() => setStatusMsg(null), 4000);
    } catch (err: any) {
      console.error('Reel video export error:', err);
      alert('حدث خطأ أثناء تصيير الفيديو: ' + (err.message || 'يرجى المحاولة مجدداً'));
    } finally {
      setExportingReelId(null);
    }
  };

  // ==========================================
  // ⚡ GENERATE SCALABLE EXAM (10 to 100 questions)
  // ==========================================
  const handleGenerateCustomExam = async () => {
    setIsGeneratingExam(true);
    try {
      const res = await fetch('/api/exams/generate-custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: selectedBookId,
          chapterIds: selectedChapterIds,
          mcqCount,
          essayCount,
          examTitle,
          teacherName,
          centerName,
          bookLanguage: currentTargetBook ? resolveBookLanguage(currentTargetBook) : language
        })
      });

      if (res.ok) {
        const data = await res.json();
        setGeneratedExam({
          mcq: data.mcq || [],
          essay: data.essay || []
        });
        return;
      }

      // Local synthesis fallback
      const targetBook = currentTargetBook;
      const qBank = targetBook?.question_bank || [];
      const mcqs: any[] = [];
      const essays: any[] = [];

      for (let i = 0; i < mcqCount; i++) {
        const base = qBank[i % Math.max(1, qBank.length)] || {
          question: `سؤال تطبيقي هام على درس (${targetBook?.chapters?.[i % (targetBook.chapters.length || 1)]?.title || 'المقرر'})`,
          options: ['الاختيار الصحيح والمعتمد (أ)', 'الاحتمال الثاني (ب)', 'التطبيق النظري (ج)', 'كافة ما سبق صحيح (د)'],
          correctOptionIndex: 0
        };
        mcqs.push({
          ...base,
          id: `mcq-${i + 1}`,
          question: i < qBank.length ? base.question : `${base.question} [نموذج ${i + 1}]`
        });
      }

      for (let i = 0; i < essayCount; i++) {
        essays.push({
          id: `essay-${i + 1}`,
          question: `سؤال مقالي تحليلي: اشرح أثر التطبيقات العملية ومسار الاستنتاج العلمي لدرس (${targetBook?.chapters?.[i % (targetBook.chapters.length || 1)]?.title || 'المقرر'}).`,
          modelAnswer: `نموذج الإجابة: يوضح الطالب المفهوم الأساسي والقانون مع خطوات الحل الرياضي بدقة.`
        });
      }

      setGeneratedExam({ mcq: mcqs, essay: essays });
    } catch (e) {
      console.warn('Exam generation fallback:', e);
    } finally {
      setIsGeneratingExam(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // ==========================================
  // ⚡ GENERATE BATCH VOUCHERS WITH COMMISSION & PRE-PAYMENT
  // ==========================================
  const handleGenerateVouchers = async () => {
    const totalCardsValue = voucherCount * voucherPrice;
    const standardCommissionRate = 15;
    const totalCommission = Math.round(totalCardsValue * (standardCommissionRate / 100));

    // Check wallet balance for instructors before requesting
    if (!isAdmin && walletBalance < totalCommission) {
      alert(`عفواً، رصيد محفظتك الحالي (${walletBalance} ج.م) لا يكفي لسداد عمولة إصدار الكروت (${totalCommission} ج.م بنسبة ${standardCommissionRate}%). يرجى شحن محفظتك أولاً لإتمام الإصدار.`);
      setIsRechargeModalOpen(true);
      return;
    }

    setIsGeneratingVouchers(true);
    try {
      const res = await fetch('/api/vouchers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: voucherCount,
          bookId: voucherType === 'book_access' ? (voucherBookId || null) : null,
          voucherType,
          creditAmount: voucherPrice,
          pricePrinted: voucherPrice,
          createdBy: isAdmin ? 'admin' : (currentUser?.id || currentAuthorName),
          createdByUserId: currentUser?.id || null,
          authorName: teacherName || currentAuthorName || 'إدارة المنصة',
          userRole: isAdmin ? 'admin' : 'instructor'
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setGeneratedVouchers(prev => [...(data.vouchers || []), ...prev]);
        setStatusMsg(data.message || `تم إصدار ${voucherCount} كارت بنجاح وخصم عمولة المنصة (${totalCommission} ج.م)! 🎟️`);
        await reloadWalletAndData();
        setTimeout(() => setStatusMsg(null), 5000);
      } else {
        alert(data.message || data.error || 'فشل إصدار الكروت.');
        if (data.deficit || (data.message && data.message.includes('رصيد'))) {
          setIsRechargeModalOpen(true);
        }
      }
    } catch (e) {
      console.error('Failed to generate vouchers:', e);
      alert('حدث خطأ أثناء إصدار الكروت.');
    } finally {
      setIsGeneratingVouchers(false);
    }
  };

  // ==========================================
  // ↩️ CANCEL VOUCHER & REFUND COMMISSION (24 HOURS)
  // ==========================================
  const handleCancelVoucher = async (code: string) => {
    if (!confirm(`هل أنت متأكد من رغبتك في إلغاء الكارت (${code}) واسترداد عمولة المنصة لمحفظتك؟`)) return;

    try {
      const res = await fetch('/api/vouchers/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          instructorId: currentUser?.id
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatusMsg(data.message);
        setGeneratedVouchers(prev => prev.map(v => v.code === code ? { ...v, is_cancelled: true } : v));
        await reloadWalletAndData();
        setTimeout(() => setStatusMsg(null), 4000);
      } else {
        alert(data.message || 'فشل إلغاء الكارت');
      }
    } catch (e: any) {
      alert('حدث خطأ أثناء الاتصال بالسيرفر');
    }
  };

  const handleCopyVouchers = () => {
    const codesText = filteredVouchers.map(v => typeof v === 'string' ? v : v.code).join('\n');
    navigator.clipboard.writeText(codesText);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleExportCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + ["الكود,النوع,المقرر,القيمة,العمولة,الحالة,تاريخ الإنشاء,المستخدم"]
      .concat(generatedVouchers.map(v => 
        `"${v.code}","${v.voucher_type === 'wallet_credit' ? 'رصيد محفظة' : 'فتح مقرر'}","${v.book_id || 'عام'}","${v.credit_amount || voucherPrice}","${v.commission_amount || 15}","${v.is_cancelled ? 'ملغي ومسترد' : (v.is_used ? 'مستخدم' : 'نشط')}","${v.created_at || ''}","${v.used_by || ''}"`
      )).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `osera_vouchers_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredVouchers = useMemo(() => {
    if (voucherFilter === 'active') return generatedVouchers.filter(v => !v.is_used && !v.is_cancelled);
    if (voucherFilter === 'used') return generatedVouchers.filter(v => v.is_used);
    if (voucherFilter === 'cancelled') return generatedVouchers.filter(v => v.is_cancelled);
    return generatedVouchers;
  }, [generatedVouchers, voucherFilter]);

  // Real database metrics calculation
  const totalRevenue = dbPurchases.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const activeVouchersCount = generatedVouchers.filter(v => !v.is_used && !v.is_cancelled).length;
  const usedVouchersCount = generatedVouchers.filter(v => v.is_used).length;

  if (userRole === 'student' && !isAdminMode) {
    return (
      <div className="p-12 text-center bg-white border border-rose-100 rounded-3xl shadow-sm space-y-4 max-w-lg mx-auto my-12" dir={dir}>
        <Shield className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-xl font-black text-slate-900">{cp.unauthorizedTitle}</h3>
        <p className="text-xs text-slate-500">{cp.unauthorizedDesc}</p>
        <button
          onClick={onBackToMarketplace}
          className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition cursor-pointer"
        >
          {cp.backToStore}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-20 text-start max-w-7xl mx-auto" dir={dir}>
      
      {/* 🌟 TOP HEADER */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-gray-200 print:hidden">
        <div>
          <button
            onClick={onBackToMarketplace}
            className="flex items-center gap-2 text-xs font-bold text-gray-500 hover:text-teal-600 transition mb-2 cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${dir === 'rtl' ? 'rotate-180' : ''}`} />
            <span>{cp.backToStore}</span>
          </button>
          
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shadow-md shrink-0 ${
              isAdmin 
                ? 'bg-gradient-to-tr from-amber-500 to-indigo-600 text-white shadow-amber-500/20' 
                : 'bg-teal-600 text-white shadow-teal-500/20'
            }`}>
              {isAdmin ? <Shield className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {isAdmin ? cp.adminTitle : cp.teacherTitle}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                  isAdmin 
                    ? 'bg-amber-100 text-amber-900 border-amber-300' 
                    : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                }`}>
                  {isAdmin ? cp.adminBadge : `${cp.teacherBadge} ${currentAuthorName || cp.defaultTeacher}`}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-1">
                {isAdmin ? cp.adminSub : cp.teacherSub}
              </p>
            </div>
          </div>
        </div>

        {/* 🌟 ACTION BUTTONS (AI GENERATION & ADD BOOK) */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {onOpenCreateModal && (
            <button
              onClick={onOpenCreateModal}
              className="px-4 py-2.5 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl flex items-center gap-2 shadow-md shadow-teal-500/20 transition active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{cp.aiGenerateBook}</span>
            </button>
          )}

          {onOpenExternalModal && (
            <button
              onClick={onOpenExternalModal}
              className="px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>{cp.addInteractiveBook}</span>
            </button>
          )}
        </div>
      </div>

      {/* 🌐 LANGUAGE FILTER PILLS (Visible in Arabic UI so admin/instructor can filter by book language; non-Arabic UI auto-filters strictly) */}
      {isAr && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 print:hidden">
          <button
            onClick={() => setLangFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer shrink-0 ${
              langFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cp.allLanguages} ({roleScopedBooks.length})
          </button>
          {SUPPORTED_LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => setLangFilter(l.code)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
                langFilter === l.code
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <FlagIcon code={l.code} className="w-4 h-3 rounded-xs shrink-0" />
              <span>{l.nativeName}</span>
            </button>
          ))}
        </div>
      )}

      {/* 🌟 TABS SELECTOR (Responsive wrap/scroll, clean icons, zero emoji clutter) */}
      <div className="flex items-center gap-1.5 p-2 bg-slate-100/90 rounded-2xl text-xs font-bold w-full overflow-x-auto no-scrollbar scroll-smooth whitespace-nowrap shadow-2xs print:hidden">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-white text-teal-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <span>{cp.tabAnalytics}</span>
          </button>

          <button
            onClick={() => setActiveTab('learning_radar')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'learning_radar'
                ? 'bg-white text-indigo-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-4 h-4 text-indigo-600" />
            <span>{cp.tabRadar}</span>
            {(cockpitData?.studentsAtRisk?.length || 0) + submittedExamScores.length > 0 && (
              <span className="px-1.5 py-0.2 bg-indigo-600 text-white rounded-full text-[10px] font-black">
                {(cockpitData?.studentsAtRisk?.length || 0) + submittedExamScores.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('teacher_sos')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'teacher_sos'
                ? 'bg-white text-rose-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-4 h-4 text-rose-600" />
            <span>{cp.tabSos}</span>
            {sosTickets.filter(t => t.status === 'pending').length > 0 && (
              <span className="px-1.5 py-0.2 bg-rose-500 text-white rounded-full text-[10px] font-black">
                {sosTickets.filter(t => t.status === 'pending').length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('approvals')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'approvals'
                ? 'bg-white text-amber-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <span>{cp.tabApprovals}</span>
            {pendingApprovalsCount > 0 && isAdmin && (
              <span className="px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px] font-black">
                {pendingApprovalsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('exams')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'exams'
                ? 'bg-white text-indigo-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="w-4 h-4 text-indigo-600" />
            <span>{cp.tabExams}</span>
          </button>

          <button
            onClick={() => setActiveTab('vouchers')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'vouchers'
                ? 'bg-white text-rose-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ticket className="w-4 h-4 text-rose-600" />
            <span>{cp.tabVouchers} ({generatedVouchers.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('wallet')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'wallet'
                ? 'bg-white text-emerald-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4 text-emerald-600" />
            <span>{cp.tabWallet} ({walletBalance} {cp.currency})</span>
          </button>

          <button
            onClick={() => setActiveTab('reels')}
            className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'reels'
                ? 'bg-white text-purple-900 shadow-sm font-black'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Film className="w-4 h-4 text-purple-600" />
            <span>{cp.tabReels} ({allReels.length})</span>
          </button>

          {isAdmin && (
            <button
              onClick={() => setActiveTab('users')}
              className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-white text-indigo-900 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 text-indigo-600" />
              <span>{cp.tabUsers}</span>
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => setActiveTab('support')}
              className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'support'
                  ? 'bg-white text-rose-900 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-rose-600" />
              <span>{cp.tabSupport}</span>
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white text-indigo-900 shadow-sm font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-4 h-4 text-indigo-600" />
              <span>{cp.tabSettings}</span>
            </button>
          )}
        </div>

      {/* STATUS ALERT NOTIFICATION */}
      {statusMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 📊 TAB 1: 100% REAL LIVE DATABASE ANALYTICS (ZERO FAKE DATA) */}
      {/* ========================================================================= */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3.5 sm:p-5 bg-white border border-gray-100 rounded-3xl shadow-xs space-y-1 sm:space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-bold">
                <span>{cp.registeredStudents}</span>
                <Users className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900">{dbProfiles.length}</div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 font-bold truncate">
                {cp.realDbAccounts}
              </div>
            </div>

            <div className="p-3.5 sm:p-5 bg-white border border-gray-100 rounded-3xl shadow-xs space-y-1 sm:space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-bold">
                <span>{cp.totalRevenue}</span>
                <DollarSign className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-600">{totalRevenue} <span className="text-[10px] sm:text-xs font-bold text-slate-400">{cp.currency}</span></div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 font-bold truncate">
                {dbPurchases.length} {cp.confirmedPurchases}
              </div>
            </div>

            <div className="p-3.5 sm:p-5 bg-white border border-gray-100 rounded-3xl shadow-xs space-y-1 sm:space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-bold">
                <span>{cp.examAttempts}</span>
                <Award className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900">{dbQuizAttempts.length + submittedExamScores.length}</div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 font-bold truncate">
                {cp.recordedAttempts}
              </div>
            </div>

            <div className="p-3.5 sm:p-5 bg-white border border-gray-100 rounded-3xl shadow-xs space-y-1 sm:space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-[11px] sm:text-xs font-bold">
                <span>{cp.rechargeCards}</span>
                <Ticket className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-rose-600">
                {usedVouchersCount} <span className="text-xs sm:text-sm font-normal text-slate-400">/ {generatedVouchers.length}</span>
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-500 font-bold truncate">
                {activeVouchersCount} {cp.pendingCards}
              </div>
            </div>
          </div>

          {/* REAL DATABASE ACTIVITY STREAM */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="font-black text-slate-900 text-base">{cp.liveActivityTitle}</h3>
            
            {dbPurchases.length === 0 && dbQuizAttempts.length === 0 && submittedExamScores.length === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <Info className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-bold text-slate-600">{cp.noActivityYet}</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {submittedExamScores.slice(0, 10).map((sub) => (
                  <div key={sub.id} className="py-3 flex items-center justify-between gap-3 text-xs font-bold">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 flex items-center justify-center shrink-0">
                        <Award className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate">{sub.studentName}</span>
                    </div>
                    <span className="text-slate-600 truncate">{sub.examTitle} ({sub.bookTitle})</span>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-black shrink-0">
                      {sub.score}/{sub.totalMarks} ({sub.percentage}%)
                    </span>
                  </div>
                ))}
                {dbPurchases.map((p, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between text-xs font-bold">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-mono text-xs">
                        ✓
                      </div>
                      <span>#{(p.user_id || 'user').substring(0, 6)}</span>
                    </div>
                    <span className="text-slate-600">{p.payment_method || 'Voucher'}</span>
                    <span className="text-slate-400 text-[10px]">{p.created_at ? new Date(p.created_at).toLocaleDateString() : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🎯 TAB: LEARNING RADAR & STUDENTS AT RISK (EL MAESTRO AXIS 2) */}
      {/* ========================================================================= */}
      {activeTab === 'learning_radar' && (
        <div className="space-y-6 animate-fade-in">
          {/* Header Bar */}
          <div className="p-6 bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-900 text-white rounded-3xl border border-indigo-500/30 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-black text-2xl border border-indigo-500/40">
                  <Radio className="w-6 h-6 text-indigo-400 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-black text-lg text-white">{cp.radarTitle}</h3>
                  <p className="text-xs text-indigo-200/80">{cp.adminSub}</p>
                </div>
              </div>

              <button
                onClick={loadCockpitAndTickets}
                disabled={isLoadingCockpit}
                className="px-4 py-2 bg-indigo-600/80 hover:bg-indigo-600 text-white font-bold text-xs rounded-xl border border-indigo-400/30 flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCockpit ? 'animate-spin' : ''}`} />
                <span>{isAr ? 'تحديث الرادار' : 'Refresh'}</span>
              </button>
            </div>

            {/* Live KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-1">
                <div className="text-[11px] font-bold text-indigo-300">{cp.registeredStudents}</div>
                <div className="text-2xl font-black text-white">{cockpitData?.totalLearners || 0}</div>
              </div>

              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-1">
                <div className="text-[11px] font-bold text-teal-300">{isAr ? 'الطلاب النشطين (آخر 48 س)' : 'Active Learners (48h)'}</div>
                <div className="text-2xl font-black text-teal-400">{cockpitData?.activeLearnersCount || 0}</div>
              </div>

              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-1">
                <div className="text-[11px] font-bold text-amber-300">{isAr ? 'متوسط دقائق القراءة' : 'Avg Reading Time'}</div>
                <div className="text-2xl font-black text-amber-400 font-mono">
                  {cockpitData?.avgReadingMinutes || 0} <span className="text-xs font-sans text-slate-300">{isAr ? 'دقيقة' : 'min'}</span>
                </div>
              </div>

              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 space-y-1">
                <div className="text-[11px] font-bold text-purple-300">{isAr ? 'نسبة الاستماع الصوتي' : 'Audio Completion'}</div>
                <div className="text-2xl font-black text-purple-400 font-mono">
                  {cockpitData?.avgAudioListenPercent || 0}%
                </div>
              </div>
            </div>
          </div>

          {/* SUBMITTED INTERACTIVE EXAM SCORES CARD */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-600" />
                <h4 className="font-black text-sm text-slate-900">{cp.examSubmissionsTitle}</h4>
              </div>
              <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-black">
                {submittedExamScores.length}
              </span>
            </div>
            {submittedExamScores.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold text-center py-4">{cp.noStudentLogs}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-50 text-slate-600 font-black">
                    <tr>
                      <th className="p-3 text-start">{cp.studentNameCol}</th>
                      <th className="p-3 text-start">{cp.bookCol}</th>
                      <th className="p-3 text-start">{cp.scoreCol}</th>
                      <th className="p-3 text-start">{cp.dateCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {submittedExamScores.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50/60">
                        <td className="p-3 font-black text-slate-900">{sub.studentName}</td>
                        <td className="p-3 text-slate-600">{sub.examTitle} — {sub.bookTitle}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-lg font-black ${sub.percentage >= 60 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {sub.score} / {sub.totalMarks} ({sub.percentage}%)
                          </span>
                        </td>
                        <td className="p-3 text-slate-400 font-mono">
                          {sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* TWO MAIN COLUMNS: AT RISK QUEUE + CURRICULUM BOTTLENECKS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* 1. STUDENTS AT RISK QUEUE (7 Cols) */}
            <div className="lg:col-span-7 bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-black">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">{cp.atRiskTitle}</h4>
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-black">
                  {cockpitData?.studentsAtRisk?.length || 0}
                </span>
              </div>

              {!cockpitData?.studentsAtRisk || cockpitData.studentsAtRisk.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-2">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                  <p className="text-sm font-black text-slate-700">{cp.noAtRisk}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cockpitData.studentsAtRisk.map((student) => {
                    const isCritical = student.avgScore < 50;
                    return (
                      <div
                        key={student.studentId}
                        className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isCritical
                            ? 'bg-rose-50/50 border-rose-200'
                            : 'bg-amber-50/40 border-amber-200'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-slate-900">{student.studentName}</span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                                isCritical
                                  ? 'bg-rose-600 text-white animate-pulse'
                                  : 'bg-amber-500 text-white'
                              }`}
                            >
                              {isCritical ? tx('⚠️ خطر حرج', '⚠️ Critical Risk', '⚠️ Risque critique', '⚠️ Kritisches Risiko', '⚠️ Rischio critico') : tx('⚡ تنبيه متابعة', '⚡ Follow-up Alert', '⚡ Alerte de suivi', '⚡ Nachverfolgungs-Hinweis', '⚡ Avviso di follow-up')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500">
                              ({tx('المذكرة:', 'Course:', 'Cours :', 'Kurs:', 'Corso:')} {student.bookTitle})
                            </span>
                          </div>
                          <p className="text-xs text-rose-900 font-medium">
                            {student.riskFactor}
                          </p>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {tx('آخر نشاط مسجل:', 'Last active:', 'Dernière activité :', 'Letzte Aktivität:', 'Ultima attività:')} {new Date(student.lastActive).toLocaleDateString(dateLocale)} • {tx('متوسط الاختبارات:', 'Quiz avg:', 'Moyenne quiz :', 'Quiz-Schnitt:', 'Media quiz:')} {student.avgScore}%
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setActiveTab('teacher_sos');
                            setStatusMsg(tx(`تم توجيهك إلى شاشة المساعدة للتواصل مع الطالب: ${student.studentName}`, `Redirected to Helpdesk to contact: ${student.studentName}`, `Redirigé vers l’aide pour contacter : ${student.studentName}`, `Zur Hilfe weitergeleitet für: ${student.studentName}`, `Reindirizzato al supporto per: ${student.studentName}`));
                          }}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-teal-400" />
                          <span>{tx('إرسال توجيه ودعم 💬', 'Send Guidance & Support 💬', 'Envoyer un soutien 💬', 'Unterstützung senden 💬', 'Invia supporto 💬')}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. CURRICULUM BOTTLENECKS HEATMAP (5 Cols) */}
            <div className="lg:col-span-5 bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                    <Flame className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-slate-900">{tx('⚠️ نقاط الاختناق في المنهج', '⚠️ Curriculum Bottlenecks', '⚠️ Points de blocage', '⚠️ Engpässe im Lehrplan', '⚠️ Punti critici del programma')}</h4>
                    <p className="text-[11px] text-slate-500">{tx('أسئلة ومفاهيم تعثر بها أكثر من 35% من الطلاب', 'Questions & concepts missed by >35% of students', 'Questions et concepts ratés par >35% des étudiants', 'Fragen & Konzepte mit >35% Fehlerquote', 'Domande e concetti errati da >35% degli studenti')}</p>
                  </div>
                </div>
              </div>

              {!cockpitData?.curriculumBottlenecks || cockpitData.curriculumBottlenecks.length === 0 ? (
                <div className="p-8 text-center text-slate-400 space-y-2">
                  <CheckCircle className="w-8 h-8 mx-auto text-emerald-500" />
                  <p className="text-xs font-bold text-slate-600">{tx('لا توجد أسئلة ذات نسبة خطأ مرتفعة حالياً.', 'No high-error questions detected right now.', 'Aucune question à taux d’erreur élevé.', 'Derzeit keine Fragen mit hoher Fehlerquote.', 'Nessuna domanda con tasso di errore elevato.')}</p>
                  <p className="text-[11px] text-slate-400">{tx('يتم رصد الأسئلة التي يفشل فيها الطلاب آلياً لتنبيهك لتعديل الشرح.', 'Questions missed frequently are flagged automatically so you can refine lessons.', 'Les questions difficiles sont signalées automatiquement.', 'Schwierige Fragen werden automatisch markiert.', 'Le domande difficili vengono segnalate automaticamente.')}</p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {cockpitData.curriculumBottlenecks.map((item, idx) => (
                    <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-black text-slate-800 leading-relaxed">
                          {item.chapterTitle} ({tx('سؤال', 'Q', 'Q', 'Frage', 'D')} {item.questionIndex + 1})
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-black text-[11px] shrink-0 font-mono">
                          {item.failRate}% {tx('نسبة الخطأ', 'error rate', 'taux d’erreur', 'Fehlerquote', 'tasso errore')}
                        </span>
                      </div>
                      <div className="p-2.5 bg-amber-50/80 border border-amber-200/80 rounded-xl text-[11px] text-amber-950 font-medium">
                        <span className="font-bold text-amber-800 block mb-0.5">{tx('💡 المفهوم الخاطئ الشائع لدى الطلاب:', '💡 Common Student Misconception:', '💡 Erreur fréquente :', '💡 Häufiges Missverständnis:', '💡 Errore comune degli studenti:')}</span>
                        {item.trapDescription}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 3. ACTIVE TELEMETRY LEDGER (ALL LEARNERS PROGRESS) */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
            <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>{tx('سجل النشاط الفعلي والتتبع البيداغوجي لجميع الطلاب', 'Live Activity & Pedagogical Tracking Log', 'Journal d’activité et de suivi pédagogique', 'Aktivitäts- & Lernfortschritts-Protokoll', 'Registro attività e tracciamento pedagogico')}</span>
            </h4>

            {!cockpitData?.studentLogs || cockpitData.studentLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {tx('لا توجد سجلات تتبع حديثة بعد. ستظهر بيانات الطلاب فور قيامهم بالقراءة والاستماع.', 'No recent tracking logs yet. Student data appears once they start reading and listening.', 'Aucun journal récent. Les données apparaîtront dès la lecture.', 'Noch keine Protokolle vorhanden.', 'Nessun registro recente disponibile.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">{cp.studentNameCol}</th>
                      <th className="p-3">{cp.bookCol}</th>
                      <th className="p-3">{tx('صافي وقت القراءة', 'Net Reading Time', 'Temps de lecture', 'Lesezeit', 'Tempo di lettura')}</th>
                      <th className="p-3">{tx('الفصول المنجزة', 'Completed Chapters', 'Chapitres terminés', 'Abgeschlossene Kapitel', 'Capitoli completati')}</th>
                      <th className="p-3">{tx('دقة الاختبارات', 'Quiz Accuracy', 'Précision aux quiz', 'Quiz-Genauigkeit', 'Precisione quiz')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {cockpitData.studentLogs.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50/50">
                        <td className="p-3 font-bold text-slate-900">{row.studentName}</td>
                        <td className="p-3 text-slate-600">{row.bookTitle}</td>
                        <td className="p-3 font-mono text-indigo-600 font-bold">{row.totalMinutes} {tx('دقيقة', 'min', 'min', 'Min.', 'min')}</td>
                        <td className="p-3 font-mono text-purple-600 font-bold">{row.chaptersCompleted} {tx('فصول', 'chapters', 'chapitres', 'Kapitel', 'capitoli')}</td>
                        <td className="p-3 font-mono">
                          <span className={`px-2 py-0.5 rounded-md font-bold ${
                            row.quizAccuracy >= 80 ? 'bg-emerald-100 text-emerald-800' :
                            row.quizAccuracy >= 60 ? 'bg-amber-100 text-amber-800' :
                            'bg-rose-100 text-rose-800'
                          }`}>
                            {row.quizAccuracy}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🙋‍♂️ TAB: TEACHER SOS HELPDESK TICKETS (EL MAESTRO AXIS 1) */}
      {/* ========================================================================= */}
      {activeTab === 'teacher_sos' && (
        <div className="space-y-6 animate-fade-in">
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center font-black text-2xl border border-rose-200 shadow-xs">
                  🙋‍♂️
                </div>
                <div>
                  <h3 className="font-black text-lg text-slate-900">{cp.sosTitle}</h3>
                  <p className="text-xs text-slate-500">{tx('إجابة تساؤلات الطلاب مع إرساء تلقائي لنص الفقرة وسياق الكتاب الدراسي', 'Answer student questions with automatic paragraph & textbook context', 'Répondez aux questions avec le contexte du manuel', 'Schülerfragen mit automatischem Buchkontext beantworten', 'Rispondi alle domande con contesto automatico del libro')}</p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setTicketFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition ${ticketFilter === 'all' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600'}`}
                >
                  {cp.filterAll} ({sosTickets.length})
                </button>
                <button
                  onClick={() => setTicketFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg transition ${ticketFilter === 'pending' ? 'bg-white text-rose-700 shadow-xs font-black' : 'text-slate-600'}`}
                >
                  {cp.filterPending} ({sosTickets.filter(t => t.status === 'pending').length})
                </button>
                <button
                  onClick={() => setTicketFilter('answered')}
                  className={`px-3 py-1.5 rounded-lg transition ${ticketFilter === 'answered' ? 'bg-white text-emerald-700 shadow-xs font-black' : 'text-slate-600'}`}
                >
                  {cp.filterAnswered} ({sosTickets.filter(t => t.status === 'answered').length})
                </button>
              </div>
            </div>

            {/* Tickets Stream */}
            {(() => {
              const filtered = sosTickets.filter(t => {
                if (ticketFilter === 'all') return true;
                return t.status === ticketFilter;
              });

              if (filtered.length === 0) {
                return (
                  <div className="p-12 text-center text-slate-400 space-y-2">
                    <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                    <p className="text-sm font-black text-slate-700">{tx('لا توجد استفسارات في هذه القائمة حالياً! 🌟', 'No inquiries in this list right now! 🌟', 'Aucune demande dans cette liste ! 🌟', 'Aktuell keine Anfragen in dieser Liste! 🌟', 'Nessuna richiesta in questa lista al momento! 🌟')}</p>
                    <p className="text-xs text-slate-400">{tx('ستصلك استفسارات الطلاب وتنبيهات SOS فور إرسالها من صفحة قراءة المذكرة.', 'Student questions & SOS alerts appear here as soon as they are sent from the reader.', 'Les questions des élèves apparaîtront ici dès leur envoi.', 'Schülerfragen und SOS-Hinweise erscheinen hier sofort.', 'Le domande e gli avvisi SOS appariranno qui appena inviati.')}</p>
                  </div>
                );
              }

              return (
                <div className="space-y-5 pt-2">
                  {filtered.map((ticket) => {
                    const isOpen = ticket.status === 'pending';
                    return (
                      <div
                        key={ticket.id}
                        className={`p-6 rounded-3xl border-2 transition-all space-y-4 ${
                          isOpen
                            ? 'bg-white border-rose-200 shadow-sm'
                            : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        {/* Ticket Header */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-xl bg-slate-900 text-white font-black text-xs flex items-center justify-center">
                              {ticket.studentName.charAt(0) || 'ط'}
                            </span>
                            <div>
                              <div className="text-xs font-black text-slate-900">{ticket.studentName}</div>
                              <div className="text-[10px] text-slate-500 font-bold">
                                {ticket.bookTitle} • {ticket.chapterTitle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(ticket.createdAt).toLocaleDateString(dateLocale)}
                            </span>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-black ${
                                isOpen
                                  ? 'bg-rose-100 text-rose-800 animate-pulse'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {isOpen ? tx('🔴 في انتظار إجابتك', '🔴 Awaiting Your Reply', '🔴 En attente', '🔴 Antwort ausstehend', '🔴 In attesa') : tx('🟢 تم الرد والمساعدة', '🟢 Answered & Resolved', '🟢 Répondu', '🟢 Beantwortet', '🟢 Risolto')}
                            </span>
                          </div>
                        </div>

                        {/* Anchored Textbook Snippet Block */}
                        {ticket.selectedSnippet && (
                          <div className="p-3.5 bg-amber-50/60 border-s-4 border-amber-500 rounded-xl text-xs space-y-1">
                            <span className="text-[10px] font-black text-amber-800 block">
                              {tx('📖 سياق الفقرة الأصلية التي سأل عنها الطالب من المذكرة:', '📖 Original textbook passage context:', '📖 Passage du manuel concerné :', '📖 Originaltext-Kontext aus dem Kurs:', '📖 Contesto del brano originale:')}
                            </span>
                            <div className="text-slate-800 italic leading-relaxed">
                              <MathRenderer text={ticket.selectedSnippet} />
                            </div>
                          </div>
                        )}

                        {/* Student Question */}
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-slate-500 block">{tx('سؤال الطالب:', 'Student Question:', 'Question de l’élève :', 'Schülerfrage:', 'Domanda dello studente:')}</span>
                          <p className="text-sm font-black text-slate-900 leading-relaxed">
                            <MathRenderer text={ticket.questionText} />
                          </p>
                        </div>

                        {/* Answered View vs Reply Form */}
                        {ticket.status === 'answered' ? (
                          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1.5 text-xs">
                            <div className="flex items-center justify-between text-emerald-900 font-black">
                              <span>{tx(`✅ إجابة المعلم المعتمد (${ticket.answeredAt ? 'تم الرد' : 'المعلم'}):`, `✅ Verified Instructor Reply (${ticket.answeredAt ? 'Answered' : 'Instructor'}):`, '✅ Réponse de l’enseignant :', '✅ Bestätigte Lehrerantwort:', '✅ Risposta verificata del docente:')}</span>
                              {ticket.teacherAudioUrl && (
                                <span className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 text-[10px] flex items-center gap-1 font-bold">
                                  <Mic className="w-3 h-3" />
                                  <span>{tx('ملاحظة صوتية مرفقة', 'Audio note attached', 'Note vocale jointe', 'Sprachnotiz angehängt', 'Nota audio allegata')}</span>
                                </span>
                              )}
                            </div>
                            <div className="text-slate-800 leading-relaxed font-medium">
                              <MathRenderer text={ticket.teacherAnswer || ''} />
                            </div>
                          </div>
                        ) : (
                          <div className="pt-2 border-t border-gray-100 space-y-3">
                            <div className="space-y-1">
                              <label className="block text-xs font-bold text-slate-700">
                                {tx('صياغة الإجابة النموذجية (تدعم الرموز والمعادلات الرياضية KaTeX):', 'Compose Model Answer (supports KaTeX math formulas):', 'Rédiger la réponse modèle (KaTeX supporté) :', 'Musterantwort verfassen (KaTeX unterstützt):', 'Scrivi la risposta modello (supporta KaTeX):')}
                              </label>
                              <textarea
                                value={replyTextMap[ticket.id] || ''}
                                onChange={(e) => setReplyTextMap(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                                placeholder={cp.replyPlaceholder}
                                rows={3}
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:bg-white focus:border-indigo-500 outline-none transition"
                              />
                            </div>

                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                              <input
                                type="text"
                                value={replyAudioMap[ticket.id] || ''}
                                onChange={(e) => setReplyAudioMap(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                                placeholder={tx('رابط تسجيل صوتي اختياري (mp3 / audio url)...', 'Optional audio note URL (mp3 / audio url)...', 'URL audio optionnelle...', 'Optionale Audio-URL...', 'URL audio opzionale...')}
                                className="w-full sm:w-80 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] focus:bg-white outline-none"
                              />

                              <button
                                onClick={() => handleSendTicketReply(ticket.id)}
                                disabled={isSubmittingReply[ticket.id]}
                                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
                              >
                                {isSubmittingReply[ticket.id] ? (
                                  <>
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    <span>{tx('جاري الإرسال...', 'Sending...', 'Envoi...', 'Wird gesendet...', 'Invio...')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3.5 h-3.5" />
                                    <span>{cp.sendReply} 🚀</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🛡️ TAB 2: COURSE APPROVALS & MODERATION QUEUE */}
      {/* ========================================================================= */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {cp.approvalsTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  {isAdmin 
                    ? tx('راجع المذكرات المرفوعة حديثاً من المعلمين، وافق عليها بنقرة واحدة، أو ارفضها مع تقديم ملاحظات.', 'Review newly uploaded courses, approve in one click, or reject with feedback.', 'Examinez les cours soumis, approuvez ou refusez avec notes.', 'Kurse prüfen, mit einem Klick genehmigen oder mit Feedback ablehnen.', 'Esamina i corsi caricati, approva o rifiuta con note.')
                    : tx('لا تظهر المذكرة للطلاب في المتجر إلا بعد اعتمادها ومراجعتها من إدارة المنصة لضمان الجودة.', 'Courses appear in the store only after platform quality review and approval.', 'Les cours apparaissent après validation de la plateforme.', 'Kurse erscheinen nach Qualitätsprüfung im Store.', 'I corsi appaiono nello store dopo l’approvazione.')}
                </p>
              </div>

              {/* FILTER BUTTONS */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setApprovalFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition ${approvalFilter === 'all' ? 'bg-white shadow-2xs text-slate-900 font-black' : 'text-slate-500'}`}
                >
                  {cp.filterAll} ({visibleBooks.length})
                </button>
                <button
                  onClick={() => setApprovalFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg transition ${approvalFilter === 'pending' ? 'bg-white shadow-2xs text-amber-700 font-black' : 'text-slate-500'}`}
                >
                  {cp.statusPending} ({visibleBooks.filter(b => b.approval_status === 'pending_approval').length})
                </button>
                <button
                  onClick={() => setApprovalFilter('approved')}
                  className={`px-3 py-1.5 rounded-lg transition ${approvalFilter === 'approved' ? 'bg-white shadow-2xs text-emerald-700 font-black' : 'text-slate-500'}`}
                >
                  {cp.statusApproved}
                </button>
                <button
                  onClick={() => setApprovalFilter('rejected')}
                  className={`px-3 py-1.5 rounded-lg transition ${approvalFilter === 'rejected' ? 'bg-white shadow-2xs text-rose-700 font-black' : 'text-slate-500'}`}
                >
                  {tx('المرفوضة', 'Rejected', 'Refusés', 'Abgelehnt', 'Rifiutati')}
                </button>
                <button
                  onClick={() => setApprovalFilter('edit_requested')}
                  className={`px-3 py-1.5 rounded-lg transition ${approvalFilter === 'edit_requested' ? 'bg-white shadow-2xs text-indigo-700 font-black' : 'text-slate-500'}`}
                >
                  {tx('طلبات التعديل', 'Edit Requests', 'Modifs demandées', 'Änderungswünsche', 'Richieste modifica')}
                </button>
              </div>
            </div>

            {/* BOOKS APPROVAL GRID */}
            {filteredApprovalBooks.length === 0 ? (
              <div className="p-12 text-center text-slate-400 bg-slate-50 rounded-2xl space-y-2">
                <CheckCircle className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-sm text-slate-600">{tx('لا توجد مذكرات أو طلبات مطابقة لهذا الفلتر حالياً.', 'No courses or requests match this filter.', 'Aucun cours correspondant à ce filtre.', 'Keine Kurse für diesen Filter gefunden.', 'Nessun corso corrispondente a questo filtro.')}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredApprovalBooks.map((book) => {
                  const status = book.approval_status || (book.is_published ? 'approved' : 'draft');
                  return (
                    <div key={book.id} className="p-5 border border-slate-200 rounded-2xl bg-white shadow-2xs space-y-4 flex flex-col justify-between">
                      <div className="flex items-start gap-3.5">
                        <img
                          src={book.thumbnail_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=150'}
                          alt={book.title}
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
                              {localizeTaxonomyValue(book.subcategory || '', t) || tx('مقرر دراسي', 'Course', 'Cours', 'Kurs', 'Corso')}
                            </span>
                            
                            {/* STATUS BADGE */}
                            {status === 'approved' && (
                              <span className="text-[11px] font-black px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1">
                                <Check className="w-3 h-3" /> {cp.statusApproved}
                              </span>
                            )}
                            {status === 'pending_approval' && (
                              <span className="text-[11px] font-black px-2.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full flex items-center gap-1 animate-pulse">
                                <Clock className="w-3 h-3" /> {tx('قيد مراجعة الأدمن', 'Pending Admin Review', 'En attente admin', 'Admin-Prüfung', 'In revisione admin')}
                              </span>
                            )}
                            {status === 'rejected' && (
                              <span className="text-[11px] font-black px-2.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-full flex items-center gap-1">
                                <XCircle className="w-3 h-3" /> {tx('مرفوض', 'Rejected', 'Refusé', 'Abgelehnt', 'Rifiutato')}
                              </span>
                            )}
                            {status === 'edit_requested' && (
                              <span className="text-[11px] font-black px-2.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full flex items-center gap-1">
                                <Edit className="w-3 h-3" /> {tx('طلب تعديل محتوى', 'Edit Requested', 'Modif demandée', 'Änderung angefragt', 'Modifica richiesta')}
                              </span>
                            )}
                            {status === 'draft' && (
                              <span className="text-[11px] font-black px-2.5 py-0.5 bg-gray-100 text-gray-700 rounded-full">
                                {tx('مسودة (Draft)', 'Draft', 'Brouillon', 'Entwurf', 'Bozza')}
                              </span>
                            )}
                          </div>

                          <h4 className="font-black text-sm text-slate-900 line-clamp-1">{book.title}</h4>
                          <p className="text-xs text-slate-500 font-medium">
                            {cp.teacherBadge} {book.author_name || cp.defaultTeacher} • {book.chapters?.length || 0} {tx('فصول', 'chapters', 'chapitres', 'Kapitel', 'capitoli')} • {book.price || 150} {cp.currency}
                          </p>
                        </div>
                      </div>

                      {/* REJECTION REASON DISPLAY */}
                      {status === 'rejected' && book.admin_rejection_reason && (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-1">
                          <strong className="block font-black">سبب الرفض وملاحظات الإدارة:</strong>
                          <p>{book.admin_rejection_reason}</p>
                        </div>
                      )}

                      {/* EDIT REQUEST NOTES DISPLAY */}
                      {status === 'edit_requested' && book.edit_request_notes && (
                        <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 space-y-1">
                          <strong className="block font-black">ملاحظات التعديل المطلوبة من المعلم:</strong>
                          <p>{book.edit_request_notes}</p>
                        </div>
                      )}

                      {/* ACTIONS ROW */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        {onLaunchBook && (
                          <button
                            type="button"
                            onClick={() => onLaunchBook(book.id)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة المحتوى</span>
                          </button>
                        )}

                        {/* ADMIN APPROVAL ACTIONS */}
                        {isAdmin && (
                          <div className="flex items-center gap-2 mr-auto">
                            {status !== 'approved' && (
                              <button
                                onClick={() => handleApproveBook(book.id)}
                                disabled={isProcessingApproval}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>اعتماد ونشر للطلاب</span>
                              </button>
                            )}

                            {status !== 'rejected' && (
                              <button
                                onClick={() => {
                                  setRejectionModalBookId(book.id);
                                  setRejectionReason('');
                                }}
                                disabled={isProcessingApproval}
                                className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رفض</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* INSTRUCTOR ACTIONS */}
                        {!isAdmin && (
                          <div className="flex items-center gap-2 mr-auto">
                            {(status === 'draft' || status === 'rejected') && (
                              <button
                                onClick={() => handleSubmitForApproval(book.id)}
                                disabled={isProcessingApproval}
                                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition flex items-center gap-1 shadow-sm cursor-pointer disabled:opacity-50"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>إرسال للأدمن للاعتماد</span>
                              </button>
                            )}

                            {status === 'approved' && (
                              <button
                                onClick={() => {
                                  setEditRequestModalBookId(book.id);
                                  setEditRequestNotes('');
                                }}
                                disabled={isProcessingApproval}
                                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-black transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Edit className="w-3.5 h-3.5" />
                                <span>طلب تعديل المحتوى</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectionModalBookId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in" dir={dir}>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="font-black text-slate-900 text-base">{tx('رفض المقرر وإرسال ملاحظات للمعلم', 'Reject Course & Send Feedback', 'Refuser le cours', 'Kurs ablehnen & Feedback senden', 'Rifiuta corso e invia note')}</h3>
            <p className="text-xs text-slate-500">{tx('اكتب سبب الرفض بوضوح ليقوم المعلم بتصحيحه وإعادة الإرسال:', 'Clearly explain the rejection reason so the instructor can revise:', 'Indiquez clairement la raison du refus :', 'Grund für die Ablehnung angeben:', 'Specifica chiaramente il motivo del rifiuto:')}</p>
            <form onSubmit={handleRejectBook} className="space-y-4">
              <textarea
                required
                rows={4}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={tx('مثال: يرجى إضافة نموذج الإجابة للكويز، وتنسيق صور الفصل الثاني...', 'Example: Please add quiz answer keys and format Chapter 2 images...', 'Ex: Veuillez ajouter les corrigés...', 'Beispiel: Bitte Musterlösungen ergänzen...', 'Esempio: Aggiungi le soluzioni del quiz...')}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectionModalBookId(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                >
                  {tx('إلغاء', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla')}
                </button>
                <button
                  type="submit"
                  disabled={isProcessingApproval}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-md"
                >
                  {tx('تأكيد الرفض', 'Confirm Rejection', 'Confirmer le refus', 'Ablehnung bestätigen', 'Conferma rifiuto')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REQUEST EDIT MODAL */}
      {editRequestModalBookId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in" dir={dir}>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="font-black text-slate-900 text-base">{tx('طلب تعديل على مقرر منشور', 'Request Edit on Published Course', 'Demande de modification', 'Änderungsanfrage', 'Richiesta modifica corso')}</h3>
            <p className="text-xs text-slate-500">{tx('وضح للأدمن ما التعديلات التي تود إجراؤها على النسخة المنشورة:', 'Describe the changes you want to make to the published version:', 'Décrivez les modifications souhaitées :', 'Beschreiben Sie die gewünschten Änderungen:', 'Descrivi le modifiche desiderate:')}</p>
            <form onSubmit={handleRequestEdit} className="space-y-4">
              <textarea
                required
                rows={4}
                value={editRequestNotes}
                onChange={(e) => setEditRequestNotes(e.target.value)}
                placeholder={tx('مثال: إضافة فصل جديد لشرح بنك أسئلة الوزارة وتحديث أسعار المذكرة...', 'Example: Add a new chapter for question bank and update pricing...', 'Ex: Ajouter un nouveau chapitre...', 'Beispiel: Neues Kapitel hinzufügen...', 'Esempio: Aggiungi un nuovo capitolo...')}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditRequestModalBookId(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                >
                  {tx('إلغاء', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla')}
                </button>
                <button
                  type="submit"
                  disabled={isProcessingApproval}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black shadow-md"
                >
                  {tx('إرسال الطلب', 'Submit Request', 'Envoyer la demande', 'Anfrage senden', 'Invia richiesta')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🖨️ TAB 3: SCALABLE CUSTOM EXAM STUDIO */}
      {/* ========================================================================= */}
      {activeTab === 'exams' && (
        <div className="space-y-6">
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-5 print:hidden">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">{cp.examsStudioTitle}</h3>
                <p className="text-xs text-slate-500">{cp.examsStudioSub}</p>
              </div>
              {generatedExam && (
                <button
                  onClick={handlePrint}
                  className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl flex items-center gap-2 shadow-md transition active:scale-95 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{cp.printExamBtn}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{cp.targetBookLabel}</label>
                <select
                  value={selectedBookId}
                  onChange={(e) => setSelectedBookId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                >
                  {visibleBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('اسم المعلم / المحاضر:', 'Instructor / Lecturer Name:', 'Nom de l’enseignant :', 'Name des Lehrers:', 'Nome del docente:')}</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('اسم السنتر / المؤسسة:', 'Center / Academy Name:', 'Nom du centre :', 'Name des Instituts:', 'Nome del centro:')}</label>
                <input
                  type="text"
                  value={centerName}
                  onChange={(e) => setCenterName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                />
              </div>
            </div>

            {/* CHAPTER CHECKBOXES */}
            {currentTargetBook?.chapters && currentTargetBook.chapters.length > 0 && (
              <div className="space-y-2 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 pb-1">
                  <span>{tx('اختر الفصول المستهدفة في الامتحان:', 'Select target chapters for the exam:', 'Sélectionner les chapitres :', 'Kapitel für die Prüfung wählen:', 'Seleziona i capitoli per l’esame:')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedChapterIds.length === currentTargetBook.chapters.length) {
                        setSelectedChapterIds([]);
                      } else {
                        setSelectedChapterIds(currentTargetBook.chapters.map((c: any) => c.id));
                      }
                    }}
                    className="text-indigo-600 hover:underline text-[11px]"
                  >
                    {selectedChapterIds.length === currentTargetBook.chapters.length ? tx('إلغاء تحديد الكل', 'Deselect All', 'Tout désélectionner', 'Alle abwählen', 'Deseleziona tutto') : tx('تحديد جميع الفصول', 'Select All Chapters', 'Tout sélectionner', 'Alle Kapitel wählen', 'Seleziona tutti i capitoli')}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {currentTargetBook.chapters.map((ch: any) => {
                    const isChecked = selectedChapterIds.includes(ch.id);
                    return (
                      <label 
                        key={ch.id} 
                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          isChecked ? 'bg-white border-indigo-400 text-indigo-950 shadow-2xs' : 'bg-slate-100/60 border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            if (isChecked) {
                              setSelectedChapterIds(selectedChapterIds.filter(id => id !== ch.id));
                            } else {
                              setSelectedChapterIds([...selectedChapterIds, ch.id]);
                            }
                          }}
                          className="w-3.5 h-3.5 rounded text-indigo-600"
                        />
                        <span className="truncate">{ch.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* QUESTION COUNT CONTROLS */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tx('عدد أسئلة الاختيار من متعدد (MCQ):', 'Multiple Choice Questions (MCQ):', 'Questions QCM :', 'Multiple-Choice-Fragen (MCQ):', 'Domande a scelta multipla (MCQ):')}
                </label>
                <select
                  value={mcqCount}
                  onChange={(e) => setMcqCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                >
                  {[10, 20, 30, 40, 50, 60].map(n => (
                    <option key={n} value={n}>{n} {tx('أسئلة MCQ', 'MCQ Questions', 'Questions QCM', 'MCQ-Fragen', 'Domande MCQ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tx('عدد الأسئلة المقالية:', 'Essay / Written Questions:', 'Questions rédactionnelles :', 'Textaufgaben / Essay:', 'Domande aperte:')}
                </label>
                <select
                  value={essayCount}
                  onChange={(e) => setEssayCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                >
                  <option value={0}>{tx('بدون أسئلة مقالية', 'No Essay Questions', 'Sans questions ouvertes', 'Keine offenen Fragen', 'Nessuna domanda aperta')}</option>
                  {[2, 4, 6, 8, 10].map(n => (
                    <option key={n} value={n}>{n} {tx('أسئلة مقالية', 'Essay Questions', 'Questions ouvertes', 'Offene Fragen', 'Domande aperte')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('زمن الامتحان:', 'Exam Duration:', 'Durée de l’examen :', 'Prüfungsdauer:', 'Durata dell’esame:')}</label>
                <input
                  type="text"
                  value={examDuration}
                  onChange={(e) => setExamDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleGenerateCustomExam}
                  disabled={isGeneratingExam}
                  className="w-full py-2.5 bg-gradient-to-r from-teal-600 to-indigo-600 hover:from-teal-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGeneratingExam ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{tx('جاري التوليد بالـ AI...', 'Generating with AI...', 'Génération IA...', 'KI generiert...', 'Generazione IA...')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>{tx(`توليد ${mcqCount + essayCount} سؤال الآن`, `Generate ${mcqCount + essayCount} Questions`, `Générer ${mcqCount + essayCount} questions`, `${mcqCount + essayCount} Fragen generieren`, `Genera ${mcqCount + essayCount} domande`)}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* EXAM PAPER PREVIEW */}
          {generatedExam && (
            <div className="space-y-8" id="printable-exam-container">
              <div className="bg-white border-2 border-slate-900 rounded-3xl p-8 sm:p-12 shadow-xl space-y-6 text-slate-900 print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:rounded-none">
                <div className="border-b-2 border-slate-900 pb-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <h2 className="text-xl font-black">{examTitle}</h2>
                    <p className="text-xs font-bold text-slate-700">
                      {tx('إعداد المعلم:', 'Prepared by:', 'Préparé par :', 'Erstellt von:', 'Preparato da:')} <strong>{teacherName}</strong> • {centerName} • {tx('مادة', 'Subject', 'Matière', 'Fach', 'Materia')} ({currentTargetBook?.title})
                    </p>
                    <p className="text-[11px] text-slate-500">{tx('منظومة Osera AI LMS الأكاديمية', 'Osera AI LMS Academic System', 'Système académique Osera AI LMS', 'Osera AI LMS Akademiesystem', 'Sistema Accademico Osera AI LMS')}</p>
                  </div>

                  <div className="text-end font-mono text-xs font-bold border border-slate-900 p-3 rounded-xl space-y-1">
                    <div>{tx('الزمن:', 'Duration:', 'Durée :', 'Dauer:', 'Durata:')} <strong>{examDuration}</strong></div>
                    <div>{tx('إجمالي الأسئلة:', 'Total Questions:', 'Total questions :', 'Fragen gesamt:', 'Totale domande:')} <strong>{generatedExam.mcq.length + generatedExam.essay.length}</strong></div>
                    <div className="pt-1 text-[11px] font-sans">{tx('اسم الطالب:', 'Student Name:', 'Nom de l’élève :', 'Name des Schülers:', 'Nome studente:')} .......................................</div>
                  </div>
                </div>

                {generatedExam.mcq.length > 0 && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between bg-slate-100 px-4 py-1.5 rounded-lg font-black text-xs">
                      <span>{tx(`القسم الأول: أسئلة الاختيار من متعدد (${generatedExam.mcq.length} سؤال)`, `Section 1: Multiple Choice (${generatedExam.mcq.length} Questions)`, `Section 1 : QCM (${generatedExam.mcq.length})`, `Teil 1: Multiple Choice (${generatedExam.mcq.length})`, `Sezione 1: Scelta multipla (${generatedExam.mcq.length})`)}</span>
                      <span>{tx('[ كل سؤال درجة واحدة ]', '[ 1 Point Each ]', '[ 1 pt chacun ]', '[ Je 1 Punkt ]', '[ 1 punto ciascuna ]')}</span>
                    </div>

                    <div className="space-y-4">
                      {generatedExam.mcq.map((q, idx) => (
                        <div key={idx} className="space-y-2 border-b border-gray-200 pb-3 break-inside-avoid">
                          <div className="flex items-start gap-2 font-bold text-sm leading-relaxed">
                            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span>{q.question}</span>
                          </div>

                          {q.options && q.options.length > 0 && (
                            <div className="grid grid-cols-2 gap-2 ps-8 text-xs font-medium text-slate-800">
                              {q.options.map((opt: string, optIdx: number) => (
                                <div key={optIdx} className="flex items-center gap-2">
                                  <span className="w-4 h-4 rounded-full border-2 border-slate-600 inline-block shrink-0" />
                                  <span>{opt}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedExam.essay.length > 0 && (
                  <div className="space-y-5 pt-4">
                    <div className="flex items-center justify-between bg-slate-100 px-4 py-1.5 rounded-lg font-black text-xs">
                      <span>{tx(`القسم الثاني: الأسئلة المقالية والتطبيقية (${generatedExam.essay.length} أسئلة)`, `Section 2: Essay & Applied Questions (${generatedExam.essay.length})`, `Section 2 : Questions ouvertes (${generatedExam.essay.length})`, `Teil 2: Offene Fragen (${generatedExam.essay.length})`, `Sezione 2: Domande aperte (${generatedExam.essay.length})`)}</span>
                      <span>{tx('[ 20 درجة ]', '[ 20 Points ]', '[ 20 Points ]', '[ 20 Punkte ]', '[ 20 Punti ]')}</span>
                    </div>

                    <div className="space-y-6">
                      {generatedExam.essay.map((q, idx) => (
                        <div key={idx} className="space-y-2 break-inside-avoid">
                          <div className="flex items-start gap-2 font-bold text-sm leading-relaxed">
                            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center shrink-0">
                              {generatedExam.mcq.length + idx + 1}
                            </span>
                            <span>{q.question}</span>
                          </div>
                          <div className="space-y-2.5 pt-2 ps-8">
                            <div className="border-b border-dashed border-slate-400 h-4" />
                            <div className="border-b border-dashed border-slate-400 h-4" />
                            <div className="border-b border-dashed border-slate-400 h-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-6 border-t-2 border-slate-900 flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>{tx('تمنياتنا لجميع الطلاب بدوام التفوق والنجاح ✦', 'Wishing all students excellence and success ✦', 'Nous souhaitons plein succès à tous les élèves ✦', 'Wir wünschen allen Schülern viel Erfolg ✦', 'Auguriamo a tutti gli studenti grande successo ✦')}</span>
                  <span>{tx('(انتهت الأسئلة)', '(End of Exam)', '(Fin de l’examen)', '(Ende der Prüfung)', '(Fine dell’esame)')}</span>
                </div>
              </div>

              {includeAnswerKey && (
                <div className="bg-white border-2 border-indigo-900 rounded-3xl p-8 sm:p-12 shadow-xl space-y-6 text-slate-900 print:break-before-page print:border-none print:shadow-none print:p-0 print:m-0 print:rounded-none">
                  <div className="border-b-2 border-indigo-900 pb-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-black text-indigo-900">{tx('نموذج الإجابة الرسمي وتوزيع الدرجات (خاص بالمعلم والكنترول)', 'Official Answer Key & Grading Rubric (Instructor Only)', 'Corrigé officiel (Enseignant uniquement)', 'Offizieller Lösungsschlüssel (Nur Lehrkräfte)', 'Chiave di risposta ufficiale (Solo docente)')}</h3>
                      <p className="text-xs font-bold text-slate-600">{cp.bookCol}: {currentTargetBook?.title}</p>
                    </div>
                    <span className="px-3 py-1 bg-indigo-100 text-indigo-900 rounded-lg text-xs font-mono font-black">
                      {tx('CONFIDENTIAL / سري', 'CONFIDENTIAL', 'CONFIDENTIEL', 'VERTRAULICH', 'RISERVATO')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold">
                    {generatedExam.mcq.map((q, idx) => (
                      <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                        <span>{tx('سؤال', 'Q', 'Q', 'Frage', 'D')} ({idx + 1}):</span>
                        <span className="text-emerald-700 font-black">
                          {q.options ? q.options[q.correctOptionIndex || 0] : (isAr ? 'أ' : 'A')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🎟️ TAB 4: VOUCHER FACTORY, COMMISSIONS & 24H VOIDING */}
      {/* ========================================================================= */}
      {activeTab === 'vouchers' && (
        <div className="space-y-6">
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-5 print:hidden">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">{cp.vouchersTitle}</h3>
                <p className="text-xs text-slate-500">
                  {tx('عمولة المنصة:', 'Platform Fee:', 'Commission :', 'Plattformgebühr:', 'Commissione:')} <strong>{commissionRate}%</strong> ({tx('إجمالي العمولة:', 'Total Fee:', 'Total :', 'Gesamt:', 'Totale:')} <strong>{totalCommissionAmount} {cp.currency}</strong>) • {tx('مهلة استرجاع وإلغاء الكروت:', 'Cancellation window:', 'Délai d’annulation :', 'Stornofrist:', 'Finestra di annullamento:')} <strong>{tx('24 ساعة', '24h', '24h', '24 Std.', '24h')}</strong>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCSV}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{tx('تصدير Excel', 'Export Excel', 'Exporter Excel', 'Excel exportieren', 'Esporta Excel')}</span>
                </button>

                <button
                  onClick={() => setIsPrintSheetMode(!isPrintSheetMode)}
                  className={`px-4 py-2.5 rounded-xl font-black text-xs transition flex items-center gap-1.5 cursor-pointer ${
                    isPrintSheetMode 
                      ? 'bg-rose-600 text-white' 
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Printer className="w-4 h-4" />
                  <span>{isPrintSheetMode ? tx('إغلاق وضع الطباعة', 'Close Print Mode', 'Fermer impression', 'Druckansicht schließen', 'Chiudi stampa') : tx('📄 طباعة كروت السنتر (8 كروت A4)', '📄 Print Center Cards (8 / A4)', '📄 Imprimer cartes (8 / A4)', '📄 Karten drucken (8 / A4)', '📄 Stampa carte (8 / A4)')}</span>
                </button>
              </div>
            </div>

            {/* FINANCIAL SUMMARY & COMMISSION PRE-PAYMENT BANNER */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs">
              <div className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-xl">
                <span className="text-slate-500 font-bold">{tx('إجمالي قيمة الكروت:', 'Total Cards Value:', 'Valeur totale :', 'Gesamtwert:', 'Valore totale:')}</span>
                <span className="font-mono font-black text-slate-900 text-sm">{voucherCount * voucherPrice} {cp.currency}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-amber-50/70 border border-amber-100 rounded-xl text-amber-900">
                <span className="font-bold">{tx(`عمولة المنصة (${commissionRate}%):`, `Platform Fee (${commissionRate}%):`, `Commission (${commissionRate}%) :`, `Gebühr (${commissionRate}%):`, `Commissione (${commissionRate}%):`)}</span>
                <span className="font-mono font-black text-amber-700 text-sm">{totalCommissionAmount} {cp.currency}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-indigo-900">
                <span className="font-bold">{tx('رصيدك المتاح بالمحفظة:', 'Available Wallet Balance:', 'Solde disponible :', 'Verfügbares Guthaben:', 'Saldo disponibile:')}</span>
                <span className="font-mono font-black text-indigo-700 text-sm">{walletBalance} {cp.currency}</span>
              </div>
            </div>

            {/* LOW BALANCE ALERT */}
            {!isAdmin && walletBalance < totalCommissionAmount && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between flex-wrap gap-2 text-xs text-rose-900">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    {tx(`عفواً، رصيدك المتاح (${walletBalance} ج.م) لا يكفي لسداد عمولة المنصة (${totalCommissionAmount} ج.م). يلزم شحن المحفظة لإصدار الكروت.`, `Insufficient balance (${walletBalance} ${cp.currency}) for platform fee (${totalCommissionAmount} ${cp.currency}). Top up wallet to issue cards.`, `Solde insuffisant (${walletBalance}) pour la commission (${totalCommissionAmount}).`, `Guthaben (${walletBalance}) reicht nicht für Gebühr (${totalCommissionAmount}).`, `Saldo insufficiente (${walletBalance}) per la commissione (${totalCommissionAmount}).`)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRechargeModalOpen(true)}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-black text-xs transition cursor-pointer shadow-xs"
                >
                  {tx('⚡ شحن المحفظة الآن', '⚡ Top Up Wallet Now', '⚡ Recharger', '⚡ Guthaben aufladen', '⚡ Ricarica ora')}
                </button>
              </div>
            )}

            {/* VOUCHER TYPE */}
            <div className="flex items-center gap-3 p-1.5 bg-slate-100 rounded-2xl w-fit">
              <button
                type="button"
                onClick={() => setVoucherType('book_access')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  voucherType === 'book_access' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-600'
                }`}
              >
                <BookOpen className="w-4 h-4 text-teal-600" />
                <span>{tx('🎟️ كارت فتح مقرر محدد', '🎟️ Course Access Card', '🎟️ Carte d’accès cours', '🎟️ Kurs-Zugangskarte', '🎟️ Carta accesso corso')}</span>
              </button>

              <button
                type="button"
                onClick={() => setVoucherType('wallet_credit')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  voucherType === 'wallet_credit' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-600'
                }`}
              >
                <Wallet className="w-4 h-4 text-indigo-600" />
                <span>{tx('💳 كارت شحن رصيد محفظة', '💳 Wallet Recharge Card', '💳 Carte de recharge', '💳 Aufladekarte', '💳 Carta ricarica')}</span>
              </button>
            </div>

            {/* GENERATE CONTROLS */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {voucherType === 'book_access' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{tx('المقرر المخصص للكارت:', 'Target Course for Card:', 'Cours cible :', 'Zielkurs:', 'Corso di destinazione:')}</label>
                  <select
                    value={voucherBookId}
                    onChange={(e) => setVoucherBookId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                  >
                    <option value="">{tx('كارت عام (لكل المقررات)', 'Universal Card (All Courses)', 'Carte universelle', 'Universalkarte', 'Carta universale')}</option>
                    {visibleBooks.map(b => (
                      <option key={b.id} value={b.id}>{b.title}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{tx('قيمة رصيد الشحن:', 'Recharge Credit Value:', 'Valeur du crédit :', 'Guthabenwert:', 'Valore ricarica:')}</label>
                  <select
                    value={voucherPrice}
                    onChange={(e) => setVoucherPrice(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                  >
                    {[50, 100, 150, 200].map(v => (
                      <option key={v} value={v}>{v} {cp.currency}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('عدد الكروت المطلوبة:', 'Number of Cards:', 'Nombre de cartes :', 'Anzahl Karten:', 'Numero di carte:')}</label>
                <select
                  value={voucherCount}
                  onChange={(e) => setVoucherCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                >
                  <option value={8}>8 {tx('كروت (صفحة A4)', 'cards (1 A4 sheet)', 'cartes (1 page A4)', 'Karten (1 A4)', 'carte (1 A4)')}</option>
                  <option value={16}>16 {tx('كارت (صفحتين A4)', 'cards (2 A4 sheets)', 'cartes (2 pages A4)', 'Karten (2 A4)', 'carte (2 A4)')}</option>
                  <option value={24}>24 {tx('كارت (3 صفحات A4)', 'cards (3 A4 sheets)', 'cartes (3 pages A4)', 'Karten (3 A4)', 'carte (3 A4)')}</option>
                  <option value={50}>50 {tx('كارت (عمولة 15%)', 'cards (15% fee)', 'cartes (15% comm.)', 'Karten (15% Gebühr)', 'carte (15% comm.)')}</option>
                  <option value={100}>100 {tx('كارت (عمولة 15%)', 'cards (15% fee)', 'cartes (15% comm.)', 'Karten (15% Gebühr)', 'carte (15% comm.)')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('السعر المطبوع على الكارت:', 'Printed Card Price:', 'Prix imprimé :', 'Aufgedruckter Preis:', 'Prezzo stampato:')}</label>
                <input
                  type="number"
                  value={voucherPrice}
                  onChange={(e) => setVoucherPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleGenerateVouchers}
                  disabled={isGeneratingVouchers || (!isAdmin && walletBalance < totalCommissionAmount)}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGeneratingVouchers ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{tx('جاري الخصم والإصدار...', 'Issuing cards...', 'Émission...', 'Wird erstellt...', 'Emissione...')}</span>
                    </>
                  ) : (
                    <>
                      <Ticket className="w-4 h-4" />
                      <span>{tx(`إصدار الكروت وسداد العمولة (${totalCommissionAmount} ج.م)`, `Issue Cards & Pay Fee (${totalCommissionAmount} ${cp.currency})`, `Émettre (${totalCommissionAmount} ${cp.currency})`, `Ausgeben (${totalCommissionAmount} ${cp.currency})`, `Emetti (${totalCommissionAmount} ${cp.currency})`)}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* VOUCHERS LIST WITH 24H VOID BUTTON */}
          {!isPrintSheetMode && (
            <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-black text-slate-900 text-sm">
                    {tx(`سجل الكروت الصادرة (${filteredVouchers.length} كارت):`, `Issued Cards Log (${filteredVouchers.length}):`, `Journal des cartes (${filteredVouchers.length}) :`, `Kartenprotokoll (${filteredVouchers.length}):`, `Registro carte (${filteredVouchers.length}):`)}
                  </span>
                  
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setVoucherFilter('all')}
                      className={`px-2.5 py-1 rounded-lg ${voucherFilter === 'all' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'}`}
                    >
                      {cp.filterAll} ({generatedVouchers.length})
                    </button>
                    <button
                      onClick={() => setVoucherFilter('active')}
                      className={`px-2.5 py-1 rounded-lg ${voucherFilter === 'active' ? 'bg-white shadow-2xs text-emerald-700' : 'text-slate-500'}`}
                    >
                      {tx('النشطة', 'Active', 'Actives', 'Aktiv', 'Attive')} ({activeVouchersCount})
                    </button>
                    <button
                      onClick={() => setVoucherFilter('used')}
                      className={`px-2.5 py-1 rounded-lg ${voucherFilter === 'used' ? 'bg-white shadow-2xs text-rose-700' : 'text-slate-500'}`}
                    >
                      {tx('المستخدمة', 'Used', 'Utilisées', 'Genutzt', 'Usate')} ({usedVouchersCount})
                    </button>
                    <button
                      onClick={() => setVoucherFilter('cancelled')}
                      className={`px-2.5 py-1 rounded-lg ${voucherFilter === 'cancelled' ? 'bg-white shadow-2xs text-gray-700' : 'text-slate-500'}`}
                    >
                      {tx('الملغية والمستردة', 'Cancelled & Refunded', 'Annulées et remboursées', 'Storniert & Erstattet', 'Annullate e rimborsate')}
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleCopyVouchers}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl transition active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  {copiedAll ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedAll ? tx('تم نسخ جميع الأكواد ✓', 'All Codes Copied ✓', 'Codes copiés ✓', 'Codes kopiert ✓', 'Codici copiati ✓') : tx('نسخ الأكواد المعروضة', 'Copy Displayed Codes', 'Copier les codes', 'Codes kopieren', 'Copia codici')}</span>
                </button>
              </div>

              {filteredVouchers.length === 0 ? (
                <div className="p-8 text-center text-slate-400">{tx('لا توجد كروت شحن مطابقة لهذا الفلتر.', 'No voucher cards match this filter.', 'Aucune carte correspondante.', 'Keine passenden Karten.', 'Nessuna carta corrispondente.')}</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredVouchers.map((v, idx) => {
                    const code = typeof v === 'string' ? v : v.code;
                    const isUsed = typeof v === 'object' && v.is_used;
                    const isCancelled = typeof v === 'object' && v.is_cancelled;
                    return (
                      <div 
                        key={idx} 
                        className={`p-3.5 rounded-2xl border transition flex items-center justify-between gap-2 ${
                          isCancelled 
                            ? 'bg-gray-100 border-gray-200 opacity-60' 
                            : (isUsed 
                              ? 'bg-rose-50/50 border-rose-200 text-rose-900' 
                              : 'bg-white border-slate-200 text-slate-900 hover:border-teal-400 shadow-2xs')
                        }`}
                      >
                        <div>
                          <span className={`font-mono font-black text-sm block ${isCancelled ? 'line-through text-gray-500' : ''}`}>{code}</span>
                          <span className="text-[10px] text-slate-500 font-sans">
                            {isCancelled
                              ? tx('ملغي ومسترد للمحفظة', 'Cancelled & refunded', 'Annulée et remboursée', 'Storniert & erstattet', 'Annullata e rimborsata')
                              : (isUsed
                                ? `${tx('مستخدم بواسطة:', 'Used by:', 'Utilisée par :', 'Genutzt von:', 'Usata da:')} ${v.used_by || tx('طالب', 'Student', 'Élève', 'Schüler', 'Studente')}`
                                : `${tx('نشط • عمولة:', 'Active • Fee:', 'Active • Comm. :', 'Aktiv • Gebühr:', 'Attiva • Comm.:')} ${v.commission_amount || 15} ${cp.currency}`)}
                          </span>
                        </div>

                        {!isUsed && !isCancelled && (
                          <button
                            onClick={() => handleCancelVoucher(code)}
                            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-[10px] font-black transition flex items-center gap-1 cursor-pointer shrink-0"
                            title={tx('إلغاء الكارت واسترداد العمولة لمحفظتك خلال 24 ساعة', 'Cancel card and refund fee within 24h', 'Annuler et rembourser sous 24h', 'Innerhalb von 24 Std. stornieren', 'Annulla e rimborsa entro 24h')}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{tx('إلغاء واسترجاع', 'Cancel & Refund', 'Annuler', 'Stornieren', 'Annulla')}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 💰 TAB 5: WALLET, RECHARGE & WITHDRAWAL PAYOUTS */}
      {/* ========================================================================= */}
      {activeTab === 'wallet' && (
        <div className="space-y-6">
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black text-2xl border border-emerald-200 shadow-xs">
                  💰
                </div>
                <div>
                  <h3 className="font-black text-lg text-slate-900">{cp.walletTitle}</h3>
                  <p className="text-xs text-slate-500">{tx('شحن فوري بالبوابات الإلكترونية، سحب الأرباح، ومتابعة العمولات', 'Instant wallet top-up, profit withdrawals, and fee tracking', 'Rechargement instantané, retraits et suivi des commissions', 'Sofort-Aufladung, Auszahlungen und Gebührenverfolgung', 'Ricarica istantanea, prelievi e monitoraggio commissioni')}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-end">
                  <div className="text-xs text-slate-400 font-bold">{tx('الرصيد المتاح حالياً', 'Available Balance', 'Solde disponible', 'Verfügbares Guthaben', 'Saldo disponibile')}</div>
                  <div className="text-3xl font-black text-emerald-600 font-mono">{walletBalance} <span className="text-sm font-sans">{cp.currency}</span></div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsRechargeModalOpen(true)}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>{tx('شحن رصيد 💳', 'Top Up 💳', 'Recharger 💳', 'Aufladen 💳', 'Ricarica 💳')}</span>
                  </button>

                  <button
                    onClick={() => setIsWithdrawModalOpen(true)}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>{tx('سحب الأرباح 🚀', 'Withdraw 🚀', 'Retirer 🚀', 'Auszahlen 🚀', 'Preleva 🚀')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 🛡️ EL MAESTRO AXIS 3: 85% INSTRUCTOR REVENUE LEDGER */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-emerald-50/50 border border-emerald-200/80 rounded-2xl text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] text-emerald-800 font-bold block">{tx('إجمالي مبيعات مقرراتك', 'Total Course Sales', 'Ventes totales', 'Gesamtumsatz', 'Vendite totali')}</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {instructorWallet?.totalEarnings || Math.round(walletBalance * 1.18)} <span className="text-[10px] font-sans">{cp.currency}</span>
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-emerald-800 font-bold block">{tx('عمولة المنصة الثابتة (15%)', 'Fixed Platform Fee (15%)', 'Commission plateforme (15%)', 'Plattformgebühr (15%)', 'Commissione piattaforma (15%)')}</span>
                <span className="text-xl font-black text-slate-500 font-mono">
                  {instructorWallet?.totalEarnings ? Math.round(instructorWallet.totalEarnings * (instructorWallet.platformFeePercent / 100)) : Math.round(walletBalance * 0.15)} <span className="text-[10px] font-sans">{cp.currency}</span>
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-emerald-800 font-bold block">{tx('صافي أرباحك الصافية (85%)', 'Your Net Earnings (85%)', 'Revenus nets (85%)', 'Nettoeinnahmen (85%)', 'Guadagni netti (85%)')}</span>
                <span className="text-xl font-black text-emerald-700 font-mono">
                  {instructorWallet?.availableBalance || walletBalance} <span className="text-[10px] font-sans">{cp.currency} {tx('مؤكدة', 'confirmed', 'confirmés', 'bestätigt', 'confermati')}</span>
                </span>
              </div>
            </div>

            {/* 🛡️ ADMIN ONLY: WITHDRAWAL REQUESTS APPROVAL TABLE */}
            {isAdmin && (
              <div className="space-y-4 pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-600" />
                    <h4 className="font-black text-sm text-slate-900">{tx('مركز مراجعة واعتماد طلبات السحب للمدرسين', 'Instructor Withdrawal Requests Center', 'Centre des demandes de retrait', 'Auszahlungsanträge der Lehrkräfte', 'Centro richieste di prelievo')}</h4>
                  </div>
                  <button
                    onClick={loadWithdrawals}
                    disabled={isLoadingWithdrawals}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingWithdrawals ? 'animate-spin text-indigo-600' : ''}`} />
                    <span>{tx('تحديث الطلبات', 'Refresh Requests', 'Actualiser', 'Aktualisieren', 'Aggiorna')}</span>
                  </button>
                </div>

                {withdrawalsList.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl text-xs">
                    {tx('لا توجد طلبات سحب معلقة أو مسجلة حالياً.', 'No pending or recorded withdrawal requests.', 'Aucune demande de retrait.', 'Keine Auszahlungsanträge.', 'Nessuna richiesta di prelievo.')}
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {/* 📱 MOBILE STACKED CARDS VIEW */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {withdrawalsList.map((w: any) => {
                        const isPending = w.status === 'pending' || w.status === 'processing';
                        const isApproved = w.status === 'completed' || w.status === 'approved';
                        const isRejected = w.status === 'rejected';

                        return (
                          <div key={w.id} className="p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs text-slate-900">
                                {w.profiles?.full_name || w.user_name || w.user_email || cp.defaultTeacher}
                              </span>
                              <span className="font-mono font-black text-emerald-600 text-sm">
                                {w.amount} {cp.currency}
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-600 flex items-center justify-between">
                              <span>{w.payout_method === 'vodafone_cash' ? tx('📱 فودافون كاش', '📱 Vodafone Cash', '📱 Vodafone Cash', '📱 Vodafone Cash', '📱 Vodafone Cash') : (w.payout_method === 'instapay' ? '⚡ InstaPay' : tx('🏛️ تحويل بنكي', '🏛️ Bank Transfer', '🏛️ Virement', '🏛️ Banküberweisung', '🏛️ Bonifico'))}</span>
                              <span className="font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200">{w.payout_details}</span>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isApproved ? 'bg-emerald-100 text-emerald-800' : (isRejected ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800')
                              }`}>
                                {isApproved ? tx('✓ تم التحويل', '✓ Transferred', '✓ Transféré', '✓ Überwiesen', '✓ Trasferito') : (isRejected ? tx('✕ مرفوض', '✕ Rejected', '✕ Refusé', '✕ Abgelehnt', '✕ Rifiutato') : cp.statusPending)}
                              </span>

                              {isPending && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleApproveWithdrawal(w.id)}
                                    className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold"
                                  >
                                    {tx('اعتماد ✓', 'Approve ✓', 'Approuver ✓', 'Genehmigen ✓', 'Approva ✓')}
                                  </button>
                                  <button
                                    onClick={() => handleRejectWithdrawal(w.id)}
                                    className="px-2 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold"
                                  >
                                    {tx('رفض', 'Reject', 'Refuser', 'Ablehnen', 'Rifiuta')}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* 💻 DESKTOP TABLE VIEW */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-black border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">{tx('المعلم / الحساب', 'Instructor / Account', 'Enseignant / Compte', 'Lehrkraft / Konto', 'Docente / Account')}</th>
                            <th className="py-3 px-4">{tx('المبلغ', 'Amount', 'Montant', 'Betrag', 'Importo')}</th>
                            <th className="py-3 px-4">{tx('طريقة الاستلام', 'Method', 'Méthode', 'Methode', 'Metodo')}</th>
                            <th className="py-3 px-4">{tx('بيانات التحويل', 'Transfer Details', 'Détails', 'Überweisungsdaten', 'Dettagli')}</th>
                            <th className="py-3 px-4">{cp.dateCol}</th>
                            <th className="py-3 px-4">{tx('الحالة', 'Status', 'Statut', 'Status', 'Stato')}</th>
                            <th className="py-3 px-4 text-center">{tx('الإجراءات', 'Actions', 'Actions', 'Aktionen', 'Azioni')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {withdrawalsList.map((w: any) => {
                            const isPending = w.status === 'pending' || w.status === 'processing';
                            const isApproved = w.status === 'completed' || w.status === 'approved';
                            const isRejected = w.status === 'rejected';

                            return (
                              <tr key={w.id} className="hover:bg-slate-50/50">
                                <td className="py-3 px-4 font-bold text-slate-900">
                                  {w.profiles?.full_name || w.user_name || w.user_email || w.profiles?.email || w.user_id?.substring(0, 8)}
                                </td>
                                <td className="py-3 px-4 font-black font-mono text-emerald-600 text-sm">
                                  {w.amount} {cp.currency}
                                </td>
                                <td className="py-3 px-4 text-slate-700 font-bold">
                                  {w.payout_method === 'vodafone_cash' ? tx('📱 فودافون كاش / محفظة', '📱 Vodafone Cash / Wallet', '📱 Vodafone Cash', '📱 Vodafone Cash', '📱 Vodafone Cash') : (w.payout_method === 'instapay' ? '⚡ InstaPay' : tx('🏛️ تحويل بنكي', '🏛️ Bank Transfer', '🏛️ Virement', '🏛️ Banküberweisung', '🏛️ Bonifico'))}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-800 font-bold select-all bg-slate-50 rounded-lg px-2">
                                  {w.payout_details}
                                </td>
                                <td className="py-3 px-4 text-slate-500 text-[11px]">
                                  {w.created_at ? new Date(w.created_at).toLocaleDateString(dateLocale) : tx('الآن', 'Now', 'Maintenant', 'Jetzt', 'Ora')}
                                </td>
                                <td className="py-3 px-4">
                                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 ${
                                    isApproved 
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                      : (isRejected ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse')
                                  }`}>
                                    {isApproved ? tx('✓ تم الاعتماد والتحويل', '✓ Approved & Transferred', '✓ Approuvé', '✓ Überwiesen', '✓ Approvato') : (isRejected ? tx('✕ تم الرفض', '✕ Rejected', '✕ Refusé', '✕ Abgelehnt', '✕ Rifiutato') : cp.statusPending)}
                                  </span>
                                  {w.reference_number && (
                                    <div className="text-[10px] text-emerald-700 font-mono mt-1 font-bold">{tx('مرجع:', 'Ref:', 'Réf :', 'Ref:', 'Rif:')} {w.reference_number}</div>
                                  )}
                                  {w.admin_notes && (
                                    <div className="text-[10px] text-slate-500 mt-0.5">{w.admin_notes}</div>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  {isPending ? (
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={() => handleApproveWithdrawal(w.id)}
                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow-xs transition cursor-pointer flex items-center gap-1"
                                        title={tx('اعتماد وتأكيد التحويل', 'Approve & Confirm Transfer', 'Approuver', 'Genehmigen', 'Approva')}
                                      >
                                        <span>{tx('اعتماد ✓', 'Approve ✓', 'Approuver ✓', 'Genehmigen ✓', 'Approva ✓')}</span>
                                      </button>
                                      <button
                                        onClick={() => handleRejectWithdrawal(w.id)}
                                        className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-black transition cursor-pointer"
                                        title={tx('رفض وإرجاع الرصيد للمحفظة', 'Reject & Refund Balance', 'Refuser', 'Ablehnen', 'Rifiuta')}
                                      >
                                        <span>{tx('رفض ✕', 'Reject ✕', 'Refuser ✕', 'Ablehnen ✕', 'Rifiuta ✕')}</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">
                                      {isApproved ? tx('معتمد ومحوّل ✓', 'Approved ✓', 'Approuvé ✓', 'Genehmigt ✓', 'Approvato ✓') : tx('مرفوض ✕', 'Rejected ✕', 'Refusé ✕', 'Abgelehnt ✕', 'Rifiutato ✕')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 🌟 ADMIN MANUAL CREDIT / DEBIT ADJUSTMENT FORM */}
                <div className="p-5 bg-gradient-to-r from-slate-900 to-indigo-950 rounded-2xl text-white space-y-4 shadow-sm">
                  <div className="flex items-center gap-2 pb-2 border-b border-white/10">
                    <DollarSign className="w-5 h-5 text-indigo-400" />
                    <div>
                      <h4 className="font-black text-sm text-white">{tx('تسوية وتعديل رصيد محفظة مستخدم يدوياً', 'Manual User Wallet Adjustment', 'Ajustement manuel du solde', 'Manuelle Guthaben-Anpassung', 'Regolazione manuale saldo')}</h4>
                      <p className="text-[11px] text-slate-300">{tx('يمكنك كمسؤول المنصة إضافة مكافأة أو خصم رصيد لأي بريد إلكتروني مسجل مع تسجيل السبب فورياً.', 'As admin, credit or debit any registered user email with an instant audit reason.', 'Créditez ou débitez tout compte enregistré.', 'Guthaben für registrierte E-Mails anpassen.', 'Accredita o addebita qualsiasi account registrato.')}</p>
                    </div>
                  </div>

                  <form onSubmit={handleAdjustCreditSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">{tx('البريد الإلكتروني للمستخدم:', 'User Email:', 'E-mail utilisateur :', 'Benutzer-E-Mail:', 'Email utente:')}</label>
                      <input
                        type="email"
                        required
                        placeholder="user@example.com"
                        value={adminTargetEmail}
                        onChange={(e) => setAdminTargetEmail(e.target.value)}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-xs font-bold text-white placeholder:text-slate-400 focus:bg-white/20 outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">{tx('نوع العملية:', 'Operation Type:', 'Type :', 'Vorgang:', 'Tipo:')}</label>
                      <select
                        value={adminCreditType}
                        onChange={(e) => setAdminCreditType(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-800 border border-white/20 rounded-xl text-xs font-bold text-white outline-none cursor-pointer"
                      >
                        <option value="credit">{tx('➕ شحن / إيداع', '➕ Credit / Deposit', '➕ Crédit', '➕ Gutschrift', '➕ Accredito')}</option>
                        <option value="debit">{tx('➖ خصم / تسوية', '➖ Debit / Deduct', '➖ Débit', '➖ Abzug', '➖ Addebito')}</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">{tx(`المبلغ (${cp.currency}):`, `Amount (${cp.currency}):`, `Montant (${cp.currency}) :`, `Betrag (${cp.currency}):`, `Importo (${cp.currency}):`)}</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={adminCreditAmount}
                        onChange={(e) => setAdminCreditAmount(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-xs font-black text-white focus:bg-white/20 outline-none font-mono"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">{tx('سبب المعاملة:', 'Reason:', 'Motif :', 'Grund:', 'Motivo:')}</label>
                      <input
                        type="text"
                        required
                        value={adminCreditReason}
                        onChange={(e) => setAdminCreditReason(e.target.value)}
                        placeholder={tx('مكافأة تميز / تسوية رصيد', 'Bonus / Balance adjustment', 'Bonus / Ajustement', 'Bonus / Anpassung', 'Bonus / Regolazione')}
                        className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-xs font-bold text-white placeholder:text-slate-400 focus:bg-white/20 outline-none"
                      />
                    </div>

                    <div className="sm:col-span-1">
                      <button
                        type="submit"
                        disabled={isAdjustingCredit}
                        className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer flex items-center justify-center"
                        title={tx('تنفيذ التسوية وتحديث الرصيد', 'Apply adjustment', 'Appliquer', 'Anwenden', 'Applica')}
                      >
                        {isAdjustingCredit ? '...' : tx('تنفيذ ✓', 'Apply ✓', 'Valider ✓', 'Anwenden ✓', 'Applica ✓')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* 🎓 INSTRUCTOR ONLY: MY WITHDRAWALS STATUS */}
            {!isAdmin && (
              <div className="space-y-4 pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-600" />
                    <h4 className="font-black text-sm text-slate-900">{tx('متابعة طلبات سحب الأرباح الخاصة بي', 'My Withdrawal Requests', 'Mes demandes de retrait', 'Meine Auszahlungsanträge', 'Le mie richieste di prelievo')}</h4>
                  </div>
                  <button
                    onClick={loadWithdrawals}
                    disabled={isLoadingWithdrawals}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingWithdrawals ? 'animate-spin text-indigo-600' : ''}`} />
                    <span>{tx('تحديث', 'Refresh', 'Actualiser', 'Aktualisieren', 'Aggiorna')}</span>
                  </button>
                </div>

                {withdrawalsList.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl text-xs">
                    {tx('لم تقم بتقديم أي طلبات سحب أرباح حتى الآن.', 'No withdrawal requests submitted yet.', 'Aucune demande soumise.', 'Noch keine Auszahlungsanträge.', 'Nessuna richiesta inviata.')}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {withdrawalsList.map((w: any) => {
                      const isApproved = w.status === 'completed' || w.status === 'approved';
                      const isRejected = w.status === 'rejected';
                      const isPending = w.status === 'pending' || w.status === 'processing';

                      return (
                        <div key={w.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-black font-mono text-slate-900 text-sm">{w.amount} ج.م</span>
                              <span className="text-xs text-slate-500 font-bold">عبر {w.payout_method === 'vodafone_cash' ? 'فودافون كاش' : (w.payout_method === 'instapay' ? 'إنستاباي' : 'تحويل بنكي')}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-mono">الحساب المستلم: {w.payout_details}</p>
                            {w.reference_number && (
                              <p className="text-[11px] text-emerald-600 font-bold">رقم مرجع التحويل: {w.reference_number}</p>
                            )}
                            {w.admin_notes && (
                              <p className="text-[11px] text-slate-600 font-bold">ملاحظة الإدارة: {w.admin_notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-[11px] text-slate-400">
                              {w.created_at ? new Date(w.created_at).toLocaleDateString('ar-EG') : 'مؤخراً'}
                            </span>
                            <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                              isApproved 
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                                : (isRejected ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-800 border border-amber-200')
                            }`}>
                              {isApproved ? '✓ تم التحويل والاعتماد' : (isRejected ? '✕ تم الرفض واسترداد الرصيد' : '⏳ قيد المراجعة')}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* WALLET TRANSACTIONS TABLE */}
            <div className="space-y-3 pt-6 border-t border-gray-100">
              <h4 className="font-black text-sm text-slate-900">{tx('سجل المعاملات والتحويلات المالية', 'Transactions & Transfers Log', 'Journal des transactions', 'Transaktionsprotokoll', 'Registro transazioni')}</h4>
              {walletTransactions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl">
                  {tx('لا توجد حركات سحب أو إيداع مسجلة في المحفظة حتى الآن.', 'No wallet transactions recorded yet.', 'Aucune transaction enregistrée.', 'Keine Transaktionen vorhanden.', 'Nessuna transazione registrata.')}
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {walletTransactions.map((wt, idx) => (
                    <div key={idx} className="py-3.5 flex items-center justify-between text-xs font-bold">
                      <div className="flex items-center gap-2.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] ${
                          wt.transaction_type === 'refund' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : (wt.transaction_type === 'deposit' 
                              ? 'bg-teal-100 text-teal-800' 
                              : 'bg-rose-100 text-rose-800')
                        }`}>
                          {wt.transaction_type === 'refund' ? tx('استرداد عمولة', 'Fee Refund', 'Remboursement', 'Rückerstattung', 'Rimborso') : (wt.transaction_type === 'deposit' ? tx('إيداع وشحن', 'Deposit / Top-up', 'Dépôt', 'Einzahlung', 'Deposito') : tx('سحب أرباح', 'Withdrawal', 'Retrait', 'Auszahlung', 'Prelievo'))}
                        </span>
                        <span className="text-slate-900">{wt.description || tx('معاملة مالية', 'Financial Transaction', 'Transaction', 'Transaktion', 'Transazione')}</span>
                      </div>
                      <div className={`font-mono font-black ${wt.transaction_type === 'withdrawal' ? 'text-rose-600' : 'text-emerald-700'}`}>
                        {wt.transaction_type === 'withdrawal' ? `-${wt.amount}` : `+${wt.amount}`} {cp.currency}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 🌟 RECHARGE WALLET MODAL */}
      {isRechargeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in" dir={dir}>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                <h3 className="font-black text-slate-900 text-base">{tx('شحن رصيد المحفظة الفوري', 'Instant Wallet Top-Up', 'Rechargement instantané', 'Sofort-Aufladung', 'Ricarica istantanea')}</h3>
              </div>
              <button
                onClick={() => setIsRechargeModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRechargeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{tx(`اختر أو اكتب مبلغ الشحن (${cp.currency}):`, `Select or enter top-up amount (${cp.currency}):`, `Montant (${cp.currency}) :`, `Betrag (${cp.currency}):`, `Importo (${cp.currency}):`)}</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[50, 100, 200, 500].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setRechargeAmount(amt)}
                      className={`py-2 rounded-xl text-xs font-black transition border ${
                        rechargeAmount === amt 
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-2xs' 
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {amt} {cp.currency}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="10"
                  required
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{tx('طريقة الدفع والشحن المعتمدة:', 'Approved Payment Method:', 'Mode de paiement :', 'Zahlungsmethode:', 'Metodo di pagamento:')}</label>
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="font-black text-xs text-rose-950">{tx('المحافظ الإلكترونية (فودافون / أورنج / اتصالات / وي كاش)', 'Mobile Wallets (Vodafone / Orange / Etisalat / WE Cash)', 'Portefeuilles mobiles', 'Mobile Wallets', 'Portafogli mobili')}</h5>
                    <p className="text-[11px] text-rose-800">{tx('الدفع المباشر الفوري وإضافة الرصيد لمحفظتك في ثوانٍ 📱', 'Instant direct payment credited in seconds 📱', 'Paiement direct instantané 📱', 'Sofortige Gutschrift 📱', 'Pagamento istantaneo in secondi 📱')}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRechargeModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                >
                  {tx('إلغاء', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla')}
                </button>
                <button
                  type="submit"
                  disabled={isProcessingRecharge}
                  className="px-6 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {isProcessingRecharge ? tx('جاري التوجيه للدفع...', 'Redirecting to payment...', 'Redirection...', 'Weiterleitung...', 'Reindirizzamento...') : tx(`تأكيد شحن (${rechargeAmount} ج.م) بـ فودافون كاش ✓`, `Confirm Top-Up (${rechargeAmount} ${cp.currency}) ✓`, `Confirmer (${rechargeAmount} ${cp.currency}) ✓`, `Aufladung bestätigen (${rechargeAmount} ${cp.currency}) ✓`, `Conferma ricarica (${rechargeAmount} ${cp.currency}) ✓`)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* 🌟 WITHDRAWAL PAYOUT MODAL */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in" dir={dir}>
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-slate-900 text-base">{tx('طلب سحب الأرباح من المحفظة', 'Request Wallet Withdrawal', 'Demande de retrait', 'Auszahlung anfordern', 'Richiedi prelievo')}</h3>
              </div>
              <button
                onClick={() => setIsWithdrawModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tx('المبلغ المطلوب سحبه (الرصيد المتاح:', 'Amount to withdraw (Available:', 'Montant à retirer (Disponible :', 'Auszahlungsbetrag (Verfügbar:', 'Importo da prelevare (Disponibile:')} <strong>{walletBalance} {cp.currency}</strong>):
                </label>
                <input
                  type="number"
                  min="50"
                  max={walletBalance}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">{tx('طريقة استلام الأرباح:', 'Payout Method:', 'Méthode de retrait :', 'Auszahlungsmethode:', 'Metodo di prelievo:')}</label>
                <select
                  value={withdrawMethod}
                  onChange={(e) => setWithdrawMethod(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                >
                  <option value="vodafone_cash">{tx('📱 فودافون كاش / محافظ المحمول الإلكترونية', '📱 Vodafone Cash / Mobile Wallets', '📱 Portefeuilles mobiles', '📱 Mobile Wallets', '📱 Portafogli mobili')}</option>
                  <option value="instapay">⚡ InstaPay</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {withdrawMethod === 'vodafone_cash' ? tx('رقم محفظة الكاش (010 / 011 / 012 / 015):', 'Mobile Wallet Number:', 'Numéro de portefeuille :', 'Wallet-Nummer:', 'Numero Wallet:') : tx('عنوان الدفع اللحظي (IPA / Mobile):', 'Instant Payment Address (IPA / Mobile):', 'Adresse InstaPay :', 'InstaPay-Adresse:', 'Indirizzo InstaPay:')}
                </label>
                <input
                  type="text"
                  required
                  value={payoutDetails}
                  onChange={(e) => setPayoutDetails(e.target.value)}
                  placeholder={withdrawMethod === 'vodafone_cash' ? '010XXXXXXXX' : 'username@instapay'}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold"
                >
                  {tx('إلغاء', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla')}
                </button>
                <button
                  type="submit"
                  disabled={isProcessingWithdraw || walletBalance < withdrawAmount || withdrawAmount <= 0}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  {isProcessingWithdraw ? tx('جاري الإرسال...', 'Submitting...', 'Envoi...', 'Wird gesendet...', 'Invio...') : tx(`تأكيد طلب سحب ${withdrawAmount} ج.م`, `Confirm Withdrawal (${withdrawAmount} ${cp.currency})`, `Confirmer retrait (${withdrawAmount} ${cp.currency})`, `Auszahlung bestätigen (${withdrawAmount} ${cp.currency})`, `Conferma prelievo (${withdrawAmount} ${cp.currency})`)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🎬 TAB 6: REELS STUDIO & GENERATION ENGINE */}
      {/* ========================================================================= */}
      {activeTab === 'reels' && (
        <div className="space-y-6">
          {/* HEADER CONTROL BAR */}
          <div className="p-6 bg-white border border-gray-200 rounded-3xl shadow-sm space-y-5 print:hidden">
            <div className="flex items-center justify-between flex-wrap gap-4 pb-4 border-b border-gray-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                    🎬
                  </div>
                  <h3 className="text-lg font-black text-slate-900">{cp.reelsTitle}</h3>
                </div>
                <p className="text-xs text-slate-500">
                  توليد فيديوهات ريلز تعليمية بنمط تيك توك 9:16 مع ترجمة كاريوكي حية، كروت منبثقة، واختبار فلاش تفاعلي لكل فصل.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadAllReels}
                  disabled={isLoadingReels}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="تحديث البيانات"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingReels ? 'animate-spin text-purple-600' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>
            </div>

            {/* SELECTION & BATCH GENERATION CONTROLS */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="md:col-span-1">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  المذكرة / المقرر:
                </label>
                <select
                  value={reelsBookId}
                  onChange={(e) => setReelsBookId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white focus:border-purple-500 outline-none cursor-pointer"
                >
                  {visibleBooks.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.chapters?.length || 0} فصول)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  🎙️ صوت المعلق الصوتي:
                </label>
                <select
                  value={reelsVoice}
                  onChange={(e) => setReelsVoice(e.target.value)}
                  className="w-full px-3 py-2 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 focus:bg-white outline-none cursor-pointer"
                >
                  <option value="ar-XA-Chirp3-HD-Fenrir">🌟 صوت كريم (طبيعي وواضح)</option>
                  <option value="ar-XA-Chirp3-HD-Aoede">🌟 صوت فرح (تعليمي وهادئ)</option>
                  <option value="ar-XA-Chirp3-HD-Puck">🌟 صوت أحمد (حماسي وتفاعلي)</option>
                  <option value="ar-XA-Chirp3-HD-Kore">🌟 صوت سارة (شرح مبسط)</option>
                  <option value="ar-XA-Chirp3-HD-Charon">🌟 صوت أستاذ محمود (وقور ورزين)</option>
                  <option value="ar-SA-HamedNeural">🇸🇦 حامد (فخم ووقور)</option>
                  <option value="ar-EG-ShakirNeural">🇪🇬 شاكر (مصري دافئ ومفصل)</option>
                  <option value="ar-JO-TaimNeural">🇯🇴 تيم (أردني شبابي)</option>
                  <option value="ar-EG-SalmaNeural">🇪🇬 سلمى (مصرية حيوية)</option>
                  <option value="ar-SA-ZariyahNeural">🇸🇦 زارية (سعودية وثائقية)</option>
                  <option value="ar-AE-HamdanNeural">🇦🇪 حمدان (إماراتي متزن)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  🎨 الستايل البصري الافتراضي:
                </label>
                <select
                  value={reelsGlobalStyle}
                  onChange={(e) => setReelsGlobalStyle(e.target.value as EduReelStyle)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:bg-white outline-none cursor-pointer"
                >
                  <option value="chalkboard">📐 سبورة وأكاديمي</option>
                  <option value="cyberpunk">🚀 سايبر بانك نيون</option>
                  <option value="cinematic">🎬 سينمائي وثائقي</option>
                  <option value="gamified">🎮 تفاعلي جيمينج</option>
                </select>
              </div>

              <div>
                <button
                  onClick={handleGenerateAllReelsForBook}
                  disabled={isGeneratingAllReels || !selectedReelsBook?.chapters?.length}
                  className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGeneratingAllReels ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري التوليد الذكي...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>توليد لكل الفصول بالصوت المختار ⚡</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* SUMMARY STATS BAR */}
            {selectedReelsBook && (
              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                <span className="px-3 py-1 bg-purple-50 border border-purple-200 text-purple-900 rounded-lg font-bold">
                  إجمالي فصول المذكرة: {selectedReelsBook.chapters?.length || 0}
                </span>
                <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg font-bold">
                  الريلز المنشورة: {bookReels.length}
                </span>
                <span className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg font-bold">
                  فصول بحاجة لتوليد: {Math.max(0, (selectedReelsBook.chapters?.length || 0) - bookReels.length)}
                </span>
              </div>
            )}
          </div>

          {/* CHAPTERS TABLE / LIST */}
          <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4">
            <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <Film className="w-4 h-4 text-purple-600" />
              <span>{tx(`فصول المذكرة والتحكم في إخراج وتوليد الريل (${selectedReelsBook?.chapters?.length || 0} فصول)`, `Course Chapters & Reel Production (${selectedReelsBook?.chapters?.length || 0})`, `Chapitres et production de Reels (${selectedReelsBook?.chapters?.length || 0})`, `Kapitel & Reel-Produktion (${selectedReelsBook?.chapters?.length || 0})`, `Capitoli e produzione Reel (${selectedReelsBook?.chapters?.length || 0})`)}</span>
            </h4>

            {(!selectedReelsBook?.chapters || selectedReelsBook.chapters.length === 0) ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                {tx('لا توجد فصول مسجلة في هذه المذكرة حالياً.', 'No chapters registered in this course yet.', 'Aucun chapitre disponible.', 'Keine Kapitel vorhanden.', 'Nessun capitolo registrato.')}
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {selectedReelsBook.chapters.map((ch: any, idx: number) => {
                  const reel = bookReels.find(r => r.chapter_id === ch.id || r.chapter_id === `ch-${ch.id}` || r.chapter_id === String(ch.id));
                  const isGeneratingThis = generatingChapterId === ch.id;
                  const currentStyle = chapterStyles[ch.id] || reel?.style || 'cyberpunk';
                  const currentVoice = chapterVoices[ch.id] || reel?.voice || reelsVoice;

                  return (
                    <div key={ch.id || idx} className="py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-slate-50/70 p-3 rounded-2xl transition">
                      <div className="space-y-1 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 text-xs font-black flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="font-black text-slate-900 text-xs sm:text-sm">
                            {ch.title}
                          </span>
                          {reel ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-md text-[10px] font-black flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>{tx(`ريل جاهز (${reel.duration_seconds || 45} ث)`, `Reel Ready (${reel.duration_seconds || 45}s)`, `Reel prêt (${reel.duration_seconds || 45}s)`, `Reel bereit (${reel.duration_seconds || 45}s)`, `Reel pronto (${reel.duration_seconds || 45}s)`)}</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-bold">
                              {tx('لم يتم التوليد بعد', 'Not Generated Yet', 'Non généré', 'Noch nicht erstellt', 'Non ancora generato')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {ch.content ? ch.content.substring(0, 100) + '...' : tx('محتوى الفصل جاهز للمعالجة والتوليد التلقائي.', 'Chapter content ready for automatic generation.', 'Contenu prêt pour la génération.', 'Kapitelinhalt bereit zur Generierung.', 'Contenuto pronto per la generazione.')}
                        </p>
                      </div>

                      {/* CONTROLS */}
                      <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
                        {/* VOICE PICKER */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500">{tx('🎙️ الصوت:', '🎙️ Voice:', '🎙️ Voix :', '🎙️ Stimme:', '🎙️ Voce:')}</span>
                          <select
                            value={currentVoice}
                            onChange={(e) => setChapterVoices(prev => ({ ...prev, [ch.id]: e.target.value }))}
                            className="px-2.5 py-1.5 bg-indigo-50/80 border border-indigo-200 rounded-lg text-xs font-bold text-indigo-950 focus:bg-white outline-none cursor-pointer max-w-[160px] sm:max-w-none"
                            title={tx('اختيار المعلق الصوتي لهذا الفصل', 'Select voiceover for this chapter', 'Choisir la voix', 'Stimme wählen', 'Seleziona voce')}
                          >
                            <optgroup label="🌟 Chirp 3 HD">
                              <option value="ar-XA-Chirp3-HD-Fenrir">🌟 Karim (Chirp 3 HD)</option>
                              <option value="ar-XA-Chirp3-HD-Aoede">🌟 Farah (Chirp 3 HD)</option>
                              <option value="ar-XA-Chirp3-HD-Puck">🌟 Ahmed (Chirp 3 HD)</option>
                              <option value="ar-XA-Chirp3-HD-Kore">🌟 Sara (Chirp 3 HD)</option>
                              <option value="ar-XA-Chirp3-HD-Charon">🌟 Mahmoud (Chirp 3 HD)</option>
                            </optgroup>
                            <optgroup label="🎙️ Edge Neural">
                              <option value="ar-SA-HamedNeural">🇸🇦 Hamed (SA)</option>
                              <option value="ar-EG-ShakirNeural">🇪🇬 Shakir (EG)</option>
                              <option value="ar-JO-TaimNeural">🇯🇴 Taim (JO)</option>
                              <option value="ar-EG-SalmaNeural">🇪🇬 Salma (EG)</option>
                              <option value="ar-SA-ZariyahNeural">🇸🇦 Zariyah (SA)</option>
                              <option value="ar-AE-HamdanNeural">🇦🇪 Hamdan (AE)</option>
                            </optgroup>
                          </select>
                        </div>

                        {/* STYLE PICKER */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500">{tx('الستايل:', 'Style:', 'Style :', 'Stil:', 'Stile:')}</span>
                          <select
                            value={currentStyle}
                            onChange={(e) => setChapterStyles(prev => ({ ...prev, [ch.id]: e.target.value as EduReelStyle }))}
                            className="px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:bg-white outline-none cursor-pointer"
                          >
                            <option value="cyberpunk">{tx('⚡ سايبربانك (تكنولوجيا)', '⚡ Cyberpunk', '⚡ Cyberpunk', '⚡ Cyberpunk', '⚡ Cyberpunk')}</option>
                            <option value="chalkboard">{tx('📐 سبورة (أكاديمي)', '📐 Chalkboard', '📐 Tableau noir', '📐 Tafel', '📐 Lavagna')}</option>
                            <option value="cinematic">{tx('🎬 سينمائي (وثائقي)', '🎬 Cinematic', '🎬 Cinématique', '🎬 Kinematisch', '🎬 Cinematografico')}</option>
                            <option value="gamified">{tx('🎮 تفاعلي (جيمينج)', '🎮 Gamified', '🎮 Gamifié', '🎮 Gamifiziert', '🎮 Gamificato')}</option>
                          </select>
                        </div>

                        {/* PREVIEW BUTTON */}
                        {reel && (
                          <button
                            onClick={() => setPreviewReel(reel)}
                            className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-purple-600 text-purple-600" />
                            <span>{tx('معاينة', 'Preview', 'Aperçu', 'Vorschau', 'Anteprima')}</span>
                          </button>
                        )}

                        {/* DOWNLOAD VIDEO BUTTON */}
                        {reel && (
                          <button
                            onClick={() => handleDownloadReelVideo(reel, ch.title)}
                            disabled={exportingReelId === reel.id}
                            className="px-3 py-1.5 bg-gradient-to-r from-teal-50 to-emerald-50 hover:from-teal-100 hover:to-emerald-100 text-teal-800 border border-teal-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-sm disabled:opacity-50"
                            title={tx('تنزيل فيديو الريل كاملاً بجودة عالية 1080p MP4', 'Download 1080p MP4 Reel', 'Télécharger MP4', 'MP4 herunterladen', 'Scarica MP4')}
                          >
                            {exportingReelId === reel.id ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
                                <span>{tx('جاري التصيير...', 'Rendering...', 'Rendu...', 'Rendering...', 'Rendering...')}</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5 text-teal-600" />
                                <span>{tx('تنزيل MP4', 'Download MP4', 'Télécharger MP4', 'MP4 laden', 'Scarica MP4')}</span>
                              </>
                            )}
                          </button>
                        )}

                        {/* GENERATE / REGENERATE BUTTON */}
                        <button
                          onClick={() => handleGenerateSingleChapterReel(ch)}
                          disabled={isGeneratingThis || isGeneratingAllReels}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                            reel
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              : 'bg-purple-600 hover:bg-purple-500 text-white shadow-sm'
                          }`}
                        >
                          {isGeneratingThis ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>{tx('جاري التوليد...', 'Generating...', 'Génération...', 'Wird erstellt...', 'Generazione...')}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{reel ? tx('إعادة توليد AI', 'Regenerate AI', 'Régénérer IA', 'KI neu generieren', 'Rigenera IA') : tx('توليد ريل AI ⚡', 'Generate AI Reel ⚡', 'Générer Reel IA ⚡', 'KI-Reel erstellen ⚡', 'Genera Reel IA ⚡')}</span>
                            </>
                          )}
                        </button>

                        {/* DELETE BUTTON */}
                        {reel && (
                          <button
                            onClick={() => handleDeleteReel(reel.id, ch.title)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title={tx('حذف الريل', 'Delete Reel', 'Supprimer', 'Löschen', 'Elimina')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 👥 TAB: USERS & STUDENTS/TEACHERS MONITORING & MODERATION */}
      {/* ========================================================================= */}
      {activeTab === 'users' && isAdmin && (
        <UsersManagementTab 
          books={booksList} 
          onLaunchBook={onLaunchBook} 
          onRefreshData={reloadWalletAndData} 
        />
      )}

      {/* ========================================================================= */}
      {/* 🎫 TAB: SUPPORT & COMPLAINTS TICKETS */}
      {/* ========================================================================= */}
      {activeTab === 'support' && isAdmin && (
        <SupportTicketsTab />
      )}

      {/* ========================================================================= */}
      {/* ⚙️ TAB 7: WHITE-LABEL PLATFORM SETTINGS & BRANDING */}
      {/* ========================================================================= */}
      {activeTab === 'settings' && isAdmin && (
        <PlatformSettingsTab />
      )}


      {/* 🌟 PREVIEW MODAL */}
      {previewReel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fade-in" dir={dir}>
          <div className="relative flex flex-col items-center">
            {/* CLOSE BUTTON */}
            <button
              onClick={() => setPreviewReel(null)}
              className="absolute -top-12 left-0 sm:-left-12 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center font-black text-lg transition z-50 cursor-pointer"
            >
              ✕
            </button>

            <div className="w-[360px] sm:w-[380px] h-[640px] sm:h-[680px] rounded-3xl overflow-hidden shadow-2xl border border-white/10">
              <ErrorBoundary compact title="تعذر تشغيل الريل التعليمي">
                <EduReelPlayer
                  reel={previewReel}
                  isActive={true}
                  currentUser={currentUser}
                  onOpenBook={(bookId, chapterId) => {
                    setPreviewReel(null);
                    if (onLaunchBook) onLaunchBook(bookId);
                  }}
                />
              </ErrorBoundary>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminInstructorHub;
