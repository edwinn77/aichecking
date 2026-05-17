# Supabase Database Architecture & Connection Guide

This document serves as the single source of truth for the Supabase database schema, storage buckets, Row Level Security (RLS) policies, and front-end connection guidelines.

## 1. Tables Overview

The database is structured to support four main user types: `household`, `business`, `driver`, and `admin`.

### 1.1 `User_Account`
- **Purpose**: Stores all user profile information and authentication details. *Note: You should also use Supabase Auth (`auth.users`) for secure authentication, linking `auth.users.id` to `User_Account.user_id`.*
- **Primary Key**: `user_id` (UUID)
- **Key Columns**:
  - `user_type`: `text` (household, business, driver, admin)
  - `trust_score`: `decimal(3,2)` (Default: 5.0)
- **Connections**: Frontend uses this to fetch the current user's profile, determine their dashboard layout based on `user_type`, and display their trust score.

### 1.2 `Waste_Category`
- **Purpose**: Standardized list of recyclable waste types and their current market rates.
- **Primary Key**: `category_id` (UUID)
- **Connections**: 
  - Admin App connects to create/update global pricing.
  - User App fetches this to calculate estimated payouts.

### 1.3 `Route_Plan`
- **Purpose**: AI-optimized daily routes for drivers.
- **Primary Key**: `route_id` (UUID)
- **Foreign Keys**: `driver_id` references `User_Account(user_id)`
- **Connections**: 
  - Driver App reads assigned routes for the day (`status = 'pending'`).
  - System updates `status` to 'completed' when all pickups are done.

### 1.4 `Pickup_Request`
- **Purpose**: Core table for waste collection requests made by households/businesses.
- **Primary Key**: `request_id` (UUID)
- **Foreign Keys**: 
  - `user_id` references `User_Account`
  - `route_id` references `Route_Plan`
- **Key Columns**:
  - `latitude`, `longitude`: For map markers and AI distance optimization.
  - `sequence_number`: Driver's stop order.
  - `waste_image_url`: Link to Supabase Storage.
- **Connections**: 
  - User App creates requests here.
  - Driver App updates `status` (e.g., 'requested' -> 'collected'), `verified_weight`, and `total_payout`.

### 1.5 `Pickup_Item_Detail`
- **Purpose**: Breakdown of specific waste categories within a single `Pickup_Request`.
- **Primary Key**: `detail_id` (UUID)
- **Foreign Keys**: `request_id` -> `Pickup_Request`, `category_id` -> `Waste_Category`

### 1.6 `Marketplace_Listing`
- **Purpose**: Recycled goods marketplace for buying and selling.
- **Primary Key**: `listing_id` (UUID)
- **Foreign Keys**: `seller_id` -> `User_Account`
- **Connections**: Users browse `status = 'available'` items. Sellers can post items with `image_url`.

### 1.7 `Transaction_Review`
- **Purpose**: Reviews left by buyers for sellers to impact the `trust_score`.
- **Primary Key**: `transaction_id` (UUID)

---

## 2. Storage Buckets Structure

To handle the images referenced in the tables, the following Supabase Storage buckets must be created and configured:

### 2.1 `waste-images`
- **Purpose**: Stores photos of waste uploaded during a `Pickup_Request`.
- **Visibility**: Private (Recommended)
- **Connections**:
  - `Pickup_Request.waste_image_url` stores the relative path (e.g., `user_id/timestamp.jpg`).
  - **Bucket Policies**:
    - *Insert*: Authenticated users can upload if `auth.uid() = user_id`.
    - *Select*: Creator (`auth.uid() = user_id`), assigned Driver, and Admins.

### 2.2 `product-images`
- **Purpose**: Stores photos for `Marketplace_Listing`.
- **Visibility**: Public (Required for marketplace browsing)
- **Connections**:
  - `Marketplace_Listing.image_url` stores the public URL or relative path.
  - **Bucket Policies**:
    - *Select*: Public (Anyone can view).
    - *Insert/Update/Delete*: Authenticated users can modify their own uploads (`auth.uid() = seller_id`).

---

## 3. Database Triggers

The following triggers ensure the `updated_at` timestamps remain synchronized across tables:
- `update_user_modtime` on `User_Account`
- `update_category_modtime` on `Waste_Category`
- `update_route_modtime` on `Route_Plan`
- `update_request_modtime` on `Pickup_Request`
- `update_listing_modtime` on `Marketplace_Listing`

*(All of these automatically run `update_updated_at_column()` before an update).*

---

## 4. Row Level Security (RLS) Policies Applied

To keep data secure, RLS must be enabled on all tables. Below are the required policies to implement:

### `User_Account`
- **Select**: Users can read their own data (`user_id = auth.uid()`). Admins can read all. Drivers can read basic details (name, phone) of users on their `Route_Plan`.
- **Update**: Users can update their own data.

### `Waste_Category`
- **Select**: Public/Authenticated (Everyone can view prices).
- **Insert/Update/Delete**: Admins only.

### `Route_Plan`
- **Select**: Drivers can see routes where `driver_id = auth.uid()`. Admins can see all.
- **Update**: Drivers can update the `status`.

### `Pickup_Request`
- **Select**: Users can read where `user_id = auth.uid()`. Drivers can read where `route_id` links to them. Admins can read all.
- **Insert**: Users can insert where `user_id = auth.uid()`.
- **Update**: Drivers can update `verified_weight`, `total_payout`, and `status`.

### `Marketplace_Listing`
- **Select**: Public/Authenticated (Everyone can view available listings).
- **Insert**: Authenticated users can insert (`seller_id = auth.uid()`).
- **Update**: Sellers can update their own listings.

---

## 5. Agent Integration Guidelines (Step-by-Step for Frontend)

1. **Authentication Flow**: When a user registers, create their record in `auth.users` via Supabase Auth, and subsequently insert their profile data into the `User_Account` table.
2. **Requesting a Pickup**:
   - Upload the image to the `waste-images` bucket.
   - Get the image path and insert a row into `Pickup_Request` with lat/long.
   - Insert corresponding rows into `Pickup_Item_Detail` for each category.
3. **Driver Workflow**:
   - Query `Route_Plan` filtered by the current driver's ID and `route_date`.
   - Inner join or fetch related `Pickup_Request`s sorting by `sequence_number`.
4. **Marketplace Listings**:
   - Upload the product image to `marketplace-images` bucket.
   - Generate the public URL and insert into `Marketplace_Listing`.
5. **Realtime**: Enable Supabase Realtime for `Pickup_Request` (so drivers see new requests) and `Route_Plan` (so drivers see their assigned routes instantly).

Current Table in Database:
-- Create a helper function to update the "updated_at" timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 1. USER TABLE
CREATE TABLE User_Account (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone_number TEXT,
    address TEXT,
    user_type TEXT CHECK (user_type IN ('household', 'business', 'driver', 'admin')),
    trust_score DECIMAL(3,2) DEFAULT 5.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. WASTE CATEGORY
CREATE TABLE Waste_Category (
    category_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    buy_price_per_kg DECIMAL(10,2),
    sell_price_per_kg DECIMAL(10,2),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. ROUTE PLAN (For the AI optimization module)
CREATE TABLE Route_Plan (
    route_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    driver_id UUID REFERENCES User_Account(user_id),
    route_date DATE NOT NULL,
    total_distance_km DECIMAL(10,2),
    start_location TEXT,
    end_location TEXT,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. PICKUP REQUEST (Improved with Lat/Long and Sequence)
CREATE TABLE Pickup_Request (
    request_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES User_Account(user_id),
    route_id UUID REFERENCES Route_Plan(route_id),
    schedule_date DATE,
    time_slot TEXT,
    status TEXT DEFAULT 'requested',
    estimated_weight DECIMAL(10,2),
    verified_weight DECIMAL(10,2),
    total_payout DECIMAL(10,2),
    
    -- Improvement: Split coordinates for AI Distance calculation
    latitude DECIMAL(9,6), 
    longitude DECIMAL(9,6),
    
    waste_image_url TEXT,
    
    -- Improvement: Order of visits for the Driver App
    sequence_number INT, 
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. PICKUP ITEM DETAIL
CREATE TABLE Pickup_Item_Detail (
    detail_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id UUID REFERENCES Pickup_Request(request_id) ON DELETE CASCADE,
    category_id UUID REFERENCES Waste_Category(category_id),
    weight_kg DECIMAL(10,2),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. MARKETPLACE LISTING
CREATE TABLE Marketplace_Listing (
    listing_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES User_Account(user_id),
    title TEXT NOT NULL,
    description TEXT,
    price DECIMAL(10,2),
    item_category TEXT,
    image_url TEXT,
    status TEXT DEFAULT 'available', -- available, sold, archived
    posted_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. TRANSACTION REVIEW
CREATE TABLE Transaction_Review (
    transaction_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id UUID REFERENCES Marketplace_Listing(listing_id),
    buyer_id UUID REFERENCES User_Account(user_id),
    seller_id UUID REFERENCES User_Account(user_id),
    rating_score INT CHECK (rating_score BETWEEN 1 AND 5),
    review_comment TEXT,
    transaction_date TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE Marketplace_Category (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 1. Add the updated_at column to the existing table
ALTER TABLE Marketplace_Category 
ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 2. Create the trigger (assuming the function 'update_updated_at_column' already exists)
CREATE TRIGGER update_marketplace_category_modtime
BEFORE UPDATE ON Marketplace_Category
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE user_account 
ADD COLUMN vehicle_details TEXT,
ADD COLUMN license_status TEXT;

ALTER TABLE transaction_review 
ADD CONSTRAINT unique_buyer_listing UNIQUE (listing_id, buyer_id);

ALTER TABLE pickup_request 
ADD COLUMN address TEXT DEFAULT 'No address provided';

ALTER TABLE pickup_request 
  ALTER COLUMN latitude TYPE float8 USING latitude::float8,
  ALTER COLUMN longitude TYPE float8 USING longitude::float8;

ALTER TABLE pickup_request 
ADD COLUMN proof_image_url TEXT;

ALTER TABLE marketplace_listing 
ADD COLUMN buyer_id UUID REFERENCES user_account(user_id);

ALTER TABLE user_account
ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'pending'
  CHECK (approval_status IN ('pending', 'active', 'suspended'));

ALTER TABLE user_account
ADD COLUMN vehicle_capacity_kg NUMERIC(10, 2) DEFAULT NULL;

ALTER TABLE Pickup_Request ADD COLUMN eta_formatted TEXT;

--logging
CREATE TABLE system_logs (
    log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    level TEXT NOT NULL,
    source TEXT NOT NULL,
    message TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);




-- SQL script to add wallet functionality

-- 1. Add balance column to user_account table if it doesn't exist
ALTER TABLE user_account 
ADD COLUMN IF NOT EXISTS balance NUMERIC(10, 2) DEFAULT 0.00;

-- 2. Create wallet_transaction table
CREATE TABLE IF NOT EXISTS wallet_transaction (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES user_account(user_id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    type VARCHAR(10) CHECK (type IN ('credit', 'debit')),
    description TEXT NOT NULL,
    reference_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Set up RLS (Row Level Security) for wallet_transaction
ALTER TABLE wallet_transaction ENABLE ROW LEVEL SECURITY;

-- Allow users to view their own transactions
CREATE POLICY "Users can view their own wallet transactions" 
ON wallet_transaction FOR SELECT 
USING (auth.uid() = user_id);

-- Allow authenticated users to insert transactions (so drivers can insert for customers)
CREATE POLICY "Users can insert their own wallet transactions" 
ON wallet_transaction FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

-- 4. Create an index for faster queries by user_id
CREATE INDEX IF NOT EXISTS idx_wallet_transaction_user_id ON wallet_transaction(user_id);

-- ==========================================
-- 5. Business Logic & Penalties Updates
-- ==========================================

-- Add subscription and account status to user_account
ALTER TABLE user_account 
ADD COLUMN IF NOT EXISTS is_subscribed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS account_status VARCHAR(20) DEFAULT 'ACTIVE';

-- Add premium buy price to waste_category
ALTER TABLE waste_category 
ADD COLUMN IF NOT EXISTS premium_buy_price_per_kg NUMERIC(10, 2);

-- Add contamination and penalty flags to pickup_request
ALTER TABLE pickup_request 
ADD COLUMN IF NOT EXISTS contamination_flag BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS pickup_fee_applied NUMERIC(10, 2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS penalty_fee_applied NUMERIC(10, 2) DEFAULT 0.00;

-- Create service_zone table
CREATE TABLE IF NOT EXISTS service_zone (
    zone_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    postcodes TEXT NOT NULL, -- comma-separated postcodes
    operating_days TEXT NOT NULL, -- comma-separated days e.g., "Monday,Wednesday"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- RLS for service_zone
ALTER TABLE service_zone ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view service zones" ON service_zone FOR SELECT USING (true);
CREATE POLICY "Admins can manage service zones" ON service_zone FOR ALL USING (
    EXISTS (SELECT 1 FROM user_account WHERE user_id = auth.uid() AND user_type IN ('admin', 'super_admin'))
);






-- 1. Allow 'super_admin' as a valid user type
ALTER TABLE public.user_account DROP CONSTRAINT IF EXISTS user_account_user_type_check; 
ALTER TABLE public.user_account ADD CONSTRAINT user_account_user_type_check CHECK (user_type IN ('household', 'business', 'driver', 'admin', 'super_admin'));

-- 2. Grant Admins/Super Admins the right to UPDATE accounts 
CREATE POLICY "Admins can update users" ON public.user_account FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.user_account AS admin_check WHERE admin_check.user_id = auth.uid() AND admin_check.user_type IN ('admin', 'super_admin'))
);

-- 3. Grant Admins/Super Admins the right to DELETE accounts
CREATE POLICY "Admins can delete users" ON public.user_account FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.user_account AS admin_check WHERE admin_check.user_id = auth.uid() AND admin_check.user_type IN ('admin', 'super_admin'))
);


CREATE TRIGGER update_user_modtime BEFORE UPDATE ON User_Account FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_category_modtime BEFORE UPDATE ON Waste_Category FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_route_modtime BEFORE UPDATE ON Route_Plan FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_request_modtime BEFORE UPDATE ON Pickup_Request FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER update_listing_modtime BEFORE UPDATE ON Marketplace_Listing FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- E-Waste (electronics recycling)
INSERT INTO waste_category (name, buy_price_per_kg, sell_price_per_kg, description, created_at, updated_at, premium_buy_price_per_kg)
VALUES ('E-Waste', 1.20, 1.50, 'Electronic waste: phones, laptops, small appliances.', NOW(), NOW(), 1.80);

-- Textile (clothes, fabrics)
INSERT INTO waste_category (name, buy_price_per_kg, sell_price_per_kg, description, created_at, updated_at, premium_buy_price_per_kg)
VALUES ('Textile', 0.18, 0.22, 'Old clothes, fabrics, and linens.', NOW(), NOW(), 0.30);

-- Batteries (household, rechargeable)
INSERT INTO waste_category (name, buy_price_per_kg, sell_price_per_kg, description, created_at, updated_at, premium_buy_price_per_kg)
VALUES ( 'Batteries', 0.80, 1.00, 'Household and rechargeable batteries.', NOW(), NOW(), 1.20);

-- Cooking Oil (used oil recycling)
INSERT INTO waste_category (name, buy_price_per_kg, sell_price_per_kg, description, created_at, updated_at, premium_buy_price_per_kg)
VALUES ('Used Cooking Oil', 0.50, 0.65, 'Used cooking oil from households and restaurants.', NOW(), NOW(), 0.80);

-- Light Bulbs (CFL, LED, fluorescent)
INSERT INTO waste_category ( name, buy_price_per_kg, sell_price_per_kg, description, created_at, updated_at, premium_buy_price_per_kg)
VALUES ('Light Bulbs', 0.10, 0.15, 'CFL, LED, and fluorescent light bulbs.', NOW(), NOW(), 0.20);

-- Appliances (for home/kitchen electronics)
INSERT INTO marketplace_category ( name, created_at, updated_at)
VALUES ('Appliances', NOW(), NOW());

-- Sports Equipment
INSERT INTO marketplace_category (name, created_at, updated_at)
VALUES ( 'Sports Equipment', NOW(), NOW());

-- Toys & Games
INSERT INTO marketplace_category ( name, created_at, updated_at)
VALUES ('Toys & Games', NOW(), NOW());

-- Musical Instruments
INSERT INTO marketplace_category ( name, created_at, updated_at)
VALUES ( 'Musical Instruments', NOW(), NOW());
