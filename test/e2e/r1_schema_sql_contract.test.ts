import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkTierOrSkip, requireMilestoneOrSkip } from './helpers/contractGate.ts';

const ROOT = process.cwd();
const FULL_SCHEMA_PATH = path.resolve(ROOT, 'supabase', 'migrations', 'FULL_DATABASE_SCHEMA.sql');
const AUDIT_20261203_PATH = path.resolve(ROOT, 'supabase', 'migrations', '20261203_production_audit_fixes.sql');
const DELTA_20261204_PATH = path.resolve(ROOT, 'supabase', 'migrations', '20261204_schema_alignment_delta.sql');
const VERIFICATION_REPORT_PATH = path.resolve(ROOT, 'docs', 'audit-reports', 'VERIFICATION_REPORT.md');

function readSql(filePath: string): string {
  assert.ok(fs.existsSync(filePath), `Expected SQL file to exist: ${filePath}`);
  return fs.readFileSync(filePath, 'utf8');
}

function stripSqlComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

function collectSourceFiles(dirPath: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dirPath)) return out;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('R1/R2 SQL Schema, Bindings & Audit Verification E2E Suite (F1, F2, F3, F11)', () => {
  describe('F1 — Standalone FULL_DATABASE_SCHEMA.sql Baseline & Post-M1 Contracts', () => {
    it('[Tier 1] [F1] defines all 27 core application tables in FULL_DATABASE_SCHEMA.sql', (t) => {
      if (!checkTierOrSkip(t, 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      const requiredTables = [
        'profiles',
        'books',
        'chapter_pages',
        'chapter_paragraphs',
        'chapter_exercises',
        'student_exercise_submissions',
        'purchases',
        'payments',
        'user_purchases',
        'vouchers',
        'wallet_transactions',
        'withdrawals',
        'instructor_payout_requests',
        'platform_settings',
        'quiz_attempts',
        'ai_essay_submissions',
        'ai_tutor_queries',
        'reels',
        'edu_reels',
        'reel_interactions',
        'device_sessions',
        'study_sessions',
        'student_preferences',
        'student_telemetry',
        'teacher_tickets',
        'support_tickets',
        'ai_pedagogical_memory',
      ];

      for (const tbl of requiredTables) {
        const rx = new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+(?:public\\.)?${tbl}\\b`, 'i');
        assert.match(sql, rx, `FULL_DATABASE_SCHEMA.sql must define table "${tbl}"`);
      }
    });

    it('[Tier 1] [F1] defines baseline physical page & exercise indexes plus RLS enablement', (t) => {
      if (!checkTierOrSkip(t, 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      assert.match(sql, /idx_chapter_pages_book_physical/i);
      assert.match(sql, /idx_chapter_exercises_book_chapter_page/i);
      assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    });

    it('[Tier 2] [F1] uses idempotent DDL (no bare CREATE TABLE without IF NOT EXISTS)', (t) => {
      if (!checkTierOrSkip(t, 2)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      const bareCreateTable = sql.match(/CREATE\s+TABLE\s+(?!IF\s+NOT\s+EXISTS)/gi);
      assert.strictEqual(
        bareCreateTable?.length ?? 0,
        0,
        `Found non-idempotent CREATE TABLE statement(s): ${bareCreateTable?.join(', ')}`
      );
      const bareCreateIndex = sql.match(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS)/gi);
      assert.strictEqual(
        bareCreateIndex?.length ?? 0,
        0,
        `Found non-idempotent CREATE INDEX statement(s): ${bareCreateIndex?.join(', ')}`
      );
    });

    it('[Tier 1] [F1] aligns support_tickets columns with server.ts ticket routes', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      const match = sql.match(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(?:public\.)?support_tickets\s*\(([\s\S]*?)\)\s*;/i);
      assert.ok(match, 'support_tickets CREATE TABLE block must exist');
      const block = match[1];
      for (const col of [
        'full_name',
        'email',
        'phone_whatsapp',
        'priority',
        'attachment_url',
        'role',
        'admin_notes',
        'status',
        'admin_reply',
        'resolved_at',
      ]) {
        assert.match(
          block,
          new RegExp(`\\b${col}\\b`, 'i'),
          `support_tickets must define column "${col}"`
        );
      }
    });

    it('[Tier 1] [F1] declares all 4 storage buckets (booklets, book-pages, book-audios, book-covers) and policies', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      for (const bucket of ['booklets', 'book-pages', 'book-audios', 'book-covers']) {
        assert.match(
          sql,
          new RegExp(`'${bucket}'`, 'i'),
          `FULL_DATABASE_SCHEMA.sql must declare storage bucket '${bucket}'`
        );
        assert.match(
          sql,
          new RegExp(`bucket_id\\s*(?:=\\s*'${bucket}'|IN\\s*\\([^)]*'${bucket}'[^)]*\\))`, 'i'),
          `FULL_DATABASE_SCHEMA.sql must define storage.objects RLS policy for '${bucket}'`
        );
      }
    });

    it('[Tier 1] [F1] defines handle_new_user() auth trigger and PostgREST schema reload notification', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      assert.match(sql, /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?handle_new_user\s*\(/i);
      assert.match(sql, /on_auth_user_created/i);
      assert.match(sql, /AFTER\s+INSERT(?:\s+OR\s+UPDATE)?\s+ON\s+auth\.users/i);
      assert.match(sql, /NOTIFY\s+pgrst\s*,\s*'reload schema'/i);
    });

    it('[Tier 1] [F1] defines >= 20 operational indexes including Paymob, vouchers, pages, and telemetry', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      const indexMatches = sql.match(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\s+/gi) || [];
      assert.ok(
        indexMatches.length >= 20,
        `Expected >= 20 operational indexes in FULL_DATABASE_SCHEMA.sql, found ${indexMatches.length}`
      );
      for (const idx of [
        'idx_payments_paymob_order',
        'idx_payments_idempotency',
        'idx_chapter_pages_book_physical',
        'idx_vouchers_code',
      ]) {
        assert.match(sql, new RegExp(`\\b${idx}\\b`, 'i'), `Missing expected index ${idx}`);
      }
    });

    it('[Tier 2] [F1] every .from(table) & .storage.from(bucket) in app code exists in FULL_DATABASE_SCHEMA.sql', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 2)) return;
      const sql = stripSqlComments(readSql(FULL_SCHEMA_PATH));

      const definedTables = new Set<string>();
      for (const m of sql.matchAll(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(?:public\.)?([a-zA-Z0-9_]+)/gi)) {
        definedTables.add(m[1].toLowerCase());
      }

      const definedBuckets = new Set<string>();
      for (const m of sql.matchAll(/INSERT\s+INTO\s+storage\.buckets[\s\S]*?VALUES\s*([\s\S]*?)(?:ON\s+CONFLICT|;)/gi)) {
        for (const bm of m[1].matchAll(/'([a-z0-9-]+)'/gi)) {
          definedBuckets.add(bm[1].toLowerCase());
        }
      }

      const files = [
        path.resolve(ROOT, 'server.ts'),
        ...collectSourceFiles(path.resolve(ROOT, 'server')),
        ...collectSourceFiles(path.resolve(ROOT, 'src')),
      ];

      const missingTables = new Set<string>();
      const missingBuckets = new Set<string>();

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        for (const m of content.matchAll(/supabase\.from\(\s*['"]([a-zA-Z0-9_]+)['"]\s*\)/g)) {
          const tbl = m[1].toLowerCase();
          if (!definedTables.has(tbl)) missingTables.add(`${tbl} (${path.relative(ROOT, file)})`);
        }
        for (const m of content.matchAll(/\.storage\.from\(\s*['"]([a-zA-Z0-9_-]+)['"]\s*\)/g)) {
          const bkt = m[1].toLowerCase();
          if (!definedBuckets.has(bkt)) missingBuckets.add(`${bkt} (${path.relative(ROOT, file)})`);
        }
      }

      assert.deepStrictEqual(Array.from(missingTables), [], `Tables referenced in code missing from FULL_DATABASE_SCHEMA.sql`);
      assert.deepStrictEqual(Array.from(missingBuckets), [], `Storage buckets referenced in code missing from FULL_DATABASE_SCHEMA.sql`);
    });
  });

  describe('F2 — Incremental Delta Migration SQL (20261204_schema_alignment_delta.sql)', () => {
    it('[Tier 1] [F2] baseline 20261203 migration exists with initial audit columns', (t) => {
      if (!checkTierOrSkip(t, 1)) return;
      const sql = readSql(AUDIT_20261203_PATH);
      assert.match(sql, /is_blocked_by_admin/i);
      assert.match(sql, /physical_page_number/i);
    });

    it('[Tier 1] [F2] incremental delta migration exists and aligns support_tickets, buckets, indexes & NOTIFY', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const sql = stripSqlComments(readSql(DELTA_20261204_PATH));
      for (const col of [
        'full_name',
        'email',
        'phone_whatsapp',
        'priority',
        'attachment_url',
        'role',
        'admin_notes',
      ]) {
        assert.match(
          sql,
          new RegExp(`ADD\\s+COLUMN\\s+IF\\s+NOT\\s+EXISTS\\s+${col}\\b`, 'i'),
          `Delta migration must idempotently add support_tickets.${col}`
        );
      }
      assert.match(sql, /'book-audios'/i);
      assert.match(sql, /'book-covers'/i);
      assert.match(sql, /idx_payments_paymob_order/i);
      assert.match(sql, /NOTIFY\s+pgrst\s*,\s*'reload schema'/i);
    });

    it('[Tier 2] [F2] incremental delta migration is strictly additive/idempotent (no destructive DROP TABLE)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 2)) return;
      const sql = stripSqlComments(readSql(DELTA_20261204_PATH));
      assert.doesNotMatch(sql, /\bDROP\s+TABLE\b/i, 'Delta migration must never DROP tables');
      assert.match(sql, /DROP\s+NOT\s+NULL/i, 'Delta migration must relax legacy user_name/user_email NOT NULL if present');
    });

    it('[Tier 3] [F1+F2] delta migration + 20261203 migration aligns with FULL_DATABASE_SCHEMA.sql additions', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 3)) return;
      const fullSql = stripSqlComments(readSql(FULL_SCHEMA_PATH));
      const deltaSql = stripSqlComments(readSql(DELTA_20261204_PATH));
      for (const symbol of ['book-audios', 'book-covers', 'idx_payments_paymob_order', 'idx_payments_idempotency', 'handle_new_user']) {
        assert.match(fullSql, new RegExp(symbol, 'i'), `FULL_DATABASE_SCHEMA.sql missing ${symbol}`);
        assert.match(deltaSql, new RegExp(symbol, 'i'), `20261204_schema_alignment_delta.sql missing ${symbol}`);
      }
    });
  });

  describe('F3 — Supabase Silent { error } Elimination', () => {
    it('[Tier 1] [F3] server.ts checks { error } on awaited non-booklet Supabase mutations (M1)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const content = fs.readFileSync(path.resolve(ROOT, 'server.ts'), 'utf8');
      const lines = content.split(/\r?\n/);
      const unchecked: string[] = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!/await\s+supabase\.from\(/.test(line)) continue;
        // Skip booklet/chapter_pages/chapter_exercises mutations assigned to M2/F9
        let stmt = line;
        let j = i;
        while (!stmt.includes(';') && j + 1 < Math.min(lines.length, i + 15)) {
          j += 1;
          stmt += '\n' + lines[j];
        }
        if (/supabase\.from\(\s*['"](?:chapter_pages|chapter_exercises)['"]\s*\)/.test(stmt)) continue;
        if (
          /supabase\.from\(\s*['"]books['"]\s*\)\.update\(\s*\{[^}]*(?:chapters|pregeneration_status|page_offset)/.test(
            stmt
          )
        ) {
          continue;
        }
        if (/\.(insert|update|upsert|delete)\s*\(/.test(stmt)) {
          const assignsError = /\{\s*[^}]*\berror\b[^}]*\}\s*=/.test(stmt) || /\bconst\s+\w+\s*=\s*await\s+supabase\.from/.test(stmt);
          if (!assignsError) {
            unchecked.push(`server.ts:${i + 1}: ${line.trim()}`);
          }
        }
      }

      assert.deepStrictEqual(
        unchecked,
        [],
        `Found unchecked non-booklet Supabase mutation(s) in server.ts:\n${unchecked.join('\n')}`
      );
    });

    it('[Tier 1] [F3] frontend Supabase mutations in App.tsx, AuthModal.tsx, QuizSection.tsx check { error } (M1)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M1', 1)) return;
      const targetFiles = [
        'src/App.tsx',
        'src/components/AuthModal.tsx',
        'src/components/QuizSection.tsx',
      ];
      const unchecked: string[] = [];

      for (const rel of targetFiles) {
        const abs = path.resolve(ROOT, rel);
        if (!fs.existsSync(abs)) continue;
        const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!/await\s+supabase\.from\(/.test(line)) continue;
          let stmt = line;
          let j = i;
          while (!stmt.includes(';') && j + 1 < Math.min(lines.length, i + 12)) {
            j += 1;
            stmt += '\n' + lines[j];
          }
          if (/\.(insert|update|upsert|delete)\s*\(/.test(stmt)) {
            const checksErr = /\{\s*[^}]*\berror\b[^}]*\}\s*=/.test(stmt) || /\bconst\s+\w+\s*=\s*await\s+supabase\.from/.test(stmt);
            if (!checksErr) {
              unchecked.push(`${rel}:${i + 1}: ${line.trim()}`);
            }
          }
        }
      }

      assert.deepStrictEqual(
        unchecked,
        [],
        `Found unchecked Supabase mutation(s) in frontend:\n${unchecked.join('\n')}`
      );
    });

    it('[Tier 1] [F3+F9] booklet/exercise Supabase mutations in server.ts & BookDetailsRoute.tsx check { error } (M2)', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      const unchecked: string[] = [];
      const files = ['server.ts', 'src/routes/BookDetailsRoute.tsx'];

      for (const rel of files) {
        const abs = path.resolve(ROOT, rel);
        if (!fs.existsSync(abs)) continue;
        const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!/await\s+supabase\.from\(/.test(line)) continue;
          let stmt = line;
          let j = i;
          while (!stmt.includes(';') && j + 1 < Math.min(lines.length, i + 15)) {
            j += 1;
            stmt += '\n' + lines[j];
          }
          if (/\.(insert|update|upsert|delete)\s*\(/.test(stmt)) {
            const checksErr = /\{\s*[^}]*\berror\b[^}]*\}\s*=/.test(stmt) || /\bconst\s+\w+\s*=\s*await\s+supabase\.from/.test(stmt);
            if (!checksErr) {
              unchecked.push(`${rel}:${i + 1}: ${line.trim()}`);
            }
          }
        }
      }

      assert.deepStrictEqual(
        unchecked,
        [],
        `Found unchecked booklet/route Supabase mutation(s):\n${unchecked.join('\n')}`
      );
    });
  });

  describe('F11 — Audit Verification Report (Reports 01–03)', () => {
    it('[Tier 1] [F11] VERIFICATION_REPORT.md exists and maps Reports 01, 02, and 03 to file:line evidence', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 1)) return;
      assert.ok(fs.existsSync(VERIFICATION_REPORT_PATH), 'docs/audit-reports/VERIFICATION_REPORT.md must exist');
      const md = fs.readFileSync(VERIFICATION_REPORT_PATH, 'utf8');
      assert.match(md, /01_supabase_database_audit|Audit\s*0?1/i);
      assert.match(md, /02_books_lessons_exercises_solutions|Audit\s*0?2/i);
      assert.match(md, /03_stickman_and_gemini_models_research|Audit\s*0?3/i);
      assert.match(md, /server\.ts:\d+/);
    });

    it('[Tier 2] [F11] file paths cited in VERIFICATION_REPORT.md exist in the repository', (t) => {
      if (!requireMilestoneOrSkip(t, 'M2', 2)) return;
      assert.ok(fs.existsSync(VERIFICATION_REPORT_PATH), 'VERIFICATION_REPORT.md must exist');
      const md = fs.readFileSync(VERIFICATION_REPORT_PATH, 'utf8');
      const citedFiles = new Set<string>();
      for (const m of md.matchAll(/\b((?:server|src|explainroo|supabase\/migrations|docs\/audit-reports)\/[a-zA-Z0-9_./-]+\.(?:ts|tsx|js|sql|md)|server\.ts):\d+/g)) {
        citedFiles.add(m[1]);
      }
      assert.ok(citedFiles.size >= 5, 'VERIFICATION_REPORT.md must cite >= 5 concrete file:line references');
      for (const rel of citedFiles) {
        assert.ok(fs.existsSync(path.resolve(ROOT, rel)), `Cited file does not exist: ${rel}`);
      }
    });
  });
});
