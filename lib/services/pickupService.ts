import { supabase } from '../supabase';
import type { PickupRequest, PickupRequestWithDetails } from '../supabase-types';

interface CreatePickupParams {
  user_id: string;
  schedule_date: string;
  time_slot: string;
  estimated_weight: number;
  latitude?: number;
  longitude?: number;
  address?: string;
  waste_image_url?: string;
  pickup_fee_applied?: number;
  items: { category_id: string; weight_kg: number; description: string }[];
}

export async function createPickupRequest(params: CreatePickupParams): Promise<PickupRequest | null> {
  const { items, ...requestData } = params;

  const { data: request, error: reqError } = await supabase
    .from('pickup_request')
    .insert({ ...requestData, status: 'requested' })
    .select()
    .single();

  if (reqError || !request) {
    console.error('createPickupRequest error:', reqError?.message);
    return null;
  }

  if (items.length > 0) {
    const itemRows = items.map((item) => ({
      request_id: request.request_id,
      category_id: item.category_id,
      weight_kg: item.weight_kg,
      description: item.description,
    }));

    const { error: itemsError } = await supabase
      .from('pickup_item_detail')
      .insert(itemRows);

    if (itemsError) {
      console.error('createPickupRequest items error:', itemsError.message);
    }
  }

  return request;
}

export async function getPickupsByUser(userId: string): Promise<PickupRequestWithDetails[]> {
  const { data: requests, error } = await supabase
    .from('pickup_request')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !requests) {
    console.error('getPickupsByUser error:', error?.message);
    return [];
  }

  const results: PickupRequestWithDetails[] = [];

  for (const req of requests) {
    const { data: items } = await supabase
      .from('pickup_item_detail')
      .select('*, waste_category(name)')
      .eq('request_id', req.request_id);

    const enrichedItems = (items ?? []).map((item: any) => ({
      ...item,
      category_name: item.waste_category?.name ?? null,
      waste_category: undefined,
    }));

    let driver = null;
    if (req.route_id) {
      const { data: route } = await supabase
        .from('route_plan')
        .select('driver_id')
        .eq('route_id', req.route_id)
        .maybeSingle();

      if (route?.driver_id) {
        const { data: driverData } = await supabase
          .from('user_account')
          .select('name, phone_number')
          .eq('user_id', route.driver_id)
          .maybeSingle();
        driver = driverData;
      }
    }

    results.push({ ...req, items: enrichedItems, driver });
  }

  return results;
}

export async function getPickupById(requestId: string): Promise<PickupRequestWithDetails | null> {
  const { data: req, error } = await supabase
    .from('pickup_request')
    .select('*')
    .eq('request_id', requestId)
    .maybeSingle();

  if (error || !req) {
    console.error('getPickupById error:', error?.message);
    return null;
  }

  const { data: items } = await supabase
    .from('pickup_item_detail')
    .select('*, waste_category(name)')
    .eq('request_id', req.request_id);

  const enrichedItems = (items ?? []).map((item: any) => ({
    ...item,
    category_name: item.waste_category?.name ?? null,
    waste_category: undefined,
  }));

  let driver = null;
  if (req.route_id) {
    const { data: route } = await supabase
      .from('route_plan')
      .select('driver_id')
      .eq('route_id', req.route_id)
      .maybeSingle();

    if (route?.driver_id) {
      const { data: driverData } = await supabase
        .from('user_account')
        .select('name, phone_number')
        .eq('user_id', route.driver_id)
        .maybeSingle();
      driver = driverData;
    }
  }

  return { ...req, items: enrichedItems, driver };
}
