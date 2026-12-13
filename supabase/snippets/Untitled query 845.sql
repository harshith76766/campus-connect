
CREATE OR REPLACE FUNCTION public.sync_student_directory()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.student_directory (
        id,
        full_name,
        university_domain,
        department,
        semester,
        bio,
        interests,
        avatar_url
    )
    VALUES (
        NEW.id,
        NEW.full_name,
        NEW.university_domain,
        NEW.department,
        NEW.semester,
        NEW.bio,
        NEW.interests,
        NEW.avatar_url
    )
    ON CONFLICT (id)
    DO UPDATE SET
        full_name = EXCLUDED.full_name,
        university_domain = EXCLUDED.university_domain,
        department = EXCLUDED.department,
        semester = EXCLUDED.semester,
        bio = EXCLUDED.bio,
        interests = EXCLUDED.interests,
        avatar_url = EXCLUDED.avatar_url;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_directory_after_profile_update
ON public.profiles;

CREATE TRIGGER sync_directory_after_profile_update
AFTER INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.sync_student_directory();

NOTIFY pgrst, 'reload schema';
