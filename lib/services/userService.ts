import { supabase } from '../supabase';
import type { UserAccount } from '../supabase-types';

export async function getUserProfile(userId: string): Promise<UserAccount | null> {
  const { data, error } = await supabase
    .from('user_account')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('getUserProfile error:', error.message);
    return null;
  }
  return data;
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Pick<UserAccount, 'name' | 'email' | 'phone_number' | 'address'>>
): Promise<UserAccount | null> {
  const { data, error } = await supabase
    .from('user_account')
    .update(updates)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) {
    console.error('updateUserProfile error:', error.message);
    return null;
  }
  return data;
}

export async function getReviewCountAndAverage(
  sellerId: string
): Promise<{ count: number; average: number }> {
  const { data, error } = await supabase
    .from('transaction_review')
    .select('rating_score')
    .eq('seller_id', sellerId);

  if (error || !data || data.length === 0) {
    return { count: 0, average: 0 };
  }

  const total = data.reduce((sum, r) => sum + r.rating_score, 0);
  return { count: data.length, average: parseFloat((total / data.length).toFixed(1)) };
}
