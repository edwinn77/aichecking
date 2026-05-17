import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Image, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Search, Heart, Stars } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { getListings } from '../../lib/services/marketplaceService';
import type { MarketplaceListingWithSeller } from '../../lib/supabase-types';

export default function MarketScreen() {
  const router = useRouter();
  const categories = ['All Items', 'Furniture', 'Electronics', 'Clothing', 'Books', 'Others'];
  const [activeTab, setActiveTab] = useState(0);
  const [listings, setListings] = useState<MarketplaceListingWithSeller[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadListings = useCallback(async () => {
    setLoading(true);
    const filter = categories[activeTab];
    const data = await getListings(filter);
    setListings(data);
    setLoading(false);
  }, [activeTab]);

  useFocusEffect(
    useCallback(() => {
      loadListings();
    }, [loadListings])
  );

  const filteredListings = searchQuery.trim()
    ? listings.filter((l) =>
        l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (l.item_category || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : listings;

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeIn} style={{ flex: 1 }}>
          <View style={{ marginBottom: 32 }}>
            <Text style={{ fontSize: 36, fontWeight: '900', color: '#1a1c19', marginBottom: 8 }}>Marketplace</Text>
            <Text style={{ color: '#434741' }}>Give quality items a second life within your community.</Text>
          </View>

          <View style={{ gap: 16, marginBottom: 24 }}>
            <View style={{ position: 'relative', width: '100%' }}>
              <View style={{ position: 'absolute', left: 16, top: 16, zIndex: 10 }}>
                <Search size={20} color="#434741" />
              </View>
              <TextInput 
                placeholder="Search furniture, clothes, tech..."
                placeholderTextColor="#c2c8be"
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={{
                  width: '100%',
                  paddingLeft: 48,
                  paddingRight: 16,
                  paddingVertical: 16,
                  backgroundColor: '#f4f4ee',
                  borderBottomWidth: 2,
                  borderBottomColor: 'rgba(194, 200, 190, 0.2)',
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                  color: '#1a1c19',
                }}
              />
            </View>
            <TouchableOpacity 
              onPress={() => router.push('/sell')}
              style={{
                width: '100%',
                paddingHorizontal: 32,
                paddingVertical: 16,
                backgroundColor: '#3e683e',
                borderRadius: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                shadowColor: '#3e683e',
                shadowOpacity: 0.2,
                elevation: 5
              }}
              className="active:scale-95"
            >
              <Stars size={16} color="white" fill="white" />
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, letterSpacing: 1 }}>SELL AN ITEM</Text>
            </TouchableOpacity>
          </View>

          {/* Categories */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16, marginBottom: 16 }} keyboardShouldPersistTaps="handled">
            {categories.map((cat, i) => (
              <TouchableOpacity 
                key={cat}
                onPress={() => setActiveTab(i)}
                style={{
                  paddingHorizontal: 20,
                  paddingVertical: 8,
                  borderRadius: 9999,
                  backgroundColor: activeTab === i ? '#3e683e' : '#f4f4ee',
                }}
              >
                <Text style={{ 
                  fontWeight: '600', 
                  fontSize: 14, 
                  color: activeTab === i ? 'white' : '#434741' 
                }}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Product Grid */}
          {loading ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#3e683e" />
            </View>
          ) : filteredListings.length === 0 ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <Text style={{ color: '#73796e', fontSize: 14 }}>No listings found.</Text>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {filteredListings.map((listing) => (
                <TouchableOpacity 
                  key={listing.listing_id}
                  onPress={() => router.push(`/market/${listing.listing_id}`)}
                  style={{
                    width: '48%',
                    backgroundColor: '#ffffff',
                    borderRadius: 12,
                    overflow: 'hidden',
                    borderColor: 'rgba(194, 200, 190, 0.1)',
                    borderWidth: 1,
                    marginBottom: 16,
                  }}
                  className="active:opacity-80"
                >
                  <View style={{ aspectRatio: 1, position: 'relative', overflow: 'hidden', backgroundColor: '#f4f4ee' }}>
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
                    <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                      <Text style={{ fontWeight: 'bold', color: '#3e683e', fontSize: 12 }}>
                        RM{listing.price}
                      </Text>
                    </View>
                  </View>
                  <View style={{ padding: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <View style={{ width: 4, height: 12, backgroundColor: '#3e683e', borderRadius: 2 }} />
                      <Text style={{ fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#434741' }}>
                        {listing.status}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19', lineHeight: 18, marginBottom: 4 }} numberOfLines={2}>
                      {listing.title}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                      <Text style={{ fontSize: 10, color: '#434741', fontWeight: '500' }}>{listing.item_category}</Text>
                      <Heart size={16} color="#434741" />
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
