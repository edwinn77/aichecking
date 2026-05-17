import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, Linking, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Share2, Heart, Star, ShieldCheck, MessageCircle, Info, History, Leaf, ThumbsUp } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { getListingById, requestDeal } from '../../lib/services/marketplaceService';
import { getReviewCountAndAverage } from '../../lib/services/userService';
import type { MarketplaceListingWithSeller } from '../../lib/supabase-types';
import { useAuth } from '../../providers/AuthProvider';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [listing, setListing] = useState<MarketplaceListingWithSeller | null>(null);
  const [loading, setLoading] = useState(true);
  const [sellerReviews, setSellerReviews] = useState({ count: 0, average: 0 });
  const [markingDone, setMarkingDone] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const data = await getListingById(id);
      setListing(data);
      if (data?.seller_id) {
        const rev = await getReviewCountAndAverage(data.seller_id);
        setSellerReviews(rev);
      }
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
        <Text>Listing not found.</Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: '#3e683e', textDecorationLine: 'underline' }}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const sellerName = listing.seller?.name ?? 'Seller';
  const sellerTrust = listing.seller?.trust_score ?? 0;
  const sellerLocation = listing.seller?.address ?? 'N/A';
  const sellerPhone = listing.seller?.phone_number ?? null;
  const sellerJoined = listing.seller?.created_at
    ? new Date(listing.seller.created_at).getFullYear().toString()
    : 'N/A';

  const openWhatsApp = () => {
    if (!sellerPhone) {
      Alert.alert('Not Available', 'This seller has not provided a phone number.');
      return;
    }
    // Strip non-digits and ensure international format (assume Malaysia +60 if no country code)
    const digits = sellerPhone.replace(/\D/g, '');
    const intlNumber = digits.startsWith('60') ? digits : `60${digits.replace(/^0/, '')}`;
    const message = encodeURIComponent(
      `Hi ${sellerName}, I am reaching you from 2R, may I know if the "${listing.title}" is still available? 😊`
    );
    const url = `https://wa.me/${intlNumber}?text=${message}`;
    Linking.canOpenURL(url).then((supported) => {
      if (supported) {
        Linking.openURL(url);
      } else {
        Alert.alert('WhatsApp Not Found', 'Please install WhatsApp to contact the seller.');
      }
    });
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120, paddingTop: 60, paddingHorizontal: 24 }}>
      <Animated.View entering={FadeIn}>
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <TouchableOpacity 
            onPress={() => router.back()}
            style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}
          >
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
              <Share2 size={24} color="#1a1c19" />
            </TouchableOpacity>
            <TouchableOpacity style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
              <Heart size={24} color="#1a1c19" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ gap: 32 }}>
          {/* Images */}
          <View style={{ gap: 24 }}>
            <View style={{ aspectRatio: 4/5, borderRadius: 32, overflow: 'hidden', backgroundColor: '#f4f4ee', position: 'relative' }}>
              {listing.image_url ? (
                <Image 
                  source={{ uri: listing.image_url }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ color: '#c2c8be' }}>No Image</Text>
                </View>
              )}
              <View style={{ position: 'absolute', top: 24, left: 24, flexDirection: 'row', gap: 8 }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>Pre-loved</Text>
                </View>
                {sellerTrust >= 4.5 && (
                  <View style={{ backgroundColor: 'rgba(62,104,62,0.9)', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <ShieldCheck size={12} color="white" />
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase', letterSpacing: 1 }}>Verified</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Info */}
          <View style={{ gap: 32 }}>
            <View>
              <Text style={{ color: '#3e683e', fontWeight: 'bold', fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 }}>
                {listing.item_category} • Sustainable Living
              </Text>
              <Text style={{ fontSize: 36, fontWeight: '900', color: '#1a1c19', lineHeight: 42 }}>
                {listing.title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 16 }}>
                <Text style={{ fontSize: 32, fontWeight: 'bold', color: '#3e683e' }}>RM{listing.price}</Text>
              </View>
            </View>

            {/* Seller Card */}
            <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.2)', elevation: 2, shadowColor: '#1a1c19', shadowOpacity: 0.05, shadowRadius: 20 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden', backgroundColor: 'rgba(162,209,159,0.2)' }}>
                  <Image source={{ uri: `https://i.pravatar.cc/150?u=${listing.seller_id}` }} style={{ width: '100%', height: '100%' }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19' }}>{sellerName}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Star size={12} color="#f59e0b" fill="#f59e0b" />
                    <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>
                      {sellerReviews.average > 0 ? sellerReviews.average : sellerTrust}
                    </Text>
                    <Text style={{ fontSize: 10, color: '#434741', marginLeft: 4 }}>({sellerReviews.count} reviews)</Text>
                  </View>
                </View>
                {sellerTrust >= 4.0 && (
                  <View style={{ backgroundColor: 'rgba(62,104,62,0.05)', borderColor: 'rgba(62,104,62,0.1)', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }}>
                    <Text style={{ color: '#3e683e', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>TOP RATED</Text>
                  </View>
                )}
              </View>
              <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.2)', flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#434741', textTransform: 'uppercase', letterSpacing: 0.5 }}>Trust Score</Text>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>{sellerTrust}</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#434741', textTransform: 'uppercase', letterSpacing: 0.5 }}>Joined</Text>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>{sellerJoined}</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#434741', textTransform: 'uppercase', letterSpacing: 0.5 }}>Location</Text>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={1}>{sellerLocation}</Text>
                </View>
              </View>
            </View>

            {/* Details */}
            <View style={{ gap: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#f4f4ee', justifyContent: 'center', alignItems: 'center' }}>
                  <Leaf size={20} color="#3e683e" />
                </View>
                <View>
                  <Text style={{ fontSize: 10, color: '#434741', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Category</Text>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>{listing.item_category}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#f4f4ee', justifyContent: 'center', alignItems: 'center' }}>
                  <History size={20} color="#3e683e" />
                </View>
                <View>
                  <Text style={{ fontSize: 10, color: '#434741', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Posted</Text>
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>{listing.posted_date.split('T')[0]}</Text>
                </View>
              </View>
            </View>

            {/* CTA */}
            <View style={{ gap: 12, paddingTop: 16 }}>
              {user?.id === listing.seller_id ? (
                <View style={{ backgroundColor: '#f4f4ee', padding: 20, borderRadius: 24, alignItems: 'center', borderColor: '#e2e3dd', borderWidth: 1 }}>
                  <Text style={{ color: '#434741', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Your Listing</Text>
                  <Text style={{ color: '#727970', fontSize: 12, marginTop: 4, textAlign: 'center' }}>You cannot purchase or review your own marketplace item.</Text>
                </View>
              ) : (
                <>
                  <TouchableOpacity
                    onPress={openWhatsApp}
                    activeOpacity={0.8}
                    style={{ backgroundColor: '#25D366', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, elevation: 5 }}
                  >
                    <MessageCircle size={20} color="white" />
                    <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Chat via WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={async () => {
                      if (!user || !listing) return;
                      setMarkingDone(true);
                      await requestDeal(id, user.id);
                      setMarkingDone(false);
                      Alert.alert(
                        'Request Sent', 
                        'Your purchase request has been sent! You can rate the seller once they confirm the deal.',
                        [{ text: 'OK', onPress: () => router.push('/(tabs)/market') }]
                      );
                    }}
                    disabled={markingDone}
                    activeOpacity={0.8}
                    style={{ backgroundColor: '#e2e5de', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}
                  >
                    {markingDone ? <ActivityIndicator size="small" color="#3e683e" /> : (
                      <>
                        <ThumbsUp size={20} color="#3e683e" />
                        <Text style={{ color: '#1a1c19', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Deal Done — Rate Seller</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>

            <View style={{ paddingTop: 24 }}>
              <Text style={{ color: '#434741', fontSize: 14, lineHeight: 22 }}>
                {listing.description}
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
}
