
-- Enable real-time updates for messages
ALTER PUBLICATION supabase_realtime
ADD TABLE public.messages;
