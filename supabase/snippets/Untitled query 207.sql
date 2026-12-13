
CREATE TABLE IF NOT EXISTS public.gig_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    gig_id UUID NOT NULL
        REFERENCES public.campus_gigs(id) ON DELETE RESTRICT,

    buyer_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    seller_id UUID NOT NULL
        REFERENCES public.profiles(id) ON DELETE RESTRICT,

    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),

    platform_fee NUMERIC(10,2) NOT NULL CHECK (platform_fee >= 0),

    seller_amount NUMERIC(10,2) NOT NULL CHECK (seller_amount >= 0),

    currency TEXT NOT NULL DEFAULT 'INR',

    payment_provider TEXT NOT NULL DEFAULT 'razorpay',

    provider_order_id TEXT UNIQUE,
    provider_payment_id TEXT UNIQUE,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT no_self_purchase CHECK (buyer_id <> seller_id),

    CONSTRAINT valid_order_split
        CHECK (amount = platform_fee + seller_amount)
);

ALTER TABLE public.gig_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Buyers and sellers can view their orders"
ON public.gig_orders
FOR SELECT
TO authenticated
USING (
    auth.uid() = buyer_id OR auth.uid() = seller_id
);

GRANT SELECT ON public.gig_orders TO authenticated;

CREATE INDEX IF NOT EXISTS idx_gig_orders_buyer
ON public.gig_orders(buyer_id);

CREATE INDEX IF NOT EXISTS idx_gig_orders_seller
ON public.gig_orders(seller_id);

CREATE INDEX IF NOT EXISTS idx_gig_orders_gig
ON public.gig_orders(gig_id);

CREATE INDEX IF NOT EXISTS idx_gig_orders_status
ON public.gig_orders(status);
