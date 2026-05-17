import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Package, Truck, CheckCircle2, MapPin } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { getListingById } from '../../../lib/services/marketplaceService';
import type { MarketplaceListingWithSeller } from '../../../lib/supabase-types';

export default function TrackOrderScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [listing, setListing] = useState<MarketplaceListingWithSeller | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const data = await getListingById(id);
      setListing(data);
      setLoading(false);
    };
    load();
  }, [id]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Order not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: '#3e683e', textDecorationLine: 'underline' }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const steps = [
    { id: 'processing', label: 'Order Confirmed', date: 'Confirmed', icon: Package },
    { id: 'shipped', label: 'Shipped', date: 'Shipped', icon: Truck },
    { id: 'on-way', label: 'Out for Delivery', date: 'In Transit', icon: MapPin },
    { id: 'delivered', label: 'Delivered', date: 'Delivered', icon: CheckCircle2 },
  ];

  const statusMap: Record<string, number> = {
    available: 0,
    sold: 1,
    delivered: 3,
  };
  const currentStepIndex = statusMap[listing.status] ?? 1;

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>Track Order</Text>
        </View>

        <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2, marginBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.1)' }}>
            <View style={{ width: 64, height: 64, borderRadius: 16, overflow: 'hidden', backgroundColor: '#f4f4ee' }}>
              {listing.image_url && (
                <Image source={{ uri: listing.image_url }} style={{ width: '100%', height: '100%' }} />
              )}
            </View>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
                Tracking ID: #TRK-{listing.listing_id.substring(0, 8).toUpperCase()}
              </Text>
              <Text style={{ fontWeight: 'bold', fontSize: 18, color: '#1a1c19' }}>{listing.title}</Text>
              <Text style={{ fontSize: 14, color: '#3e683e', fontWeight: 'bold', marginTop: 4 }}>RM{listing.price}</Text>
            </View>
          </View>

          <View style={{ paddingLeft: 16, position: 'relative' }}>
            <View style={{ position: 'absolute', left: 35, top: 16, bottom: 16, width: 2, backgroundColor: '#f4f4ee', zIndex: -10 }} />
            <View 
              style={{ position: 'absolute', left: 35, top: 16, width: 2, backgroundColor: '#3e683e', zIndex: -10, height: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
            />

            {steps.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isActive = index === currentStepIndex;
              const Icon = step.icon;

              return (
                <View key={step.id} style={{ flexDirection: 'row', gap: 16, marginBottom: index === steps.length - 1 ? 0 : 32 }}>
                  <View style={{ 
                    width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center',
                    backgroundColor: isCompleted ? '#3e683e' : '#f4f4ee',
                    borderWidth: isActive ? 4 : 0,
                    borderColor: 'rgba(62,104,62,0.2)'
                  }}>
                    <Icon size={20} color={isCompleted ? "white" : "#73796e"} />
                  </View>
                  <View style={{ paddingTop: 8 }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 16, color: isActive ? '#3e683e' : isCompleted ? '#1a1c19' : '#73796e' }}>
                      {step.label}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#73796e', marginTop: 4 }}>{isCompleted ? step.date : 'Pending'}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {currentStepIndex >= 3 && (
          <TouchableOpacity 
            onPress={() => router.push(`/rate/${listing.listing_id}?type=purchase`)}
            style={{ width: '100%', backgroundColor: '#3e683e', paddingVertical: 16, borderRadius: 40, alignItems: 'center', shadowOpacity: 0.1, elevation: 2 }}
          >
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Rate Transaction</Text>
          </TouchableOpacity>
        )}
      </Animated.View>
    </ScrollView>
  );
}
