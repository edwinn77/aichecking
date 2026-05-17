import { supabase } from '../supabase';
import type { WasteCategory } from '../supabase-types';

export async function getWasteCategories(): Promise<WasteCategory[]> {
  const { data, error } = await supabase
    .from('waste_category')
    .select('*')
    .order('name');

  if (error) {
    console.error('getWasteCategories error:', error.message);
    return [];
  }
  return data ?? [];
}

export async function getWasteCategoryById(categoryId: string): Promise<WasteCategory | null> {
  const { data, error } = await supabase
    .from('waste_category')
    .select('*')
    .eq('category_id', categoryId)
    .maybeSingle();

  if (error) {
    console.error('getWasteCategoryById error:', error.message);
    return null;
  }
  return data;
}
