import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Save, Image as ImageIcon, ChevronDown } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { getListingById, updateListing } from '../../../lib/services/marketplaceService';
import type { MarketplaceListingWithSeller } from '../../../lib/supabase-types';

export default function EditListingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [listing, setListing] = useState<MarketplaceListingWithSeller | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const data = await getListingById(id);
      if (data) {
        setListing(data);
        setTitle(data.title);
        setPrice(data.price?.toString() || '');
        setCategory(data.item_category || '');
        setDescription(data.description || '');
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

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await updateListing(listing.listing_id, {
        title: title.trim(),
        price: parseFloat(price) || 0,
        item_category: category.trim(),
        description: description.trim(),
      });

      if (result) {
        router.back();
      } else {
        Alert.alert('Error', 'Failed to update listing. Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>Edit Listing</Text>
        </View>

        <View style={{ gap: 24 }}>
          <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowOpacity: 0.05, elevation: 2, gap: 24 }}>
            {/* Image Upload Placeholder */}
            <TouchableOpacity style={{ height: 192, borderRadius: 24, overflow: 'hidden', backgroundColor: '#f4f4ee', borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(194,200,190,0.5)', justifyContent: 'center', alignItems: 'center' }}>
              {listing.image_url ? (
                <>
                  <Image source={{ uri: listing.image_url }} style={{ width: '100%', height: '100%', opacity: 0.5, position: 'absolute' }} resizeMode="cover" />
                  <ImageIcon size={32} color="#1a1c19" style={{ marginBottom: 8 }} />
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>Change Photo</Text>
                </>
              ) : (
                <>
                  <ImageIcon size={32} color="#1a1c19" style={{ marginBottom: 8 }} />
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>Upload Photo</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1 }}>Title</Text>
              <TextInput 
                value={title}
                onChangeText={setTitle}
                style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', padding: 16, fontSize: 14, color: '#1a1c19' }}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 16 }}>
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1 }}>Price (RM)</Text>
                <TextInput 
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="numeric"
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', padding: 16, fontSize: 14, color: '#1a1c19' }}
                />
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1 }}>Category</Text>
                <View style={{ position: 'relative' }}>
                  <TextInput 
                    value={category}
                    onChangeText={setCategory}
                    style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', padding: 16, fontSize: 14, color: '#1a1c19' }}
                  />
                  <View style={{ position: 'absolute', right: 16, top: 16 }}>
                    <ChevronDown size={20} color="#434741" />
                  </View>
                </View>
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1 }}>Description</Text>
              <TextInput 
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={4}
                style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', padding: 16, fontSize: 14, color: '#1a1c19', textAlignVertical: 'top', height: 100 }}
              />
            </View>
          </View>

          <TouchableOpacity 
            onPress={handleSave}
            disabled={saving}
            style={{ width: '100%', backgroundColor: saving ? '#73796e' : '#3e683e', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, shadowOpacity: 0.2, elevation: 5 }}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Save size={20} color="white" />
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Save Changes</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </Animated.View>
    </ScrollView>
  );
}
