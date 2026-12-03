import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const fullSchemaSql = fs.readFileSync(
  path.join(ROOT, 'supabase', 'migrations', 'FULL_DATABASE_SCHEMA.sql'),
  'utf-8'
);
const deltaSql = fs.readFileSync(
  path.join(ROOT, 'supabase', 'migrations', '20261204_schema_alignment_delta.sql'),
  'utf-8'
);

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Supabase Schema & Delta Migration Alignment (F1 & F2)', () => {
  it('enables uuid-ossp and pgcrypto extensions in both SQL files', () => {
    for (const sql of [fullSchemaSql, deltaSql]) {
      assert.match(sql, /CREATE EXTENSION IF NOT EXISTS "uuid-ossp"/i);
      assert.match(sql, /CREATE EXTENSION IF NOT EXISTS "pgcrypto"/i);
    }
  });

  it('aligns support_tickets with TEXT PK, nullable legacy fields, pending default, and all 7 active columns', () => {
    const requiredCols = [
      'id TEXT PRIMARY KEY',
      'user_id TEXT',
      'user_name TEXT',
      'user_email TEXT',
      'full_name TEXT',
      'email TEXT',
      'phone_whatsapp TEXT',
      'priority TEXT DEFAULT \'normal\'',
      'attachment_url TEXT',
      'role TEXT DEFAULT \'student\'',
      'status TEXT DEFAULT \'pending\'',
      'admin_reply TEXT',
      'admin_notes TEXT',
      'resolved_at TIMESTAMPTZ',
    ];
    for (const col of requiredCols) {
      assert.ok(fullSchemaSql.includes(col), `FULL_DATABASE_SCHEMA.sql missing support_tickets column: ${col}`);
    }
    assert.match(deltaSql, /ALTER TABLE public\.support_tickets[\s\S]*ADD COLUMN IF NOT EXISTS full_name TEXT/i);
    assert.match(deltaSql, /ADD COLUMN IF NOT EXISTS admin_notes TEXT/i);
    assert.match(deltaSql, /DROP NOT NULL/i);
  });

  it('declares withdrawals FK to public.profiles(id) and device_sessions uniqueness', () => {
    assert.match(
      fullSchemaSql,
      /CREATE TABLE IF NOT EXISTS public\.withdrawals[\s\S]*?user_id UUID REFERENCES public\.profiles\(id\) ON DELETE CASCADE/i
    );
    assert.match(
      fullSchemaSql,
      /CREATE TABLE IF NOT EXISTS public\.device_sessions[\s\S]*?UNIQUE \(user_id, device_id\)/i
    );
    assert.match(deltaSql, /withdrawals_user_id_fkey/i);
    assert.match(deltaSql, /idx_device_sessions_user_device/i);
  });

  it('provisions all 4 public storage buckets and storage.objects RLS policies in both SQL files', () => {
    const buckets = ['booklets', 'book-pages', 'book-audios', 'book-covers'];
    for (const bucket of buckets) {
      assert.ok(
        fullSchemaSql.includes(`'${bucket}'`),
        `FULL_DATABASE_SCHEMA.sql missing bucket '${bucket}'`
      );
      assert.ok(
        deltaSql.includes(`'${bucket}'`),
        `20261204_schema_alignment_delta.sql missing bucket '${bucket}'`
      );
    }
    assert.match(fullSchemaSql, /ON CONFLICT \(id\) DO UPDATE SET public = true/i);
    assert.match(deltaSql, /ON CONFLICT \(id\) DO UPDATE SET public = true/i);
    assert.match(fullSchemaSql, /ON storage\.objects FOR ALL TO public/i);
    assert.match(deltaSql, /ON storage\.objects FOR ALL TO public/i);
  });

  it('includes handle_new_user() auth trigger and operational/unique indexes plus PostgREST reload', () => {
    for (const sql of [fullSchemaSql, deltaSql]) {
      assert.match(sql, /CREATE OR REPLACE FUNCTION public\.handle_new_user\(\)/i);
      assert.match(sql, /SECURITY DEFINER SET search_path = public/i);
      assert.match(sql, /CREATE TRIGGER on_auth_user_created/i);
      assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency/i);
      assert.match(sql, /CREATE INDEX IF NOT EXISTS idx_payments_paymob_order/i);
      assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_pages_book_physical/i);
      assert.match(sql, /NOTIFY pgrst, 'reload schema';/i);
    }
  });

  it('has zero ghost tables or undeclared storage buckets across server.ts, server/, and src/', () => {
    const definedTables = new Set<string>();
    for (const m of fullSchemaSql.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/gi)) {
      definedTables.add(m[1]);
    }
    const definedBuckets = new Set(['booklets', 'book-pages', 'book-audios', 'book-covers']);

    const files = [
      path.join(ROOT, 'server.ts'),
      ...collectTsFiles(path.join(ROOT, 'server')),
      ...collectTsFiles(path.join(ROOT, 'src')),
    ];

    const missingTables: string[] = [];
    const missingBuckets: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      for (const m of content.matchAll(/supabase\s*(?:\n\s*)?\.from\(\s*['"]([a-z0-9_]+)['"]\s*\)/gi)) {
        if (!definedTables.has(m[1])) {
          missingTables.push(`${path.relative(ROOT, file)} -> ${m[1]}`);
        }
      }
      for (const m of content.matchAll(/\.storage\s*(?:\n\s*)?\.from\(\s*['"]([a-z0-9_-]+)['"]\s*\)/gi)) {
        if (!definedBuckets.has(m[1])) {
          missingBuckets.push(`${path.relative(ROOT, file)} -> ${m[1]}`);
        }
      }
    }

    assert.deepStrictEqual(missingTables, [], `Undeclared tables referenced: ${missingTables.join(', ')}`);
    assert.deepStrictEqual(missingBuckets, [], `Undeclared storage buckets referenced: ${missingBuckets.join(', ')}`);
  });
});
