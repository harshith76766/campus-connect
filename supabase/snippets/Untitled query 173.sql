
-- 1. Create student profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    university_domain TEXT NOT NULL,
    department TEXT DEFAULT '',
    semester INTEGER CHECK (semester BETWEEN 1 AND 8),
    bio TEXT DEFAULT '',
    interests TEXT[] DEFAULT '{}',
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 3. Students can view their own profile
CREATE POLICY "Students can view own profile"
ON public.profiles
FOR SELECT TO authenticated
USING (auth.uid() = id);

-- 4. Students can update their own profile
CREATE POLICY "Students can update own profile"
ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

GRANT SELECT, UPDATE ON public.profiles TO authenticated;

-- 5. Automatically create profiles on registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.profiles (
        id,
        full_name,
        email,
        university_domain
    )
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
            'Student'
        ),
        NEW.email,
        LOWER(SPLIT_PART(NEW.email, '@', 2))
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 6. Create registration trigger
DROP TRIGGER IF EXISTS on_auth_user_created
ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- 7. Create profiles for existing users
INSERT INTO public.profiles (
    id,
    full_name,
    email,
    university_domain
)
SELECT
    id,
    COALESCE(
        NULLIF(raw_user_meta_data ->> 'full_name', ''),
        'Student'
    ),
    email,
    LOWER(SPLIT_PART(email, '@', 2))
FROM auth.users
WHERE email IS NOT NULL
ON CONFLICT (id) DO NOTHING;
