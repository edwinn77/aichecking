import { supabase } from '../supabase';
import type { TransactionReview } from '../supabase-types';

interface SubmitReviewParams {
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  rating_score: number;
  review_comment?: string;
}

export async function submitReview(
  params: SubmitReviewParams
): Promise<TransactionReview | null> {
  const { data, error } = await supabase
    .from('transaction_review')
    .insert(params)
    .select()
    .single();

  if (error) {
    console.error('submitReview error:', error.message);
    return null;
  }
  return data;
}

export async function getReviewsForSeller(
  sellerId: string
): Promise<TransactionReview[]> {
  const { data, error } = await supabase
    .from('transaction_review')
    .select('*')
    .eq('seller_id', sellerId)
    .order('transaction_date', { ascending: false });

  if (error) {
    console.error('getReviewsForSeller error:', error.message);
    return [];
  }
  return data ?? [];
}
