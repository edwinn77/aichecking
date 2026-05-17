import { supabase } from '../supabase';
import type { PickupRequest, RoutePlan, UserAccount } from '../supabase-types';
import { getAddressFromCoords } from './locationService';

// ─── Types ───────────────────────────────────────────────────────────

export interface AdminPickupRequest {
  request_id: string;
  user_id: string | null;
  route_id: string | null;
  schedule_date: string | null;
  time_slot: string | null;
  status: string;
  estimated_weight: number | null;
  created_at: string;
  address?: string | null;
  // Joined fields
  user_name: string;
  waste_types: string;       // comma-separated category names
  driver_name: string | null;
}

export interface AdminRoutePlan {
  route_id: string;
  driver_id: string | null;
  route_date: string;
  status: string;
  total_distance_km: number | null;
  created_at: string;
  // Joined
  driver_name: string | null;
  pickup_count: number;
}

export interface RoutePickupPoint {
  request_id: string;
  user_name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  estimated_weight: number | null;
  schedule_date: string | null;
  time_slot: string | null;
  sequence_number: number | null;
  waste_types: string;
  status?: string;
}

// ─── Phase 1: Requests ──────────────────────────────────────────────

/**
 * Fetch all pickup requests for the admin, enriched with user name,
 * waste category names, and assigned driver name.
 * Optionally filter by status.
 */
export async function getAllPickupRequests(
  statusFilter?: string
): Promise<AdminPickupRequest[]> {
  let query = supabase
    .from('pickup_request')
    .select('*')
    .order('created_at', { ascending: false });

  if (statusFilter && statusFilter !== 'All Requests') {
    // Map UI filter labels to DB status values
    const statusMap: Record<string, string> = {
      Pending: 'requested',
      Scheduled: 'scheduled',
      Completed: 'completed',
      Declined: 'declined',
    };
    const dbStatus = statusMap[statusFilter] || statusFilter.toLowerCase();
    query = query.eq('status', dbStatus);
  }

  const { data: requests, error } = await query;

  if (error || !requests) {
    console.error('getAllPickupRequests error:', error?.message);
    return [];
  }

  // Enrich each request with user name, waste types, and driver name
  const enriched: AdminPickupRequest[] = [];

  for (const req of requests) {
    // 1. Get user name
    let userName = 'Unknown User';
    if (req.user_id) {
      const { data: user } = await supabase
        .from('user_account')
        .select('name')
        .eq('user_id', req.user_id)
        .maybeSingle();
      if (user?.name) userName = user.name;
    }

    // 2. Get waste types (comma-separated category names)
    let wasteTypes = 'General';
    const { data: items } = await supabase
      .from('pickup_item_detail')
      .select('category_id')
      .eq('request_id', req.request_id);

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

    // 3. Get driver name (if route is assigned)
    let driverName: string | null = null;
    if (req.route_id) {
      const { data: route } = await supabase
        .from('route_plan')
        .select('driver_id')
        .eq('route_id', req.route_id)
        .maybeSingle();

      if (route?.driver_id) {
        const { data: driver } = await supabase
          .from('user_account')
          .select('name')
          .eq('user_id', route.driver_id)
          .maybeSingle();
        if (driver?.name) driverName = driver.name;
      }
    }

    enriched.push({
      request_id: req.request_id,
      user_id: req.user_id,
      route_id: req.route_id,
      schedule_date: req.schedule_date,
      time_slot: req.time_slot,
      status: req.status,
      estimated_weight: req.estimated_weight,
      created_at: req.created_at,
      address: req.address,
      user_name: userName,
      waste_types: wasteTypes,
      driver_name: driverName,
    });
  }

  return enriched;
}

/**
 * Update the status of a pickup request (ACCEPT / DECLINE).
 * Returns true on success.
 */
export async function updatePickupRequestStatus(
  requestId: string,
  newStatus: string
): Promise<boolean> {
  const { error } = await supabase
    .from('pickup_request')
    .update({ status: newStatus })
    .eq('request_id', requestId);

  if (error) {
    console.error('updatePickupRequestStatus error:', error.message);
    return false;
  }
  return true;
}

// ─── Phase 2: Routes ────────────────────────────────────────────────

/**
 * Fetch all route plans, enriched with driver name and pickup count.
 */
export async function getAllRoutePlans(): Promise<AdminRoutePlan[]> {
  const { data: routes, error } = await supabase
    .from('route_plan')
    .select('*')
    .order('route_date', { ascending: false });

  if (error || !routes) {
    console.error('getAllRoutePlans error:', error?.message);
    return [];
  }

  const enriched: AdminRoutePlan[] = [];

  for (const route of routes) {
    // Get driver name
    let driverName: string | null = null;
    if (route.driver_id) {
      const { data: driver } = await supabase
        .from('user_account')
        .select('name')
        .eq('user_id', route.driver_id)
        .maybeSingle();
      if (driver?.name) driverName = driver.name;
    }

    // Get pickup count for this route
    const { count } = await supabase
      .from('pickup_request')
      .select('*', { count: 'exact', head: true })
      .eq('route_id', route.route_id);

    enriched.push({
      route_id: route.route_id,
      driver_id: route.driver_id,
      route_date: route.route_date,
      status: route.status,
      total_distance_km: route.total_distance_km,
      created_at: route.created_at,
      driver_name: driverName,
      pickup_count: count ?? 0,
    });
  }

  return enriched;
}

/**
 * Get the details of a single route, including assigned driver info.
 */
export async function getRouteDetail(routeId: string): Promise<{
  route: AdminRoutePlan;
  driver: Pick<UserAccount, 'name' | 'phone_number' | 'vehicle_capacity_kg'> | null;
} | null> {
  const { data: route, error } = await supabase
    .from('route_plan')
    .select('*')
    .eq('route_id', routeId)
    .maybeSingle();

  if (error || !route) {
    console.error('getRouteDetail error:', error?.message);
    return null;
  }

  let driver: Pick<UserAccount, 'name' | 'phone_number' | 'vehicle_capacity_kg'> | null = null;
  let driverName: string | null = null;

  if (route.driver_id) {
    const { data: driverData } = await supabase
      .from('user_account')
      .select('name, phone_number, vehicle_capacity_kg')
      .eq('user_id', route.driver_id)
      .maybeSingle();
    driver = driverData;
    driverName = driverData?.name ?? null;
  }

  const { count } = await supabase
    .from('pickup_request')
    .select('*', { count: 'exact', head: true })
    .eq('route_id', route.route_id);

  return {
    route: {
      route_id: route.route_id,
      driver_id: route.driver_id,
      route_date: route.route_date,
      status: route.status,
      total_distance_km: route.total_distance_km,
      created_at: route.created_at,
      driver_name: driverName,
      pickup_count: count ?? 0,
    },
    driver,
  };
}

/**
 * Get pickup requests assigned to a specific route, enriched with user info.
 */
export async function getRoutePickups(routeId: string): Promise<RoutePickupPoint[]> {
  const { data: requests, error } = await supabase
    .from('pickup_request')
    .select('*')
    .eq('route_id', routeId)
    .order('sequence_number', { ascending: true });

  if (error || !requests) {
    console.error('getRoutePickups error:', error?.message);
    return [];
  }

  return await enrichPickupPoints(requests);
}

/**
 * Get pickup requests that are scheduled but not yet assigned to any route.
 */
export async function getUnassignedPickups(): Promise<RoutePickupPoint[]> {
  const { data: requests, error } = await supabase
    .from('pickup_request')
    .select('*')
    .is('route_id', null)
    .eq('status', 'scheduled')
    .order('created_at', { ascending: false });

  if (error || !requests) {
    console.error('getUnassignedPickups error:', error?.message);
    return [];
  }

  return await enrichPickupPoints(requests);
}

/**
 * Get distinct schedule dates that have pending (scheduled, unassigned) pickups.
 */
export async function getPendingPickupDates(): Promise<{ date: string; count: number }[]> {
  const { data, error } = await supabase
    .from('pickup_request')
    .select('schedule_date')
    .eq('status', 'scheduled')
    .is('route_id', null);
  
  if (error || !data) return [];
  
  const counts = data.reduce((acc: any, req: any) => {
    if (req.schedule_date) {
      acc[req.schedule_date] = (acc[req.schedule_date] || 0) + 1;
    }
    return acc;
  }, {});
  
  return Object.keys(counts)
    .map(date => ({ date, count: counts[date] }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * Assign a pickup request to a route and mark it as in progress.
 */
export async function assignPickupToRoute(
  requestId: string,
  routeId: string
): Promise<boolean> {
  const { error } = await supabase
    .from('pickup_request')
    .update({ route_id: routeId, status: 'in_progress' })
    .eq('request_id', requestId);

  if (error) {
    console.error('assignPickupToRoute error:', error.message);
    return false;
  }
  return true;
}

/**
 * Remove a pickup request from its route (reset to scheduled).
 */
export async function removePickupFromRoute(requestId: string): Promise<boolean> {
  const { error } = await supabase
    .from('pickup_request')
    .update({ route_id: null, sequence_number: null, status: 'scheduled' })
    .eq('request_id', requestId);

  if (error) {
    console.error('removePickupFromRoute error:', error.message);
    return false;
  }
  return true;
}

/**
 * Save the updated sequence numbers and ETAs for all points in a route.
 */
export async function saveRouteSequence(
  routeId: string, 
  assignedPickups: { request_id: string, eta_formatted?: string | null }[]
): Promise<boolean> {
  // 1. Get current pickups assigned to this route
  const { data: currentPickups } = await supabase
    .from('pickup_request')
    .select('request_id')
    .eq('route_id', routeId);
    
  const currentIds = (currentPickups || []).map(p => p.request_id);
  
  const assignedIds = assignedPickups.map(p => p.request_id);
  
  // 2. Find pickups to remove (in currentIds but not in assignedIds)
  const idsToRemove = currentIds.filter(id => !assignedIds.includes(id));
  
  let allSuccess = true;
  
  // Remove pickups
  for (const id of idsToRemove) {
    const { error } = await supabase
      .from('pickup_request')
      .update({ route_id: null, sequence_number: null, status: 'scheduled' })
      .eq('request_id', id);
    if (error) {
      console.error(`remove error for ${id}:`, error.message);
      allSuccess = false;
    }
  }
  
  // Update/Add assigned pickups
  for (let i = 0; i < assignedPickups.length; i++) {
    const pickup = assignedPickups[i];
    const { error } = await supabase
      .from('pickup_request')
      .update({ 
        route_id: routeId, 
        sequence_number: i + 1, 
        status: 'in_progress',
        eta_formatted: pickup.eta_formatted || null
      })
      .eq('request_id', pickup.request_id);
      
    if (error) {
      console.error(`saveRouteSequence error for ${pickup.request_id}:`, error.message);
      allSuccess = false;
    }
  }
  
  return allSuccess;
}

/**
 * Fetch all drivers (users with user_type = 'driver').
 */
export async function getDrivers(): Promise<any[]> {
  const { data, error } = await supabase
    .from('user_account')
    .select('user_id, name, address, phone_number, latitude, longitude, vehicle_details, vehicle_capacity_kg')
    .eq('user_type', 'driver');
    
  if (error || !data) {
    console.error('getDrivers error:', error?.message);
    return [];
  }

  const enrichedData = [...data];
  
  for (const driver of enrichedData) {
    if (!driver.address && driver.latitude && driver.longitude) {
      const { address: liveAddress } = await getAddressFromCoords(driver.latitude, driver.longitude);
      if (liveAddress) driver.address = liveAddress;
    }
  }

  return enrichedData;
}

/**
 * Returns an array of driver_ids that are already assigned to a route on the given date.
 */
export async function getBusyDriversForDate(dateStr: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('route_plan')
    .select('driver_id')
    .eq('route_date', dateStr)
    .not('driver_id', 'is', null);

  if (error || !data) return [];
  // Ensure we just return unique string IDs
  return Array.from(new Set(data.map(r => r.driver_id as string)));
}

/**
 * Updates the assigned driver for a specific route.
 */
export async function updateRouteDriver(routeId: string, driverId: string | null): Promise<boolean> {
  const { error } = await supabase
    .from('route_plan')
    .update({ driver_id: driverId })
    .eq('route_id', routeId);
    
  if (error) {
    console.error('updateRouteDriver error:', error.message);
    return false;
  }
  return true;
}

/**
 * Creates an empty route plan for a specific driver and date.
 */
export async function createEmptyRoute(driverId: string | null, routeDate: string): Promise<boolean> {
  const { error } = await supabase
    .from('route_plan')
    .insert({
      driver_id: driverId,
      route_date: routeDate,
      status: 'planned',
      total_distance_km: 0
    });
    
  if (error) {
    console.error('createEmptyRoute error:', error.message);
    return false;
  }
  return true;
}

/**
 * Creates a route and assigns multiple pickup requests to it sequentially.
 */
export async function createRouteWithPickups(
  driverId: string,
  routeDate: string,
  pickups: { request_id: string, eta_formatted?: string | null }[],
  totalDistanceKm: number
): Promise<boolean> {
  // 1. Create the route plan
  const { data: route, error: routeError } = await supabase
    .from('route_plan')
    .insert({
      driver_id: driverId,
      route_date: routeDate,
      status: 'planned',
      total_distance_km: totalDistanceKm
    })
    .select('route_id')
    .single();
    
  if (routeError || !route) {
    console.error('createRouteWithPickups (create route) error:', routeError?.message);
    return false;
  }

  // 2. Assign the pickups to the newly created route ID with their sequence number
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    const { error: pickupError } = await supabase
      .from('pickup_request')
      .update({
        route_id: route.route_id,
        sequence_number: i + 1,
        eta_formatted: p.eta_formatted || null
      })
      .eq('request_id', p.request_id);
      
    if (pickupError) {
      console.error(`createRouteWithPickups (update pickup ${p.request_id}) error:`, pickupError.message);
    }
  }

  return true;
}

// ─── Helpers ─────────────────────────────────────────────────────────

async function enrichPickupPoints(requests: any[]): Promise<RoutePickupPoint[]> {
  const points: RoutePickupPoint[] = [];

  for (const req of requests) {
    // Get user name and address
    let userName = 'Unknown User';
    let address: string | null = req.address || null;
    if (req.user_id) {
      const { data: user } = await supabase
        .from('user_account')
        .select('name, address')
        .eq('user_id', req.user_id)
        .maybeSingle();
      if (user) {
        userName = user.name;
        if (!address) address = user.address;
      }
    }

    // Get waste types
    let wasteTypes = 'General';
    const { data: items } = await supabase
      .from('pickup_item_detail')
      .select('category_id')
      .eq('request_id', req.request_id);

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

    points.push({
      request_id: req.request_id,
      user_name: userName,
      address,
      latitude: req.latitude != null ? parseFloat(String(req.latitude)) : null,
      longitude: req.longitude != null ? parseFloat(String(req.longitude)) : null,
      estimated_weight: req.estimated_weight,
      schedule_date: req.schedule_date,
      time_slot: req.time_slot,
      sequence_number: req.sequence_number,
      waste_types: wasteTypes,
      status: req.status,
    });
  }

  return points;
}

// ─── Phase 3: Admin Settings CRUD ─────────────────────────────────────

export async function getCurrentAdminRole(): Promise<string | null> {
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser?.user) return null;
  const { data } = await supabase.from('user_account').select('user_type').eq('user_id', authUser.user.id).single();
  return data?.user_type || null;
}

export async function getAllUsers() {
  const { data, error } = await supabase.from('user_account').select('*').order('created_at', { ascending: false });
  if (error || !data) return [];
  return data;
}

export async function updateUserAccount(userId: string, updates: any): Promise<boolean> {
  // Prevent email updates to preserve Auth integrity
  const safeUpdates = { ...updates };
  delete safeUpdates.email;
  
  const { error } = await supabase.from('user_account').update(safeUpdates).eq('user_id', userId);
  return !error;
}

/**
 * Update a driver's approval_status to 'active', 'pending', or 'suspended'.
 */
export async function setDriverApprovalStatus(userId: string, status: 'pending' | 'active' | 'suspended'): Promise<boolean> {
  const { error } = await supabase
    .from('user_account')
    .update({ approval_status: status })
    .eq('user_id', userId);
  if (error) {
    console.error('setDriverApprovalStatus error:', error.message);
    return false;
  }
  return true;
}

export async function deleteUserAccountSql(userId: string): Promise<boolean> {
  const { error } = await supabase.from('user_account').delete().eq('user_id', userId);
  return !error;
}

export async function getWasteCategories() {
  const { data, error } = await supabase.from('waste_category').select('*').order('name', { ascending: true });
  if (error || !data) return [];
  return data;
}

export async function updateWasteCategory(categoryId: string, updates: any): Promise<boolean> {
  const { error } = await supabase.from('waste_category').update(updates).eq('category_id', categoryId);
  return !error;
}

export async function createWasteCategory(name: string, buyPrice: number, sellPrice: number): Promise<boolean> {
  const { error } = await supabase.from('waste_category').insert({
    name,
    buy_price_per_kg: buyPrice,
    sell_price_per_kg: sellPrice
  });
  return !error;
}

export async function deleteWasteCategory(categoryId: string): Promise<boolean> {
  const { error } = await supabase.from('waste_category').delete().eq('category_id', categoryId);
  return !error;
}

export async function getMarketplaceCategories() {
  const { data, error } = await supabase.from('marketplace_category').select('*').order('name', { ascending: true });
  if (error || !data) return [];
  return data;
}

export async function createMarketplaceCategory(name: string): Promise<boolean> {
  const { error } = await supabase.from('marketplace_category').insert({ name });
  return !error;
}

export async function deleteMarketplaceCategory(categoryId: string): Promise<boolean> {
  const { error } = await supabase.from('marketplace_category').delete().eq('id', categoryId);
  return !error;
}

// ─── Service Zones ──────────────────────────────────────────────────

export async function getServiceZones() {
  const { data, error } = await supabase.from('service_zone').select('*').order('name', { ascending: true });
  if (error || !data) return [];
  return data;
}

export async function createServiceZone(name: string, postcodes: string, operating_days: string): Promise<boolean> {
  const { error } = await supabase.from('service_zone').insert({
    name,
    postcodes,
    operating_days
  });
  return !error;
}

export async function deleteServiceZone(zoneId: string): Promise<boolean> {
  const { error } = await supabase.from('service_zone').delete().eq('zone_id', zoneId);
  return !error;
}
