import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl, Modal, Alert, TextInput } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Calendar, Route as RouteIcon, Zap, Plus, Sparkles, ChevronRight, AlertCircle, X, Check, MapPin, Search } from 'lucide-react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import {
  getAllRoutePlans,
  getDrivers,
  createEmptyRoute,
  createRouteWithPickups,
  getUnassignedPickups,
  getPendingPickupDates,
  getBusyDriversForDate,
  updatePickupRequestStatus
} from '../../lib/services/adminService';
import type { AdminRoutePlan } from '../../lib/services/adminService';
import { MultiRouteVRPPlanner } from '../../lib/utils/routeOptimizer';
import type { VRPPlanResult } from '../../lib/utils/routeOptimizer';
import appConfig from '../../geocoding_config.json';

export default function AdminRoutesScreen() {
  const router = useRouter();
  const [isPlanningMode, setIsPlanningMode] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);

  // Main list state
  const [routes, setRoutes] = useState<AdminRoutePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shared data for New Route & Smart Plan
  const [drivers, setDrivers] = useState<any[]>([]);
  const [unassignedPickups, setUnassignedPickups] = useState<any[]>([]);
  const [pendingDates, setPendingDates] = useState<{date: string, count: number}[]>([]);

  // New Route Modal State
  const [isNewRouteModalVisible, setIsNewRouteModalVisible] = useState(false);
  const [newRouteDate, setNewRouteDate] = useState('');
  const [isCreatingRoute, setIsCreatingRoute] = useState(false);

  // Smart Plan State
  const [maxDistanceKm, setMaxDistanceKm] = useState('40');
  const [smartPlanDate, setSmartPlanDate] = useState('');
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<VRPPlanResult | null>(null);
  const [isApplyingPlan, setIsApplyingPlan] = useState(false);
  const [isCancellingUnassigned, setIsCancellingUnassigned] = useState(false);

  const unassignedCount = generatedPlan?.unassignedPickups.length ?? 0;
  const capacityShortfallKg = generatedPlan?.capacityShortfallKg ?? 0;
  const extraDriversNeeded = generatedPlan?.recommendedAdditionalDrivers ?? 0;

  const fetchData = useCallback(async (showFullLoader = false) => {
    if (showFullLoader) setLoading(true);
    setError(null);

    try {
      const [data, fetchedDrivers, fetchedPickups, fetchedDates] = await Promise.all([
        getAllRoutePlans(),
        getDrivers(),
        getUnassignedPickups(),
        getPendingPickupDates()
      ]);
      setRoutes(data);
      setDrivers(fetchedDrivers);
      setUnassignedPickups(fetchedPickups);
      setPendingDates(fetchedDates);

      // Auto-set the date pickers if dates exist and are unset
      if (fetchedDates.length > 0) {
        setNewRouteDate(fetchedDates[0].date);
        setSmartPlanDate(fetchedDates[0].date);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData(true);
    }, [fetchData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchData(false);
  };

  /** Formats a route_date string for display. */
  const formatRouteDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  /** Converts a DB status to a display label with color. */
  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'planned':
      case 'pending':
        return { label: 'Planned', bg: '#f3e8ff', color: '#7e22ce' };
      case 'in_progress':
      case 'in progress':
        return { label: 'In Progress', bg: '#dbeafe', color: '#1d4ed8' };
      case 'completed':
        return { label: 'Completed', bg: '#dcfce7', color: '#15803d' };
      default:
        return { label: status, bg: '#f4f4ee', color: '#424940' };
    }
  };

  // ─── Manual New Route Flow ───

  const handleCreateNewRoute = async () => {
    if (!newRouteDate) {
      Alert.alert('Date Required', 'Please select a valid date for this route.');
      return;
    }

    setIsCreatingRoute(true);
    // Passing null for driver_id
    const success = await createEmptyRoute(null, newRouteDate);
    setIsCreatingRoute(false);

    if (success) {
      Alert.alert('Success', 'Empty route created successfully. You can now open it and assign a driver!');
      setIsNewRouteModalVisible(false);
      fetchData(true);
    } else {
      Alert.alert('Error', 'Failed to create route.');
    }
  };

  const openNewRouteModal = () => {
    setIsFabOpen(false);
    setIsNewRouteModalVisible(true);
  };

  // ─── Smart Plan Generation Flow ───

  const handleGenerateSmartPlan = async () => {
    if (!smartPlanDate) {
      Alert.alert('Selection Required', 'Please select a date from the pending list.');
      return;
    }

    // Filter unassigned pickups to exactly the chosen date
    const datePickups = unassignedPickups.filter(p => p.schedule_date === smartPlanDate);

    if (datePickups.length === 0) {
      Alert.alert('No Pickups', `There are no unassigned pickups scheduled for ${smartPlanDate}.`);
      return;
    }
    if (drivers.length === 0) {
      Alert.alert('No Drivers', 'There are no active drivers available in the system.');
      return;
    }

    setIsGeneratingPlan(true);

    // Fetch busy drivers for the chosen date to avoid double booking
    const busyDriverIds = await getBusyDriversForDate(smartPlanDate);
    const availableDrivers = drivers.filter(d => !busyDriverIds.includes(d.user_id));

    if (availableDrivers.length === 0) {
      setIsGeneratingPlan(false);
      Alert.alert('No Available Drivers', `All drivers are already assigned to other routes on ${formatRouteDate(smartPlanDate)}.`);
      return;
    }

    const distLimit = parseFloat(maxDistanceKm) || 40;

    // Check for missing locations among available drivers
    const missingLocDrivers = availableDrivers.filter(d => d.latitude == null || d.longitude == null);
    if (missingLocDrivers.length > 0) {
      const names = missingLocDrivers.map(d => d.name || 'Unknown').join(', ');
      Alert.alert(
        'Missing Driver Locations',
        `Some available drivers don't have GPS locations set: ${names}.\nThe planner will still run, but default approximations will be used.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setIsGeneratingPlan(false) },
          { text: 'Continue', onPress: evaluatePlan }
        ]
      );
    } else {
      evaluatePlan();
    }

    async function evaluatePlan() {
      // Slight delay to allow UI to render spinner
      setTimeout(async () => {
        try {
          const planner = new MultiRouteVRPPlanner({
            pickups: datePickups,
            drivers: availableDrivers,
            maxRouteDistanceKm: distLimit
          });
          const planResult = await planner.planAsync();
          setGeneratedPlan(planResult);
        } catch (err: any) {
          Alert.alert('Optimization Error', err.message || 'Unknown error occurred computing routes.');
        } finally {
          setIsGeneratingPlan(false);
        }
      }, 50);
    }
  };

  const cancelUnassignedPickups = async () => {
    if (!generatedPlan || generatedPlan.unassignedPickups.length === 0) return;
    const ids = generatedPlan.unassignedPickups
      .map((p) => p.request_id as string | undefined)
      .filter((id): id is string => Boolean(id));

    if (ids.length === 0) return;

    setIsCancellingUnassigned(true);
    let allSuccess = true;

    for (const id of ids) {
      const ok = await updatePickupRequestStatus(id, 'declined');
      if (!ok) allSuccess = false;
    }

    setIsCancellingUnassigned(false);

    if (allSuccess) {
      Alert.alert('Pickups Declined', `Declined ${ids.length} unassigned pickup(s).`);
      setGeneratedPlan(null);
      fetchData(true);
    } else {
      Alert.alert('Error', 'Failed to decline some pickups. Please refresh and try again.');
    }
  };

  const confirmCancelUnassignedPickups = () => {
    if (!generatedPlan || generatedPlan.unassignedPickups.length === 0) return;
    const count = generatedPlan.unassignedPickups.length;
    Alert.alert(
      'Cancel Unassigned Pickups',
      `This will decline ${count} pickup(s) that could not be assigned within capacity.`,
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Decline Pickups', style: 'destructive', onPress: cancelUnassignedPickups }
      ]
    );
  };

  const handleApplySmartPlan = async () => {
    if (!generatedPlan || generatedPlan.routes.length === 0) return;
    if (!smartPlanDate) {
      Alert.alert('Date Required', 'Date invalid.');
      return;
    }

    const unassignedCount = generatedPlan.unassignedPickups.length;
    const shortfallKg = generatedPlan.capacityShortfallKg ?? 0;
    const extraDrivers = generatedPlan.recommendedAdditionalDrivers ?? 0;

    if (unassignedCount > 0 || shortfallKg > 0) {
      const driverHint = extraDrivers > 0 ? `Add about ${extraDrivers} more driver(s)` : 'Add more drivers';
      const shortfallHint = shortfallKg > 0 ? ` to cover ${shortfallKg.toFixed(1)} kg` : '';
      const unassignedHint = unassignedCount > 0 ? `, or decline ${unassignedCount} unassigned pickup(s).` : '.';

      Alert.alert(
        'Capacity Shortfall',
        `${driverHint}${shortfallHint}${unassignedHint}`,
        [
          { text: 'Cancel Plan', style: 'cancel', onPress: () => setGeneratedPlan(null) },
          { text: 'Decline Unassigned Pickups', style: 'destructive', onPress: cancelUnassignedPickups }
        ]
      );
      return;
    }
    
    const performApplication = async () => {
      setIsApplyingPlan(true);
      let allSuccess = true;

      for (const route of generatedPlan.routes) {
        const driverId = route.driver.user_id as string;
        const pickups = route.pickups.map(p => ({ 
          request_id: p.request_id as string,
          eta_formatted: (p as any).eta_formatted
        }));
        
        const success = await createRouteWithPickups(driverId, smartPlanDate, pickups, route.totalDistanceKm);
        if (!success) {
          allSuccess = false;
          break;
        }
      }

      setIsApplyingPlan(false);

      if (allSuccess) {
        Alert.alert('Success', `Auto-assigned ${generatedPlan.totalPickups} pickups across ${generatedPlan.routes.length} driver(s)!`);
        setIsPlanningMode(false);
        setGeneratedPlan(null);
        fetchData(true);
      } else {
        Alert.alert('Error', 'Failed to save all routes. Partial data may exist. Please refresh the page.');
      }
    };

    performApplication();
  };

  // Reusable Component for Selecting Dates
  const DateHorizontalSelector = ({ selected, onSelect }: { selected: string, onSelect: (d:string) => void }) => {
    if (pendingDates.length === 0) {
      return (
        <View style={{ backgroundColor: '#fef2f2', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#fecaca' }}>
          <Text style={{ color: '#dc2626', fontSize: 14 }}>No pending requests found for any dates.</Text>
        </View>
      );
    }

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {pendingDates.map((pd) => (
          <TouchableOpacity 
            key={pd.date}
            onPress={() => onSelect(pd.date)}
            style={{ 
              paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, 
              backgroundColor: selected === pd.date ? '#3e683e' : '#f4f4ee',
              borderWidth: 1, borderColor: selected === pd.date ? '#2e4e2e' : '#e2e3dd',
              elevation: selected === pd.date ? 4 : 0
            }}
          >
            <Text style={{ fontWeight: 'bold', color: selected === pd.date ? 'white' : '#1a1c19', fontSize: 14 }}>
              {formatRouteDate(pd.date)}
            </Text>
            <View style={{ backgroundColor: selected === pd.date ? 'rgba(255,255,255,0.2)' : '#e2e3dd', alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, marginTop: 4 }}>
              <Text style={{ fontSize: 10, color: selected === pd.date ? 'white' : '#424940', fontWeight: 'bold' }}>
                {pd.count} Request{pd.count !== 1 && 's'}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  };


  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>2R</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Admin</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3e683e" />}
      >
        {!isPlanningMode ? (
          <View style={{ gap: 24 }}>
            <Text style={{ fontSize: 28, fontWeight: '900', color: '#1a1c19' }}>Route Management</Text>

            {/* Loading State */}
            {loading && (
              <View style={{ paddingVertical: 60, alignItems: 'center', gap: 12 }}>
                <ActivityIndicator size="large" color="#3e683e" />
                <Text style={{ fontSize: 14, color: '#727970' }}>Loading data...</Text>
              </View>
            )}

            {/* Error State */}
            {!loading && error && (
              <View style={{ paddingVertical: 40, alignItems: 'center', gap: 16 }}>
                <AlertCircle size={40} color="#ba1a1a" />
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#ba1a1a' }}>Failed to load</Text>
                <Text style={{ fontSize: 14, color: '#727970', textAlign: 'center' }}>{error}</Text>
                <TouchableOpacity onPress={() => fetchData(true)} style={{ backgroundColor: '#3e683e', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16 }}>
                  <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>Retry</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Empty State */}
            {!loading && !error && routes.length === 0 && (
              <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 40 }}>🗺️</Text>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#424940' }}>No routes found</Text>
                <Text style={{ fontSize: 14, color: '#727970', textAlign: 'center' }}>
                  Create a new route or use Smart Plan to generate routes automatically.
                </Text>
              </View>
            )}

            {/* Route List */}
            {!loading && !error && routes.length > 0 && (
              <View style={{ gap: 16 }}>
                {routes.map((route) => {
                  const st = getStatusStyle(route.status);
                  return (
                    <TouchableOpacity
                      key={route.route_id}
                      onPress={() => router.push(`/admin/route/${route.route_id}` as any)}
                      style={{ backgroundColor: '#fdf8ff', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: '#f3e8ff', elevation: 1, gap: 12 }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 }}>
                          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3e8ff', justifyContent: 'center', alignItems: 'center' }}>
                            <RouteIcon size={20} color="#7e22ce" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontWeight: 'bold', fontSize: 16, color: '#1a1c19' }} numberOfLines={1}>
                              {formatRouteDate(route.route_date)}
                            </Text>
                            <Text style={{ fontSize: 12, color: route.driver_name ? '#424940' : '#ef4444', marginTop: 2, fontWeight: route.driver_name ? 'normal' : 'bold' }}>
                              {route.driver_name ? `Driver: ${route.driver_name}` : 'Unassigned Route'}
                              {' • '}{route.pickup_count} pickup{route.pickup_count !== 1 ? 's' : ''}
                            </Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View style={{ backgroundColor: st.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                            <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5, color: st.color }}>{st.label}</Text>
                          </View>
                          <ChevronRight size={20} color="#727970" />
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <Animated.View entering={FadeInUp} exiting={FadeOutDown} style={{ gap: 32 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>Smart Route AI</Text>
              <TouchableOpacity onPress={() => { setIsPlanningMode(false); setGeneratedPlan(null); }}>
                <View style={{ backgroundColor: '#f4f4ee', padding: 8, borderRadius: 20 }}>
                  <X size={20} color="#1a1c19" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Smart Plan Form */}
            {!generatedPlan && (
              <View style={{ gap: 24 }}>
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>Select Date to Analyze</Text>
                  <Text style={{ fontSize: 12, color: '#727970', marginBottom: 4 }}>Only dates with unassigned pending requests are shown.</Text>
                  <DateHorizontalSelector selected={smartPlanDate} onSelect={setSmartPlanDate} />
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#1a1c19' }}>Max Route Range (km) per Driver</Text>
                  <TextInput
                    value={maxDistanceKm}
                    onChangeText={setMaxDistanceKm}
                    keyboardType="numeric"
                    style={{ backgroundColor: 'white', borderWidth: 1, borderColor: '#e2e3dd', borderRadius: 12, padding: 16, fontSize: 16 }}
                  />
                </View>

                <View style={{ marginTop: 16 }}>
                  <TouchableOpacity
                    onPress={handleGenerateSmartPlan}
                    disabled={isGeneratingPlan || !smartPlanDate || drivers.length === 0}
                    style={{ backgroundColor: '#9333ea', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4, opacity: isGeneratingPlan ? 0.7 : 1 }}
                  >
                    {isGeneratingPlan ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Sparkles size={20} color="white" />
                    )}
                    <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>
                      {isGeneratingPlan ? 'Optimizing AI Routes...' : 'Calculate Optimal Assignments'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Output Display */}
            {generatedPlan && (
              <View style={{ gap: 24 }}>
                <View style={{ backgroundColor: '#dcfce7', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: '#bbf7d0' }}>
                  <Text style={{ color: '#15803d', fontWeight: '900', fontSize: 20 }}>Optimization Complete!</Text>
                  <Text style={{ color: '#166534', fontSize: 14, marginTop: 8, lineHeight: 22 }}>
                    The engine analyzed driver locations and clustered <Text style={{fontWeight:'bold'}}>{generatedPlan.totalPickups + unassignedCount} requests </Text> 
                    across <Text style={{fontWeight:'bold'}}>{generatedPlan.totalDrivers} driver(s)</Text>.
                    Total estimated travel: <Text style={{fontWeight:'bold'}}>{generatedPlan.totalDistanceKm.toFixed(1)} km </Text> 
                    with a total payload of <Text style={{fontWeight:'bold'}}>{generatedPlan.routes.reduce((sum, r) => sum + r.pickups.reduce((ps, p) => ps + (p.estimated_weight || 0), 0), 0).toFixed(1)} kg</Text>.
                  </Text>
                </View>

                {(unassignedCount > 0 || capacityShortfallKg > 0) && (
                  <View style={{ backgroundColor: '#fef2f2', padding: 16, borderRadius: 20, borderWidth: 1, borderColor: '#fecaca' }}>
                    <Text style={{ color: '#b91c1c', fontWeight: '900', fontSize: 16 }}>Capacity Shortfall</Text>
                    <Text style={{ color: '#7f1d1d', fontSize: 13, marginTop: 6, lineHeight: 20 }}>
                      {(extraDriversNeeded > 0 ? `Add about ${extraDriversNeeded} more driver(s)` : 'Add more drivers')}
                      {capacityShortfallKg > 0 ? ` to cover ${capacityShortfallKg.toFixed(1)} kg` : ''}.
                      {unassignedCount > 0 ? ` ${unassignedCount} pickup(s) left unassigned.` : ''}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                      <TouchableOpacity
                        onPress={confirmCancelUnassignedPickups}
                        disabled={isCancellingUnassigned || unassignedCount === 0}
                        style={{ backgroundColor: '#991b1b', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, opacity: (isCancellingUnassigned || unassignedCount === 0) ? 0.6 : 1 }}
                      >
                        {isCancellingUnassigned ? (
                          <ActivityIndicator size="small" color="white" />
                        ) : (
                          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>Cancel Unassigned Pickups</Text>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setGeneratedPlan(null)}
                        style={{ backgroundColor: '#1f2937', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 }}
                      >
                        <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>Cancel Plan</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {generatedPlan.routes.map((rp, index) => {
                  const maxCap = (rp.driver.vehicle_capacity_kg ? Number(rp.driver.vehicle_capacity_kg) : null) ?? ((appConfig as any).routing?.maxVehicleCapacityKg || 500);
                  const rpWeight = rp.pickups.reduce((sum, p) => sum + (p.estimated_weight || 0), 0);
                  const isOver = rpWeight > maxCap;

                  return (
                  <View key={`route-${index}`} style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: isOver ? '#fca5a5' : '#e2e3dd', overflow: 'hidden', elevation: 2 }}>
                    <View style={{ backgroundColor: isOver ? '#fee2e2' : '#eef2ff', padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: 'bold', fontSize: 16, color: isOver ? '#991b1b' : '#3730a3' }}>
                          Assigned to: {rp.driver.name || 'Unknown'}
                        </Text>
                        <Text style={{ fontSize: 12, color: isOver ? '#dc2626' : '#4f46e5', marginTop: 2, fontWeight: isOver ? 'bold' : 'normal' }}>
                          Total Load: {rpWeight.toFixed(1)} kg {isOver ? `(EXCEEDS MAX: ${maxCap} kg)` : ''}
                        </Text>
                      </View>
                      <View style={{ backgroundColor: isOver ? 'rgba(220,38,38,0.1)' : 'rgba(55,48,163,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                        <Text style={{ color: isOver ? '#dc2626' : '#3730a3', fontSize: 12, fontWeight: '900' }}>{rp.totalDistanceKm.toFixed(1)} km</Text>
                      </View>
                    </View>
                    
                    <View style={{ padding: 16, gap: 12 }}>
                      {/* Driver Start */}
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#3b82f6' }} />
                        <Text style={{ fontSize: 14, color: '#424940' }}>Start: {rp.driver.address || 'Unknown Driver Location'}</Text>
                      </View>
                      
                      {/* Pickups */}
                      {rp.pickups.map((p, idx) => (
                        <View key={`req-${idx}`} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                          <View style={{ width: 2, height: 16, backgroundColor: '#e2e3dd', position: 'absolute', top: -14, left: 5 }} />
                          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#9333ea', borderWidth: 2, borderColor: '#e9d5ff' }} />
                          <Text style={{ fontSize: 14, color: '#1a1c19', flex: 1, fontWeight: 'bold' }} numberOfLines={1}>Stop {idx + 1}: {p.address || p.user_name}</Text>
                        </View>
                      ))}

                      {/* Drop-off Center */}
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <View style={{ width: 2, height: 16, backgroundColor: '#e2e3dd', position: 'absolute', top: -14, left: 5 }} />
                        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#10b981' }} />
                        <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#10b981' }}>End: {rp.recyclingCenter.name}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}

                <TouchableOpacity
                  onPress={handleApplySmartPlan}
                  disabled={isApplyingPlan}
                  style={{ backgroundColor: '#15803d', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4 }}
                >
                  {isApplyingPlan ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Check size={20} color="white" />
                  )}
                  <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>
                    {isApplyingPlan ? 'Saving configuration...' : 'Confirm Assignments & Draft Routes'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

          </Animated.View>
        )}
      </ScrollView>

      {/* FAB */}
      {!isPlanningMode && (
        <View style={{ position: 'absolute', bottom: 112, right: 24, alignItems: 'flex-end', gap: 16 }}>
          {isFabOpen && (
            <Animated.View entering={FadeInUp} exiting={FadeOutDown} style={{ gap: 12, alignItems: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => { setIsPlanningMode(true); setIsFabOpen(false); setGeneratedPlan(null); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#9333ea', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, elevation: 4 }}
              >
                <Sparkles size={20} color="white" />
                <Text style={{ fontWeight: 'bold', fontSize: 14, color: 'white' }}>Smart Plan</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={openNewRouteModal}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1e293b', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, elevation: 4 }}
              >
                <Plus size={20} color="white" />
                <Text style={{ fontWeight: 'bold', fontSize: 14, color: 'white' }}>Empty Route</Text>
              </TouchableOpacity>
            </Animated.View>
          )}
          <TouchableOpacity
            onPress={() => setIsFabOpen(!isFabOpen)}
            style={{ width: 56, height: 56, backgroundColor: '#1e293b', borderRadius: 28, justifyContent: 'center', alignItems: 'center', elevation: 4 }}
          >
            <RouteIcon size={24} color="white" />
          </TouchableOpacity>
        </View>
      )}

      {/* New Route Manual Modal */}
      <Modal
        visible={isNewRouteModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsNewRouteModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ backgroundColor: 'white', width: '100%', borderRadius: 24, padding: 24, gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Draft Empty Route</Text>
              <TouchableOpacity onPress={() => setIsNewRouteModalVisible(false)}>
                <X size={24} color="#727970" />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#1a1c19' }}>Select Target Date</Text>
              <Text style={{ fontSize: 12, color: '#727970', marginBottom: 4 }}>Automatically filtered by pending requests.</Text>
              <DateHorizontalSelector selected={newRouteDate} onSelect={setNewRouteDate} />
            </View>

            <View style={{ backgroundColor: '#fdf8ff', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#f3e8ff', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Search size={16} color="#7e22ce" />
              <Text style={{ fontSize: 12, color: '#7e22ce', flex: 1 }}>You can assign a driver physically after drafting the route.</Text>
            </View>

            <TouchableOpacity 
              onPress={handleCreateNewRoute}
              disabled={isCreatingRoute || !newRouteDate}
              style={{ backgroundColor: '#1e293b', padding: 16, borderRadius: 40, alignItems: 'center', marginTop: 16, opacity: (isCreatingRoute || !newRouteDate) ? 0.7 : 1 }}
            >
              {isCreatingRoute ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Create Unassigned Route</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
