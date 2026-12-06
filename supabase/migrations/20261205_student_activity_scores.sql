-- ==============================================================================
-- Migration: Student Activity Scores & Decoupling from Master Curriculum
-- Date: 2026-12-05
-- Purpose: Store individual student interactive activity submissions in a dedicated
--          table rather than mutating the master curriculum in the global `books` table.
-- ==============================================================================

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
    time_spent_seconds INTEGER DEFAULT 0,
    answers JSONB DEFAULT '{}'::jsonb,
    attempts_count INTEGER DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Fast lookup index for student progress queries
CREATE INDEX IF NOT EXISTS idx_student_activity_scores_student_book_chapter
    ON public.student_activity_scores (student_id, book_id, chapter_id);

-- Lookup index for teacher analytics
CREATE INDEX IF NOT EXISTS idx_student_activity_scores_book_chapter
    ON public.student_activity_scores (book_id, chapter_id);

-- Enable Row Level Security (RLS)
ALTER TABLE public.student_activity_scores ENABLE ROW LEVEL SECURITY;

-- Service Role Key has full access
CREATE POLICY "Service role full access on student_activity_scores"
    ON public.student_activity_scores
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Authenticated users can read their own activity scores
CREATE POLICY "Users can read own student activity scores"
    ON public.student_activity_scores
    FOR SELECT
    TO authenticated
    USING (
        student_id = auth.uid()::text
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
    );

-- Authenticated students can insert/record their own activity scores
CREATE POLICY "Students can insert own activity scores"
    ON public.student_activity_scores
    FOR INSERT
    TO authenticated
    WITH CHECK (
        student_id = auth.uid()::text
        OR student_id LIKE 'student-%'
    );

-- Allow public read/write if anon key is used by frontend fallback
CREATE POLICY "Anon fallback read on student_activity_scores"
    ON public.student_activity_scores
    FOR SELECT
    TO anon
    USING (true);

CREATE POLICY "Anon fallback insert on student_activity_scores"
    ON public.student_activity_scores
    FOR INSERT
    TO anon
    WITH CHECK (true);
