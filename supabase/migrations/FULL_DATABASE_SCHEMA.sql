-- ============================================================================
-- Osera AI Ebook Platform - COMPLETE STANDALONE SUPABASE SCHEMA
-- Generated: 2026-12-03 (Aligned 2026-12-04)
-- Purpose  : Full idempotent database, auth trigger, indexes & storage setup
--            for a fresh Supabase project. Includes all 27 tables, indexes,
--            RLS policies, auth trigger, and Storage buckets
--            ('booklets', 'book-pages', 'book-audios', 'book-covers').
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'student',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  phone TEXT,
  study_streak INT4 DEFAULT 0,
  xp_points INT4 DEFAULT 0,
  last_study_date DATE,
  badges JSONB DEFAULT '[]'::jsonb,
  current_device_id TEXT,
  is_blocked BOOLEAN DEFAULT false,
  wallet_balance NUMERIC DEFAULT 0,
  total_study_minutes INT4 DEFAULT 0,
  last_active_date DATE
);

-- ----------------------------------------------------------------------------
-- 2. books
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  author_name TEXT,
  category TEXT,
  tags TEXT[],
  price NUMERIC DEFAULT 0,
  is_external BOOLEAN DEFAULT false,
  external_url TEXT,
  is_published BOOLEAN DEFAULT false,
  thumbnail_url TEXT,
  rating NUMERIC DEFAULT 5,
  reviews_count INT4 DEFAULT 0,
  chapters JSONB DEFAULT '[]'::jsonb,
  mind_map JSONB,
  question_bank JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  author_id UUID,
  approval_status TEXT DEFAULT 'approved',
  admin_rejection_reason TEXT,
  edit_request_notes TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  is_stem_enhanced BOOLEAN DEFAULT false,
  academic_system TEXT,
  education_level TEXT,
  preview_video_url TEXT,
  academic_year TEXT,
  grade_level TEXT,
  semester TEXT,
  subcategory TEXT,
  curriculum_explanation JSONB,
  curriculum_mindmap JSONB,
  language VARCHAR DEFAULT 'ar',
  is_language_learning BOOLEAN DEFAULT false,
  target_learning_language VARCHAR,
  exams JSONB DEFAULT '[]'::jsonb,
  pregeneration_status TEXT,
  pregeneration_percent INT4 DEFAULT 0,
  curriculum_stage TEXT,
  has_voice_narrator BOOLEAN DEFAULT true,
  has_interactive_lab BOOLEAN DEFAULT false,
  extracted_images JSONB DEFAULT '[]'::jsonb,
  blueprint JSONB,
  source_file_url TEXT,
  original_text TEXT,
  total_pages INT4 DEFAULT 0,
  has_dual_canvas BOOLEAN DEFAULT true,
  page_offset INT4 DEFAULT 0,
  last_processed_page INT4 DEFAULT 0,
  is_fully_completed BOOLEAN DEFAULT false,
  is_blocked_by_admin BOOLEAN DEFAULT false
);

-- ----------------------------------------------------------------------------
-- 3. chapter_pages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chapter_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  page_number INT4 NOT NULL,
  image_url TEXT NOT NULL,
  page_label TEXT,
  width INT4,
  height INT4,
  page_type TEXT DEFAULT 'study',
  heading TEXT,
  physical_page_number INT4,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (book_id, chapter_id, page_number)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_pages_book_physical
  ON public.chapter_pages (book_id, physical_page_number)
  WHERE physical_page_number IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 4. chapter_paragraphs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chapter_paragraphs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  paragraph_order INT4 NOT NULL,
  paragraph_title TEXT,
  original_text TEXT NOT NULL,
  summary_capsule TEXT,
  audio_url TEXT,
  audio_duration_seconds INT4,
  key_terms JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. chapter_exercises
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chapter_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  page_source INT4,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL DEFAULT 'mcq',
  options JSONB DEFAULT '[]'::jsonb,
  model_answer TEXT NOT NULL,
  rubric_criteria JSONB DEFAULT '[]'::jsonb,
  max_score NUMERIC DEFAULT 10,
  is_generated BOOLEAN DEFAULT false,
  difficulty TEXT DEFAULT 'medium',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chapter_exercises_book_chapter_page
  ON public.chapter_exercises (book_id, chapter_id, page_source);

-- ----------------------------------------------------------------------------
-- 6. student_exercise_submissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_exercise_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  question_id UUID,
  student_id TEXT NOT NULL,
  student_answer TEXT NOT NULL,
  score NUMERIC DEFAULT 0,
  max_score NUMERIC DEFAULT 10,
  is_passed BOOLEAN DEFAULT false,
  ai_feedback TEXT,
  strengths JSONB DEFAULT '[]'::jsonb,
  missing_points JSONB DEFAULT '[]'::jsonb,
  model_correction TEXT,
  submitted_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. purchases & 8. user_purchases & 9. payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  book_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  payment_method TEXT,
  reference_number TEXT,
  sender_phone TEXT,
  amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'completed'
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  user_email TEXT,
  book_id TEXT NOT NULL,
  book_title TEXT,
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EGP',
  gateway TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  transaction_ref TEXT,
  paymob_order_id TEXT,
  paypal_order_id TEXT,
  sender_phone TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  idempotency_key TEXT,
  hmac_signature TEXT,
  fulfilled_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.user_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  book_id TEXT NOT NULL,
  payment_id UUID,
  access_type TEXT NOT NULL DEFAULT 'lifetime',
  granted_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, book_id)
);

-- ----------------------------------------------------------------------------
-- 10. vouchers & 11. wallet_transactions & 12. withdrawals & 13. instructor_payout_requests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  book_id UUID,
  created_by TEXT,
  author_name TEXT,
  discount_percent NUMERIC DEFAULT 100,
  is_used BOOLEAN DEFAULT false,
  used_by TEXT,
  used_by_user_id UUID,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  voucher_type TEXT DEFAULT 'book_access',
  credit_amount NUMERIC DEFAULT 0,
  price_printed NUMERIC DEFAULT 0,
  commission_rate NUMERIC DEFAULT 15,
  commission_amount NUMERIC DEFAULT 0,
  created_by_user_id UUID,
  is_cancelled BOOLEAN DEFAULT false,
  cancelled_at TIMESTAMPTZ,
  cancellation_deadline TIMESTAMPTZ,
  max_uses INT4 DEFAULT 1,
  current_uses INT4 DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_by_name TEXT,
  target_role TEXT,
  batch_id TEXT
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  transaction_type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL,
  description TEXT,
  reference_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  book_id TEXT
);

CREATE TABLE IF NOT EXISTS public.withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  payout_method TEXT NOT NULL,
  payout_details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_name TEXT,
  user_email TEXT,
  reference_number TEXT,
  admin_note TEXT
);

CREATE TABLE IF NOT EXISTS public.instructor_payout_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id TEXT NOT NULL,
  instructor_name TEXT,
  instructor_email TEXT,
  amount NUMERIC NOT NULL,
  platform_fee NUMERIC NOT NULL DEFAULT 0,
  net_amount NUMERIC NOT NULL,
  method TEXT NOT NULL,
  account_details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  requested_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- 14. platform_settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'default_settings',
  brand_name TEXT NOT NULL DEFAULT 'أوسيرا AI',
  brand_subtitle TEXT NOT NULL DEFAULT 'منصة التعليم الذكي',
  brand_logo_url TEXT,
  company_name TEXT NOT NULL DEFAULT 'Osera AI',
  founder_name TEXT NOT NULL DEFAULT 'Osera Team',
  support_phone TEXT NOT NULL DEFAULT '',
  support_email TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  copyright_text TEXT NOT NULL DEFAULT '© Osera AI',
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now(),
  platform_commission_rate NUMERIC DEFAULT 15,
  min_withdrawal_amount NUMERIC DEFAULT 100,
  book_generation_cost NUMERIC DEFAULT 50,
  allow_wallet_payment BOOLEAN DEFAULT true
);

INSERT INTO public.platform_settings (id) VALUES ('default_settings') ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 15. quiz_attempts & 16. ai_essay_submissions & 17. ai_tutor_queries
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  book_id UUID,
  score NUMERIC NOT NULL,
  total_questions INT4 NOT NULL,
  answers_log JSONB DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_essay_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  book_id UUID,
  chapter_id TEXT,
  question TEXT NOT NULL,
  model_answer TEXT,
  student_answer TEXT NOT NULL,
  ai_score NUMERIC NOT NULL,
  max_score NUMERIC DEFAULT 10,
  ai_feedback TEXT,
  ideal_points_covered JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_tutor_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  book_id UUID,
  chapter_title TEXT,
  selected_text TEXT NOT NULL,
  query_type TEXT,
  ai_explanation TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 18. reels & 19. edu_reels & 20. reel_interactions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID,
  chapter_id TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  style_type TEXT NOT NULL DEFAULT 'shakhbata',
  duration_seconds INT4 NOT NULL DEFAULT 60,
  audio_url TEXT,
  narration_script TEXT NOT NULL DEFAULT '',
  word_timings JSONB DEFAULT '[]'::jsonb,
  visual_cards JSONB DEFAULT '[]'::jsonb,
  interactive_quiz JSONB,
  likes_count INT4 DEFAULT 0,
  views_count INT4 DEFAULT 0,
  completions_count INT4 DEFAULT 0,
  is_public_teaser BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  hook_headline TEXT,
  key_takeaway TEXT,
  xp_reward INT4 DEFAULT 10,
  voice TEXT,
  scenes JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS public.edu_reels (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL,
  chapter_id TEXT,
  title TEXT NOT NULL,
  hook TEXT NOT NULL,
  script TEXT NOT NULL,
  audio_url TEXT,
  style JSONB DEFAULT '{}'::jsonb,
  scenes JSONB DEFAULT '[]'::jsonb,
  is_published BOOLEAN DEFAULT true,
  author_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reel_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  reel_id UUID,
  watch_time_seconds NUMERIC DEFAULT 0,
  is_completed BOOLEAN DEFAULT false,
  is_liked BOOLEAN DEFAULT false,
  quiz_answered BOOLEAN DEFAULT false,
  quiz_is_correct BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 21. device_sessions & 22. study_sessions & 23. student_preferences & 24. student_telemetry
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.device_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  device_id TEXT NOT NULL,
  device_name TEXT,
  ip_address TEXT,
  user_agent TEXT,
  last_active_at TIMESTAMPTZ DEFAULT now(),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, device_id)
);

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  book_id UUID,
  chapter_id TEXT,
  duration_minutes INT4 DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_preferences (
  user_id UUID PRIMARY KEY,
  education_level TEXT,
  academic_system TEXT,
  preferred_topics JSONB DEFAULT '[]'::jsonb,
  preferred_styles JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL,
  student_name TEXT,
  student_email TEXT,
  book_id TEXT NOT NULL,
  book_title TEXT,
  chapter_id TEXT NOT NULL,
  chapter_title TEXT,
  active_reading_seconds INT4 DEFAULT 0,
  audio_listened_seconds INT4 DEFAULT 0,
  quiz_attempts JSONB DEFAULT '[]'::jsonb,
  last_active TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 25. teacher_tickets & 26. support_tickets & 27. ai_pedagogical_memory
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id TEXT NOT NULL,
  book_title TEXT,
  chapter_id TEXT NOT NULL,
  chapter_title TEXT,
  instructor_id TEXT,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_email TEXT,
  selected_snippet TEXT,
  question_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  teacher_answer TEXT,
  teacher_audio_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  answered_at TIMESTAMPTZ
);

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

CREATE TABLE IF NOT EXISTS public.ai_pedagogical_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject TEXT NOT NULL,
  grade_level TEXT NOT NULL DEFAULT 'عام',
  mistake_pattern TEXT NOT NULL,
  correction_rule TEXT NOT NULL,
  source_context TEXT,
  severity TEXT DEFAULT 'medium',
  applied_count INT4 DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 28. student_activity_scores
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_activity_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  score NUMERIC NOT NULL DEFAULT 0,
  total_points NUMERIC NOT NULL DEFAULT 10,
  percentage NUMERIC NOT NULL DEFAULT 0,
  is_passed BOOLEAN NOT NULL DEFAULT false,
  archetype TEXT,
  time_spent_seconds INT4 DEFAULT 0,
  answers JSONB DEFAULT '{}'::jsonb,
  attempts_count INT4 DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ----------------------------------------------------------------------------
-- OPERATIONAL & UNIQUE INDEXES (31+ IDEMPOTENT INDEXES)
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
-- AUTH TRIGGER: AUTOMATIC PROFILE CREATION FOR SUPABASE AUTH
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

-- ----------------------------------------------------------------------------
-- RLS ENABLEMENT & POLICIES
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'books', 'chapter_pages', 'chapter_paragraphs', 'chapter_exercises',
    'student_exercise_submissions', 'purchases', 'payments', 'user_purchases',
    'vouchers', 'wallet_transactions', 'withdrawals', 'instructor_payout_requests',
    'platform_settings', 'quiz_attempts', 'ai_essay_submissions', 'ai_tutor_queries',
    'reels', 'edu_reels', 'reel_interactions', 'device_sessions', 'study_sessions',
    'student_preferences', 'student_telemetry', 'teacher_tickets', 'support_tickets',
    'ai_pedagogical_memory'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Allow all %I" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "Allow all %I" ON public.%I FOR ALL TO public USING (true) WITH CHECK (true);', tbl, tbl);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS ('booklets', 'book-pages', 'book-audios', 'book-covers')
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

NOTIFY pgrst, 'reload schema';
