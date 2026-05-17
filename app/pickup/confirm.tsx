import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput, ActivityIndicator, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ShieldCheck, ChevronDown, Star, Cloud, RefreshCw, AlertTriangle, Sparkles } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { getWasteCategories } from '../../lib/services/categoryService';
import { analyzeImage, pickBestCompareResult } from '../../lib/services/aiService';
import type { WasteCategory } from '../../lib/supabase-types';

export default function ConfirmWasteScreen() {
  const router = useRouter();
  const { imageUri } = useLocalSearchParams();
  
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<WasteCategory | null>(null);
  const [weight, setWeight] = useState('0.45');
  const [loading, setLoading] = useState(true);
  const [showDropdown, setShowDropdown] = useState(false);

  // AI state
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiLabel, setAiLabel] = useState<string | null>(null);
  const [categoryMissing, setCategoryMissing] = useState(false);
  const [missedLabel, setMissedLabel] = useState('');

  const uri = Array.isArray(imageUri) ? imageUri[0] : imageUri;

  useEffect(() => {
    const load = async () => {
      const cats = await getWasteCategories();
      setCategories(cats);
      setLoading(false);

      // Run AI analysis immediately after categories load
      if (uri) {
        setAiAnalyzing(true);
        try {
          const rawResult = await analyzeImage(uri);
          const result = pickBestCompareResult(rawResult);
          setAiLabel(result.label);
          setAiConfidence(result.confidence);

          // Try to match with existing categories (case-insensitive)
          const matched = cats.find(c =>
            c.name.toLowerCase().includes(result.label.toLowerCase()) ||
            result.label.toLowerCase().includes(c.name.toLowerCase())
          );

          if (matched) {
            setSelectedCategory(matched);
            setCategoryMissing(false);
          } else {
            // No match — use first category as fallback, warn user
            if (cats.length > 0) setSelectedCategory(cats[0]);
            setCategoryMissing(true);
            setMissedLabel(result.label);
          }
        } catch (err) {
          console.error('AI analysis failed:', err);
          if (cats.length > 0) setSelectedCategory(cats[0]);
        } finally {
          setAiAnalyzing(false);
        }
      } else {
        if (cats.length > 0) setSelectedCategory(cats[0]);
      }
    };
    load();
  }, []);

  const parsedWeight = parseFloat(weight) || 0;
  const estimatedPayout = selectedCategory?.buy_price_per_kg
    ? (parsedWeight * selectedCategory.buy_price_per_kg).toFixed(2)
    : '0.00';
  const potentialPoints = Math.round(parsedWeight * 100);

  const handleConfirm = () => {
    if (!selectedCategory) return;
    router.push({
      pathname: '/pickup/schedule',
      params: {
        category_id: selectedCategory.category_id,
        category_name: selectedCategory.name,
        weight: parsedWeight.toString(),
        estimated_payout: estimatedPayout,
        image_url: Array.isArray(imageUri) ? imageUri[0] : imageUri, // Forward the image URI
      },
    });
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeInUp}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginBottom: 32 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginTop: 4 }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 36, fontWeight: '900', color: '#1a1c19', marginBottom: 8, lineHeight: 40 }}>Confirm Detail</Text>
            <Text style={{ fontSize: 16, color: '#434741', fontWeight: '500' }}>Verify your waste classification to maximize your impact.</Text>
          </View>
        </View>

        <View style={{ gap: 24 }}>
          {/* Missing category warning */}
          {categoryMissing && (
            <View style={{ flexDirection: 'row', gap: 12, backgroundColor: '#fef3c7', borderRadius: 16, padding: 16, borderLeftWidth: 4, borderLeftColor: '#f59e0b', alignItems: 'flex-start' }}>
              <AlertTriangle size={20} color="#f59e0b" style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#78350f' }}>Category Not Found</Text>
                <Text style={{ fontSize: 12, color: '#92400e', marginTop: 4 }}>
                  AI detected "{missedLabel}" but this category does not exist in the system yet. Please select the closest match below, or ask an Admin to add "{missedLabel}" in System Data.
                </Text>
              </View>
            </View>
          )}

          {/* Preview Card */}
          <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', shadowColor: '#1a1c19', shadowOpacity: 0.05, shadowRadius: 20, elevation: 2, flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
            <View style={{ width: '100%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: '#f4f4ee' }}>
              <Image
                source={{ uri: uri || "https://images.unsplash.com/photo-1528323273322-d81458248d40?auto=format&fit=crop&q=80&w=400" }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            </View>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Sparkles size={14} color="#3e683e" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>AI Identified</Text>
              </View>
              {aiAnalyzing ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ActivityIndicator size="small" color="#3e683e" />
                  <Text style={{ fontSize: 16, fontWeight: '600', color: '#434741' }}>Analyzing image...</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19', lineHeight: 28 }}>
                  {aiLabel || selectedCategory?.name || 'Select Category'}
                </Text>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f4f4ee', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginTop: 16 }}>
                <ShieldCheck size={16} color="#3e683e" />
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741' }}>
                  {aiAnalyzing ? '...' : aiConfidence !== null ? `${Math.round(aiConfidence * 100)}% Confidence` : '94% Confidence'}
                </Text>
              </View>
            </View>
          </View>

          {/* Inputs Section */}
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 32, padding: 32, gap: 32 }}>
            <View style={{ gap: 12 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Waste Category</Text>
              <TouchableOpacity
                onPress={() => setShowDropdown(!showDropdown)}
                style={{ position: 'relative' }}
              >
                <View style={{ width: '100%', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#ffffff', borderRadius: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: '#1a1c19', fontWeight: 'bold', fontSize: 14 }}>
                    {selectedCategory?.name || 'Select...'}
                  </Text>
                  <ChevronDown size={20} color="#434741" />
                </View>
              </TouchableOpacity>
              {showDropdown && (
                <View style={{ backgroundColor: '#ffffff', borderRadius: 16, overflow: 'hidden', elevation: 3 }}>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.category_id}
                      onPress={() => {
                        setSelectedCategory(cat);
                        setShowDropdown(false);
                      }}
                      style={{
                        padding: 16,
                        backgroundColor: cat.category_id === selectedCategory?.category_id ? 'rgba(162,209,159,0.2)' : '#ffffff',
                        borderBottomWidth: 1,
                        borderBottomColor: 'rgba(194,200,190,0.1)',
                      }}
                    >
                      <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 14 }}>{cat.name}</Text>
                      {cat.buy_price_per_kg != null && (
                        <Text style={{ fontSize: 12, color: '#434741', marginTop: 2 }}>
                          RM{cat.buy_price_per_kg}/kg
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <View style={{ gap: 12 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Estimated Weight (kg)</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <TextInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="numeric"
                  style={{ flex: 1, paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#ffffff', borderRadius: 16, color: '#1a1c19', fontWeight: '900', fontSize: 20 }}
                />
                <View style={{ backgroundColor: '#e2e5de', paddingHorizontal: 24, paddingVertical: 20, borderRadius: 16 }}>
                  <Text style={{ fontWeight: 'bold', color: '#434741' }}>KG</Text>
                </View>
              </View>
            </View>

            {/* Points Summary */}
            {/* <View style={{ flexDirection: 'row', gap: 16, paddingTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: 'rgba(162, 209, 159, 0.3)', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(62,104,62,0.1)', justifyContent: 'space-between', aspectRatio: 4/3 }}>
                <Star size={24} color="#3e683e" fill="rgba(62,104,62,0.2)" />
                <View>
                  <Text style={{ fontSize: 36, fontWeight: '900', color: '#3e683e', marginBottom: 4 }}>{potentialPoints}</Text>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(62,104,62,0.8)', textTransform: 'uppercase', letterSpacing: 1 }}>Potential Points</Text>
                </View>
              </View>
              <View style={{ flex: 1, backgroundColor: 'rgba(96, 165, 250, 0.2)', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(96, 165, 250, 0.1)', justifyContent: 'space-between', aspectRatio: 4/3 }}>
                <Cloud size={24} color="#2563eb" fill="rgba(37, 99, 235, 0.2)" />
                <View>
                  <Text style={{ fontSize: 36, fontWeight: '900', color: '#2563eb', marginBottom: 4 }}>{(parsedWeight * 2.5).toFixed(1)}</Text>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(37, 99, 235, 0.8)', textTransform: 'uppercase', letterSpacing: 1 }}>kg CO2 Saved</Text>
                </View>
              </View>
            </View> */}
          </View>

          {/* Action Area */}
          <View style={{ gap: 16, paddingTop: 16 }}>
            <TouchableOpacity
              onPress={handleConfirm}
              style={{ width: '100%', backgroundColor: '#3e683e', paddingVertical: 20, borderRadius: 40, alignItems: 'center', shadowColor: '#3e683e', shadowOpacity: 0.2, elevation: 5 }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 }}>Confirm & Request Pickup</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/pickup')}
              style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 40, backgroundColor: 'transparent' }}
            >
              <RefreshCw size={16} color="#434741" />
              <Text style={{ color: '#434741', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, fontSize: 12 }}>Rescan Item</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
}
