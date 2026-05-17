import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator, Alert, TextInput, Linking } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Bell, Navigation, Map, Phone, Info, Leaf, CheckCircle2, Camera, Upload, Check } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { getStopDetails, completePickup, updateStopStatus, uploadProofPhoto, StopDetail } from '../../../lib/services/driverService';

export default function DriverStopDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [stopData, setStopData] = useState<StopDetail | null>(null);
  const [displayAddress, setDisplayAddress] = useState<string>('Loading address...');

  // State for interactive elements
  const [actualWeight, setActualWeight] = useState<string>('0');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [proofPhotoUri, setProofPhotoUri] = useState<string | null>(null);
  const [isContaminated, setIsContaminated] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!id) return;
      try {
        const details = await getStopDetails(id as string);
        if (details) {
          setStopData(details);
          setActualWeight(details.items.reduce((sum, item) => sum + item.weight_kg, 0).toFixed(1));
          
          // Initial checkbox state
          const initialChecks: Record<string, boolean> = {};
          details.items.forEach(item => {
            initialChecks[item.detail_id] = false;
          });
          setCheckedItems(initialChecks);

          // Reverse Geocode the coordinates into a human-readable address string
          if (details.latitude && details.longitude) {
            try {
              const geocoded = await Location.reverseGeocodeAsync({
                latitude: details.latitude,
                longitude: details.longitude
              });
              if (geocoded && geocoded.length > 0) {
                const addr = geocoded[0];
                const parts = [addr.name, addr.street, addr.city, addr.region].filter(Boolean);
                // Remove duplicates that often appear between name and street
                const uniqueParts = [...new Set(parts)];
                setDisplayAddress(uniqueParts.join(', '));
              } else {
                setDisplayAddress('Address unknown');
              }
            } catch (ignore) {
              setDisplayAddress('Address unknown');
            }
          } else {
            setDisplayAddress('Coordinates missing');
          }
        }
      } catch (err) {
        Alert.alert('Error', 'Failed to load stop details.');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [id]);

  const handleToggleItem = (detailId: string) => {
    setCheckedItems(prev => ({
      ...prev,
      [detailId]: !prev[detailId]
    }));
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setProofPhotoUri(result.assets[0].uri);
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Sorry, we need camera permissions to make this work!');
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setProofPhotoUri(result.assets[0].uri);
    }
  };

  const handleMap = () => {
    if (!stopData?.latitude || !stopData?.longitude) {
      Alert.alert('Location Missing', 'Coordinates are unavaiable for this stop.');
      return;
    }
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${stopData.latitude},${stopData.longitude}`);
  };

  const handleWaze = () => {
    if (!stopData?.latitude || !stopData?.longitude) {
      Alert.alert('Location Missing', 'Coordinates are unavaiable for this stop.');
      return;
    }
    Linking.openURL(`https://waze.com/ul?ll=${stopData.latitude},${stopData.longitude}&navigate=yes`);
  };

  const handleCall = () => {
    if (!stopData?.phone_number) {
      Alert.alert('Phone Missing', 'Customer phone number is missing.');
      return;
    }
    Linking.openURL(`tel:${stopData.phone_number}`);
  };

  const handleCompletePickup = async () => {
    if (!stopData) return;

    // Optional Check: Warn if they haven't ticked off all items
    const uncheckedCount = Object.values(checkedItems).filter(v => !v).length;
    if (uncheckedCount > 0) {
      Alert.alert(
        'Incomplete Items',
        'Not all items are verified. Are you sure you want to complete this pickup?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Proceed', onPress: proceedComplete, style: 'destructive' }
        ]
      );
      return;
    }

    proceedComplete();
  };

  const proceedComplete = async () => {
    setSaving(true);
    let uploadedPhotoUrl = null;

    try {
      if (proofPhotoUri) {
        uploadedPhotoUrl = await uploadProofPhoto(proofPhotoUri, authIdFallback(id as string));
      }

      const finalWeight = parseFloat(actualWeight) || 0;
      const success = await completePickup(id as string, finalWeight, uploadedPhotoUrl, isContaminated);

      if (success) {
        Alert.alert('Success', 'Pickup completed successfully!', [
          { text: 'OK', onPress: () => router.push('/driver') }
        ]);
      } else {
        throw new Error('Database error');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to complete pickup. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleFailedUnresponsive = async () => {
    Alert.alert(
      'Mark as Failed',
      'Are you sure? This will apply a RM 5.00 ghosting penalty to the user if they are unresponsive.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', style: 'destructive', onPress: async () => {
          setSaving(true);
          try {
            const success = await updateStopStatus(id as string, 'failed');
            if (success) {
              Alert.alert('Failed', 'Pickup marked as failed.', [
                { text: 'OK', onPress: () => router.push('/driver') }
              ]);
            } else {
              Alert.alert('Error', 'Could not update status.');
            }
          } finally {
            setSaving(false);
          }
        }}
      ]
    );
  };

  // Helper func because id could be an array string if routing is weird
  const authIdFallback = (ident: string) => Array.isArray(ident) ? ident[0] : ident;

  if (loading || !stopData) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
        <Text style={{ marginTop: 12, color: '#424940' }}>Loading Stop Data...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
            <ArrowLeft size={24} color="#3e683e" />
          </TouchableOpacity>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Stop Details</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        <Animated.View entering={FadeInUp}>
          {/* Stop Header */}
          <View style={{ marginBottom: 24 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>{stopData.status}</Text>
            </View>
            <Text style={{ fontSize: 28, fontWeight: '900', color: '#1a1c19', lineHeight: 32 }}>{displayAddress}</Text>
            
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <TouchableOpacity onPress={handleMap} style={{ backgroundColor: '#f4f4ee', padding: 12, borderRadius: 12 }}>
                <Map size={20} color="#1a1c19" />
              </TouchableOpacity>
              <TouchableOpacity onPress={handleWaze} style={{ backgroundColor: '#f4f4ee', padding: 12, borderRadius: 12 }}>
                <Navigation size={20} color="#1a1c19" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Customer Info */}
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 24, padding: 20, marginBottom: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <View>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940', marginBottom: 4 }}>Customer</Text>
                <Text style={{ fontWeight: 'bold', fontSize: 18, color: '#1a1c19' }}>{stopData.user_name}</Text>
              </View>
              <TouchableOpacity onPress={handleCall} style={{ backgroundColor: '#a2d19f', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Phone size={16} color="#002106" />
                <Text style={{ color: '#002106', fontWeight: 'bold', fontSize: 14 }}>CALL</Text>
              </TouchableOpacity>
            </View>

            <View style={{ paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.3)' }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940', marginBottom: 8 }}>Instructions</Text>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <Info size={20} color="#3e683e" style={{ marginTop: 2 }} />
                <Text style={{ fontSize: 14, color: '#424940', fontStyle: 'italic', lineHeight: 22, flex: 1 }}>
                  {stopData.instructions || "No custom instructions provided."}
                </Text>
              </View>
            </View>
          </View>

          {/* Confirm Collection Items */}
          <View style={{ marginBottom: 24, gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Confirm Collection</Text>

            {stopData.items.length === 0 ? (
              <Text style={{ color: '#424940', fontStyle: 'italic' }}>No detailed items listed for this pickup.</Text>
            ) : (
              stopData.items.map((item) => {
                const isChecked = checkedItems[item.detail_id];
                return (
                  <TouchableOpacity 
                    key={item.detail_id}
                    onPress={() => handleToggleItem(item.detail_id)}
                    style={{ backgroundColor: 'white', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: isChecked ? '#a2d19f' : '#e2e3dd', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 }}>
                      <View style={{ width: 56, height: 56, backgroundColor: isChecked ? '#e8f5e9' : '#f4f4ee', borderRadius: 12, justifyContent: 'center', alignItems: 'center' }}>
                        <Text style={{ fontSize: 24 }}>📦</Text>
                      </View>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={{ fontWeight: 'bold', color: '#1a1c19' }}>{item.category_name}</Text>
                        <Text style={{ fontSize: 12, color: '#424940' }}>{item.weight_kg} kg - {item.description || 'Standard'}</Text>
                      </View>
                    </View>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: isChecked ? '#3e683e' : '#e2e3dd', justifyContent: 'center', alignItems: 'center' }}>
                      {isChecked && <Check size={16} color="white" />}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>

          {/* Actual Yield Editable */}
          <View style={{ backgroundColor: '#e8f5e9', borderRadius: 24, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#cdebc8', marginBottom: 24 }}>
            <Leaf size={32} color="#3e683e" style={{ marginBottom: 8 }} />
            <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#3e683e', marginBottom: 8 }}>Actual Yield (Verified Weight)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, borderBottomWidth: 1, borderBottomColor: '#a2d19f', paddingHorizontal: 16 }}>
              <TextInput 
                value={actualWeight}
                onChangeText={setActualWeight}
                keyboardType="decimal-pad"
                style={{ fontSize: 48, fontWeight: '900', color: '#1a1c19', textAlign: 'center', minWidth: 80 }}
              />
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#3e683e' }}>kg</Text>
            </View>
            <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970', marginTop: 12 }}>Tap number to edit</Text>
          </View>

          {/* Quality Control / Contamination */}
          <View style={{ marginBottom: 24, padding: 16, backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: isContaminated ? '#ef4444' : '#e2e3dd' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, paddingRight: 16 }}>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19', marginBottom: 4 }}>Contamination Flag</Text>
                <Text style={{ fontSize: 12, color: '#424940', lineHeight: 18 }}>Is the waste improperly segregated or highly contaminated? Marking this deducts 50% from the user's payout.</Text>
              </View>
              <TouchableOpacity 
                onPress={() => setIsContaminated(!isContaminated)}
                style={{ width: 56, height: 32, borderRadius: 16, backgroundColor: isContaminated ? '#ef4444' : '#e2e3dd', padding: 4 }}
              >
                <Animated.View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: 'white', transform: [{ translateX: isContaminated ? 24 : 0 }] }} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Photo Proof */}
          <View style={{ marginBottom: 24, gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Photo Proof</Text>
            {proofPhotoUri ? (
              <View style={{ backgroundColor: 'white', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e3dd' }}>
                <Image source={{ uri: proofPhotoUri }} style={{ width: '100%', height: 200 }} />
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={handleTakePhoto} style={{ flex: 1, padding: 16, alignItems: 'center', borderRightWidth: 1, borderRightColor: '#e2e3dd' }}>
                    <Text style={{ color: '#1a1c19', fontWeight: 'bold' }}>Retake</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handlePickImage} style={{ flex: 1, padding: 16, alignItems: 'center' }}>
                    <Text style={{ color: '#1a1c19', fontWeight: 'bold' }}>Replace</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <TouchableOpacity onPress={handleTakePhoto} style={{ flex: 1, borderWidth: 2, borderStyle: 'dashed', borderColor: '#c2c8be', borderRadius: 16, padding: 24, alignItems: 'center', gap: 12 }}>
                  <Camera size={32} color="#424940" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handlePickImage} style={{ flex: 1, borderWidth: 2, borderStyle: 'dashed', borderColor: '#c2c8be', borderRadius: 16, padding: 24, alignItems: 'center', gap: 12 }}>
                  <Upload size={32} color="#424940" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Upload</Text>
                </TouchableOpacity>
              </View>
            )}
            <Text style={{ fontSize: 12, color: '#727970', fontStyle: 'italic', textAlign: 'center' }}>Include all collected items in the frame.</Text>
          </View>

        </Animated.View>
      </ScrollView>

      {/* Bottom Action */}
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: 24, backgroundColor: 'rgba(249,250,244,0.95)' }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity 
            onPress={handleFailedUnresponsive}
            disabled={saving}
            style={{ flex: 1, backgroundColor: 'white', borderWidth: 2, borderColor: '#ef4444', paddingVertical: 16, borderRadius: 40, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: '#ef4444', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>User No-Show</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            onPress={handleCompletePickup}
            disabled={saving}
            style={{ flex: 2, backgroundColor: saving ? '#a2d19f' : '#8bc488', paddingVertical: 16, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 5 }}
          >
            {saving ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <CheckCircle2 size={20} color="white" />
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Confirm</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
