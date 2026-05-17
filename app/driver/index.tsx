import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, RefreshControl, Linking, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Bell, Map, Navigation, CheckSquare, Camera, Scale, MapPin, AlertCircle, CheckCircle } from 'lucide-react-native';
import * as Location from 'expo-location';
import { getCurrentDriver, getAllActiveRoutes, getRouteStops } from '../../lib/services/driverService';
import type { DriverPickupStop } from '../../lib/services/driverService';
import type { UserAccount, RoutePlan } from '../../lib/supabase-types';

export default function DriverRouteScreen() {
  const router = useRouter();

  const [driver, setDriver] = useState<UserAccount | null>(null);
  const [activeRoute, setActiveRoute] = useState<RoutePlan | null>(null);
  const [stops, setStops] = useState<DriverPickupStop[]>([]);
  const [filterMode, setFilterMode] = useState<'today' | 'all'>('today');
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (showFullLoader = false, modeOverride?: 'today' | 'all') => {
    if (showFullLoader) setLoading(true);
    setError(null);

    const activeMode = modeOverride || filterMode;

    try {
      const currentDriver = await getCurrentDriver();
      if (!currentDriver) {
        throw new Error("Could not authenticate or find driver profile.");
      }
      setDriver(currentDriver);

      const routes = await getAllActiveRoutes(currentDriver.user_id);
      
      // Get today's local date string (YYYY-MM-DD)
      const offset = new Date().getTimezoneOffset() * 60000;
      const todayStr = new Date(Date.now() - offset).toISOString().split('T')[0];

      const selectedRoutes = activeMode === 'today' 
        ? routes.filter(r => r.route_date === todayStr)
        : routes;

      setActiveRoute(selectedRoutes.length > 0 ? selectedRoutes[0] : null);

      if (selectedRoutes.length > 0) {
        const allStopsArrays = await Promise.all(selectedRoutes.map(r => getRouteStops(r.route_id)));
        let combinedStops = allStopsArrays.flat();
        
        // Sort combined stops by schedule_date then sequence_number
        combinedStops.sort((a, b) => {
          if (a.schedule_date !== b.schedule_date) {
            return new Date(a.schedule_date).getTime() - new Date(b.schedule_date).getTime();
          }
          return a.sequence_number - b.sequence_number;
        });

        // Background reverse geocoding to replace missing addresses with real street names
        const geocodedStops = await Promise.all(combinedStops.map(async (stop) => {
          let displayAddress = stop.address;
          if (stop.latitude && stop.longitude) {
            try {
              const geocoded = await Location.reverseGeocodeAsync({
                latitude: stop.latitude,
                longitude: stop.longitude
              });
              if (geocoded && geocoded.length > 0) {
                const addr = geocoded[0];
                const parts = [addr.name, addr.street, addr.city, addr.region].filter(Boolean);
                displayAddress = [...new Set(parts)].join(', ');
              }
            } catch (err) { }
          }
          return { ...stop, address: displayAddress || 'No Address provided' };
        }));

        setStops(geocodedStops);
      } else {
        setStops([]);
      }
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'Failed to load route data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterMode]);

  useFocusEffect(
    useCallback(() => {
      // Trigger update silently when the screen comes into focus
      fetchData(stops.length === 0);
    }, [fetchData])
  );

  useEffect(() => {
    fetchData(true);
  }, [filterMode]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData(false);
  };

  // Find the next actionable stop (in_progress or scheduled, not completed/failed/declined)
  const nextStop = stops.find(s => ['in_progress', 'scheduled'].includes(s.status));
  
  // Completed count
  const completedCount = stops.filter(s => ['completed', 'failed', 'declined'].includes(s.status)).length;

  // Render
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
        <Text style={{ marginTop: 12, color: '#424940' }}>Loading your route...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
        <AlertCircle size={48} color="#ba1a1a" />
        <Text style={{ marginTop: 16, fontSize: 18, fontWeight: 'bold', color: '#ba1a1a' }}>Failed to Load</Text>
        <Text style={{ marginTop: 8, textAlign: 'center', color: '#424940' }}>{error}</Text>
        <TouchableOpacity onPress={() => fetchData(true)} style={{ marginTop: 24, backgroundColor: '#3e683e', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16 }}>
          <Text style={{ color: 'white', fontWeight: 'bold' }}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#a2d19f', overflow: 'hidden' }}>
            <Image source={{ uri: "https://i.pravatar.cc/150?u=driver" }} style={{ width: '100%', height: '100%' }} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>{driver?.name || 'Driver'}</Text>
        </View>
        <TouchableOpacity style={{ padding: 8, borderRadius: 24 }}>
          <Bell size={24} color="#3e683e" />
        </TouchableOpacity>
      </View>

      {/* Date Filter Toggle */}
      <View style={{ paddingHorizontal: 24, paddingVertical: 8, flexDirection: 'row', gap: 12 }}>
        <TouchableOpacity 
          onPress={() => setFilterMode('today')}
          style={{ flex: 1, paddingVertical: 10, borderRadius: 20, backgroundColor: filterMode === 'today' ? '#3e683e' : '#e2e3dd', alignItems: 'center' }}
        >
          <Text style={{ fontWeight: 'bold', color: filterMode === 'today' ? 'white' : '#424940' }}>Today's Routes</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          onPress={() => setFilterMode('all')}
          style={{ flex: 1, paddingVertical: 10, borderRadius: 20, backgroundColor: filterMode === 'all' ? '#3e683e' : '#e2e3dd', alignItems: 'center' }}
        >
          <Text style={{ fontWeight: 'bold', color: filterMode === 'all' ? 'white' : '#424940' }}>All Routes</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3e683e" />}
      >
        {!activeRoute && stops.length === 0 ? (
          <View style={{ paddingVertical: 60, alignItems: 'center', gap: 16 }}>
            <View style={{ backgroundColor: '#e2e3dd', padding: 24, borderRadius: 60 }}>
              <CheckCircle size={48} color="#3e683e" />
            </View>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>You're all caught up!</Text>
            <Text style={{ fontSize: 14, color: '#424940', textAlign: 'center' }}>
              You don't have any active routes assigned for {filterMode === 'today' ? 'today. Enjoy your break!' : 'the foreseeable future!'}
            </Text>
          </View>
        ) : stops.length === 0 ? (
          <View style={{ paddingVertical: 60, alignItems: 'center', gap: 16 }}>
            <AlertCircle size={48} color="#424940" />
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Empty Route</Text>
            <Text style={{ fontSize: 14, color: '#424940', textAlign: 'center' }}>
              You have a route planned, but no stops are assigned to it yet.
            </Text>
          </View>
        ) : (
          <>
            {/* Next Stop Card */}
            {nextStop ? (
              <TouchableOpacity
                onPress={() => router.push(`/driver/stop/${nextStop.request_id}` as any)}
                style={{ backgroundColor: '#3e683e', padding: 24, borderRadius: 24, shadowOpacity: 0.1, elevation: 4, overflow: 'hidden', marginBottom: 24 }}
              >
                <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, marginBottom: 12 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase', letterSpacing: 1 }}>Next Stop</Text>
                </View>
                <Text style={{ fontSize: 22, fontWeight: '900', color: 'white', marginBottom: 8, lineHeight: 28 }} numberOfLines={2}>
                  {nextStop.user_name}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, marginBottom: 24 }} numberOfLines={2}>
                  {nextStop.address || 'No address provided'}
                </Text>
                
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', paddingTop: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: 'bold', color: 'white' }}>ETA</Text>
                    </View>
                    <Text style={{ fontWeight: 'bold', color: 'white' }}>{nextStop.time_slot || '--'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Scale size={20} color="white" style={{ opacity: 0.8 }} />
                    <Text style={{ fontWeight: 'bold', color: 'white' }}>~ {nextStop.estimated_weight || 0} kg</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ) : (
              <View style={{ backgroundColor: '#dcfce7', padding: 24, borderRadius: 24, marginBottom: 24, alignItems: 'center', borderWidth: 1, borderColor: '#bbf7d0' }}>
                <CheckCircle size={32} color="#15803d" style={{ marginBottom: 12 }} />
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#15803d' }}>Route Completed!</Text>
                <Text style={{ color: '#166534', marginTop: 4 }}>You've finished all pickups on this route.</Text>
              </View>
            )}

            {/* Navigation Actions */}
            {nextStop && (
              <View style={{ flexDirection: 'row', gap: 16, marginBottom: 32 }}>
                <TouchableOpacity 
                  onPress={() => {
                    if (!nextStop.latitude || !nextStop.longitude) {
                      Alert.alert('Location Missing', 'Coordinates are unavaiable for this stop.');
                      return;
                    }
                    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${nextStop.latitude},${nextStop.longitude}`);
                  }}
                  style={{ flex: 1, backgroundColor: 'white', padding: 16, borderRadius: 24, borderWidth: 1, borderColor: '#e2e3dd', alignItems: 'center', gap: 8 }}
                >
                  <Map size={32} color="#3e683e" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Google Maps</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => {
                    if (!nextStop.latitude || !nextStop.longitude) {
                      Alert.alert('Location Missing', 'Coordinates are unavaiable for this stop.');
                      return;
                    }
                    Linking.openURL(`https://waze.com/ul?ll=${nextStop.latitude},${nextStop.longitude}&navigate=yes`);
                  }}
                  style={{ flex: 1, backgroundColor: 'white', padding: 16, borderRadius: 24, borderWidth: 1, borderColor: '#e2e3dd', alignItems: 'center', gap: 8 }}
                >
                  <Navigation size={32} color="#754253" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Waze</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Route Queue */}
            <View style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Route Queue</Text>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#424940' }}>{completedCount} / {stops.length} Stops</Text>
              </View>

              <View style={{ position: 'relative', paddingLeft: 16 }}>
                {/* Vertical Line */}
                <View style={{ position: 'absolute', top: 16, bottom: 16, left: 32, width: 2, backgroundColor: '#3e683e', borderRadius: 4, zIndex: -10 }} />

                {stops.map((stop, index) => {
                  const isCompleted = ['completed', 'declined', 'failed'].includes(stop.status);
                  const isNext = stop.request_id === nextStop?.request_id;
                  
                  return (
                    <View 
                      key={stop.request_id}
                      style={{ 
                        backgroundColor: isNext ? 'white' : '#f4f4ee', 
                        padding: 20, 
                        borderRadius: 24, 
                        borderWidth: isNext ? 1 : 0, 
                        borderColor: '#e2e3dd', 
                        shadowOpacity: isNext ? 0.05 : 0, 
                        elevation: isNext ? 2 : 0, 
                        marginLeft: 32, 
                        marginBottom: 24, 
                        opacity: isCompleted ? 0.6 : 1 
                      }}
                    >
                      <View style={{ 
                        position: 'absolute', 
                        left: -48, 
                        top: 16, 
                        width: 32, 
                        height: 32, 
                        borderRadius: 16, 
                        backgroundColor: isNext ? '#3e683e' : isCompleted ? '#22c55e' : '#e2e3dd', 
                        justifyContent: 'center', 
                        alignItems: 'center', 
                        elevation: isNext ? 2 : 0 
                      }}>
                        {isCompleted ? (
                          <CheckSquare size={16} color="white" />
                        ) : (
                          <Text style={{ color: isNext ? 'white' : '#424940', fontWeight: 'bold', fontSize: 14 }}>{index + 1}</Text>
                        )}
                      </View>
                      
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: 'bold', fontSize: 18, color: '#1a1c19', lineHeight: 22 }} numberOfLines={1}>{stop.user_name}</Text>
                          <Text style={{ fontSize: 12, color: '#424940', marginTop: 4 }}>{stop.address || 'No Address'}</Text>
                        </View>
                        {isNext && (
                          <View style={{ backgroundColor: '#cdebc8', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                            <Text style={{ color: '#08200b', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>In Progress</Text>
                          </View>
                        )}
                        {isCompleted && (
                          <View style={{ backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                            <Text style={{ color: '#166534', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>{stop.status}</Text>
                          </View>
                        )}
                      </View>

                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
                        <View style={{ backgroundColor: isNext ? '#f4f4ee' : '#e2e3dd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }} numberOfLines={1}>{stop.waste_types}</Text>
                        </View>
                        <View style={{ backgroundColor: isNext ? '#f4f4ee' : '#e2e3dd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Scale size={14} color="#424940" />
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }}>~ {stop.estimated_weight || 0} kg</Text>
                        </View>
                      </View>

                      {isNext && (
                        <TouchableOpacity 
                          onPress={() => router.push(`/driver/stop/${stop.request_id}` as any)}
                          style={{ width: '100%', backgroundColor: '#3e683e', paddingVertical: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 }}
                        >
                          <CheckSquare size={20} color="white" />
                          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 }}>VERIFY & COMPLETE</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Floating Map Button */}
      {activeRoute && !loading && stops.length > 0 && (
        <TouchableOpacity style={{ position: 'absolute', bottom: 112, right: 24, width: 56, height: 56, backgroundColor: '#3e683e', borderRadius: 28, justifyContent: 'center', alignItems: 'center', elevation: 8, shadowOpacity: 0.2 }}>
          <MapPin size={24} color="white" />
        </TouchableOpacity>
      )}
    </View>
  );
}
