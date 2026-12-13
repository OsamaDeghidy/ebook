import React, { useState } from 'react';
import {
  CheckCircle2,
  X,
  Lock,
  Ticket,
  Smartphone,
  AlertCircle,
  Wallet,
} from 'lucide-react';
import { MarketplaceBook } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { TextBookCover } from './store/TextBookCover';

interface PurchaseModalProps {
  book: MarketplaceBook;
  isOpen: boolean;
  currentUser?: any;
  onClose: () => void;
  onOpenAuth?: () => void;
  onConfirmPurchase: (book: MarketplaceBook) => Promise<void>;
}

type PaymentTab = 'paymob_wallet' | 'wallet' | 'voucher';

export const PurchaseModal: React.FC<PurchaseModalProps> = ({
  book,
  isOpen,
  currentUser,
  onClose,
  onOpenAuth,
  onConfirmPurchase,
}) => {
  const { t, dir } = useLanguage();
  const [activeTab, setActiveTab] = useState<PaymentTab>('paymob_wallet');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [walletPhone, setWalletPhone] = useState('');
  const [studentBalance, setStudentBalance] = useState<number | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Load user live wallet balance
  React.useEffect(() => {
    if (isOpen && currentUser?.id) {
      fetch(`/api/wallet/balance/${currentUser.id}`)
        .then(res => res.json())
        .then(data => {
          if (data && data.balance !== undefined) setStudentBalance(data.balance);
        })
        .catch(() => {});
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const numericPrice = Number(book.price) || 150;
  const currencyLabel = t('store.currency', 'EGP');
  const formattedPrice = `${numericPrice} ${currencyLabel}`;

  // Paymob Mobile Wallet Payment Handler
  const handlePaymobPayment = async (_method: 'wallet' = 'wallet') => {
    if (!currentUser && onOpenAuth) {
      onOpenAuth();
      onClose();
      return;
    }

    if (!walletPhone.trim() || !/^01[0125][0-9]{8}$/.test(walletPhone.trim())) {
      setStatusNotice(
        t('modals.purchase.invalid_phone', 'Please enter a valid 11-digit Egyptian mobile wallet number.')
      );
      return;
    }

    setIsProcessing(true);
    setStatusNotice(
      t('modals.purchase.sending_request', 'Creating payment request and sending confirmation to your phone...')
    );

    try {
      const res = await fetch('/api/payment/paymob/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numericPrice,
          bookId: book.id,
          method: 'wallet',
          walletMobileNumber: walletPhone.trim(),
          userId: currentUser?.id,
          userEmail: currentUser?.email,
          userName:
            currentUser?.user_metadata?.full_name ||
            currentUser?.email?.split('@')[0] ||
            t('modals.purchase.default_student_name', 'Platform Student'),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.redirectUrl) {
          window.location.href = data.redirectUrl;
          return;
        }

        setStatusNotice(
          data.message ||
            t('modals.purchase.request_sent', 'Payment request sent. Please confirm the transaction on your phone.')
        );
        setIsProcessing(false);
      } else {
        setIsProcessing(false);
        setStatusNotice(
          data.error ||
            data.message ||
            t('modals.purchase.request_failed', 'Could not initiate wallet payment. Check your number and try again.')
        );
      }
    } catch (err: any) {
      console.error('Payment error:', err);
      setIsProcessing(false);
      setStatusNotice(
        t('modals.purchase.connection_error', 'Payment server connection error: {message}', {
          message: err?.message || t('toasts.try_again', 'Please try again.'),
        })
      );
    }
  };

  // Direct Wallet Payment Handler (Using Student Prepaid Wallet Balance)
  const handleWalletPayment = async () => {
    if (!currentUser && onOpenAuth) {
      onOpenAuth();
      onClose();
      return;
    }

    if (studentBalance !== null && studentBalance < numericPrice) {
      setStatusNotice(
        t(
          'modals.purchase.balance_insufficient',
          'Your wallet balance ({balance}) is insufficient for this course ({price}). Please pay via Mobile Wallet or Access Card.',
          {
            balance: `${studentBalance} ${currencyLabel}`,
            price: formattedPrice,
          }
        )
      );
      return;
    }

    setIsProcessing(true);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/payment/wallet/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser?.id,
          userEmail: currentUser?.email,
          bookId: book.id,
          amount: numericPrice,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        await onConfirmPurchase(book);
        setIsSuccess(true);
        setTimeout(() => {
          setIsSuccess(false);
          setIsProcessing(false);
          onClose();
        }, 1500);
      } else {
        setIsProcessing(false);
        setStatusNotice(
          data.error ||
            data.message ||
            t('modals.purchase.request_failed', 'Could not initiate wallet payment. Check your number and try again.')
        );
      }
    } catch (err: any) {
      setIsProcessing(false);
      setStatusNotice(
        t('modals.purchase.connection_error', 'Payment server connection error: {message}', {
          message: err?.message || t('toasts.try_again', 'Please try again.'),
        })
      );
    }
  };

  const handleRedeemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError(null);

    if (!currentUser && onOpenAuth) {
      onOpenAuth();
      onClose();
      return;
    }

    setIsProcessing(true);

    try {
      const res = await fetch('/api/vouchers/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: voucherCode,
          bookId: book.id,
          userId: currentUser?.id,
          userEmail: currentUser?.email,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setIsProcessing(false);
        setVoucherError(
          data.message || t('modals.purchase.voucher_invalid', 'Invalid or already redeemed access code')
        );
        return;
      }

      await onConfirmPurchase(book);
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setIsProcessing(false);
        onClose();
      }, 1500);
    } catch (err: any) {
      setIsProcessing(false);
      setVoucherError(
        t('modals.purchase.voucher_error', 'Error verifying access code: {message}', {
          message: err?.message || t('toasts.try_again', 'Please try again.'),
        })
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-fade-in text-start" dir={dir}>
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-8 max-w-md w-full shadow-2xl space-y-5 relative my-auto max-h-[92vh] overflow-y-auto">
        {/* CLOSE BUTTON */}
        <button
          type="button"
          onClick={onClose}
          disabled={isProcessing}
          aria-label={t('common.close', 'Close')}
          className="absolute top-4 end-4 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* MODAL HEADER */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 pe-10">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-rose-500/20 shrink-0">
            <Smartphone className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-black text-rose-600 uppercase tracking-wider bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 inline-block">
              {t('modals.purchase.secure_badge', 'Secure Online Checkout')}
            </span>
            <h3 className="font-black text-slate-900 text-base line-clamp-1 mt-0.5">
              {t('modals.purchase.title_prefix', 'Unlock & Purchase:')} {book.title}
            </h3>
          </div>
        </div>

        {/* BOOK SUMMARY CARD (R4: TextBookCover compact variant, zero <img>) */}
        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-14 shrink-0">
              <TextBookCover book={book} variant="compact" />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-xs text-slate-900 line-clamp-1">{book.title}</h4>
              <p className="text-[11px] text-slate-500 truncate">
                {book.author_name || t('store.default_author', 'Subject Expert')}
              </p>
            </div>
          </div>
          <div className="text-end shrink-0">
            <span className="text-xs text-slate-400 block font-medium">
              {t('modals.purchase.price_required', 'Amount Due')}
            </span>
            <span className="text-lg font-black text-rose-600 whitespace-nowrap">{formattedPrice}</span>
          </div>
        </div>

        {/* AUTH NOTICE IF NOT LOGGED IN */}
        {!currentUser && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2 min-w-0">
              <Lock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              <span>{t('modals.purchase.login_required', 'Please sign in to link this course permanently to your account')}</span>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="min-h-[36px] px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[11px] font-black cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
              >
                {t('modals.purchase.login_button', 'Sign In')}
              </button>
            )}
          </div>
        )}

        {/* PAYMENT METHODS TABS (3 Methods: Mobile Wallet, Wallet Balance, Voucher Card) */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl my-4 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('paymob_wallet')}
            className={`min-h-[44px] py-2 px-2 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              activeTab === 'paymob_wallet'
                ? 'bg-white text-rose-900 shadow-xs font-black border border-rose-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4 text-rose-600" aria-hidden="true" />
            <span className="text-[11px] truncate max-w-full">{t('modals.purchase.tab_vodafone', 'Mobile Wallet')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`min-h-[44px] py-2 px-2 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              activeTab === 'wallet'
                ? 'bg-white text-emerald-800 shadow-xs font-black border border-emerald-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span className="text-[11px] truncate max-w-full">{t('modals.purchase.tab_wallet', 'Balance')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('voucher')}
            className={`min-h-[44px] py-2 px-2 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
              activeTab === 'voucher'
                ? 'bg-white text-amber-900 shadow-xs font-black border border-amber-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Ticket className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span className="text-[11px] truncate max-w-full">{t('modals.purchase.tab_voucher', 'Access Card')}</span>
          </button>
        </div>

        {/* SUCCESS NOTIFICATION */}
        {isSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-center space-y-1 my-4 animate-fade-in">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" aria-hidden="true" />
            <h4 className="font-black text-sm">
              {t('modals.purchase.success_title', 'Payment Complete & Course Unlocked!')}
            </h4>
            <p className="text-xs">
              {t('modals.purchase.success_redirect', 'Redirecting you to the interactive course reader...')}
            </p>
          </div>
        )}

        {/* TAB 1: PAYMOB MOBILE WALLETS */}
        {activeTab === 'paymob_wallet' && !isSuccess && (
          <div className="space-y-4">
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-2xl space-y-1 text-xs text-rose-950">
              <div className="font-bold flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                <span>
                  {t(
                    'modals.purchase.wallet_instructions_title',
                    'Pay via Mobile Wallet (Vodafone / Orange / Etisalat / WE):'
                  )}
                </span>
              </div>
              <p className="text-[11px] text-rose-800">
                {t(
                  'modals.purchase.wallet_instructions_desc',
                  'Enter your registered wallet mobile number to receive an instant payment confirmation prompt.'
                )}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('modals.purchase.phone_label', 'Mobile Wallet Number (01xxxxxxxxx):')}
              </label>
              <input
                type="tel"
                dir="ltr"
                required
                value={walletPhone}
                onChange={(e) => setWalletPhone(e.target.value)}
                placeholder="01012345678"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 text-start outline-none focus:bg-white"
              />
            </div>

            {statusNotice && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs">
                {statusNotice}
              </div>
            )}

            <button
              type="button"
              onClick={() => handlePaymobPayment('wallet')}
              disabled={isProcessing}
              className="w-full min-h-[42px] py-3 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {isProcessing
                ? t('modals.purchase.processing_wallet', 'Processing wallet payment...')
                : t('modals.purchase.pay_via_wallet_btn', 'Pay ({price}) & Activate Course', {
                    price: formattedPrice,
                  })}
            </button>
          </div>
        )}

        {/* TAB 2: DIRECT WALLET BALANCE CHECKOUT */}
        {activeTab === 'wallet' && !isSuccess && (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2 text-xs text-emerald-950">
              <div className="font-black flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>{t('modals.purchase.instant_wallet_title', 'Instant Purchase from Account Balance')}</span>
                </div>
                <span className="px-2.5 py-1 bg-emerald-600 text-white rounded-xl text-xs font-black">
                  {t('modals.purchase.your_balance', 'Your Balance:')}{' '}
                  {studentBalance !== null ? `${studentBalance} ${currencyLabel}` : t('common.loading', 'Loading...')}
                </span>
              </div>
              <p className="text-[11px] text-emerald-800">
                {t(
                  'modals.purchase.wallet_deduct_desc',
                  'The course price ({price}) will be deducted from your balance for instant permanent access.',
                  { price: formattedPrice }
                )}
              </p>
            </div>

            {statusNotice && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs">
                {statusNotice}
              </div>
            )}

            <button
              type="button"
              onClick={handleWalletPayment}
              disabled={isProcessing || (studentBalance !== null && studentBalance < numericPrice)}
              className="w-full min-h-[42px] py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {isProcessing
                ? t('modals.purchase.processing_deduction', 'Deducting & activating...')
                : t('modals.purchase.pay_from_balance_btn', 'Pay ({price}) from Balance Now', {
                    price: formattedPrice,
                  })}
            </button>
          </div>
        )}

        {/* TAB 3: VOUCHER CODE */}
        {activeTab === 'voucher' && !isSuccess && (
          <form onSubmit={handleRedeemVoucher} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('modals.purchase.voucher_label', 'Enter Printed Center / Bookstore Access Code:')}
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder={t('modals.purchase.voucher_placeholder', 'e.g. OSR-8K21-9421')}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono font-bold text-sm tracking-widest text-slate-900 uppercase focus:bg-white outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                {t('modals.purchase.voucher_demo_hint', 'Demo VIP Code:')}{' '}
                <strong className="text-sky-600 font-mono">OSERA-2026-VIP</strong>
              </p>
            </div>

            {voucherError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{voucherError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full min-h-[42px] py-3 bg-amber-600 hover:bg-amber-500 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]"
            >
              {isProcessing
                ? t('modals.purchase.verifying_voucher', 'Verifying access code...')
                : t('modals.purchase.verify_voucher_btn', 'Redeem Code & Open Course')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default PurchaseModal;
