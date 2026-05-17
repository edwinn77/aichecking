import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { Search, Filter, Calendar, Truck, CheckCircle, Package, ArrowRight, UserCheck, Star, ShoppingBag, LogOut, Edit3, Wallet } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../providers/AuthProvider';
import { getPickupsByUser } from '../../lib/services/pickupService';
import { getListingsBySeller, getPurchasesByBuyer, confirmDeal } from '../../lib/services/marketplaceService';
import { getReviewCountAndAverage } from '../../lib/services/userService';
import { getWalletBalance } from '../../lib/services/walletService';
import type { PickupRequestWithDetails } from '../../lib/supabase-types';
import type { MarketplaceListing, MarketplaceListingWithSeller } from '../../lib/supabase-types';

type ActivityCardItem = {
  id: string;
  type: 'pickup' | 'marketplace' | 'purchase';
  status: string;
  title: string;
  date: string;
  image?: string | null;
  weight?: string;
  price?: number | null;
  seller?: string | null;
  sellerId?: string | null;
  rating_score?: number | null;
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'pickups' | 'marketplace' | 'purchases'>('pickups');
  const [loading, setLoading] = useState(true);
  const [reviewInfo, setReviewInfo] = useState({ count: 0, average: 0 });
  const [walletBalance, setWalletBalance] = useState(0);

  const [pickups, setPickups] = useState<PickupRequestWithDetails[]>([]);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [purchases, setPurchases] = useState<MarketplaceListingWithSeller[]>([]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [p, l, pur, rev, bal] = await Promise.all([
        getPickupsByUser(user.id),
        getListingsBySeller(user.id),
        getPurchasesByBuyer(user.id),
        getReviewCountAndAverage(user.id),
        getWalletBalance(user.id),
      ]);
      setPickups(p);
      setListings(l);
      setPurchases(pur);
      setReviewInfo(rev);
      setWalletBalance(bal);
    } catch (err) {
      console.error('Profile loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const getActivityItems = (): ActivityCardItem[] => {
    if (activeTab === 'pickups') {
      return pickups.map((p) => ({
        id: `pickup-${p.request_id}`,
        type: 'pickup',
        status: p.status,
        title: p.items.map((i) => i.category_name || 'Waste').join(', ') || 'Pickup Request',
        date: p.schedule_date || p.created_at.split('T')[0],
        weight: p.verified_weight
          ? `${p.verified_weight} kg`
          : p.estimated_weight
            ? `${p.estimated_weight} kg`
            : undefined,
      }));
    }
    if (activeTab === 'marketplace') {
      return listings.map((l) => ({
        id: `listing-${l.listing_id}`,
        type: 'marketplace',
        status: l.status,
        title: l.title,
        date: l.posted_date.split('T')[0],
        image: l.image_url,
        price: l.price,
      }));
    }
    return (purchases as any[]).map((p) => ({
      id: `purchase-${p.listing_id}`,
      type: 'purchase',
      status: p.status,
      title: p.title,
      date: p.posted_date.split('T')[0],
      image: p.image_url,
      price: p.price,
      seller: p.seller?.name ?? null,
      sellerId: p.seller_id ?? null,
      rating_score: p.rating_score ?? null,
    }));
  };

  const activityItems = getActivityItems();
  const displayName = userProfile?.name || user?.email?.split('@')[0] || 'User';
  const trustScore = userProfile?.trust_score ?? 0;
  const userAddress = userProfile?.address || '';

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        {/* Profile Header */}
        <View style={{ alignItems: 'center', marginBottom: 40, marginTop: 16 }}>
          <View style={{ position: 'relative', marginBottom: 24 }}>
            <View style={{ width: 128, height: 128, borderRadius: 64, overflow: 'hidden', borderWidth: 8, borderColor: '#f4f4ee' }}>
              <Image 
                source={{ uri: `https://i.pravatar.cc/150?u=${user?.id || 'user'}` }} 
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View style={{ position: 'absolute', bottom: 4, right: 4, backgroundColor: '#3e683e', padding: 8, borderRadius: 20, borderWidth: 4, borderColor: '#f9faf4' }}>
              <UserCheck size={20} color="white" />
            </View>
          </View>
          
          <View style={{ alignItems: 'center', marginBottom: 24, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(250, 204, 21, 0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(250, 204, 21, 0.2)' }}>
                <Star size={12} color="#f59e0b" fill="#f59e0b" />
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#ca8a04' }}>
                  {reviewInfo.average > 0 ? reviewInfo.average : trustScore}
                </Text>
              </View>
              <Text style={{ fontSize: 10, color: '#434741', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>
                {reviewInfo.count} Review{reviewInfo.count !== 1 ? 's' : ''}
              </Text>
            </View>
            <Text style={{ textTransform: 'uppercase', letterSpacing: 1, color: '#3e683e', fontSize: 12, fontWeight: 'bold' }}>
              {userProfile?.user_type === 'business' ? 'Business Account' : 'Household Member'}
            </Text>
            <Text style={{ fontSize: 32, fontWeight: '900', color: '#1a1c19' }}>{displayName}</Text>
            {userAddress ? (
              <Text style={{ color: '#434741', textAlign: 'center', paddingHorizontal: 32 }}>{userAddress}</Text>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TouchableOpacity 
              onPress={() => router.push('/profile/edit')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#e2e5de', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 24 }}
            >
              <Edit3 size={16} color="#1a1c19" />
              <Text style={{ color: '#1a1c19', fontSize: 14, fontWeight: 'bold' }}>Edit</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => router.push('/wallet')}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#3e683e', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 24 }}
            >
              <Wallet size={16} color="#ffffff" />
              <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: 'bold' }}>RM {walletBalance.toFixed(2)}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={handleLogout}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fee2e2', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 24 }}
            >
              <LogOut size={16} color="#dc2626" />
              <Text style={{ color: '#dc2626', fontSize: 14, fontWeight: 'bold' }}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Activity Center Tabs */}
        <View style={{ backgroundColor: '#f4f4ee', borderRadius: 32, padding: 6, flexDirection: 'row', marginBottom: 40 }}>
          {['pickups', 'marketplace', 'purchases'].map((tab) => (
            <TouchableOpacity 
              key={tab}
              onPress={() => setActiveTab(tab as any)}
              style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 24, backgroundColor: activeTab === tab ? '#ffffff' : 'transparent', shadowOpacity: activeTab === tab ? 0.05 : 0 }}
            >
              <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: 'bold', color: activeTab === tab ? '#3e683e' : '#73796e', textTransform: 'capitalize' }}>
                {tab === 'marketplace' ? 'Selling' : tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Activity Content */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
          <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19' }}>
            {activeTab === 'pickups' ? 'Active Requests' : activeTab === 'marketplace' ? 'My Listings' : 'My Purchases'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity style={{ padding: 8, backgroundColor: '#f4f4ee', borderRadius: 20 }}>
              <Filter size={20} color="#434741" />
            </TouchableOpacity>
            <TouchableOpacity style={{ padding: 8, backgroundColor: '#f4f4ee', borderRadius: 20 }}>
              <Search size={20} color="#434741" />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#3e683e" />
          </View>
        ) : activityItems.length === 0 ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <Text style={{ color: '#73796e', fontSize: 14 }}>No items yet.</Text>
          </View>
        ) : (
          <View style={{ gap: 24 }}>
            {activityItems.map((item) => (
              <TouchableOpacity 
                key={item.id}
                style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194, 200, 190, 0.2)', position: 'relative', overflow: 'hidden' }}
              activeOpacity={0.8}
              >
                {item.status === 'scheduled' && <View style={{ position: 'absolute', left: 0, top: 32, width: 4, height: 48, backgroundColor: '#3e683e', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />}
                {item.status === 'in-progress' && <View style={{ position: 'absolute', left: 0, top: 32, width: 4, height: 48, backgroundColor: '#fb923c', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />}
                {item.status === 'on-way' && <View style={{ position: 'absolute', left: 0, top: 32, width: 4, height: 48, backgroundColor: '#60a5fa', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />}
                {item.status === 'delivered' && <View style={{ position: 'absolute', left: 0, top: 32, width: 4, height: 48, backgroundColor: '#22c55e', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />}
                
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: item.status === 'scheduled' ? 'rgba(162, 209, 159, 0.3)' : '#f4f4ee', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                      {item.image ? (
                        <Image source={{ uri: item.image }} style={{ width: '100%', height: '100%' }} />
                      ) : item.status === 'scheduled' ? (
                        <Calendar size={24} color="#3e683e" />
                      ) : item.type === 'purchase' ? (
                        <ShoppingBag size={24} color="#434741" />
                      ) : (
                        <Truck size={24} color="#434741" />
                      )}
                    </View>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        {item.status.replace(/_/g, ' ')}
                      </Text>
                      <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19', marginTop: 2 }} numberOfLines={2}>{item.title}</Text>
                    </View>
                  </View>
                  <View style={{ backgroundColor: 'rgba(162, 209, 159, 0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }}>
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e' }}>{item.date}</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 32, borderTopWidth: 1, borderTopColor: 'rgba(194, 200, 190, 0.3)', paddingTop: 16 }}>
                  <View style={{ flexDirection: 'row', gap: 24, flexWrap: 'wrap', flex: 1 }}>
                    {item.weight && (
                      <View>
                        <Text style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#434741', fontWeight: 'bold', marginBottom: 4 }}>Weight</Text>
                        <Text style={{ color: '#1a1c19', fontWeight: 'bold' }}>{item.weight}</Text>
                      </View>
                    )}
                    {item.price != null && (
                      <View>
                        <Text style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#434741', fontWeight: 'bold', marginBottom: 4 }}>Price</Text>
                        <Text style={{ color: '#1a1c19', fontWeight: 'bold' }}>RM{item.price}</Text>
                      </View>
                    )}
                    {item.seller && (
                      <View>
                        <Text style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, color: '#434741', fontWeight: 'bold', marginBottom: 4 }}>Seller</Text>
                        <Text style={{ color: '#1a1c19', fontWeight: 'bold' }}>{item.seller}</Text>
                      </View>
                    )}
                  </View>
                  
                  {item.type === 'purchase' ? (
                    item.status === 'pending_confirmation' ? (
                      <View style={{ backgroundColor: '#e2e5de', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
                        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: '#1a1c19', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Pending Confirm</Text>
                      </View>
                    ) : item.rating_score != null ? (
                      // Already rated — show stars as read only
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(162,209,159,0.15)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}>
                        {[1,2,3,4,5].map((s) => (
                          <Star key={s} size={12} color="#3e683e" fill={s <= item.rating_score! ? '#3e683e' : 'transparent'} />
                        ))}
                        <Text style={{ color: '#3e683e', fontSize: 11, fontWeight: 'bold', marginLeft: 4 }}>{item.rating_score}/5</Text>
                      </View>
                    ) : (
                      // Not yet rated (null) — allow user to rate
                      <TouchableOpacity
                        onPress={() => {
                          const rawId = item.id.replace(/^(pickup-|listing-|purchase-)/, '');
                          router.push(`/market/rate/${rawId}?sellerName=${encodeURIComponent(item.seller ?? '')}&title=${encodeURIComponent(item.title)}&sellerId=${item.sellerId ?? ''}`);
                        }}
                        activeOpacity={0.8}
                        style={{ backgroundColor: '#3e683e', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                      >
                        <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Rate</Text>
                        <Star size={12} fill="white" color="white" />
                      </TouchableOpacity>
                    )
                  ) : item.type === 'marketplace' && item.status === 'pending_confirmation' ? (
                    <TouchableOpacity
                      onPress={async () => {
                        const rawId = item.id.replace('listing-', '');
                        await confirmDeal(rawId);
                        loadData();
                      }}
                      activeOpacity={0.8}
                      style={{ backgroundColor: '#f59e0b', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}
                    >
                      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: 'white', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Confirm Deal</Text>
                      <CheckCircle size={12} color="white" />
                    </TouchableOpacity>
                  ) : item.status === 'delivered' || item.status === 'sold' ? (
                    <TouchableOpacity
                      onPress={() => {
                        const rawId = item.id.replace(/^(pickup-|listing-|purchase-)/, '');
                        router.push(`/rate/${rawId}?type=${item.type}`);
                      }}
                      activeOpacity={0.8}
                      style={{ backgroundColor: '#3e683e', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                    >
                      <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Rate</Text>
                      <Star size={12} fill="white" color="white" />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        const rawId = item.id.replace(/^(pickup-|listing-|purchase-)/, '');
                        router.push(`/activity/${rawId}?type=${item.type}`);
                      }}
                      activeOpacity={0.8}
                      style={{ backgroundColor: '#e2e5de', paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                    >
                      <Text style={{ color: '#1a1c19', fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Details</Text>
                      <ArrowRight size={12} color="#1a1c19" />
                    </TouchableOpacity>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Animated.View>
    </ScrollView>
  );
}
