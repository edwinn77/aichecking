import { supabase } from '../supabase';
import type { MarketplaceListing, MarketplaceListingWithSeller } from '../supabase-types';

export async function getListings(
  categoryFilter?: string
): Promise<MarketplaceListingWithSeller[]> {
  let query = supabase
    .from('marketplace_listing')
    .select('*, seller:user_account!seller_id(name, trust_score, address, created_at, phone_number)')
    .eq('status', 'available')
    .order('posted_date', { ascending: false });

  if (categoryFilter && categoryFilter !== 'All Items') {
    query = query.ilike('item_category', categoryFilter);
  }

  const { data, error } = await query;

  if (error) {
    console.error('getListings error:', error.message);
    return [];
  }
  return (data ?? []) as MarketplaceListingWithSeller[];
}

export async function getListingById(
  listingId: string
): Promise<MarketplaceListingWithSeller | null> {
  const { data, error } = await supabase
    .from('marketplace_listing')
    .select('*, seller:user_account!seller_id(name, trust_score, address, created_at, phone_number)')
    .eq('listing_id', listingId)
    .maybeSingle();

  if (error) {
    console.error('getListingById error:', error.message);
    return null;
  }
  return data as MarketplaceListingWithSeller | null;
}

export async function getListingsBySeller(
  sellerId: string
): Promise<MarketplaceListing[]> {
  const { data, error } = await supabase
    .from('marketplace_listing')
    .select('*')
    .eq('seller_id', sellerId)
    .order('posted_date', { ascending: false });

  if (error) {
    console.error('getListingsBySeller error:', error.message);
    return [];
  }
  return data ?? [];
}

export async function getPurchasesByBuyer(
  buyerId: string
): Promise<(MarketplaceListingWithSeller & { rating_score: number | null })[]> {
  // Direct query: get all listings where this user is the buyer, and join any existing reviews
  const { data, error } = await supabase
    .from('marketplace_listing')
    .select(`
      *,
      seller:user_account!seller_id(name, trust_score, address, created_at, phone_number),
      transaction_review(rating_score)
    `)
    .eq('buyer_id', buyerId)
    .order('posted_date', { ascending: false });

  if (error) {
    console.error('getPurchasesByBuyer error:', error.message);
    return [];
  }

  return (data ?? []).map((row: any) => {
    // transaction_review is an array because of the one-to-many relationship in Supabase
    const rating_score = row.transaction_review?.[0]?.rating_score ?? null;
    delete row.transaction_review;
    return {
      ...row,
      rating_score,
    };
  });
}


interface CreateListingParams {
  seller_id: string;
  title: string;
  description: string;
  price: number;
  item_category: string;
  image_url?: string;
}

export async function createListing(
  params: CreateListingParams
): Promise<MarketplaceListing | null> {
  const { data, error } = await supabase
    .from('marketplace_listing')
    .insert({ ...params, status: 'available' })
    .select()
    .single();

  if (error) {
    console.error('createListing error:', error.message);
    return null;
  }
  return data;
}

export async function updateListing(
  listingId: string,
  updates: Partial<Pick<MarketplaceListing, 'title' | 'description' | 'price' | 'item_category' | 'image_url' | 'status'>>
): Promise<MarketplaceListing | null> {
  const { data, error } = await supabase
    .from('marketplace_listing')
    .update(updates)
    .eq('listing_id', listingId)
    .select()
    .single();

  if (error) {
    console.error('updateListing error:', error.message);
    return null;
  }
  return data;
}

export async function createReview(params: {
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  rating_score: number | null;
  review_comment?: string;
}): Promise<boolean> {
  // Check if a placeholder row already exists (e.g., user pressed Skip earlier)
  const { data: existing } = await supabase
    .from('transaction_review')
    .select('transaction_id')
    .eq('listing_id', params.listing_id)
    .eq('buyer_id', params.buyer_id)
    .maybeSingle();

  if (existing) {
    // UPDATE the existing row instead of inserting a duplicate
    const { error } = await supabase
      .from('transaction_review')
      .update({
        rating_score: params.rating_score,
        review_comment: params.review_comment ?? null,
        transaction_date: new Date().toISOString(),
      })
      .eq('transaction_id', existing.transaction_id);

    if (error) {
      console.error('updateReview error:', error.message);
      return false;
    }
    return true;
  }

  // No existing row — insert fresh
  const { error } = await supabase
    .from('transaction_review')
    .insert({
      ...params,
      transaction_date: new Date().toISOString(),
    });

  if (error) {
    console.error('createReview error:', error.message);
    return false;
  }
  return true;
}


/**
 * Marks a listing as pending confirmation and records the buyer.
 * Called when the buyer requests a deal.
 */
export async function requestDeal(listingId: string, buyerId: string): Promise<boolean> {
  const { error } = await supabase
    .from('marketplace_listing')
    .update({ status: 'pending_confirmation', buyer_id: buyerId })
    .eq('listing_id', listingId);

  if (error) {
    console.error('requestDeal error:', error.message);
    return false;
  }
  return true;
}

/**
 * Confirms a pending deal, marking it as definitively sold.
 * Called by the seller.
 */
export async function confirmDeal(listingId: string): Promise<boolean> {
  const { error } = await supabase
    .from('marketplace_listing')
    .update({ status: 'sold' })
    .eq('listing_id', listingId);

  if (error) {
    console.error('confirmDeal error:', error.message);
    return false;
  }
  return true;
}

/**
 * Seller-side: mark their own listing as sold (without a buyer, e.g., in-person sale).
 */
export async function sellerMarkAsSold(listingId: string): Promise<boolean> {
  const { error } = await supabase
    .from('marketplace_listing')
    .update({ status: 'sold' })
    .eq('listing_id', listingId);

  if (error) {
    console.error('sellerMarkAsSold error:', error.message);
    return false;
  }
  return true;
}

