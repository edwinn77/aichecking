import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Calendar, Clock, MapPin, Truck, Package, CheckCircle2, DollarSign, User, Star, MessageCircle, MoreVertical } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { getPickupById } from '../../lib/services/pickupService';
import { getListingById } from '../../lib/services/marketplaceService';
import type { PickupRequestWithDetails, MarketplaceListingWithSeller } from '../../lib/supabase-types';

export default function ActivityDetailScreen() {
  const router = useRouter();
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();

  const [loading, setLoading] = useState(true);
  const [pickup, setPickup] = useState<PickupRequestWithDetails | null>(null);
  const [listing, setListing] = useState<MarketplaceListingWithSeller | null>(null);

  const isPickup = type === 'pickup';
  const isMarketplace = type === 'marketplace';
  const isPurchase = type === 'purchase';

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      if (isPickup) {
        const data = await getPickupById(id);
        setPickup(data);
      } else {
        const data = await getListingById(id);
        setListing(data);
      }
      setLoading(false);
    };
    load();
  }, [id, type]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
      </View>
    );
  }

  if (isPickup && !pickup) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Item not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: '#3e683e', textDecorationLine: 'underline' }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!isPickup && !listing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Item not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: '#3e683e', textDecorationLine: 'underline' }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const renderPickupDetails = () => {
    if (!pickup) return null;
    const steps = ['requested', 'scheduled', 'in-progress', 'completed'];
    const currentStepIndex = steps.indexOf(pickup.status);

    return (
      <View style={{ gap: 24 }}>
        {/* Status Tracker */}
        <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2 }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19', marginBottom: 24 }}>Pickup Status</Text>
          <View style={{ position: 'relative', flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ position: 'absolute', top: 16, left: '10%', right: '10%', height: 4, backgroundColor: '#f4f4ee', zIndex: -10 }} />
            <View 
              style={{ position: 'absolute', top: 16, left: '10%', height: 4, backgroundColor: '#3e683e', zIndex: -10, width: `${(Math.max(0, currentStepIndex) / (steps.length - 1)) * 80}%` }}
            />
            {steps.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isActive = index === currentStepIndex;
              return (
                <View key={step} style={{ alignItems: 'center', gap: 8, flex: 1 }}>
                  <View style={{
                    width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center',
                    backgroundColor: isCompleted ? '#3e683e' : '#f4f4ee',
                    borderWidth: isActive ? 4 : 0,
                    borderColor: 'rgba(62,104,62,0.2)'
                  }}>
                    {isCompleted ? <CheckCircle2 size={20} color="white" /> : <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741' }}>{index + 1}</Text>}
                  </View>
                  <Text adjustsFontSizeToFit numberOfLines={2} style={{ fontSize: 9, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 'bold', color: isActive ? '#3e683e' : '#73796e' }}>
                    {step.replace('-', ' ')}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Schedule & Location */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1, backgroundColor: '#ffffff', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Calendar size={16} color="#73796e" />
              <Text style={{ fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#73796e' }}>Schedule</Text>
            </View>
            <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 14 }}>{pickup.schedule_date || 'N/A'}</Text>
            <Text style={{ fontSize: 14, color: '#73796e', marginTop: 4 }}>{pickup.time_slot || 'Anytime'}</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: '#ffffff', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <MapPin size={16} color="#73796e" />
              <Text style={{ fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#73796e' }}>Location</Text>
            </View>
            <Text numberOfLines={3} style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 14, lineHeight: 20 }}>
              {(pickup as any).address || 'Home Address'}
            </Text>
          </View>
        </View>

        {/* Driver Info */}
        {pickup.driver && (
          <View style={{ gap: 16 }}>
            <View style={{ backgroundColor: '#ffffff', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View style={{ width: 48, height: 48, backgroundColor: 'rgba(162, 209, 159, 0.2)', borderRadius: 24, justifyContent: 'center', alignItems: 'center' }}>
                  <Truck size={24} color="#3e683e" />
                </View>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1 }}>Assigned Driver</Text>
                  <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 14, marginTop: 2 }}>{pickup.driver.name}</Text>
                </View>
              </View>
              {pickup.driver.phone_number && (
                <TouchableOpacity style={{ padding: 12, backgroundColor: '#f4f4ee', borderRadius: 24 }}>
                  <MessageCircle size={20} color="#3e683e" />
                </TouchableOpacity>
              )}
            </View>

            {(pickup as any).eta_formatted && (
              <View style={{ backgroundColor: '#e8f5e9', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: '#c8e6c9', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Clock size={20} color="#2e7d32" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#2e7d32', textTransform: 'uppercase', letterSpacing: 1 }}>Estimated Arrival Time</Text>
                  <Text style={{ fontWeight: 'bold', color: '#1b5e20', fontSize: 18, marginTop: 2 }}>{(pickup as any).eta_formatted}</Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Items & Payout */}
        <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Package size={20} color="#3e683e" />
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Waste Details</Text>
          </View>
          
          <View style={{ gap: 12 }}>
            {pickup.items.map((pi, i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.1)' }}>
                <View>
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>{pi.category_name || 'Waste'}</Text>
                  {pi.description && <Text style={{ fontSize: 12, color: '#73796e', marginTop: 2 }}>{pi.description}</Text>}
                </View>
                <View style={{ backgroundColor: '#f4f4ee', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>{pi.weight_kg} kg</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.2)', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Total Weight</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>
                  {pickup.verified_weight ?? pickup.estimated_weight ?? 0} kg
                </Text>
                {pickup.verified_weight != null && (
                  <View style={{ backgroundColor: 'rgba(162, 209, 159, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 }}>
                    <Text style={{ fontSize: 12, color: '#3e683e', fontWeight: 'bold' }}>Verified</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Estimated Payout</Text>
              <Text style={{ fontSize: 24, fontWeight: '900', color: '#3e683e' }}>RM{pickup.total_payout?.toFixed(2) || '0.00'}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderMarketplaceDetails = () => {
    if (!listing) return null;

    return (
      <View style={{ gap: 24 }}>
        {/* Image Header */}
        {listing.image_url && (
          <View style={{ height: 256, borderRadius: 24, overflow: 'hidden', elevation: 2, shadowOpacity: 0.1 }}>
            <Image source={{ uri: listing.image_url }} style={{ width: '100%', height: '100%' }} />
            <View style={{ position: 'absolute', top: 16, right: 16, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, elevation: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>{listing.status}</Text>
            </View>
          </View>
        )}

        {/* Title & Price */}
        <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{listing.item_category}</Text>
              <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19' }}>{listing.title}</Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '900', color: '#3e683e' }}>RM{listing.price}</Text>
          </View>
          <Text style={{ fontSize: 14, color: '#73796e', lineHeight: 22, marginTop: 16 }}>{listing.description}</Text>
          
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 24, paddingTop: 24, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.1)' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Posted Date</Text>
              <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>{listing.posted_date.split('T')[0]}</Text>
            </View>
            {isPurchase && listing.seller && (
              <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: 'rgba(194,200,190,0.1)', paddingLeft: 16 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Seller</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>{listing.seller.name}</Text>
                  <Star size={12} color="#ca8a04" fill="#ca8a04" />
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#ca8a04', marginLeft: 4 }}>{listing.seller.trust_score}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {isMarketplace ? (
            <>
              <TouchableOpacity 
                onPress={() => router.push(`/activity/${listing.listing_id}/edit`)}
                style={{ flex: 1, backgroundColor: '#3e683e', paddingVertical: 16, borderRadius: 40, alignItems: 'center', elevation: 2, shadowOpacity: 0.1 }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Edit Listing</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ padding: 16, backgroundColor: '#f4f4ee', borderRadius: 40, justifyContent: 'center', alignItems: 'center' }}>
                <MoreVertical size={20} color="#1a1c19" />
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity 
                onPress={() => router.push(`/activity/${listing.listing_id}/track`)}
                style={{ flex: 1, backgroundColor: '#3e683e', paddingVertical: 16, borderRadius: 40, alignItems: 'center', elevation: 2, shadowOpacity: 0.1 }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Track Order</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ padding: 16, backgroundColor: '#f4f4ee', borderRadius: 40, justifyContent: 'center', alignItems: 'center' }}>
                <MessageCircle size={20} color="#1a1c19" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeInUp}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>
            {isPickup ? 'Pickup Details' : isMarketplace ? 'Listing Details' : 'Purchase Details'}
          </Text>
        </View>

        {isPickup ? renderPickupDetails() : renderMarketplaceDetails()}
      </Animated.View>
    </ScrollView>
  );
}
