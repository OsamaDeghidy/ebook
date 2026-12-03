import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE_JSON_FILES = [
  'ebooks-db.json',
  'vouchers.json',
  'support_tickets.json',
  path.join('data', 'deleted_books.json'),
  path.join('data', 'student_telemetry.json'),
  path.join('data', 'teacher_tickets.json'),
  path.join('data', 'payment_transactions.json'),
  path.join('data', 'payout_requests.json'),
];

export interface WorkspaceSnapshot {
  restore: (waitMs?: number) => Promise<void>;
}

export function createWorkspaceSnapshot(
  rootDir: string = process.cwd(),
  files: string[] = WORKSPACE_JSON_FILES
): WorkspaceSnapshot {
  const fileSnapshots = new Map<string, Buffer | null>();
  for (const rel of files) {
    const abs = path.resolve(rootDir, rel);
    fileSnapshots.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs) : null);
  }

  const uploadsDir = path.resolve(rootDir, 'data', 'uploads');
  const existingUploads = new Set<string>(
    fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : []
  );

  const pageCacheDir = path.resolve(rootDir, 'data', 'page-cache');
  const existingPageCacheDirs = new Set<string>(
    fs.existsSync(pageCacheDir) ? fs.readdirSync(pageCacheDir) : []
  );

  return {
    async restore(waitMs = 250): Promise<void> {
      // Allow pending setImmediate writes (e.g. saveEbooks) to flush before restoring
      await new Promise((r) => setImmediate(r));
      if (waitMs > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
      }

      for (const [abs, content] of fileSnapshots.entries()) {
        if (content === null) {
          if (fs.existsSync(abs)) {
            fs.rmSync(abs, { force: true });
          }
        } else {
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          fs.writeFileSync(abs, content);
        }
      }

      if (fs.existsSync(uploadsDir)) {
        for (const entry of fs.readdirSync(uploadsDir)) {
          if (!existingUploads.has(entry)) {
            fs.rmSync(path.join(uploadsDir, entry), { recursive: true, force: true });
          }
        }
      }

      if (fs.existsSync(pageCacheDir)) {
        for (const entry of fs.readdirSync(pageCacheDir)) {
          if (!existingPageCacheDirs.has(entry)) {
            fs.rmSync(path.join(pageCacheDir, entry), { recursive: true, force: true });
          }
        }
      }
    },
  };
}

export interface PaymobFetchStub {
  calls: Array<{ url: string; method: string; body?: any }>;
  restore: () => void;
}

export function installPaymobFetchStub(): PaymobFetchStub {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body?: any }> = [];
  let orderCounter = 99000100;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (urlStr.includes('accept.paymob.com/api/')) {
      let parsedBody: any = undefined;
      if (typeof init?.body === 'string') {
        try {
          parsedBody = JSON.parse(init.body);
        } catch {
          parsedBody = init.body;
        }
      }
      calls.push({ url: urlStr, method: init?.method || 'GET', body: parsedBody });

      if (urlStr.includes('/auth/tokens')) {
        return new Response(JSON.stringify({ token: 'mock_paymob_auth_token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/ecommerce/orders')) {
        orderCounter += 1;
        return new Response(JSON.stringify({ id: orderCounter }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/acceptance/payment_keys')) {
        return new Response(JSON.stringify({ token: 'mock_paymob_payment_key_xyz' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (urlStr.includes('/acceptance/payments/pay')) {
        return new Response(
          JSON.stringify({ redirect_url: 'https://accept.paymob.com/mock-wallet-redirect' }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return originalFetch(input as any, init);
  }) as typeof fetch;

  return {
    calls,
    restore: () => {
      globalThis.fetch = originalFetch;
    },
  };
}
