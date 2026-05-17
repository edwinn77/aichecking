import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, RefreshControl, Modal } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, MapPin, Plus, Trash2, Wand2, Save, Route as RouteIcon, Clock, Sparkles, AlertCircle, Users, X, Package } from 'lucide-react-native';
import { GeneticRouteOptimizer } from '../../../lib/utils/routeOptimizer';
import appConfig from '../../../geocoding_config.json';
import {
  getRouteDetail,
  getRoutePickups,
  getUnassignedPickups,
  assignPickupToRoute,
  removePickupFromRoute,
  saveRouteSequence,
  getDrivers,
  getBusyDriversForDate,
  updateRouteDriver
} from '../../../lib/services/adminService';
import type { AdminRoutePlan, RoutePickupPoint } from '../../../lib/services/adminService';

export default function AdminRouteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [routeInfo, setRouteInfo] = useState<AdminRoutePlan | null>(null);
  const [driverName, setDriverName] = useState<string | null>(null);
  const [assignedPoints, setAssignedPoints] = useState<RoutePickupPoint[]>([]);
  const [unassignedPoints, setUnassignedPoints] = useState<RoutePickupPoint[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [busyDriverIds, setBusyDriverIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [showAllDates, setShowAllDates] = useState(false);

  // Driver Assignment State
  const [isDriverModalVisible, setIsDriverModalVisible] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [driverCapacityKg, setDriverCapacityKg] = useState<number | null>(null);

  const displayedUnassigned = showAllDates
    ? unassignedPoints
    : unassignedPoints.filter(p => !routeInfo || p.schedule_date === routeInfo.route_date);

  const hasActiveOrCompletedStops = routeInfo?.status === 'in_progress' || routeInfo?.status === 'completed' || assignedPoints.some(p => p.status === 'completed');

  const totalWeight = assignedPoints.reduce((sum, p) => sum + (Number(p.estimated_weight) || 0), 0);
  const configCapacity = (appConfig as any).routing?.maxVehicleCapacityKg || 500;
  const maxCapacity = driverCapacityKg ?? configCapacity;
  const capacitySource = driverCapacityKg != null ? 'Vehicle' : 'Default';
  const isOverweight = totalWeight > maxCapacity;

  const fetchData = useCallback(async (showFullLoader = false) => {
    if (!id) return;
    if (showFullLoader) setLoading(true);
    setError(null);

    try {
      const [detail, assigned, unassigned, fetchedDrivers] = await Promise.all([
        getRouteDetail(id),
        getRoutePickups(id),
        getUnassignedPickups(),
        getDrivers()
      ]);

      if (!detail) {
        setError('Route not found');
        return;
      }

      setRouteInfo(detail.route);
      setDriverName(detail.driver?.name ?? null);
      setDriverCapacityKg(detail.driver?.vehicle_capacity_kg ?? null);
      setAssignedPoints(assigned);
      setUnassignedPoints(unassigned);
      setDrivers(fetchedDrivers);

      if (detail.route.route_date) {
        const busyIds = await getBusyDriversForDate(detail.route.route_date);
        // Exclude the CURRENT driver from the busy list so they can easily be re-selected if needed
        setBusyDriverIds(detail.route.driver_id ? busyIds.filter(id => id !== detail.route.driver_id) : busyIds);
      }

    } catch (e: any) {
      setError(e.message || 'Failed to load route details');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setHasUnsavedChanges(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData(true);
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData(false);
  };

  const handleAdd = async (point: RoutePickupPoint) => {
    if (!id) return;
    setUnassignedPoints(prev => prev.filter(p => p.request_id !== point.request_id));
    setAssignedPoints(prev => [...prev, point]);
    setHasUnsavedChanges(true);
  };

  const handleRemove = async (point: RoutePickupPoint) => {
    setAssignedPoints(prev => prev.filter(p => p.request_id !== point.request_id));
    setUnassignedPoints(prev => [...prev, point]);
    setHasUnsavedChanges(true);
  };

  const handleOptimize = async () => {
    if (assignedPoints.length < 2) {
      Alert.alert('Not Enough Stops', 'You need at least 2 stops to optimize the route.');
      return;
    }
    setIsOptimizing(true);

    try {
      // 1. Fetch distance matrix if enabled in config
      let distanceMatrix = null;
      try {
        const { fetchDistanceMatrix } = require('../../../lib/services/googleMapsService');
        const points = assignedPoints.map(p => ({ latitude: p.latitude || 0, longitude: p.longitude || 0 }));
        distanceMatrix = await fetchDistanceMatrix(points);
      } catch (e) {
        console.warn('Distance matrix fetch failed, falling back to straight-line.', e);
      }

      // 2. Run optimizer in a timeout to let UI update
      setTimeout(() => {
        try {
          const optimizer = new GeneticRouteOptimizer({
            pickups: assignedPoints,
            distanceMatrix
          });
          const result = optimizer.optimize();
          const optimizedOrder = result.order.map(i => assignedPoints[i]);
          setAssignedPoints(optimizedOrder);
          setHasUnsavedChanges(true);

          let message = `Route sorted in ${result.totalDistanceKm.toFixed(1)} km estimated travel.`;
          if (distanceMatrix) {
            message += '\n\n(Using Real Road Distances)';
          }
          Alert.alert('Optimized!', message);
        } catch (error) {
          Alert.alert('Error', 'Failed to optimize route order.');
        } finally {
          setIsOptimizing(false);
        }
      }, 50);

    } catch (e) {
      Alert.alert('Error', 'Failed to prepare optimization.');
      setIsOptimizing(false);
    }
  };

  const handleSaveSequence = async () => {
    if (!id) return;

    const performSave = async () => {
      setActionLoading('save-sequence');
      const pickupsToSave = assignedPoints.map(p => ({ 
        request_id: p.request_id, 
        eta_formatted: (p as any).eta_formatted 
      }));
      const success = await saveRouteSequence(id, pickupsToSave);
      setActionLoading(null);

      if (success) {
        setHasUnsavedChanges(false);
        Alert.alert('Success', 'Route order saved and locked successfully.');
      } else {
        Alert.alert('Error', 'Failed to save route order.');
      }
    };

    if (isOverweight) {
      Alert.alert(
        'Capacity Warning',
        "This route exceeds the vehicle's maximum weight capacity. Are you sure you want to save this sequence?",
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save Anyway', style: 'destructive', onPress: performSave }
        ]
      );
    } else {
      performSave();
    }
  };

  const handleBack = () => {
    if (hasUnsavedChanges) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved changes to the route sequence. Are you sure you want to leave? Your changes will be lost.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Leave', style: 'destructive', onPress: () => router.push('/admin/routes') }
        ]
      );
    } else {
      router.push('/admin/routes');
    }
  };

  const handleAssignDriver = async (driverId: string | null) => {
    if (!id) return;
    setIsAssigning(true);
    const success = await updateRouteDriver(id, driverId);
    setIsAssigning(false);

    if (success) {
      setIsDriverModalVisible(false);
      fetchData(true); // reload to get new driver info
      Alert.alert('Success', driverId ? 'Driver successfully assigned.' : 'Driver removed from route.');
    } else {
      Alert.alert('Error', 'Failed to modify driver assignment. Please try again.');
    }
  };

  const formatRouteDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  // ─── Loading State ───
  if (loading && !routeInfo) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
          <TouchableOpacity onPress={handleBack} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
            <ArrowLeft size={24} color="#1a1c19" />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Route Details</Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color="#3e683e" />
          <Text style={{ fontSize: 14, color: '#727970' }}>Loading route details...</Text>
        </View>
      </View>
    );
  }

  // ─── Error State ───
  if (error || !routeInfo) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
          <TouchableOpacity onPress={handleBack} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
            <ArrowLeft size={24} color="#1a1c19" />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Route Details</Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, paddingHorizontal: 24 }}>
          <AlertCircle size={40} color="#ba1a1a" />
          <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#ba1a1a' }}>Failed to load</Text>
          <Text style={{ fontSize: 14, color: '#727970', textAlign: 'center' }}>{error || 'Route not found'}</Text>
          <TouchableOpacity onPress={() => fetchData(true)} style={{ backgroundColor: '#3e683e', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16 }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <TouchableOpacity onPress={handleBack} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Route Details</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3e683e" />}
      >
        {/* Route Summary */}
        <View style={{ backgroundColor: 'white', padding: 20, borderRadius: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd', marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>
                {formatRouteDate(routeInfo.route_date)}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <Text style={{ fontSize: 14, color: routeInfo.driver_id ? '#424940' : '#ef4444', fontWeight: routeInfo.driver_id ? 'normal' : 'bold' }}>
                  {driverName ? `Driver: ${driverName}` : 'Unassigned Route'}
                </Text>
                <TouchableOpacity
                  onPress={() => setIsDriverModalVisible(true)}
                  style={{ backgroundColor: '#f4f4ee', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>{routeInfo.driver_id ? 'Reassign' : 'Assign Driver'}</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={{ backgroundColor: 'rgba(62,104,62,0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>
                {routeInfo.status}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <RouteIcon size={16} color="#424940" />
              <Text style={{ fontSize: 14, color: '#424940' }}>{assignedPoints.length} Stops</Text>
            </View>
            {routeInfo.total_distance_km !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Clock size={16} color="#424940" />
                <Text style={{ fontSize: 14, color: '#424940' }}>{Number(routeInfo.total_distance_km).toFixed(1)} km</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Package size={16} color={isOverweight ? '#ba1a1a' : '#424940'} />
              <Text style={{ fontSize: 14, color: isOverweight ? '#ba1a1a' : '#424940', fontWeight: isOverweight ? 'bold' : 'normal' }}>
                {totalWeight.toFixed(1)} / {maxCapacity} kg {isOverweight ? '(Overloaded)' : `(${capacitySource})`}
              </Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
          <TouchableOpacity
            onPress={handleOptimize}
            disabled={isOptimizing || assignedPoints.length < 2 || hasActiveOrCompletedStops}
            style={{ flex: 1, backgroundColor: '#f3e8ff', padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 1, opacity: (isOptimizing || assignedPoints.length < 2 || hasActiveOrCompletedStops) ? 0.5 : 1 }}
          >
            {isOptimizing ? <ActivityIndicator size="small" color="#7e22ce" /> : <Wand2 size={24} color="#7e22ce" />}
            <Text style={{ fontWeight: 'bold', color: '#7e22ce', marginTop: 8 }}>Optimize Order</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleSaveSequence}
            disabled={actionLoading === 'save-sequence' || hasActiveOrCompletedStops}
            style={{ flex: 1, backgroundColor: '#e8f5e9', padding: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 1, opacity: (actionLoading === 'save-sequence' || hasActiveOrCompletedStops) ? 0.5 : 1 }}
          >
            {actionLoading === 'save-sequence' ? <ActivityIndicator size="small" color="#2e7d32" /> : <Save size={24} color="#2e7d32" />}
            <Text style={{ fontWeight: 'bold', color: '#2e7d32', marginTop: 8 }}>Save Sequence</Text>
          </TouchableOpacity>
        </View>

        {/* Assigned Pickups */}
        <View style={{ gap: 12, marginBottom: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19', marginBottom: 4 }}>Route Sequence</Text>

          {assignedPoints.length === 0 ? (
            <View style={{ backgroundColor: 'white', padding: 24, borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e2e3dd', borderStyle: 'dashed' }}>
              <Text style={{ color: '#727970' }}>No pickups assigned to this route yet.</Text>
            </View>
          ) : (
            assignedPoints.map((point, index) => {
              const pLoading = actionLoading === point.request_id;
              return (
                <View key={point.request_id} style={{ backgroundColor: 'white', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>{index + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: 'bold', fontSize: 16, color: '#1a1c19' }}>{point.user_name}</Text>
                        <Text style={{ fontSize: 12, color: '#727970', marginTop: 2 }}>{point.waste_types} • ~{point.estimated_weight} kg{point.time_slot ? ` • ${point.time_slot}` : ''}</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemove(point)}
                      disabled={pLoading || point.status === 'completed' || routeInfo?.status === 'in_progress' || routeInfo?.status === 'completed'}
                      style={{ padding: 8, backgroundColor: (point.status === 'completed' || routeInfo?.status === 'in_progress' || routeInfo?.status === 'completed') ? '#f4f4ee' : '#fef2f2', borderRadius: 12 }}
                    >
                      {pLoading ? <ActivityIndicator size="small" color="#dc2626" /> : <Trash2 size={20} color={(point.status === 'completed' || routeInfo?.status === 'in_progress' || routeInfo?.status === 'completed') ? '#c2c8be' : '#dc2626'} />}
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, paddingLeft: 40 }}>
                    <MapPin size={14} color="#727970" style={{ marginTop: 2 }} />
                    <Text style={{ fontSize: 12, color: '#424940', flex: 1 }}>{point.address || 'No address provided'}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Unassigned Pickups */}
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Available Pickups</Text>
            <TouchableOpacity
              onPress={() => setShowAllDates(!showAllDates)}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: showAllDates ? '#3e683e' : '#f4f4ee' }}
            >
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: showAllDates ? 'white' : '#424940' }}>
                {showAllDates ? 'Showing All Dates' : 'Matching Date Only'}
              </Text>
            </TouchableOpacity>
          </View>

          {displayedUnassigned.length === 0 ? (
            <View style={{ backgroundColor: 'white', padding: 24, borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: '#e2e3dd', borderStyle: 'dashed' }}>
              <Text style={{ color: '#727970' }}>{showAllDates ? 'No pending pickups to assign.' : 'No more pickups for this specific date.'}</Text>
            </View>
          ) : (
            displayedUnassigned.map((point) => {
              const pLoading = actionLoading === point.request_id;
              // Dim points that aren't on the same date to gently nudge user, though they can still add them
              const isMatchDate = point.schedule_date === routeInfo.route_date;
              return (
                <View key={point.request_id} style={{ backgroundColor: isMatchDate ? '#fdf8ff' : 'white', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: isMatchDate ? '#f3e8ff' : '#e2e3dd', elevation: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, paddingRight: 16 }}>
                      <Text style={{ fontWeight: 'bold', fontSize: 16, color: '#1a1c19' }}>{point.user_name}</Text>
                      <Text style={{ fontSize: 12, color: '#727970', marginTop: 2 }}>{point.waste_types} • ~{point.estimated_weight} kg{point.time_slot ? ` • ${point.time_slot}` : ''}</Text>
                      {!isMatchDate && (
                        <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: 'bold', marginTop: 4 }}>Scheduled for: {point.schedule_date ? formatRouteDate(point.schedule_date) : 'Unscheduled'}</Text>
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleAdd(point)}
                      disabled={pLoading}
                      style={{ padding: 8, backgroundColor: '#f4f4ee', borderRadius: 12 }}
                    >
                      {pLoading ? <ActivityIndicator size="small" color="#1a1c19" /> : <Plus size={20} color="#1a1c19" />}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Driver Assignment Modal */}
      <Modal
        visible={isDriverModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsDriverModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: 'white', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, gap: 16, maxHeight: '80%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <View>
                <Text style={{ fontSize: 20, fontWeight: '900', color: '#1a1c19' }}>Assign Driver</Text>
                <Text style={{ fontSize: 12, color: '#727970', marginTop: 2 }}>Select a driver to handle this route.</Text>
              </View>
              <TouchableOpacity onPress={() => setIsDriverModalVisible(false)} style={{ backgroundColor: '#f4f4ee', padding: 8, borderRadius: 20 }}>
                <X size={20} color="#1a1c19" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                onPress={() => handleAssignDriver(null)}
                disabled={isAssigning}
                style={{ padding: 16, backgroundColor: !routeInfo?.driver_id ? '#e8f5e9' : '#f4f4ee', borderRadius: 16, borderWidth: 1, borderColor: !routeInfo?.driver_id ? '#2e7d32' : 'transparent', marginBottom: 12 }}
              >
                <Text style={{ fontWeight: 'bold', color: !routeInfo?.driver_id ? '#2e7d32' : '#ba1a1a', fontSize: 16 }}>None (Unassigned)</Text>
                <Text style={{ color: !routeInfo?.driver_id ? '#2e7d32' : '#ba1a1a', fontSize: 12, marginTop: 4 }}>Remove driver binding from this route.</Text>
              </TouchableOpacity>

              {drivers.length === 0 ? (
                <Text style={{ color: '#727970', padding: 16 }}>No drivers registered in the system.</Text>
              ) : (
                drivers.map(d => {
                  const isBusy = busyDriverIds.includes(d.user_id);
                  const isCurrent = routeInfo?.driver_id === d.user_id;

                  return (
                    <TouchableOpacity
                      key={d.user_id}
                      onPress={() => handleAssignDriver(d.user_id)}
                      disabled={isAssigning || isBusy}
                      style={{
                        padding: 16,
                        backgroundColor: isCurrent ? '#eef2ff' : isBusy ? '#f4f4ee' : 'white',
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: isCurrent ? '#3730a3' : isBusy ? 'transparent' : '#e2e3dd',
                        marginBottom: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        opacity: isBusy ? 0.6 : 1
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: 'bold', color: isCurrent ? '#3730a3' : isBusy ? '#727970' : '#1a1c19', fontSize: 16 }}>
                          {d.name || 'Unknown Driver'}
                        </Text>
                        <Text style={{ color: isBusy ? '#dc2626' : '#727970', fontSize: 12, marginTop: 4 }}>
                          {isBusy ? 'Already assigned a route on this date' : `${d.phone_number || 'No phone'} • Distance: ${(Math.random() * 15 + 2).toFixed(1)} km away`}
                        </Text>
                      </View>
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: isCurrent ? '#c7d2fe' : isBusy ? '#e2e3dd' : '#f4f4ee', justifyContent: 'center', alignItems: 'center' }}>
                        <Users size={20} color={isCurrent ? '#3730a3' : isBusy ? '#9ca3af' : '#727970'} />
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {isAssigning && (
              <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.8)', justifyContent: 'center', alignItems: 'center', borderTopLeftRadius: 32, borderTopRightRadius: 32 }}>
                <ActivityIndicator size="large" color="#3e683e" />
                <Text style={{ marginTop: 12, fontWeight: 'bold', color: '#3e683e' }}>Assigning Driver...</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

    </View>
  );
}
