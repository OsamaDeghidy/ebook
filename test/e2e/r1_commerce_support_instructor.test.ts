import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getTestServer, TestServerInstance } from '../helpers/testServer.ts';
import { checkTierOrSkip, requireMilestoneOrSkip } from './helpers/contractGate.ts';
import {
  createWorkspaceSnapshot,
  installPaymobFetchStub,
  PaymobFetchStub,
  WorkspaceSnapshot,
} from './helpers/workspaceSnapshot.ts';

const ROOT = process.cwd();

describe('R1 Commerce, Support, Vouchers & Instructor E2E Suite (F4, F5)', () => {
  let serverInstance: TestServerInstance;
  let snapshot: WorkspaceSnapshot;
  let paymobStub: PaymobFetchStub;

  before(async () => {
    snapshot = createWorkspaceSnapshot(ROOT, [
      'ebooks-db.json',
      'vouchers.json',
      'support_tickets.json',
      'data/deleted_books.json',
      'data/student_telemetry.json',
      'data/teacher_tickets.json',
      'data/payment_transactions.json',
      'data/payout_requests.json',
    ]);
    paymobStub = installPaymobFetchStub();
    serverInstance = await getTestServer();
  });

  after(async () => {
    paymobStub.restore();
    await snapshot.restore(300);
    if (serverInstance) {
      await serverInstance.close();
    }
  });

  describe('F4 — Support Tickets, Paymob, Vouchers, Admin Users & PUT /api/ebooks/:id', () => {
    it('[Tier 1] [F4] support ticket lifecycle: POST -> GET admin -> POST status -> POST reply', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const createRes = await fetch(`${serverInstance.baseUrl}/api/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: 'E2E Test Student',
          email: 'e2e-student@example.com',
          phone_whatsapp: '+201099988877',
          category: 'technical',
          priority: 'high',
          subject: 'E2E Support Lifecycle Check',
          message: 'Testing full support ticket lifecycle via HTTP',
          role: 'student',
        }),
      });
      assert.strictEqual(createRes.status, 200);
      const created = await createRes.json();
      assert.strictEqual(created.success, true);
      assert.ok(created.ticket?.id);
      assert.strictEqual(created.ticket.status, 'pending');

      const ticketId = created.ticket.id;

      const listRes = await fetch(`${serverInstance.baseUrl}/api/admin/support/tickets`);
      assert.strictEqual(listRes.status, 200);
      const listData = await listRes.json();
      assert.strictEqual(listData.success, true);
      assert.ok(
        listData.tickets.some((tk: any) => tk.id === ticketId),
        'Created support ticket must appear in admin list'
      );

      const statusRes = await fetch(
        `${serverInstance.baseUrl}/api/admin/support/tickets/${ticketId}/status`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'in_progress', admin_notes: 'Investigating E2E' }),
        }
      );
      assert.strictEqual(statusRes.status, 200);
      const statusData = await statusRes.json();
      assert.strictEqual(statusData.success, true);
      assert.strictEqual(statusData.ticket.status, 'in_progress');

      const replyRes = await fetch(
        `${serverInstance.baseUrl}/api/admin/support/tickets/${ticketId}/reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            admin_reply: 'Issue resolved in E2E verification.',
            change_status_to: 'resolved',
          }),
        }
      );
      assert.strictEqual(replyRes.status, 200);
      const replyData = await replyRes.json();
      assert.strictEqual(replyData.success, true);
      assert.strictEqual(replyData.ticket.status, 'resolved');
      assert.ok(replyData.ticket.resolved_at, 'Resolved ticket must set resolved_at timestamp');
    });

    it('[Tier 2] [F4] support ticket boundary validation returns 400/404 on missing fields or unknown ID', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      const missingRes = await fetch(`${serverInstance.baseUrl}/api/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: 'Only Name' }),
      });
      assert.strictEqual(missingRes.status, 400);

      const notFoundStatus = await fetch(
        `${serverInstance.baseUrl}/api/admin/support/tickets/nonexistent_ticket_999/status`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'resolved' }),
        }
      );
      assert.strictEqual(notFoundStatus.status, 404);

      const emptyReply = await fetch(
        `${serverInstance.baseUrl}/api/admin/support/tickets/nonexistent_ticket_999/reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      assert.strictEqual(emptyReply.status, 400);
    });

    it('[Tier 1] [F4] voucher generate -> list -> redeem lifecycle works for non-UUID bookId', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const genRes = await fetch(`${serverInstance.baseUrl}/api/vouchers/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: 1,
          bookId: 'test-non-uuid-book-101',
          voucherType: 'book_access',
          pricePerCard: 85,
          createdBy: 'e2e-instructor',
          authorName: 'أ. اختبار',
        }),
      });
      assert.strictEqual(genRes.status, 200);
      const genData = await genRes.json();
      assert.strictEqual(genData.success, true);
      assert.strictEqual(genData.count, 1);
      const code = genData.vouchers?.[0]?.code;
      assert.ok(code, 'Generated voucher must include code');

      const redeemRes = await fetch(`${serverInstance.baseUrl}/api/vouchers/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          bookId: 'test-non-uuid-book-101',
          userEmail: 'e2e-redeemer@example.com',
        }),
      });
      assert.strictEqual(redeemRes.status, 200);
      const redeemData = await redeemRes.json();
      assert.strictEqual(redeemData.success, true);
      assert.strictEqual(redeemData.type, 'book_access');
    });

    it('[Tier 2] [F4] Paymob initiate (mocked accept.paymob.com) + callback works offline without crashing', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      const initRes = await fetch(`${serverInstance.baseUrl}/api/payment/paymob/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: 120,
          method: 'card',
          bookId: 'wallet_topup',
          userId: 'e2e-user-wallet-1',
          userEmail: 'e2e-wallet@example.com',
          userName: 'E2E Student',
        }),
      });
      assert.strictEqual(initRes.status, 200);
      const initData = await initRes.json();
      assert.strictEqual(initData.success, true);
      assert.ok(initData.orderId);
      assert.ok(
        paymobStub.calls.some((c) => c.url.includes('/ecommerce/orders')),
        'Must have called Paymob ecommerce/orders via fetch'
      );

      const cbRes = await fetch(`${serverInstance.baseUrl}/api/payment/paymob/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          obj: {
            success: true,
            order: { id: initData.orderId },
            amount_cents: 12000,
            data: {
              book_id: 'wallet_topup',
              user_id: 'e2e-user-wallet-1',
              user_email: 'e2e-wallet@example.com',
            },
          },
        }),
      });
      assert.strictEqual(cbRes.status, 200);
      const cbData = await cbRes.json();
      assert.strictEqual(cbData.received, true);
    });

    it('[Tier 1] [F4] Paymob fulfillment updates existing pending row & handles wallet_topup without non-UUID purchases insert', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      // Verify wallet_topup is intercepted before inserting into purchases.book_id (UUID)
      const callbackSection = serverCode.slice(
        serverCode.indexOf('app.all("/api/payment/paymob/callback"'),
        serverCode.indexOf('app.post("/api/payment/paypal/create-order"')
      );
      assert.match(
        callbackSection + serverCode.slice(serverCode.indexOf('async function processBookPurchaseFulfillment'), serverCode.indexOf('async function processBookPurchaseFulfillment') + 3500),
        /wallet_topup/i,
        'Paymob callback / fulfillment must explicitly handle wallet_topup'
      );
      // Must update pending payment row by paymob_order_id rather than blindly inserting a duplicate completed row
      const fulfillFn = serverCode.slice(
        serverCode.indexOf('async function processBookPurchaseFulfillment'),
        serverCode.indexOf('async function processBookPurchaseFulfillment') + 4500
      );
      assert.match(
        fulfillFn,
        /\.update\([\s\S]*?status:\s*['"]completed['"][\s\S]*?paymob_order_id/,
        'processBookPurchaseFulfillment must update existing pending payment row by paymob_order_id'
      );
    });

    it('[Tier 1] [F4] vouchers/redeem persists used_by_user_id & reads price_printed, and InstructorDashboard uses server voucher API', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const redeemStart = serverCode.indexOf('app.post("/api/vouchers/redeem"');
      const redeemBlock = serverCode.slice(redeemStart, redeemStart + 8000);
      assert.match(redeemBlock, /used_by_user_id/, 'vouchers/redeem must update used_by_user_id');
      assert.match(
        redeemBlock,
        /price_printed|pricePrinted/,
        'vouchers/redeem must read voucher.price_printed (directly or via validateVoucherForRedemption)'
      );
      if (serverCode.includes('function validateVoucherForRedemption')) {
        const helperBlock = serverCode.slice(
          serverCode.indexOf('function validateVoucherForRedemption'),
          serverCode.indexOf('function validateVoucherForRedemption') + 1500
        );
        assert.match(helperBlock, /voucher\.price_printed/, 'validateVoucherForRedemption must read voucher.price_printed');
      }
      assert.doesNotMatch(
        redeemBlock,
        /voucher\.price\b(?!_printed)/,
        'vouchers/redeem must not read non-existent voucher.price column'
      );

      const dashboardCode = fs.readFileSync(
        path.resolve(ROOT, 'src', 'components', 'instructor', 'InstructorDashboard.tsx'),
        'utf8'
      );
      assert.match(
        dashboardCode,
        /\/api\/vouchers\/generate/,
        'InstructorDashboard.tsx must generate vouchers via POST /api/vouchers/generate rather than client-only fake codes'
      );
    });

    it('[Tier 1] [F4] GET /api/admin/users-detailed queries completed_at (not created_at) and used_by (not used_by_user_email)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const adminUsersBlock = serverCode.slice(
        serverCode.indexOf('app.get("/api/admin/users-detailed"'),
        serverCode.indexOf('app.get("/api/admin/users-detailed"') + 5500
      );
      assert.match(adminUsersBlock, /completed_at/, 'users-detailed must use quiz_attempts.completed_at');
      assert.match(adminUsersBlock, /v\.used_by\b/, 'users-detailed must match voucher.used_by');
      assert.match(adminUsersBlock, /v\.used_by_user_id\b/, 'users-detailed must match voucher.used_by_user_id');
      assert.doesNotMatch(adminUsersBlock, /profile\.updated_at/, 'users-detailed must not read non-existent profile.updated_at');
    });

    it('[Tier 2] [F4] PUT /api/ebooks/:id triggers Supabase sync for updated book & rejects non-UUID bookId in vouchers safely', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 2)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const putEbookBlock = serverCode.slice(
        serverCode.indexOf('app.put("/api/ebooks/:id"'),
        serverCode.indexOf('app.put("/api/ebooks/:id"') + 1500
      );
      assert.match(
        putEbookBlock,
        /saveEbooks\s*\(\s*ebooks\s*,\s*(?:updatedEbook|updatedBook|ebooks\[idx\]|ebooks\[index\]|newEbook|newBook)/,
        'PUT /api/ebooks/:id must pass target book to saveEbooks(..., targetBook) for Supabase sync'
      );

      const genBlock = serverCode.slice(
        serverCode.indexOf('app.post("/api/vouchers/generate"'),
        serverCode.indexOf('app.post("/api/vouchers/generate"') + 4500
      );
      assert.match(
        genBlock,
        /isUuid|\[0-9a-f\]\{8\}/i,
        'POST /api/vouchers/generate must guard UUID books.id before inserting book_id into Supabase vouchers'
      );
    });
  });

  describe('F5 — Real DB/Empty States & Removal of Fake Instructor/Helpdesk Fallbacks', () => {
    it('[Tier 1] [F5] POST /api/helpdesk/ask-teacher -> GET /api/helpdesk/tickets -> POST /api/helpdesk/reply-ticket', async (t) => {
      if (!checkTierOrSkip(t, 1)) return;

      const askRes = await fetch(`${serverInstance.baseUrl}/api/helpdesk/ask-teacher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: 'test-helpdesk-book-1',
          chapterId: 'ch-1',
          studentId: 'e2e-std-1',
          studentName: 'طالب اختبار',
          questionText: 'ما هو تعريف التفاعل الكيميائي؟',
        }),
      });
      assert.strictEqual(askRes.status, 200);
      const askData = await askRes.json();
      assert.strictEqual(askData.success, true);
      assert.ok(askData.ticket?.id);

      const getRes = await fetch(
        `${serverInstance.baseUrl}/api/helpdesk/tickets?bookId=test-helpdesk-book-1`
      );
      assert.strictEqual(getRes.status, 200);
      const getData = await getRes.json();
      assert.strictEqual(getData.success, true);
      assert.ok(
        getData.tickets.some((tk: any) => tk.id === askData.ticket.id),
        'Asked ticket must appear in helpdesk list'
      );

      const replyRes = await fetch(`${serverInstance.baseUrl}/api/helpdesk/reply-ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: askData.ticket.id,
          teacherAnswer: 'التفاعل الكيميائي هو كسر الروابط وتكوين روابط جديدة.',
        }),
      });
      assert.strictEqual(replyRes.status, 200);
      const replyData = await replyRes.json();
      assert.strictEqual(replyData.success, true);
      assert.strictEqual(replyData.ticket.status, 'answered');
    });

    it('[Tier 2] [F5] helpdesk & payout validation rejects missing fields (<100 EGP payout -> 400, unknown ticket -> 404)', async (t) => {
      if (!checkTierOrSkip(t, 2)) return;

      const lowPayout = await fetch(`${serverInstance.baseUrl}/api/instructor/payout-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instructorId: 'inst-e2e', amount: 50, method: 'vodafone_cash' }),
      });
      assert.strictEqual(lowPayout.status, 400);

      const badAsk = await fetch(`${serverInstance.baseUrl}/api/helpdesk/ask-teacher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentName: 'Missing Question' }),
      });
      assert.strictEqual(badAsk.status, 400);

      const badReply = await fetch(`${serverInstance.baseUrl}/api/helpdesk/reply-ticket`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: 'nonexistent-tkt-999', teacherAnswer: 'Answer' }),
      });
      assert.strictEqual(badReply.status, 404);
    });

    it('[Tier 1] [F5] GET /api/instructor/analytics returns real empty metrics (zero fake std-01 / 18 learners)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const res = await fetch(
        `${serverInstance.baseUrl}/api/instructor/analytics?instructorId=nonexistent-e2e-inst&bookId=nonexistent-e2e-book`
      );
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.totalLearners, 0, 'Empty instructor analytics must return 0 learners, not fake 18');
      assert.deepStrictEqual(data.studentLogs, [], 'Empty instructor analytics must not inject fake std-01 logs');
    });

    it('[Tier 1] [F5] GET /api/helpdesk/tickets returns [] for empty filter (never fake TKT-101)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const res = await fetch(
        `${serverInstance.baseUrl}/api/helpdesk/tickets?bookId=nonexistent-e2e-book-999`
      );
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.deepStrictEqual(data.tickets, [], 'Empty helpdesk query must return [], never fake TKT-101');
    });

    it('[Tier 1] [F5] GET /api/instructor/wallet returns real zero balances for unknown instructor (never fake 4800 / TX-9901)', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const res = await fetch(
        `${serverInstance.baseUrl}/api/instructor/wallet?instructorId=nonexistent-e2e-inst-999`
      );
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.totalEarnings, 0, 'Empty instructor wallet must return 0, never fake 4800');
      assert.deepStrictEqual(data.transactions, [], 'Empty instructor wallet must return [], never fake TX-9901');
    });

    it('[Tier 1] [F5] POST /api/instructor/payout-request accepts AdminInstructorHub { method, accountDetails } payload', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const res = await fetch(`${serverInstance.baseUrl}/api/instructor/payout-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instructorId: 'inst-e2e-payout-1',
          amount: 250,
          method: 'instapay',
          accountDetails: 'e2e@instapay',
        }),
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.payout.payoutMethod || data.payout.method, 'instapay');
      assert.strictEqual(data.payout.payoutDetails || data.payout.accountDetails, 'e2e@instapay');
    });

    it('[Tier 2] [F5] GET /api/instructor/analytics & wallet reject fake fallback constants in server.ts', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 2)) return;
      const serverCode = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      assert.doesNotMatch(serverCode, /TKT-101/, 'Fake fallback TKT-101 must be removed');
      assert.doesNotMatch(serverCode, /TX-9901/, 'Fake fallback TX-9901 must be removed');
      assert.doesNotMatch(serverCode, /std-01/, 'Fake fallback std-01 must be removed');
    });
  });

  describe('Tier 3 & Tier 4 — Cross-Feature & Real-World Commerce/Support Flows', () => {
    it('[Tier 3] [F4+F5] telemetry sync -> instructor analytics reflects real synced learner without fake fixtures', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 3)) return;

      const bookId = `test-telemetry-book-${Date.now()}`;
      const syncRes = await fetch(`${serverInstance.baseUrl}/api/telemetry/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          studentId: 'e2e-real-learner-1',
          studentName: 'سارة علي اختبار',
          readingMinutes: 42,
          audioListenPercent: 85,
          quizScore: 90,
        }),
      });
      assert.strictEqual(syncRes.status, 200);

      const analyticsRes = await fetch(
        `${serverInstance.baseUrl}/api/instructor/analytics?bookId=${encodeURIComponent(bookId)}`
      );
      assert.strictEqual(analyticsRes.status, 200);
      const analytics = await analyticsRes.json();
      assert.strictEqual(analytics.totalLearners, 1);
      assert.ok(
        analytics.studentLogs.some((s: any) => s.studentId === 'e2e-real-learner-1'),
        'Analytics must reflect actual synced telemetry'
      );
    });

    it('[Tier 4] [F4+F5] full support + Paymob wallet_topup + voucher + clean instructor empty state workload', async (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 4)) return;

      // 1. Submit and resolve support ticket
      const tkRes = await fetch(`${serverInstance.baseUrl}/api/support/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: 'Tier 4 Workload Student',
          email: 't4@example.com',
          phone_whatsapp: '+201011223344',
          message: 'End-to-end commerce & support check',
        }),
      });
      assert.strictEqual(tkRes.status, 200);
      const tkData = await tkRes.json();
      assert.ok(tkData.ticket?.id);

      // 2. Paymob wallet_topup initiate + callback
      const payInit = await fetch(`${serverInstance.baseUrl}/api/payment/paymob/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: 200,
          method: 'card',
          bookId: 'wallet_topup',
          userId: 't4-student-1',
          userEmail: 't4@example.com',
        }),
      });
      assert.strictEqual(payInit.status, 200);
      const payInitData = await payInit.json();

      const payCb = await fetch(`${serverInstance.baseUrl}/api/payment/paymob/callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          obj: {
            success: true,
            order: { id: payInitData.orderId },
            amount_cents: 20000,
            data: { book_id: 'wallet_topup', user_id: 't4-student-1', user_email: 't4@example.com' },
          },
        }),
      });
      assert.strictEqual(payCb.status, 200);

      // 3. Verify clean empty instructor wallet/analytics/helpdesk for isolated instructor
      const [walletRes, analyticsRes, helpdeskRes] = await Promise.all([
        fetch(`${serverInstance.baseUrl}/api/instructor/wallet?instructorId=t4-isolated-inst`),
        fetch(`${serverInstance.baseUrl}/api/instructor/analytics?instructorId=t4-isolated-inst&bookId=t4-isolated-book`),
        fetch(`${serverInstance.baseUrl}/api/helpdesk/tickets?bookId=t4-isolated-book`),
      ]);
      const wallet = await walletRes.json();
      const analytics = await analyticsRes.json();
      const helpdesk = await helpdeskRes.json();

      assert.strictEqual(wallet.totalEarnings, 0);
      assert.strictEqual(analytics.totalLearners, 0);
      assert.deepStrictEqual(helpdesk.tickets, []);
    });
  });
});
