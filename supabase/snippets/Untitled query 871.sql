
-- 1. Student connection requests
CREATE TABLE IF NOT EXISTS public.connection_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT no_self_connection
        CHECK (sender_id <> receiver_id),

    CONSTRAINT unique_connection
        UNIQUE (sender_id, receiver_id)
);

-- 2. Enable security
ALTER TABLE public.connection_requests
ENABLE ROW LEVEL SECURITY;

-- 3. Users can see requests they sent or received
CREATE POLICY "View own connection requests"
ON public.connection_requests
FOR SELECT
TO authenticated
USING (
    auth.uid() = sender_id
    OR auth.uid() = receiver_id
);

-- 4. Users can send requests as themselves
CREATE POLICY "Send connection requests"
ON public.connection_requests
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = sender_id
    AND status = 'pending'
);

-- 5. Receivers can accept or reject requests
CREATE POLICY "Respond to received requests"
ON public.connection_requests
FOR UPDATE
TO authenticated
USING (auth.uid() = receiver_id)
WITH CHECK (
    auth.uid() = receiver_id
    AND status IN ('accepted', 'rejected')
);

-- 6. Users can cancel their own pending requests
CREATE POLICY "Cancel own pending requests"
ON public.connection_requests
FOR DELETE
TO authenticated
USING (
    auth.uid() = sender_id
    AND status = 'pending'
);

-- 7. Indexes
CREATE INDEX IF NOT EXISTS connection_sender_idx
ON public.connection_requests(sender_id);

CREATE INDEX IF NOT EXISTS connection_receiver_idx
ON public.connection_requests(receiver_id);

-- 8. Refresh API schema
NOTIFY pgrst, 'reload schema';
