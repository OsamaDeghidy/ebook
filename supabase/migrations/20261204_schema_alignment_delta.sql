-- ============================================================================
-- Migration: 20261204_schema_alignment_delta.sql
-- Purpose  : Idempotent incremental delta migration beyond
--            20261203_production_audit_fixes.sql to align live Supabase DB
--            with FULL_DATABASE_SCHEMA.sql and all runtime bindings.
-- Safety   : 100% Idempotent (IF NOT EXISTS / OR REPLACE / ON CONFLICT / DO $$).
-- ============================================================================

SET lock_timeout = '10s';

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. support_tickets alignment (keep id TEXT PK matching server.ts ticket_*)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT,
  user_email TEXT,
  full_name TEXT,
  email TEXT,
  phone_whatsapp TEXT,
  subject TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  priority TEXT DEFAULT 'normal',
  message TEXT NOT NULL,
  attachment_url TEXT,
  role TEXT DEFAULT 'student',
  status TEXT DEFAULT 'pending',
  admin_reply TEXT,
  admin_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone_whatsapp TEXT,
  ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS admin_notes TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'support_tickets'
      AND column_name = 'user_name' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.support_tickets ALTER COLUMN user_name DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'support_tickets'
      AND column_name = 'user_email' AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.support_tickets ALTER COLUMN user_email DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'support_tickets'
      AND column_name = 'status'
  ) THEN
    ALTER TABLE public.support_tickets ALTER COLUMN status SET DEFAULT 'pending';
  END IF;
END $$;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all support tickets" ON public.support_tickets;
CREATE POLICY "Allow all support tickets"
  ON public.support_tickets
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 2. withdrawals foreign key to public.profiles(id) for PostgREST join
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'withdrawals'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.withdrawals'::regclass
      AND contype = 'f'
  ) THEN
    ALTER TABLE public.withdrawals
      ADD CONSTRAINT withdrawals_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE NOT VALID;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. device_sessions unique constraint / index parity
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'device_sessions'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.device_sessions'::regclass
      AND contype = 'u'
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_device_sessions_user_device
      ON public.device_sessions (user_id, device_id);
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. Missing operational & unique indexes (idempotent)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_books_approval
  ON public.books (approval_status, is_published);

CREATE INDEX IF NOT EXISTS idx_chapter_pages_lookup
  ON public.chapter_pages (book_id, chapter_id, page_number);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_pages_book_physical
  ON public.chapter_pages (book_id, physical_page_number)
  WHERE physical_page_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chapter_paragraphs_order
  ON public.chapter_paragraphs (book_id, chapter_id, paragraph_order);

CREATE INDEX IF NOT EXISTS idx_chapter_exercises_lookup
  ON public.chapter_exercises (book_id, chapter_id);

CREATE INDEX IF NOT EXISTS idx_chapter_exercises_book_chapter_page
  ON public.chapter_exercises (book_id, chapter_id, page_source);

CREATE INDEX IF NOT EXISTS idx_student_submissions_lookup
  ON public.student_exercise_submissions (student_id, book_id, chapter_id);

CREATE INDEX IF NOT EXISTS idx_purchases_user_book
  ON public.purchases (user_id, book_id);

CREATE INDEX IF NOT EXISTS idx_user_purchases_user_book
  ON public.user_purchases (user_id, book_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idempotency
  ON public.payments (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_paymob_order
  ON public.payments (paymob_order_id)
  WHERE paymob_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_user_created
  ON public.payments (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vouchers_code
  ON public.vouchers (code);

CREATE INDEX IF NOT EXISTS idx_vouchers_creator
  ON public.vouchers (created_by, is_used);

CREATE INDEX IF NOT EXISTS idx_vouchers_is_used
  ON public.vouchers (is_used);

CREATE INDEX IF NOT EXISTS idx_vouchers_book_id
  ON public.vouchers (book_id);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user
  ON public.wallet_transactions (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user
  ON public.withdrawals (user_id, status);

CREATE INDEX IF NOT EXISTS idx_withdrawals_ref
  ON public.withdrawals (reference_number)
  WHERE reference_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payouts_instructor
  ON public.instructor_payout_requests (instructor_id, status);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user
  ON public.quiz_attempts (user_id);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_book
  ON public.quiz_attempts (book_id);

CREATE INDEX IF NOT EXISTS idx_ai_essay_user
  ON public.ai_essay_submissions (user_id, book_id);

CREATE INDEX IF NOT EXISTS idx_reels_book_id
  ON public.reels (book_id);

CREATE INDEX IF NOT EXISTS idx_reels_book_chapter
  ON public.reels (book_id, chapter_id);

CREATE INDEX IF NOT EXISTS idx_reels_style_views
  ON public.reels (style_type, views_count DESC);

CREATE INDEX IF NOT EXISTS idx_reel_interactions_user
  ON public.reel_interactions (user_id, reel_id);

CREATE INDEX IF NOT EXISTS idx_device_sessions_user
  ON public.device_sessions (user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_study_sessions_user_book
  ON public.study_sessions (user_id, book_id);

CREATE INDEX IF NOT EXISTS idx_telemetry_book_student
  ON public.student_telemetry (book_id, student_id);

CREATE INDEX IF NOT EXISTS idx_telemetry_last_active
  ON public.student_telemetry (last_active DESC);

CREATE INDEX IF NOT EXISTS idx_tickets_instructor_status
  ON public.teacher_tickets (instructor_id, status);

CREATE INDEX IF NOT EXISTS idx_tickets_student
  ON public.teacher_tickets (student_id);

CREATE INDEX IF NOT EXISTS idx_support_tickets_status_created
  ON public.support_tickets (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_pedagogical_memory_subject
  ON public.ai_pedagogical_memory (subject, source_context);

-- ----------------------------------------------------------------------------
-- 5. Storage buckets ('booklets', 'book-pages', 'book-audios', 'book-covers')
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('booklets', 'booklets', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('book-pages', 'book-pages', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('book-audios', 'book-audios', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('book-covers', 'book-covers', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Access booklets" ON storage.objects;
DROP POLICY IF EXISTS "Public Access osera storage buckets" ON storage.objects;
CREATE POLICY "Public Access osera storage buckets"
  ON storage.objects FOR ALL TO public
  USING (bucket_id IN ('booklets', 'book-pages', 'book-audios', 'book-covers'))
  WITH CHECK (bucket_id IN ('booklets', 'book-pages', 'book-audios', 'book-covers'));

-- ----------------------------------------------------------------------------
-- 6. Auth trigger parity (safe idempotent)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    COALESCE(new.raw_user_meta_data->>'role', 'student')
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    role = COALESCE(public.profiles.role, EXCLUDED.role);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

NOTIFY pgrst, 'reload schema';
