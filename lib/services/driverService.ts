import { supabase } from '../supabase';
import type { UserAccount, RoutePlan, PickupRequest } from '../supabase-types';
import { addTransaction } from './walletService';

/**
 * Get the currently logged-in driver's profile.
 * Standard implementation uses Supabase Auth. 
 * Note: If testing without auth, you can mock this to fetch the first driver.
 */
export async function getCurrentDriver(): Promise<UserAccount | null> {
  const { data: authUser, error: authError } = await supabase.auth.getUser();
  
  // If no auth user found (e.g., testing mode), fallback to fetching the first available driver
  if (authError || !authUser.user) {
    console.warn('No authenticated user found. Fetching fallback driver for testing.');
    const { data: fallback } = await supabase
      .from('user_account')
      .select('*')
      .eq('user_type', 'driver')
      .limit(1)
      .single();
    return fallback || null;
  }

  // Fetch true user profile
  const { data, error } = await supabase
    .from('user_account')
    .select('*')
    .eq('user_id', authUser.user.id)
    .single();

  if (error || !data) {
    console.error('getCurrentDriver profile fetch error:', error?.message);
    return null;
  }

  return data;
}

/**
 * Get the driver's active route (e.g., today's route or the most pressing 'planned' / 'in_progress' route).
 */
export async function getActiveRoute(driverId: string): Promise<RoutePlan | null> {
  const { data, error } = await supabase
    .from('route_plan')
    .select('*')
    .eq('driver_id', driverId)
    .in('status', ['planned', 'in_progress'])
    .order('route_date', { ascending: true })
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') { // PGRST116 is no rows returned, which is fine
    console.error('getActiveRoute error:', error.message);
    return null;
  }

  return data || null;
}

/**
 * Get ALL of the driver's active routes (e.g. for viewing 'All Dates').
 */
export async function getAllActiveRoutes(driverId: string): Promise<RoutePlan[]> {
  const { data, error } = await supabase
    .from('route_plan')
    .select('*')
    .eq('driver_id', driverId)
    .in('status', ['planned', 'in_progress'])
    .order('route_date', { ascending: true });

  if (error) {
    console.error('getAllActiveRoutes error:', error.message);
    return [];
  }

  return data || [];
}

export interface DriverPickupStop {
  request_id: string;
  user_name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone_number: string | null;
  status: string;
  sequence_number: number;
  estimated_weight: number | null;
  waste_types: string;
  schedule_date: string;
  time_slot: string;
}

/**
 * Get the sequenced list of stops for a specific route.
 */
export async function getRouteStops(routeId: string): Promise<DriverPickupStop[]> {
  const { data: routePickups, error } = await supabase
    .from('pickup_request')
    .select('*')
    .eq('route_id', routeId)
    .order('sequence_number', { ascending: true });

  if (error || !routePickups) {
    console.error('getRouteStops error:', error?.message);
    return [];
  }

  const enrichedStops: DriverPickupStop[] = [];

  for (const pickup of routePickups) {
    // Fetch User details
    let userData = { name: 'Unknown', address: null as string | null, lat: null as number | null, lng: null as number | null, phone: null as string | null };
    if (pickup.user_id) {
      const { data: user } = await supabase
        .from('user_account')
        .select('name, address, latitude, longitude, phone_number')
        .eq('user_id', pickup.user_id)
        .maybeSingle();

      if (user) {
        userData.name = user.name;
        userData.address = user.address;
        userData.lat = user.latitude;
        userData.lng = user.longitude;
        userData.phone = user.phone_number;
      }
    }

    // Fetch Waste Types (comma-separated string array)
    let wasteTypes = 'General';
    const { data: items } = await supabase
      .from('pickup_item_detail')
      .select('category_id')
      .eq('request_id', pickup.request_id);

    if (items && items.length > 0) {
      const categoryIds = [...new Set(items.map((i: any) => i.category_id).filter(Boolean))];
      if (categoryIds.length > 0) {
        const { data: categories } = await supabase
          .from('waste_category')
          .select('name')
          .in('category_id', categoryIds);
        if (categories && categories.length > 0) {
          wasteTypes = categories.map((c: any) => c.name).join(', ');
        }
      }
    }

    enrichedStops.push({
      request_id: pickup.request_id,
      user_name: userData.name,
      address: userData.address,
      latitude: pickup.latitude,
      longitude: pickup.longitude,
      phone_number: userData.phone,
      status: pickup.status,
      sequence_number: pickup.sequence_number || enrichedStops.length + 1,
      estimated_weight: pickup.estimated_weight,
      waste_types: wasteTypes,
      schedule_date: pickup.schedule_date,
      time_slot: pickup.time_slot
    });
  }

  // Ensure they are correctly sorted by sequence number just in case
  enrichedStops.sort((a, b) => a.sequence_number - b.sequence_number);

  return enrichedStops;
}

/**
 * Update the status of a specific pickup.
 */
export async function updateStopStatus(
  requestId: string, 
  status: 'in_progress' | 'completed' | 'failed', 
  actualWeight?: number, 
  photoUrl?: string
): Promise<boolean> {
  const updatePayload: any = { status };
  // Normally actual_weight and verification_photo would ideally go to the pickup_request or a completed route log table
  // Here we just map status.

  if (status === 'failed') {
    // Apply RM 5.00 no-show penalty
    const { data: request } = await supabase.from('pickup_request').select('user_id').eq('request_id', requestId).single();
    if (request && request.user_id) {
      updatePayload.penalty_fee_applied = 5.00;
      
      // Add a debit transaction
      await addTransaction(
        request.user_id,
        5.00,
        'debit',
        'Penalty for no-show / unresponsive during pickup',
        requestId,
        true
      );

      // Check balance and lock account if negative
      const { data: userAcc } = await supabase.from('user_account').select('balance').eq('user_id', request.user_id).single();
      if (userAcc && userAcc.balance < 0) {
        await supabase.from('user_account').update({ account_status: 'LOCKED' }).eq('user_id', request.user_id);
      }
    }
  }

  const { error } = await supabase
    .from('pickup_request')
    .update(updatePayload)
    .eq('request_id', requestId);

  if (error) {
    console.error('updateStopStatus error:', error.message);
    return false;
  }
  return true;
}

/**
 * Update the overall route plan's status.
 */
export async function updateRouteStatus(
  routeId: string,
  status: 'in_progress' | 'completed'
): Promise<boolean> {
  const { error } = await supabase
    .from('route_plan')
    .update({ status })
    .eq('route_id', routeId);
    
  if (error) {
    console.error('updateRouteStatus error:', error.message);
    return false;
  }
  return true;
}

/**
 * Update the driver's real-time GPS location.
 */
export async function updateDriverLocation(
  driverId: string,
  latitude: number,
  longitude: number
): Promise<boolean> {
  const { error } = await supabase
    .from('user_account')
    .update({ latitude, longitude })
    .eq('user_id', driverId);

  if (error) {
    console.error('updateDriverLocation error:', error.message);
    return false;
  }
  return true;
}

export interface StopDetail {
  request_id: string;
  user_name: string;
  phone_number: string | null;
  latitude: number | null;
  longitude: number | null;
  instructions: string | null;
  status: string;
  items: Array<{
    detail_id: string;
    category_name: string;
    weight_kg: number;
    description: string | null;
  }>;
}

/**
 * Get full details for a specific stop verification screen.
 */
export async function getStopDetails(requestId: string): Promise<StopDetail | null> {
  const { data: request, error: reqError } = await supabase
    .from('pickup_request')
    .select('*')
    .eq('request_id', requestId)
    .single();

  if (reqError || !request) {
    console.error('getStopDetails error:', reqError?.message);
    return null;
  }

  // Fetch User details for name/phone
  let userName = 'Unknown Customer';
  let phone = null;
  
  if (request.user_id) {
    const { data: user } = await supabase
      .from('user_account')
      .select('name, phone_number')
      .eq('user_id', request.user_id)
      .maybeSingle();

    if (user) {
      userName = user.name;
      phone = user.phone_number;
    }
  }

  // Fetch Items
  const { data: itemsData } = await supabase
    .from('pickup_item_detail')
    .select('detail_id, weight_kg, description, waste_category(name)')
    .eq('request_id', requestId);

  const items = (itemsData || []).map((item: any) => ({
    detail_id: item.detail_id,
    weight_kg: item.weight_kg || 0,
    description: item.description,
    category_name: item.waste_category?.name || 'Unknown Category'
  }));

  return {
    request_id: request.request_id,
    user_name: userName,
    phone_number: phone,
    latitude: request.latitude,
    longitude: request.longitude,
    // Provide a mocked instruction fallback if not natively stored
    instructions: "Please secure items before loading to prevent spillage.", 
    status: request.status,
    items
  };
}

/**
 * Finalize the pickup process with actual weight and photo URL.
 */
export async function completePickup(
  requestId: string,
  verifiedWeight: number,
  photoUrl: string | null,
  isContaminated: boolean = false
): Promise<boolean> {
  // 1. Fetch pickup request and items
  const { data: request } = await supabase
    .from('pickup_request')
    .select('user_id, pickup_fee_applied')
    .eq('request_id', requestId)
    .single();

  const { data: items } = await supabase
    .from('pickup_item_detail')
    .select('category_id')
    .eq('request_id', requestId);

  let totalPayout = 0;

  if (items && items.length > 0) {
    const categoryIds = [...new Set(items.map((i: any) => i.category_id).filter(Boolean))];
    if (categoryIds.length > 0) {
      const { data: categories } = await supabase
        .from('waste_category')
        .select('buy_price_per_kg, premium_buy_price_per_kg')
        .in('category_id', categoryIds);

      if (categories && categories.length > 0) {
        let totalBuyPrice = 0;
        categories.forEach(cat => {
          const price = verifiedWeight >= 50.0 && cat.premium_buy_price_per_kg ? cat.premium_buy_price_per_kg : (cat.buy_price_per_kg || 0.5);
          totalBuyPrice += price;
        });
        const avgBuyPrice = totalBuyPrice / categories.length;
        totalPayout = parseFloat((avgBuyPrice * verifiedWeight).toFixed(2));
      }
    }
  }

  // Contamination deduction (50%)
  if (isContaminated) {
    totalPayout = parseFloat((totalPayout * 0.50).toFixed(2));
  }

  // Deduct logistics fee
  const pickupFee = request?.pickup_fee_applied || 0;
  const finalUserPayout = parseFloat((totalPayout - pickupFee).toFixed(2));

  // 2. Update pickup_request
  const { error } = await supabase
    .from('pickup_request')
    .update({
      status: 'completed',
      verified_weight: verifiedWeight,
      proof_image_url: photoUrl,
      total_payout: finalUserPayout,
      contamination_flag: isContaminated
    })
    .eq('request_id', requestId);

  if (error) {
    console.error('completePickup error:', error.message);
    return false;
  }

  // 3. Add to wallet
  if (request?.user_id) {
    if (finalUserPayout > 0) {
      await addTransaction(
        request.user_id,
        finalUserPayout,
        'credit',
        'Payout for completed recycling pickup',
        requestId
      );
    } else if (finalUserPayout < 0) {
      await addTransaction(
        request.user_id,
        Math.abs(finalUserPayout),
        'debit',
        'Logistics fee deduction for pickup',
        requestId,
        true
      );

      // Check balance and lock account if negative
      const { data: userAcc } = await supabase.from('user_account').select('balance').eq('user_id', request.user_id).single();
      if (userAcc && userAcc.balance < 0) {
        await supabase.from('user_account').update({ account_status: 'LOCKED' }).eq('user_id', request.user_id);
      }
    }
  }

  return true;
}


/**
 * Upload a proof photo to the Supabase storage bucket 'waste-images'
 */
export async function uploadProofPhoto(uri: string, requestId: string): Promise<string | null> {
  try {
    const ext = uri.substring(uri.lastIndexOf('.') + 1).toLowerCase() || 'jpg';
    const filePath = `${requestId}/proof_${new Date().getTime()}.${ext}`;
    const contentType = `image/${ext === 'png' ? 'png' : 'jpeg'}`;

    const formData = new FormData();
    formData.append('file', {
      uri,
      name: `proof_${new Date().getTime()}.${ext}`,
      type: contentType,
    } as any);

    const { data, error } = await supabase.storage
      .from('waste-images')
      .upload(filePath, formData, { contentType });

    if (error) {
      console.error('uploadProofPhoto storage error:', error.message);
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from('waste-images')
      .getPublicUrl(filePath);

    return publicUrlData.publicUrl;
  } catch (err: any) {
    console.error('uploadProofPhoto FormData error:', err.message);
    return null;
  }
}

/**
 * Update the driver's profile information.
 */
export async function updateDriverProfile(
  userId: string,
  params: { name: string; phone_number: string; vehicle_details: string; license_status: string; vehicle_capacity_kg: number | null; }
): Promise<boolean> {
  const { error } = await supabase
    .from('user_account')
    .update(params)
    .eq('user_id', userId);

  if (error) {
    console.error('updateDriverProfile error:', error.message);
    return false;
  }
  return true;
}
