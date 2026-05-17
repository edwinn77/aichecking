import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Scan, Image as ImageIcon, TrendingUp, Clock, Award, History } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../providers/AuthProvider';
import { getPickupsByUser } from '../../lib/services/pickupService';
import type { PickupRequestWithDetails } from '../../lib/supabase-types';

export default function PickupScreen() {
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const [recentPickups, setRecentPickups] = useState<PickupRequestWithDetails[]>([]);
  const [activePickups, setActivePickups] = useState<PickupRequestWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalWeight: 0, totalPickups: 0 });

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        if (!user) return;
        setLoading(true);
        try {
          const pickups = await getPickupsByUser(user.id);
          const completed = pickups.filter((p) => p.status === 'completed');
          const active = pickups.filter((p) => ['requested', 'scheduled', 'in_progress'].includes(p.status));
          
          setRecentPickups(completed.slice(0, 5));
          setActivePickups(active);

          const totalWeight = completed.reduce(
            (sum, p) => sum + (p.verified_weight ?? p.estimated_weight ?? 0),
            0
          );
          setStats({ totalWeight, totalPickups: completed.length });
        } catch (err) {
          console.error('PickupScreen load error:', err);
        } finally {
          setLoading(false);
        }
      };
      load();
    }, [user])
  );

  const openCamera = async () => {
    // Request permission first
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    
    if (permissionResult.granted === false) {
      alert("You've refused to allow this app to access your camera!");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled) {
      // Proceed to confirm screen and pass the image uri
      router.push({
        pathname: '/pickup/confirm',
        params: { imageUri: result.assets[0].uri }
      });
    }
  };

  const openGallery = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (permissionResult.granted === false) {
      alert("You've refused to allow this app to access your photos!");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled) {
      // Proceed to confirm screen and pass the image uri
      router.push({
        pathname: '/pickup/confirm',
        params: { imageUri: result.assets[0].uri }
      });
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn} style={{ gap: 40 }}>
        
        {userProfile?.account_status === 'LOCKED' && (
          <View style={{ backgroundColor: '#fee2e2', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#fca5a5' }}>
            <Text style={{ color: '#b91c1c', fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>
              ⚠️ Account Locked
            </Text>
            <Text style={{ color: '#b91c1c', fontSize: 12, lineHeight: 18 }}>
              Your account is currently locked due to a negative wallet balance. Please top up your wallet to restore access and continue recycling.
            </Text>
            <TouchableOpacity onPress={() => router.push('/wallet')} style={{ marginTop: 12, backgroundColor: '#b91c1c', paddingVertical: 10, borderRadius: 12, alignItems: 'center' }}>
               <Text style={{ color: 'white', fontWeight: 'bold' }}>Go to Wallet</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Text className="text-4xl font-extrabold tracking-tight" style={{ color: '#1a1c19' }}>Ready to recycle?</Text>
          <Text style={{ color: '#434741', lineHeight: 24 }}>Let's turn your waste into valuable resources together.</Text>
        </View>

        {/* Primary CTA */}
        <TouchableOpacity 
          onPress={openCamera}
          className="w-full rounded-[24px] overflow-hidden active:scale-95"
          style={{ backgroundColor: '#3e683e', padding: 32, alignItems: 'center', shadowColor: '#3e683e', shadowOpacity: 0.2, shadowRadius: 10, elevation: 5 }}
        >
          <View style={{ width: 80, height: 80, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
            <Scan size={40} color="white" />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>Scan Waste</Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, fontWeight: '500', marginTop: 4 }}>Identify materials instantly</Text>
          </View>
        </TouchableOpacity>

        {/* Secondary CTA */}
        <TouchableOpacity 
          onPress={openGallery}
          className="w-full flex-row items-center justify-between rounded-[24px] active:scale-95"
          style={{ backgroundColor: '#f4f4ee', padding: 24 }}
        >
          <View className="flex-row items-center gap-4">
            <View style={{ width: 48, height: 48, backgroundColor: '#ffffff', borderRadius: 16, justifyContent: 'center', alignItems: 'center' }}>
              <ImageIcon size={24} color="#3e683e" />
            </View>
            <View style={{ marginLeft: 16 }}>
              <Text style={{ fontWeight: 'bold', color: '#1a1c19' }}>Import from Gallery</Text>
              <Text style={{ fontSize: 12, color: '#434741' }}>Analyze existing photos</Text>
            </View>
          </View>
          <TrendingUp size={20} color="#c2c8be" />
        </TouchableOpacity>

        {/* Active Pickups Section */}
        {activePickups.length > 0 && (
          <View style={{ gap: 16 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Active Pickups</Text>
            <View style={{ gap: 12 }}>
              {activePickups.map((pickup) => {
                const itemNames = pickup.items.map((i) => i.category_name || 'Waste').join(', ');
                const isScheduledOrInProgress = ['scheduled', 'in_progress'].includes(pickup.status);
                
                return (
                  <TouchableOpacity 
                    key={pickup.request_id} 
                    style={{ 
                      backgroundColor: isScheduledOrInProgress ? '#e8f5e9' : '#f4f4ee', 
                      borderRadius: 20, 
                      padding: 20,
                      borderWidth: isScheduledOrInProgress ? 1 : 0,
                      borderColor: '#c8e6c9',
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19' }}>{itemNames || 'Pickup Request'}</Text>
                        <Text style={{ fontSize: 12, color: '#434741', marginTop: 4 }}>
                          {pickup.schedule_date ? new Date(pickup.schedule_date).toLocaleDateString() : 'Pending Date'}
                          {pickup.time_slot ? ` • ${pickup.time_slot}` : ''}
                        </Text>
                      </View>
                      <View style={{ backgroundColor: isScheduledOrInProgress ? '#3e683e' : '#c2c8be', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase' }}>
                          {pickup.status.replace('_', ' ')}
                        </Text>
                      </View>
                    </View>
                    
                    {pickup.eta_formatted && isScheduledOrInProgress && (
                      <View style={{ backgroundColor: 'white', padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Clock size={16} color="#3e683e" />
                        <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#3e683e' }}>
                          Driver ETA: {pickup.eta_formatted}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Impact Section */}
        <View style={{ gap: 24 }}>
          <View className="flex-row items-center justify-between">
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Your Impact</Text>
            <TouchableOpacity>
              <Text style={{ color: '#3e683e', fontWeight: 'bold', fontSize: 14 }}>View Stats</Text>
            </TouchableOpacity>
          </View>
          
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <View 
              style={{ width: '100%', backgroundColor: 'rgba(162, 209, 159, 0.2)', borderRadius: 32, padding: 24, marginBottom: 16, overflow: 'hidden' }}
            >
              <View className="flex-row justify-between items-start z-10" style={{ zIndex: 10 }}>
                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#3e683e' }}>Total Recycled</Text>
                  <Text style={{ fontSize: 36, fontWeight: '900', color: '#3e683e' }}>
                    {stats.totalWeight.toFixed(1)} <Text style={{ fontSize: 20 }}>kg</Text>
                  </Text>
                </View>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.5)', padding: 8, borderRadius: 12 }}>
                  <TrendingUp size={24} color="#3e683e" />
                </View>
              </View>
              <View style={{ marginTop: 16, height: 6, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ height: '100%', backgroundColor: '#3e683e', width: `${Math.min(100, (stats.totalWeight / 64) * 100)}%` }} />
              </View>
              <Text style={{ fontSize: 12, marginTop: 8, color: '#3e683e', fontWeight: '500', opacity: 0.8 }}>
                {Math.min(100, Math.round((stats.totalWeight / 64) * 100))}% of monthly goal reached
              </Text>
            </View>

            <View 
              style={{ width: '48%', backgroundColor: '#ffffff', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.02, elevation: 1, borderLeftWidth: 4, borderLeftColor: '#3e683e' }}
              className="flex-col justify-between"
            >
              <Clock size={20} color="#3e683e" style={{ marginBottom: 12 }} />
              <View>
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>{stats.totalPickups}</Text>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#434741' }}>Pickups</Text>
              </View>
            </View>
            
            <View 
              style={{ width: '48%', backgroundColor: '#ffffff', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.02, elevation: 1, borderLeftWidth: 4, borderLeftColor: '#a2d19f' }}
              className="flex-col justify-between"
            >
              <Award size={20} color="#3e683e" style={{ marginBottom: 12 }} />
              <View>
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>
                  {stats.totalPickups >= 20 ? 'Gold' : stats.totalPickups >= 10 ? 'Silver' : 'Bronze'}
                </Text>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#434741' }}>Badge level</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={{ gap: 16 }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Recent Activity</Text>
          {loading ? (
            <ActivityIndicator size="small" color="#3e683e" />
          ) : recentPickups.length === 0 ? (
            <Text style={{ color: '#73796e', fontSize: 14 }}>No completed pickups yet.</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {recentPickups.map((pickup) => {
                const itemNames = pickup.items.map((i) => i.category_name || 'Waste').join(', ');
                const weight = pickup.verified_weight ?? pickup.estimated_weight ?? 0;
                return (
                  <View key={pickup.request_id} className="flex-row items-center rounded-[16px]" style={{ backgroundColor: '#f4f4ee', padding: 16 }}>
                    <View style={{ width: 48, height: 48, backgroundColor: '#ffffff', borderRadius: 12, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.05, elevation: 1 }}>
                      <History size={24} color="#3e683e" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 16 }}>
                      <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>{itemNames || 'Pickup'}</Text>
                      <Text style={{ fontSize: 12, color: '#434741' }}>
                        {weight} kg {pickup.total_payout ? `• RM${pickup.total_payout.toFixed(2)}` : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase' }}>
                        {pickup.schedule_date || pickup.created_at.split('T')[0]}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </Animated.View>
    </ScrollView>
  );
}
