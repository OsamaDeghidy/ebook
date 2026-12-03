-- ============================================================================
-- Migration: 20261203_production_audit_fixes.sql
-- Purpose  : Align live Supabase 26-table schema with production backend & R1/R2 fixes.
-- Safety   : 100% Idempotent (IF NOT EXISTS / DROP POLICY IF EXISTS). Safe to re-run.
-- ============================================================================

-- 1. جدول books: إضافة عمود الحظر الإداري المفقود
ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS is_blocked_by_admin BOOLEAN DEFAULT false;

-- 2. جدول chapter_pages: إضافة أعمدة تصنيف الصفحة والعنوان ورقم الصفحة الفيزيائي
ALTER TABLE public.chapter_pages
  ADD COLUMN IF NOT EXISTS page_type TEXT DEFAULT 'study',
  ADD COLUMN IF NOT EXISTS heading TEXT,
  ADD COLUMN IF NOT EXISTS physical_page_number INT4;

-- فهرس فريد جزئي يمنع تكرار إسناد نفس الصفحة الفيزيائية لأكثر من فصل داخل نفس الكتاب
CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_pages_book_physical
  ON public.chapter_pages (book_id, physical_page_number)
  WHERE physical_page_number IS NOT NULL;

-- 3. جدول chapter_exercises: فهرس لتسريع تنظيف وإعادة استخراج تمارين الصفحة دون تكرار
CREATE INDEX IF NOT EXISTS idx_chapter_exercises_book_chapter_page
  ON public.chapter_exercises (book_id, chapter_id, page_source);

-- 4. جدول withdrawals: إضافة عمود updated_at لتعمل مسارات الاعتماد والرفض بنجاح
ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 5. جدول support_tickets: إنشاء جدول تذاكر الدعم الفني العام (بدلاً من الجدول الشبحي)
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT,
  user_email TEXT,
  subject TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  message TEXT NOT NULL,
  status TEXT DEFAULT 'open',
  admin_reply TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all support tickets" ON public.support_tickets;
CREATE POLICY "Allow all support tickets"
  ON public.support_tickets
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

-- 6. استكمال سياسات RLS الناقصة لعمليات التحديث والحذف في الجداول التشغيلية
-- (يضمن عمل الخادم حتى قبل حقن SUPABASE_SERVICE_ROLE_KEY)

DROP POLICY IF EXISTS "System manage student telemetry" ON public.student_telemetry;
CREATE POLICY "System manage student telemetry"
  ON public.student_telemetry
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "System manage teacher tickets" ON public.teacher_tickets;
CREATE POLICY "System manage teacher tickets"
  ON public.teacher_tickets
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "System manage ai pedagogical memory" ON public.ai_pedagogical_memory;
CREATE POLICY "System manage ai pedagogical memory"
  ON public.ai_pedagogical_memory
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "System manage student exercise submissions" ON public.student_exercise_submissions;
CREATE POLICY "System manage student exercise submissions"
  ON public.student_exercise_submissions
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "System manage instructor payout requests" ON public.instructor_payout_requests;
CREATE POLICY "System manage instructor payout requests"
  ON public.instructor_payout_requests
  FOR ALL
  TO public
  USING (true)
  WITH CHECK (true);
