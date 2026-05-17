import { supabase } from '../supabase';
import type { WalletTransaction } from '../supabase-types';

/**
 * Fetch the current wallet balance of a user.
 */
export async function getWalletBalance(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from('user_account')
    .select('balance')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    console.error('getWalletBalance error:', error?.message);
    return 0;
  }

  return data.balance || 0;
}

/**
 * Fetch the transaction history for a user.
 */
export async function getTransactionHistory(userId: string): Promise<WalletTransaction[]> {
  const { data, error } = await supabase
    .from('wallet_transaction')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('getTransactionHistory error:', error.message);
    return [];
  }

  return data || [];
}

/**
 * Add a new transaction and update the user's balance.
 * Uses a Supabase RPC if we had one for atomicity, but for now we'll do sequential updates.
 */
export async function addTransaction(
  userId: string,
  amount: number,
  type: 'credit' | 'debit',
  description: string,
  referenceId?: string,
  allowNegative: boolean = false
): Promise<boolean> {
  if (amount <= 0) return false;

  try {
    // 1. Get current balance
    const currentBalance = await getWalletBalance(userId);

    // 2. Calculate new balance
    const newBalance = type === 'credit' 
      ? Number(currentBalance) + Number(amount)
      : Number(currentBalance) - Number(amount);

    if (newBalance < 0 && !allowNegative) {
        console.error('Insufficient funds');
        return false;
    }

    // 3. Insert transaction
    const { error: txError } = await supabase
      .from('wallet_transaction')
      .insert({
        user_id: userId,
        amount,
        type,
        description,
        reference_id: referenceId || null,
      });

    if (txError) {
      console.error('addTransaction insert error:', txError.message);
      return false;
    }

    // 4. Update user balance and auto-unlock if positive
    const updateData: any = { balance: newBalance };
    if (newBalance >= 0) {
      updateData.account_status = 'ACTIVE';
    }

    const { error: updateError } = await supabase
      .from('user_account')
      .update(updateData)
      .eq('user_id', userId);

    if (updateError) {
      console.error('addTransaction update balance error:', updateError.message);
      return false;
    }

    return true;
  } catch (error: any) {
    console.error('addTransaction unexpected error:', error.message);
    return false;
  }
}
