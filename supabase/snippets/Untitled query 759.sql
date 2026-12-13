
-- Create private messages table
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    sender_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    receiver_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE CASCADE,

    content TEXT NOT NULL
        CHECK (
            char_length(trim(content)) BETWEEN 1 AND 5000
        ),

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT no_self_message
        CHECK (sender_id <> receiver_id)
);

-- Enable Row Level Security
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Participants can read their own messages
CREATE POLICY "Participants can view messages"
ON public.messages
FOR SELECT
TO authenticated
USING (
    auth.uid() = sender_id
    OR auth.uid() = receiver_id
);

-- Only accepted connections can exchange messages
CREATE POLICY "Accepted connections can send messages"
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
        SELECT 1
        FROM public.connection_requests cr
        WHERE cr.status = 'accepted'
        AND (
            (cr.sender_id = auth.uid()
             AND cr.receiver_id = messages.receiver_id)
            OR
            (cr.receiver_id = auth.uid()
             AND cr.sender_id = messages.receiver_id)
        )
    )
);

-- Only recipients can mark messages as read
CREATE POLICY "Recipients can update read status"
ON public.messages
FOR UPDATE
TO authenticated
USING (auth.uid() = receiver_id)
WITH CHECK (auth.uid() = receiver_id);

-- Restrict column-level update permission
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT UPDATE (is_read) ON public.messages TO authenticated;

-- Indexes for faster message loading
CREATE INDEX IF NOT EXISTS messages_sender_idx
ON public.messages(sender_id, created_at);

CREATE INDEX IF NOT EXISTS messages_receiver_idx
ON public.messages(receiver_id, created_at);

NOTIFY pgrst, 'reload schema';
