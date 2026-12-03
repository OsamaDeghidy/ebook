import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

process.env.VERCEL = '1';

let helpers: {
  isUuid: (val: unknown) => val is string;
  logSupabaseError: (context: string, error: { message?: string; code?: string; details?: string } | null | undefined) => boolean;
  resolvePaymobCallbackRoute: (bookId: unknown) => 'wallet_topup' | 'book_purchase';
  validateVoucherForRedemption: (voucher: any, requestedBookId?: string, now?: Date) => any;
  deduplicateStudentTelemetryRows: (rows: any[]) => any[];
  normalizeTeacherTicketRow: (row: any) => any;
  normalizePayoutRequestInput: (body: any, minWithdrawal?: number) => any;
};

describe('M1 Bindings, Guards & Pure Helpers Unit Suite (F3, F4, F5)', () => {
  before(async () => {
    const mod = await import('../../server.ts');
    helpers = {
      isUuid: mod.isUuid,
      logSupabaseError: mod.logSupabaseError,
      resolvePaymobCallbackRoute: mod.resolvePaymobCallbackRoute,
      validateVoucherForRedemption: mod.validateVoucherForRedemption,
      deduplicateStudentTelemetryRows: mod.deduplicateStudentTelemetryRows,
      normalizeTeacherTicketRow: mod.normalizeTeacherTicketRow,
      normalizePayoutRequestInput: mod.normalizePayoutRequestInput,
    };
  });

  describe('isUuid & logSupabaseError (F3)', () => {
    it('accepts valid lowercase/uppercase UUIDs and rejects synthetic IDs', () => {
      assert.equal(helpers.isUuid('5f95b2e0-637c-4a6b-9f5a-51c8b30989e5'), true);
      assert.equal(helpers.isUuid('00CB70E8-4125-40D7-85CE-ABF5456D92E1'), true);
      assert.equal(helpers.isUuid('book-math-101'), false);
      assert.equal(helpers.isUuid('wallet_topup'), false);
      assert.equal(helpers.isUuid('non-existent-uuid-99999'), false);
      assert.equal(helpers.isUuid(''), false);
      assert.equal(helpers.isUuid(null), false);
      assert.equal(helpers.isUuid(undefined), false);
    });

    it('logSupabaseError returns false for null/undefined and true for error objects', () => {
      assert.equal(helpers.logSupabaseError('UnitTest', null), false);
      assert.equal(helpers.logSupabaseError('UnitTest', undefined), false);
      assert.equal(helpers.logSupabaseError('UnitTest', { code: 'PGRST204', message: 'column not found' }), true);
    });
  });

  describe('Paymob routing & Voucher validation (F4)', () => {
    it('routes wallet_topup separately from book purchases', () => {
      assert.equal(helpers.resolvePaymobCallbackRoute('wallet_topup'), 'wallet_topup');
      assert.equal(helpers.resolvePaymobCallbackRoute(' wallet_topup '), 'wallet_topup');
      assert.equal(helpers.resolvePaymobCallbackRoute('5f95b2e0-637c-4a6b-9f5a-51c8b30989e5'), 'book_purchase');
      assert.equal(helpers.resolvePaymobCallbackRoute(''), 'book_purchase');
    });

    it('rejects cancelled, used, expired, and cross-book vouchers, and reads price_printed', () => {
      const now = new Date('2026-12-03T12:00:00Z');

      const cancelled = helpers.validateVoucherForRedemption({ is_cancelled: true }, 'b1', now);
      assert.equal(cancelled.valid, false);
      assert.equal(cancelled.status, 400);

      const used = helpers.validateVoucherForRedemption({ is_used: true }, 'b1', now);
      assert.equal(used.valid, false);
      assert.equal(used.status, 400);

      const expired = helpers.validateVoucherForRedemption({ expires_at: '2026-12-01T00:00:00Z' }, 'b1', now);
      assert.equal(expired.valid, false);
      assert.equal(expired.status, 400);

      const wrongBook = helpers.validateVoucherForRedemption(
        { voucher_type: 'book_access', book_id: 'book-a' },
        'book-b',
        now
      );
      assert.equal(wrongBook.valid, false);

      const validVoucher = helpers.validateVoucherForRedemption(
        { voucher_type: 'book_access', book_id: 'book-a', price_printed: 220, is_used: false, is_cancelled: false },
        'book-a',
        now
      );
      assert.equal(validVoucher.valid, true);
      assert.equal(validVoucher.pricePrinted, 220);
    });
  });

  describe('Telemetry deduplication, Ticket normalization & Payout payload compatibility (F5)', () => {
    it('deduplicates repeated (student_id, book_id, chapter_id) telemetry inserts by max reading/audio and latest quiz', () => {
      const deduped = helpers.deduplicateStudentTelemetryRows([
        {
          student_id: 's1',
          student_name: 'طالب 1',
          book_id: 'b1',
          chapter_id: 'ch1',
          active_reading_seconds: 120,
          audio_listened_seconds: 40,
          quiz_attempts: [{ questionIndex: 0, isCorrect: false }],
          last_active: '2026-12-03T10:00:00Z',
        },
        {
          student_id: 's1',
          student_name: 'طالب 1',
          book_id: 'b1',
          chapter_id: 'ch1',
          active_reading_seconds: 300,
          audio_listened_seconds: 85,
          quiz_attempts: [{ questionIndex: 0, isCorrect: true }],
          last_active: '2026-12-03T11:00:00Z',
        },
        {
          student_id: 's1',
          book_id: 'b1',
          chapter_id: 'ch2',
          active_reading_seconds: 90,
          audio_listened_seconds: 20,
          last_active: '2026-12-03T11:05:00Z',
        },
      ]);

      assert.equal(deduped.length, 2);
      const ch1 = deduped.find((r) => r.chapterId === 'ch1');
      assert.ok(ch1);
      assert.equal(ch1.activeReadingSeconds, 300);
      assert.equal(ch1.audioListenPercentage, 85);
      assert.equal(ch1.quizAttempts[0].isCorrect, true);
    });

    it('maps snake_case teacher_tickets rows to camelCase TeacherTicket objects', () => {
      const mapped = helpers.normalizeTeacherTicketRow({
        id: 't-1',
        book_id: 'b-1',
        book_title: 'كيمياء',
        chapter_id: 'c-1',
        chapter_title: 'الذرة',
        instructor_id: 'inst-1',
        student_id: 'std-9',
        student_name: 'سارة',
        selected_snippet: 'الإلكترون',
        question_text: 'لماذا؟',
        status: 'pending',
        created_at: '2026-12-03T12:00:00Z',
      });

      assert.equal(mapped.bookId, 'b-1');
      assert.equal(mapped.bookTitle, 'كيمياء');
      assert.equal(mapped.chapterId, 'c-1');
      assert.equal(mapped.studentName, 'سارة');
      assert.equal(mapped.questionText, 'لماذا؟');
      assert.equal(mapped.status, 'pending');
    });

    it('normalizes both { method, accountDetails } and { payoutMethod, payoutDetails } for payout requests', () => {
      const fromAdminHub = helpers.normalizePayoutRequestInput({
        instructorId: 'inst-42',
        amount: 250,
        method: 'instapay',
        accountDetails: 'user@instapay',
      });
      assert.equal(fromAdminHub.valid, true);
      assert.equal(fromAdminHub.method, 'instapay');
      assert.equal(fromAdminHub.accountDetails, 'user@instapay');

      const fromLegacy = helpers.normalizePayoutRequestInput({
        instructorId: 'inst-42',
        amount: 300,
        payoutMethod: 'bank_transfer',
        payoutDetails: 'EG123456',
      });
      assert.equal(fromLegacy.valid, true);
      assert.equal(fromLegacy.method, 'bank_transfer');
      assert.equal(fromLegacy.accountDetails, 'EG123456');

      const belowMin = helpers.normalizePayoutRequestInput({ amount: 50, method: 'instapay', accountDetails: 'x' }, 100);
      assert.equal(belowMin.valid, false);

      const missingDetails = helpers.normalizePayoutRequestInput({ amount: 200, method: 'instapay', accountDetails: '   ' }, 100);
      assert.equal(missingDetails.valid, false);
    });
  });

  describe('Static regression checks for removed fake fallbacks & client bindings', () => {
    it('contains zero hardcoded fake analytics/wallet/ticket fixtures in server.ts', () => {
      const serverCode = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf-8');
      assert.equal(serverCode.includes('TX-9901'), false);
      assert.equal(serverCode.includes('TX-9902'), false);
      assert.equal(serverCode.includes('TKT-101'), false);
      assert.equal(serverCode.includes('أحمد محمود كمال'), false);
    });

    it('wires InstructorDashboard.tsx voucher generation to POST /api/vouchers/generate', () => {
      const dashCode = fs.readFileSync(
        path.join(process.cwd(), 'src', 'components', 'instructor', 'InstructorDashboard.tsx'),
        'utf-8'
      );
      assert.ok(dashCode.includes('/api/vouchers/generate'));
      assert.equal(dashCode.includes('SMP-${randStr}'), false);
    });
  });
});
