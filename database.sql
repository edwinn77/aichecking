-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.marketplace_category (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT marketplace_category_pkey PRIMARY KEY (id)
);
CREATE TABLE public.marketplace_listing (
  listing_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  seller_id uuid,
  title text NOT NULL,
  description text,
  price numeric,
  item_category text,
  image_url text,
  status text DEFAULT 'available'::text,
  posted_date timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  buyer_id uuid,
  CONSTRAINT marketplace_listing_pkey PRIMARY KEY (listing_id),
  CONSTRAINT marketplace_listing_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.user_account(user_id),
  CONSTRAINT marketplace_listing_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.user_account(user_id)
);
CREATE TABLE public.pickup_item_detail (
  detail_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  request_id uuid,
  category_id uuid,
  weight_kg numeric,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT pickup_item_detail_pkey PRIMARY KEY (detail_id),
  CONSTRAINT pickup_item_detail_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.pickup_request(request_id),
  CONSTRAINT pickup_item_detail_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.waste_category(category_id)
);
CREATE TABLE public.pickup_request (
  request_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  user_id uuid,
  route_id uuid,
  schedule_date date,
  time_slot text,
  status text DEFAULT 'requested'::text,
  estimated_weight numeric,
  verified_weight numeric,
  total_payout numeric,
  latitude double precision,
  longitude double precision,
  waste_image_url text,
  sequence_number integer,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  address text DEFAULT 'No address provided'::text,
  proof_image_url text,
  contamination_flag boolean DEFAULT false,
  pickup_fee_applied numeric DEFAULT 0.00,
  penalty_fee_applied numeric DEFAULT 0.00,
  eta_formatted text,
  CONSTRAINT pickup_request_pkey PRIMARY KEY (request_id),
  CONSTRAINT pickup_request_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_account(user_id),
  CONSTRAINT pickup_request_route_id_fkey FOREIGN KEY (route_id) REFERENCES public.route_plan(route_id)
);
CREATE TABLE public.route_plan (
  route_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  driver_id uuid,
  route_date date NOT NULL,
  total_distance_km numeric,
  start_location text,
  end_location text,
  status text DEFAULT 'pending'::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT route_plan_pkey PRIMARY KEY (route_id),
  CONSTRAINT route_plan_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES public.user_account(user_id)
);
CREATE TABLE public.service_zone (
  zone_id uuid NOT NULL DEFAULT gen_random_uuid(),
  name character varying NOT NULL,
  postcodes text NOT NULL,
  operating_days text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT service_zone_pkey PRIMARY KEY (zone_id)
);
CREATE TABLE public.system_logs (
  log_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  level text NOT NULL,
  source text NOT NULL,
  message text NOT NULL,
  details jsonb,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT system_logs_pkey PRIMARY KEY (log_id)
);
CREATE TABLE public.transaction_review (
  transaction_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  listing_id uuid,
  buyer_id uuid,
  seller_id uuid,
  rating_score integer CHECK (rating_score >= 1 AND rating_score <= 5),
  review_comment text,
  transaction_date timestamp with time zone DEFAULT now(),
  CONSTRAINT transaction_review_pkey PRIMARY KEY (transaction_id),
  CONSTRAINT transaction_review_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.marketplace_listing(listing_id),
  CONSTRAINT transaction_review_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES public.user_account(user_id),
  CONSTRAINT transaction_review_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES public.user_account(user_id)
);
CREATE TABLE public.user_account (
  user_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone_number text,
  address text,
  user_type text CHECK (user_type = ANY (ARRAY['household'::text, 'business'::text, 'driver'::text, 'admin'::text, 'super_admin'::text])),
  trust_score numeric DEFAULT 5.0,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  latitude double precision,
  longitude double precision,
  vehicle_details text,
  license_status text,
  approval_status text NOT NULL DEFAULT 'pending'::text CHECK (approval_status = ANY (ARRAY['pending'::text, 'active'::text, 'suspended'::text])),
  balance numeric DEFAULT 0.00,
  is_subscribed boolean DEFAULT false,
  account_status character varying DEFAULT 'ACTIVE'::character varying,
  vehicle_capacity_kg numeric DEFAULT NULL::numeric,
  CONSTRAINT user_account_pkey PRIMARY KEY (user_id)
);
CREATE TABLE public.wallet_transaction (
  transaction_id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  amount numeric NOT NULL,
  type character varying CHECK (type::text = ANY (ARRAY['credit'::character varying, 'debit'::character varying]::text[])),
  description text NOT NULL,
  reference_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT wallet_transaction_pkey PRIMARY KEY (transaction_id),
  CONSTRAINT wallet_transaction_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_account(user_id)
);
CREATE TABLE public.waste_category (
  category_id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  buy_price_per_kg numeric,
  sell_price_per_kg numeric,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  premium_buy_price_per_kg numeric,
  CONSTRAINT waste_category_pkey PRIMARY KEY (category_id)
);