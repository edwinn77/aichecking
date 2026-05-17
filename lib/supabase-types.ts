export interface UserAccount {
  user_id: string;
  name: string;
  email: string;
  phone_number: string | null;
  address: string | null;
  user_type: 'household' | 'business' | 'driver' | 'admin' | 'super_admin';
  trust_score: number;
  vehicle_details?: string | null;
  vehicle_capacity_kg?: number | null;
  license_status?: string | null;
  approval_status?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  balance?: number;
  is_subscribed?: boolean;
  account_status?: string;
  created_at?: string;
  updated_at: string;
}

export interface WasteCategory {
  category_id: string;
  name: string;
  buy_price_per_kg: number | null;
  sell_price_per_kg: number | null;
  premium_buy_price_per_kg?: number | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceCategory {
  id: string;
  name: string;
  created_at: string;
}

export interface RoutePlan {
  route_id: string;
  driver_id: string | null;
  route_date: string;
  total_distance_km: number | null;
  start_location: string | null;
  end_location: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface PickupRequest {
  request_id: string;
  user_id: string | null;
  route_id: string | null;
  schedule_date: string | null;
  time_slot: string | null;
  status: string;
  estimated_weight: number | null;
  verified_weight: number | null;
  total_payout: number | null;
  contamination_flag?: boolean;
  pickup_fee_applied?: number;
  penalty_fee_applied?: number;
  latitude: number | null;
  longitude: number | null;
  waste_image_url: string | null;
  sequence_number: number | null;
  eta_formatted?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PickupItemDetail {
  detail_id: string;
  request_id: string | null;
  category_id: string | null;
  weight_kg: number | null;
  description: string | null;
  created_at: string;
}

export interface MarketplaceListing {
  listing_id: string;
  seller_id: string | null;
  title: string;
  description: string | null;
  price: number | null;
  item_category: string | null;
  image_url: string | null;
  status: string;
  posted_date: string;
  updated_at: string;
}

export interface TransactionReview {
  transaction_id: string;
  listing_id: string | null;
  buyer_id: string | null;
  seller_id: string | null;
  rating_score: number | null;
  review_comment: string | null;
  transaction_date: string;
}

export interface MarketplaceListingWithSeller extends MarketplaceListing {
  seller: Pick<UserAccount, 'name' | 'trust_score' | 'address' | 'created_at' | 'phone_number'> | null;
}

export interface PickupRequestWithDetails extends PickupRequest {
  items: (PickupItemDetail & { category_name?: string })[];
  driver?: Pick<UserAccount, 'name' | 'phone_number'> | null;
}

export interface WalletTransaction {
  transaction_id: string;
  user_id: string;
  amount: number;
  type: 'credit' | 'debit';
  description: string;
  reference_id: string | null;
  created_at: string;
}

export interface ServiceZone {
  zone_id: string;
  name: string;
  postcodes: string;
  operating_days: string;
  created_at: string;
}

export interface SystemLog {
  log_id?: string;
  level: string;
  source: string;
  message: string;
  details?: any;
  created_at?: string;
}
