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

