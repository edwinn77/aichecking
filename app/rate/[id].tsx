import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Star, Recycle, CheckCircle2 } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAuth } from '../../providers/AuthProvider';
import { getListingById } from '../../lib/services/marketplaceService';
import { submitReview } from '../../lib/services/reviewService';
import type { MarketplaceListingWithSeller } from '../../lib/supabase-types';

export default function RatingScreen() {
  const router = useRouter();
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const { user } = useAuth();

  const [listing, setListing] = useState<MarketplaceListingWithSeller | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState(4);
  const [review, setReview] = useState('');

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

  const sellerName = listing?.seller?.name || 'Seller';
  const itemName = listing?.title || 'Item';
  const transactionType = type === 'purchase' ? 'Purchase' : 'Sale';
  const transactionDate = listing?.posted_date?.split('T')[0] || '';
  const avatarUrl = listing?.image_url || `https://i.pravatar.cc/150?u=${listing?.seller_id}`;

  const handleSubmit = async () => {
    if (!user || !listing) return;

    setSubmitting(true);
    try {
      const result = await submitReview({
        listing_id: listing.listing_id,
        buyer_id: user.id,
        seller_id: listing.seller_id || '',
        rating_score: rating,
        review_comment: review.trim() || undefined,
      });

      if (result) {
        Alert.alert('Thank you!', 'Your review has been submitted.', [
          { text: 'OK', onPress: () => router.push('/(tabs)/profile') },
        ]);
      } else {
        Alert.alert('Error', 'Failed to submit review. Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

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

  if (listing.status === 'pending_confirmation') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f9faf4' }}>
        <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: 16 }}>
          <View style={{ width: 64, height: 64, backgroundColor: '#fef3c7', borderRadius: 32, justifyContent: 'center', alignItems: 'center' }}>
            <Star size={32} color="#f59e0b" />
          </View>
          <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19', textAlign: 'center' }}>Waiting for Seller</Text>
          <Text style={{ fontSize: 14, color: '#434741', textAlign: 'center', lineHeight: 22 }}>
            You can only rate the transaction after the seller confirms the deal. Check back later in your Profile tab!
          </Text>
          <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 24, paddingHorizontal: 32, paddingVertical: 16, backgroundColor: '#3e683e', borderRadius: 32 }}>
            <Text style={{ color: 'white', fontWeight: 'bold' }}>Go Back</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>Rate Transaction</Text>
        </View>

        <View style={{ backgroundColor: '#ffffff', padding: 32, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2, alignItems: 'center' }}>
          {/* User Context */}
          <View style={{ alignItems: 'center', marginBottom: 40 }}>
            <View style={{ position: 'relative', marginBottom: 24 }}>
              <Image 
                source={{ uri: avatarUrl }} 
                style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 4, borderColor: '#f4f4ee' }} 
              />
              <View style={{ position: 'absolute', bottom: -8, right: -8, backgroundColor: '#3e683e', borderRadius: 16, padding: 4 }}>
                <CheckCircle2 size={20} color="white" />
              </View>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19', textAlign: 'center', marginBottom: 8 }}>
              How was your deal with {sellerName}?
            </Text>
            <Text style={{ fontSize: 14, color: '#434741', textAlign: 'center', lineHeight: 22 }}>
              Your feedback helps {sellerName} grow and keeps the 2R Eco-Market community safe and trustworthy.
            </Text>
          </View>

          {/* Rating Interface */}
          <View style={{ width: '100%', gap: 40 }}>
            {/* Star System */}
            <View style={{ alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity key={star} onPress={() => setRating(star)} style={{ padding: 8 }}>
                    <Star size={40} color={star <= rating ? "#3e683e" : "#c2c8be"} fill={star <= rating ? "#3e683e" : "transparent"} />
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>
                {rating >= 4 ? 'Good Experience' : rating === 3 ? 'Average Experience' : 'Poor Experience'}
              </Text>
            </View>

            {/* Review Text Area */}
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', marginLeft: 8 }}>Describe your experience (optional)</Text>
              <TextInput 
                value={review}
                onChangeText={setReview}
                multiline
                numberOfLines={4}
                placeholder={`${sellerName} was punctual and the items were exactly as described...`}
                placeholderTextColor="#c2c8be"
                style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', padding: 16, fontSize: 14, color: '#1a1c19', textAlignVertical: 'top', height: 100 }}
              />
            </View>

            {/* Transaction Summary Chip */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: '#f4f4ee', padding: 16, borderRadius: 24 }}>
              <View style={{ width: 48, height: 48, backgroundColor: 'white', borderRadius: 16, justifyContent: 'center', alignItems: 'center' }}>
                <Recycle size={24} color="#3e683e" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 10, color: '#434741', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Transaction Item</Text>
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={1}>{itemName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#3e683e' }}>{transactionType}</Text>
                <Text style={{ fontSize: 10, color: '#434741' }}>{transactionDate}</Text>
              </View>
            </View>

            {/* Action Button */}
            <View style={{ gap: 16, paddingTop: 16 }}>
              <TouchableOpacity 
                onPress={handleSubmit}
                disabled={submitting}
                style={{ width: '100%', backgroundColor: submitting ? '#73796e' : '#3e683e', paddingVertical: 20, borderRadius: 40, alignItems: 'center', shadowOpacity: 0.2, elevation: 5 }}
              >
                {submitting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Submit Rating</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => router.back()}
                style={{ width: '100%', paddingVertical: 12, alignItems: 'center' }}
              >
                <Text style={{ color: '#434741', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
}
