
-- Create a private bucket for study notes and previews
INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'campus-gig-files',
    'campus-gig-files',
    FALSE,
    10485760,
    ARRAY[
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = FALSE,
    file_size_limit = 10485760,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Allow authenticated users to upload into their own folder
CREATE POLICY "Students upload own gig files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'campus-gig-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow students to access files belonging to their own listings
-- or published listings at their university
CREATE POLICY "Students view permitted gig files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'campus-gig-files'
    AND EXISTS (
        SELECT 1
        FROM public.campus_gigs g
        WHERE (
            g.file_path = storage.objects.name
            OR g.preview_path = storage.objects.name
        )
        AND (
            g.seller_id = auth.uid()
            OR (
                g.status = 'published'
                AND g.university_domain = (
                    SELECT p.university_domain
                    FROM public.profiles p
                    WHERE p.id = auth.uid()
                )
            )
        )
    )
);

-- Allow students to update their own uploaded files
CREATE POLICY "Students update own gig files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'campus-gig-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
    bucket_id = 'campus-gig-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow students to delete their own uploaded files
CREATE POLICY "Students delete own gig files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'campus-gig-files'
    AND (storage.foldername(name))[1] = auth.uid()::text
);
