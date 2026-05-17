import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Star, Recycle } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useAuth } from '../../../providers/AuthProvider';
import { createReview } from '../../../lib/services/marketplaceService';

const RATING_LABELS: Record<number, string> = {
  1: 'Bad Experience',
  2: 'Not Great',
  3: 'Average',
  4: 'Good Experience',
  5: 'Excellent!',
};

export default function RateSellerScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { id, sellerName, title, sellerId } = useLocalSearchParams<{
    id: string;
    sellerName: string;
    title: string;
    sellerId: string;
  }>();

  const [rating, setRating] = useState<number | null>(null);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [skipping, setSkipping] = useState(false);

  const displayRating = hoveredRating || rating || 0;
  const decodedSellerName = sellerName ? decodeURIComponent(sellerName) : 'the seller';
  const decodedTitle = title ? decodeURIComponent(title) : 'this item';

  const handleSkip = async () => {
    if (!user || !sellerId) { router.push('/(tabs)/profile'); return; }
    setSkipping(true);
    // Insert a placeholder row with null rating so the purchase appears in history
    await createReview({
      listing_id: id,
      buyer_id: user.id,
      seller_id: sellerId,
      rating_score: null,
    });
    setSkipping(false);
    router.push('/(tabs)/profile');
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!rating) {
      Alert.alert('Rating Required', 'Please select a star rating before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const success = await createReview({
        listing_id: id,
        buyer_id: user.id,
        seller_id: sellerId,
        rating_score: rating,
        review_comment: comment.trim() || undefined,
      });

      if (success) {
        Alert.alert('Thank You!', 'Your rating has been submitted.', [
          { text: 'View Purchases', onPress: () => router.push('/(tabs)/profile') },
        ]);
      } else {
        Alert.alert('Error', 'Could not submit your rating. Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, padding: 24, paddingTop: 60, paddingBottom: 120, backgroundColor: '#f9faf4' }}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View entering={FadeInUp} style={{ flex: 1 }}>
        {/* Back button */}
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', alignSelf: 'flex-start', marginBottom: 32 }}>
          <ArrowLeft size={24} color="#3e683e" />
        </TouchableOpacity>

        {/* Main Card */}
        <View style={{ backgroundColor: '#ffffff', borderRadius: 32, padding: 32, elevation: 2, shadowColor: '#1a1c19', shadowOpacity: 0.05, shadowRadius: 20 }}>

          {/* Seller Avatar */}
          <View style={{ alignItems: 'center', marginBottom: 24 }}>
            <View style={{ position: 'relative' }}>
              <View style={{ width: 80, height: 80, borderRadius: 40, overflow: 'hidden', backgroundColor: '#f4f4ee', borderWidth: 3, borderColor: '#ffffff', elevation: 5, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 }}>
                <Image
                  source={{ uri: `https://i.pravatar.cc/150?u=${sellerId}` }}
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
              <View style={{ position: 'absolute', bottom: -2, right: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#ffffff' }}>
                <Star size={12} color="white" fill="white" />
              </View>
            </View>
          </View>

          {/* Heading */}
          <Text style={{ textAlign: 'center', fontSize: 28, fontWeight: '900', color: '#1a1c19', lineHeight: 36, marginBottom: 12 }}>
            How was your deal{'\n'}with {decodedSellerName}?
          </Text>
          <Text style={{ textAlign: 'center', fontSize: 13, color: '#434741', lineHeight: 20, marginBottom: 32 }}>
            Your feedback helps {decodedSellerName} grow and keeps the 2R Eco-Market community safe and trustworthy.
          </Text>

          {/* Star Rating */}
          <View style={{ alignItems: 'center', marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  activeOpacity={0.7}
                  onPress={() => setRating(star)}
                  onPressIn={() => setHoveredRating(star)}
                  onPressOut={() => setHoveredRating(0)}
                >
                  <Star
                    size={40}
                    color="#3e683e"
                    fill={star <= displayRating ? '#3e683e' : 'transparent'}
                    strokeWidth={1.5}
                  />
                </TouchableOpacity>
              ))}
            </View>
            {displayRating > 0 && (
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1.5 }}>
                {RATING_LABELS[displayRating]}
              </Text>
            )}
          </View>

          {/* Comment */}
          <View style={{ marginTop: 24, marginBottom: 24 }}>
            <Text style={{ fontSize: 13, color: '#434741', marginBottom: 10 }}>Describe your experience (optional)</Text>
            <TextInput
              value={comment}
              onChangeText={setComment}
              multiline
              numberOfLines={4}
              placeholder={`${decodedSellerName} was punctual and the item was exactly as described...`}
              placeholderTextColor="#c2c8be"
              style={{
                backgroundColor: '#f4f4ee',
                borderRadius: 16,
                padding: 16,
                color: '#1a1c19',
                fontSize: 14,
                lineHeight: 22,
                textAlignVertical: 'top',
                minHeight: 100,
              }}
            />
          </View>

          {/* Transaction Summary Card */}
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#ffffff', justifyContent: 'center', alignItems: 'center' }}>
              <Recycle size={22} color="#3e683e" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Transaction Item</Text>
              <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={2}>{decodedTitle}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e' }}>Exchange</Text>
              <Text style={{ fontSize: 10, color: '#73796e', marginTop: 2 }}>
                {new Date().toLocaleDateString('en-MY', { month: 'short', day: 'numeric', year: 'numeric' })}
              </Text>
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting || skipping}
            activeOpacity={0.8}
            style={{
              width: '100%',
              backgroundColor: !rating ? '#c2c8be' : '#3e683e',
              paddingVertical: 20,
              borderRadius: 40,
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            {submitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.5 }}>
                Submit Rating
              </Text>
            )}
          </TouchableOpacity>

          {/* Skip — creates null-rating row so purchase appears in history */}
          <TouchableOpacity
            onPress={handleSkip}
            disabled={submitting || skipping}
            activeOpacity={0.7}
            style={{ alignItems: 'center' }}
          >
            {skipping
              ? <ActivityIndicator size="small" color="#73796e" />
              : <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#73796e', textTransform: 'uppercase', letterSpacing: 1 }}>Skip For Now</Text>
            }
          </TouchableOpacity>

        </View>
      </Animated.View>
    </ScrollView>
  );
}
