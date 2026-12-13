
-- Public student directory with limited fields
CREATE TABLE IF NOT EXISTS public.student_directory (
    id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    university_domain TEXT NOT NULL,
    department TEXT DEFAULT '',
    semester INTEGER,
    bio TEXT DEFAULT '',
    interests TEXT[] DEFAULT '{}',
    avatar_url TEXT,
    is_discoverable BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.student_directory ENABLE ROW LEVEL SECURITY;

-- Students can view discoverable profiles from their own university
CREATE POLICY "View discoverable students from same university"
ON public.student_directory
FOR SELECT
TO authenticated
USING (
    is_discoverable = TRUE
    AND university_domain = (
        SELECT p.university_domain
        FROM public.profiles p
        WHERE p.id = auth.uid()
    )
);

-- Students can insert only their own directory entry
CREATE POLICY "Create own directory profile"
ON public.student_directory
FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- Students can update only their own directory entry
CREATE POLICY "Update own directory profile"
ON public.student_directory
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

GRANT SELECT, INSERT, UPDATE
ON public.student_directory TO authenticated;

-- Populate directory from existing profiles
INSERT INTO public.student_directory (
    id, full_name, university_domain,
    department, semester, bio, interests, avatar_url
)
SELECT
    id, full_name, university_domain,
    department, semester, bio, interests, avatar_url
FROM public.profiles
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
