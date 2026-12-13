
CREATE TABLE IF NOT EXISTS public.campus_gigs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    seller_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    university_domain TEXT NOT NULL,

    gig_type TEXT NOT NULL
        CHECK (gig_type IN ('study_notes', 'record_writing')),

    title TEXT NOT NULL
        CHECK (char_length(title) BETWEEN 5 AND 120),

    subject TEXT NOT NULL,
    department TEXT NOT NULL,

    semester INTEGER NOT NULL
        CHECK (semester BETWEEN 1 AND 8),

    description TEXT NOT NULL
        CHECK (char_length(description) BETWEEN 20 AND 2000),

    price NUMERIC(10,2) NOT NULL
        CHECK (price >= 0),

    file_path TEXT,

    preview_path TEXT,

    content_policy_acknowledged BOOLEAN
        NOT NULL DEFAULT FALSE,

    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'archived')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_published_content
        CHECK (
            status <> 'published'
            OR content_policy_acknowledged = TRUE
        )
);

-- Enable security
ALTER TABLE public.campus_gigs
ENABLE ROW LEVEL SECURITY;

-- View published gigs from the same university
CREATE POLICY "Students view university gigs"
ON public.campus_gigs
FOR SELECT
TO authenticated
USING (
    status = 'published'
    AND university_domain = (
        SELECT p.university_domain
        FROM public.profiles p
        WHERE p.id = auth.uid()
    )
    OR seller_id = auth.uid()
);

-- Students create their own listings
CREATE POLICY "Students create own gigs"
ON public.campus_gigs
FOR INSERT
TO authenticated
WITH CHECK (
    seller_id = auth.uid()
    AND university_domain = (
        SELECT p.university_domain
        FROM public.profiles p
        WHERE p.id = auth.uid()
    )
);

-- Students update their own listings
CREATE POLICY "Students update own gigs"
ON public.campus_gigs
FOR UPDATE
TO authenticated
USING (seller_id = auth.uid())
WITH CHECK (
    seller_id = auth.uid()
    AND university_domain = (
        SELECT p.university_domain
        FROM public.profiles p
        WHERE p.id = auth.uid()
    )
);

-- Students delete their own listings
CREATE POLICY "Students delete own gigs"
ON public.campus_gigs
FOR DELETE
TO authenticated
USING (seller_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.campus_gigs TO authenticated;

CREATE INDEX IF NOT EXISTS campus_gigs_type_idx
ON public.campus_gigs(gig_type, status);

CREATE INDEX IF NOT EXISTS campus_gigs_subject_idx
ON public.campus_gigs(subject);

CREATE INDEX IF NOT EXISTS campus_gigs_semester_idx
ON public.campus_gigs(semester);

CREATE INDEX IF NOT EXISTS campus_gigs_seller_idx
ON public.campus_gigs(seller_id);

NOTIFY pgrst, 'reload schema';
