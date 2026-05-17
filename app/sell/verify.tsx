import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Info, Check, Camera, AlertTriangle, Sparkles } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAuth } from '../../providers/AuthProvider';
import { createListing } from '../../lib/services/marketplaceService';
import { uploadImage } from '../../lib/services/storageService';
import { getMarketplaceCategories } from '../../lib/services/adminService';
import { analyzeImage, pickBestCompareResult } from '../../lib/services/aiService';

export default function VerifySellScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { imageUri } = useLocalSearchParams<{ imageUri?: string }>();

  const [publishing, setPublishing] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const [dbCategories, setDbCategories] = useState<string[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);

  // AI state
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiLabel, setAiLabel] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [categoryMissing, setCategoryMissing] = useState(false);
  const [missedLabel, setMissedLabel] = useState('');

  useEffect(() => {
    const load = async () => {
      const cats = await getMarketplaceCategories();
      const names = cats.map((c: any) => c.name as string);
      setDbCategories(names);
      if (names.length > 0) setCategory(names[0]);
      setLoadingCats(false);

      // Run AI classification automatically
      if (imageUri) {
        setAiAnalyzing(true);
        try {
          const rawResult = await analyzeImage(imageUri);
          const result = pickBestCompareResult(rawResult);
          setAiLabel(result.label);
          setAiConfidence(result.confidence);
          
          if (result.suggestedTitle && !title) setTitle(result.suggestedTitle);
          if (result.suggestedDescription && !description) setDescription(result.suggestedDescription);
          if (result.estimatedPrice && !price) setPrice(result.estimatedPrice.toString());

          const matched = names.find((n: string) =>
            n.toLowerCase().includes(result.label.toLowerCase()) ||
            result.label.toLowerCase().includes(n.toLowerCase())
          );

          if (matched) {
            setCategory(matched);
            setCategoryMissing(false);
          } else {
            setCategoryMissing(true);
            setMissedLabel(result.label);
          }
        } catch (err) {
          console.error('AI sell analysis failed:', err);
        } finally {
          setAiAnalyzing(false);
        }
      }
    };
    load();
  }, []);

  const handlePublish = async () => {
    if (!user) return;
    if (!title.trim() || !price.trim()) {
      Alert.alert('Missing Info', 'Please fill in the title and price.');
      return;
    }

    setPublishing(true);
    try {
      let finalImageUrl: string | undefined;
      if (imageUri) {
        const uploaded = await uploadImage(imageUri, 'product-images', user.id);
        if (uploaded) finalImageUrl = uploaded;
      }

      const result = await createListing({
        seller_id: user.id,
        title: title.trim(),
        description: description.trim(),
        price: parseFloat(price),
        item_category: category,
        image_url: finalImageUrl,
      });

      if (result) {
        Alert.alert('Success', 'Your item has been listed!', [
          { text: 'OK', onPress: () => router.push('/(tabs)/market') },
        ]);
      } else {
        Alert.alert('Error', 'Failed to publish listing. Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>Verify Item Details</Text>
        </View>

        <View style={{ gap: 32 }}>
          {/* Missing category warning */}
          {categoryMissing && (
            <View style={{ flexDirection: 'row', gap: 12, backgroundColor: '#fef3c7', borderRadius: 16, padding: 16, borderLeftWidth: 4, borderLeftColor: '#f59e0b', alignItems: 'flex-start' }}>
              <AlertTriangle size={20} color="#f59e0b" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#78350f' }}>Category Not Found</Text>
                <Text style={{ fontSize: 12, color: '#92400e', marginTop: 4 }}>
                  AI identified "{missedLabel}" but it's not a marketplace category yet. Pick the closest match below, or ask an Admin to add "{missedLabel}" under System Data → Marketplace Tags.
                </Text>
              </View>
            </View>
          )}

          {/* Image Preview */}
          <View style={{ gap: 16 }}>
            <View style={{ aspectRatio: 1, borderRadius: 32, overflow: 'hidden', backgroundColor: '#f4f4ee', elevation: 5, shadowColor: '#1a1c19', shadowOpacity: 0.2, shadowRadius: 20 }}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 }}>
                  <Camera size={40} color="#c2c8be" />
                  <Text style={{ color: '#c2c8be', fontSize: 12 }}>No photo taken</Text>
                </View>
              )}
              <View style={{ position: 'absolute', top: 16, left: 16 }}>
                <View style={{ backgroundColor: 'rgba(62,104,62,0.9)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 5 }}>
                  {aiAnalyzing ? (
                    <>
                      <ActivityIndicator size="small" color="white" />
                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase', letterSpacing: 1 }}>Scanning...</Text>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} color="white" />
                      <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase', letterSpacing: 1 }}>
                        {aiLabel ? `${aiLabel} · ${aiConfidence ? Math.round(aiConfidence * 100) : 0}%` : `Category: ${category}`}
                      </Text>
                    </>
                  )}
                </View>
              </View>
            </View>
            <TouchableOpacity onPress={() => router.back()} style={{ alignItems: 'center' }}>
              <Text style={{ textAlign: 'center', fontSize: 12, color: '#3e683e', fontWeight: '600' }}>↩ Retake / Change Photo</Text>
            </TouchableOpacity>
          </View>

          {/* Form Fields */}
          <View style={{ gap: 24 }}>
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Title</Text>
              <TextInput value={title} onChangeText={setTitle} placeholder="Enter item title" placeholderTextColor="#c2c8be" style={{ width: '100%', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: '#3e683e', color: '#1a1c19', fontWeight: 'bold', fontSize: 14 }} />
            </View>

            {/* Category Chips (from DB) */}
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Category</Text>
              {loadingCats ? (
                <ActivityIndicator size="small" color="#3e683e" />
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {dbCategories.map((cat) => (
                    <TouchableOpacity key={cat} onPress={() => setCategory(cat)} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, backgroundColor: cat === category ? '#3e683e' : '#f4f4ee' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: cat === category ? 'white' : '#434741' }}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Price (RM)</Text>
              <TextInput value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="0.00" placeholderTextColor="#c2c8be" style={{ width: '100%', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', color: '#1a1c19', fontWeight: 'bold', fontSize: 14 }} />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Description</Text>
              <TextInput value={description} onChangeText={setDescription} multiline numberOfLines={3} placeholder="Describe your item..." placeholderTextColor="#c2c8be" style={{ width: '100%', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#f4f4ee', borderRadius: 16, borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.5)', color: '#1a1c19', fontWeight: '500', fontSize: 14, textAlignVertical: 'top', height: 100 }} />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 48, padding: 24, backgroundColor: 'rgba(162, 209, 159, 0.1)', borderRadius: 24, flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
          <Info size={20} color="#3e683e" style={{ marginTop: 2 }} />
          <Text style={{ flex: 1, fontSize: 12, color: '#434741', lineHeight: 20 }}>Your photo will be uploaded and listed immediately. Buyers can contact you directly through the marketplace.</Text>
        </View>

        <View style={{ marginTop: 40 }}>
          <TouchableOpacity onPress={handlePublish} disabled={publishing} activeOpacity={0.8} style={{ width: '100%', backgroundColor: publishing ? '#73796e' : '#3e683e', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            {publishing ? <ActivityIndicator color="white" /> : <><Check size={20} color="white" /><Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Publish to Marketplace</Text></>}
          </TouchableOpacity>
        </View>
      </Animated.View>
    </ScrollView>
  );
}
