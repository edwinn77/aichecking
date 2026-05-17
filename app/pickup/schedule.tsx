import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Modal, TextInput, Keyboard } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Home, Plus, ArrowRight, CheckCircle, Circle, Navigation } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAuth } from '../../providers/AuthProvider';
import { createPickupRequest } from '../../lib/services/pickupService';
import { uploadImage } from '../../lib/services/storageService';
import { getCurrentLocation, getAddressFromCoords, getCoordsFromAddress, searchLocationSuggestions } from '../../lib/services/locationService';
import { getServiceZones } from '../../lib/services/adminService';
import type { LocationSuggestion } from '../../lib/services/locationService';
import type { ServiceZone } from '../../lib/supabase-types';
import MapView from '../../components/MapView';

export default function SchedulePickupScreen() {
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const params = useLocalSearchParams<{
    category_id: string;
    category_name: string;
    weight: string;
    estimated_payout: string;
    image_url?: string;
  }>();

  const now = new Date();
  const initialDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const [selectedDateStr, setSelectedDateStr] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('Flexible (09:00 AM - 05:00 PM)');
  const [monthOffset, setMonthOffset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [zones, setZones] = useState<ServiceZone[]>([]);
  
  // Location States
  const [pickupAddress, setPickupAddress] = useState(userProfile?.address || 'No address set');
  const [pickupPostcode, setPickupPostcode] = useState<string | undefined>(undefined);
  const [locationCoords, setLocationCoords] = useState<{latitude?: number, longitude?: number}>({});
  const [fetchingLocation, setFetchingLocation] = useState(false);

  // Map Modal States
  const [isMapVisible, setIsMapVisible] = useState(false);
  const [mapRegion, setMapRegion] = useState({
    latitude: 5.3583, // Universiti Sains Malaysia area based on screenshot
    longitude: 100.3013,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [mapAddress, setMapAddress] = useState('Position the pin to select...');
  const [mapPostcode, setMapPostcode] = useState<string | undefined>(undefined);
  const [fetchingMapAddress, setFetchingMapAddress] = useState(false);
  
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    getServiceZones().then(data => setZones(data));
  }, []);

  useEffect(() => {
    if (isMapVisible && !locationCoords.latitude) {
      const loadCurrentLoc = async () => {
        const loc = await getCurrentLocation();
        if (loc) {
          const newRegion = {
            latitude: loc.latitude,
            longitude: loc.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          };
          setMapRegion(newRegion);
          mapRef.current?.animateToRegion(newRegion, 1000);
          setMapAddress(loc.address);
          setMapPostcode(loc.postcode);
        }
      };
      loadCurrentLoc();
    }
  }, [isMapVisible]);

  const mapRef = React.useRef<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  
  const debounceTimer = React.useRef<NodeJS.Timeout | null>(null);

  const skipNextGeocode = React.useRef(false);

  const handleSearchInputChange = (text: string) => {
    setSearchQuery(text);
    
    if (text.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    
    debounceTimer.current = setTimeout(async () => {
      setSearching(true);
      const results = await searchLocationSuggestions(text);
      setSuggestions(results);
      setShowSuggestions(true);
      setSearching(false);
    }, 600);
  };

  const selectSuggestion = (suggestion: LocationSuggestion) => {
    setSearchQuery(suggestion.name);
    setShowSuggestions(false);
    // Immediately update the address label so the bottom sheet reflects the selection
    setMapAddress(suggestion.name);
    skipNextGeocode.current = true;
    const newRegion = {
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
      latitudeDelta: mapRegion.latitudeDelta,
      longitudeDelta: mapRegion.longitudeDelta,
    };
    setMapRegion(newRegion);
    mapRef.current?.animateToRegion(newRegion, 1000);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    const coords = await getCoordsFromAddress(searchQuery);
    if (coords) {
      skipNextGeocode.current = true;
      const newRegion = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        latitudeDelta: mapRegion.latitudeDelta,
        longitudeDelta: mapRegion.longitudeDelta,
      };
      setMapRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 1000);
    } else {
      Alert.alert('Not Found', 'Could not find that location.');
    }
    setSearching(false);
  };

  const onRegionChangeComplete = async (region: any) => {
    // Only read the region, DO NOT force it back into MapView to avoid Android render loops
    setMapRegion(region);

    // If this region change was triggered by our search animation
    // we skip reverse geocoding to keep the nice search name
    if (skipNextGeocode.current) {
      skipNextGeocode.current = false;
      return;
    }

    // Map changed organically
    setSearchQuery('');

    setFetchingMapAddress(true);
    const { address, postcode } = await getAddressFromCoords(region.latitude, region.longitude);
    setMapAddress(address);
    setMapPostcode(postcode);
    setFetchingMapAddress(false);
  };

  const timeSlots = [
    'Flexible (09:00 AM - 05:00 PM)',
    '09:00 AM - 11:00 AM', 
    '11:00 AM - 01:00 PM', 
    '02:00 PM - 04:00 PM'
  ];
  const parsedWeight = parseFloat(params.weight || '0');

  const displayDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = displayDate.getFullYear();
  const month = displayDate.getMonth();
  const monthName = displayDate.toLocaleString('default', { month: 'long' });

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;

  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDayOfWeek; i++) calendarDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);

  // Compute Base Fee
  let baseFee = 0;
  if (!userProfile?.is_subscribed) {
    if (userProfile?.user_type === 'household' && parsedWeight < 15) {
      baseFee = 5.0;
    } else if (userProfile?.user_type === 'business' && parsedWeight < 50) {
      baseFee = 10.0;
    }
  }
  
  // Compute Time Slot Surcharge
  // If the user selects anything other than the Flexible option, charge RM5
  const isFlexibleSlot = selectedSlot.startsWith('Flexible');
  const slotSurcharge = isFlexibleSlot ? 0 : 5.0;
  const totalPickupFee = baseFee + slotSurcharge;

  const handleSubmit = async () => {
    if (!user) return;
    if (!selectedDateStr) {
      Alert.alert('Date Required', 'Please select a valid pickup date from the calendar.');
      return;
    }

    setSubmitting(true);
    try {
      let finalImageUrl = undefined;
      
      // Upload the image first if it exists
      if (params.image_url) {
        const uploadedUrl = await uploadImage(params.image_url, 'waste-images', user.id);
        if (uploadedUrl) {
          finalImageUrl = uploadedUrl;
        }
      }

      const result = await createPickupRequest({
        user_id: user.id,
        schedule_date: selectedDateStr,
        time_slot: selectedSlot,
        estimated_weight: parsedWeight,
        waste_image_url: finalImageUrl,
        pickup_fee_applied: totalPickupFee,
        latitude: locationCoords.latitude,
        longitude: locationCoords.longitude,
        address: pickupAddress,
        items: params.category_id
          ? [
              {
                category_id: params.category_id,
                weight_kg: parsedWeight,
                description: params.category_name || 'Waste pickup',
              },
            ]
          : [],
      });

      if (result) {
        Alert.alert('Success', 'Your pickup request has been submitted!', [
          { text: 'OK', onPress: () => router.push('/(tabs)/pickup') },
        ]);
      } else {
        Alert.alert('Error', 'Failed to submit pickup request. Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 120 }}>
      <Animated.View entering={FadeIn}>
        <View style={{ marginBottom: 48 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 }}>
            <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
              <ArrowLeft size={24} color="#3e683e" />
            </TouchableOpacity>
            <Text style={{ flex: 1, fontSize: 36, fontWeight: '900' }} adjustsFontSizeToFit numberOfLines={1}>
              <Text style={{ color: '#1a1c19' }}>Schedule </Text>
              <Text style={{ color: '#3e683e' }}>Pickup</Text>
            </Text>
          </View>
          <Text style={{ fontSize: 16, color: '#434741', lineHeight: 24 }}>
            Select your preferred recycling date and time. Our 2R agents will handle the rest with carbon-neutral transport.
          </Text>
        </View>

        <View style={{ gap: 32 }}>
          {/* Location */}
          <View style={{ backgroundColor: '#ffffff', padding: 32, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', elevation: 2, shadowColor: '#1a1c19', shadowOpacity: 0.05, shadowRadius: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 }}>
              <MapPin size={20} color="#3e683e" />
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Pickup Address</Text>
            </View>
            
            <View style={{ gap: 16 }}>
              <View style={{ padding: 16, backgroundColor: '#f4f4ee', borderRadius: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 16, borderWidth: 2, borderColor: 'rgba(62,104,62,0.1)' }}>
                <Home size={20} color="#3e683e" style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 14 }}>Selected Address</Text>
                  <Text style={{ fontSize: 12, color: '#434741', lineHeight: 18, marginTop: 4 }}>{pickupAddress}</Text>
                </View>
              </View>
              
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity
                  onPress={async () => {
                    setFetchingLocation(true);
                    const loc = await getCurrentLocation();
                    if (loc) {
                      setPickupAddress(loc.address);
                      setPickupPostcode(loc.postcode);
                      setLocationCoords({ latitude: loc.latitude, longitude: loc.longitude });
                    } else {
                      Alert.alert("Permission Denied", "Could not fetch current location.");
                    }
                    setFetchingLocation(false);
                  }}
                  disabled={fetchingLocation}
                  style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: '#e2e5de', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  {fetchingLocation ? (
                    <ActivityIndicator size="small" color="#3e683e" />
                  ) : (
                    <>
                      <Navigation size={16} color="#1a1c19" />
                      <Text style={{ color: '#1a1c19', fontWeight: 'bold', fontSize: 12 }}>Current Location</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setIsMapVisible(true)}
                  style={{ flex: 1, padding: 12, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: '#c2c8be', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <Plus size={16} color="#434741" />
                  <Text style={{ color: '#434741', fontWeight: 'bold', fontSize: 12 }}>Map Select</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Calendar */}
          <View style={{ backgroundColor: '#ffffff', padding: 32, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.1)', elevation: 2, shadowColor: '#1a1c19', shadowOpacity: 0.05, shadowRadius: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
              <TouchableOpacity onPress={() => setMonthOffset(Math.max(0, monthOffset - 1))} disabled={monthOffset === 0} style={{ padding: 8 }}>
                <ChevronLeft color={monthOffset === 0 ? '#c2c8be' : '#1a1c19'} />
              </TouchableOpacity>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>{monthName} {year}</Text>
              <TouchableOpacity onPress={() => setMonthOffset(monthOffset + 1)} disabled={monthOffset >= 2} style={{ padding: 8 }}>
                <ChevronRight color={monthOffset >= 2 ? '#c2c8be' : '#1a1c19'} />
              </TouchableOpacity>
            </View>
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => (
                <Text key={d} style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(67, 71, 65, 0.4)', textTransform: 'uppercase', letterSpacing: 1, width: 32, textAlign: 'center' }}>{d}</Text>
              ))}
            </View>
            
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarDays.map((d, i) => {
                if (d === null) {
                  return <View key={`empty-${i}`} style={{ width: `${100 / 7}%`, aspectRatio: 1 }} />;
                }
                
                const cellDateObj = new Date(year, month, d);
                // Strip time for exact day comparison
                const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                const diffTime = cellDateObj.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                
                const isPast = diffDays < 0;
                const isTooFar = diffDays > 30;
                
                // Zone Availability Logic
                let isZoneAvailable = false;
                if (zones.length === 0) {
                  isZoneAvailable = true; // Fallback if no zones defined
                } else if (pickupAddress && pickupAddress !== 'No address set') {
                  const matchedZone = zones.find(z => {
                    const postcodes = z.postcodes.split(',').map(p => p.trim());
                    if (pickupPostcode && postcodes.includes(pickupPostcode)) return true;
                    return postcodes.some(p => p && pickupAddress.includes(p));
                  });
                  
                  if (matchedZone && matchedZone.operating_days) {
                    const cellDayName = cellDateObj.toLocaleString('en-US', { weekday: 'long' });
                    const allowedDays = matchedZone.operating_days.split(',').map(d => d.trim().toLowerCase());
                    if (allowedDays.includes(cellDayName.toLowerCase())) {
                      isZoneAvailable = true;
                    }
                  }
                }

                const isSelectable = !isPast && !isTooFar && isZoneAvailable;
                
                const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const isSelected = cellDateStr === selectedDateStr;

                return (
                  <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                    <TouchableOpacity
                      onPress={() => isSelectable && setSelectedDateStr(cellDateStr)}
                      activeOpacity={isSelectable ? 0.2 : 1}
                      style={{ 
                        width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center',
                        backgroundColor: isSelected ? '#3e683e' : 'transparent',
                        opacity: isSelectable ? 1 : 0.3,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: isSelected ? 'bold' : '500', color: isSelected ? 'white' : '#1a1c19' }}>
                        {d}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Time Slots */}
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 32, padding: 32 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19', marginBottom: 8 }}>Available Time Slots</Text>
            <Text style={{ fontSize: 12, color: '#434741', marginBottom: 24 }}>
              Choose a specific time block for a small fee, or stay flexible for free.
            </Text>
            
            <View style={{ gap: 16 }}>
              {timeSlots.map((slot) => {
                const isFlex = slot.startsWith('Flexible');
                return (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => setSelectedSlot(slot)}
                    style={{
                      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                      paddingHorizontal: 20, paddingVertical: 16,
                      backgroundColor: selectedSlot === slot ? '#ffffff' : 'rgba(255,255,255,0.5)',
                      borderRadius: 16,
                      borderLeftWidth: 4,
                      borderLeftColor: selectedSlot === slot ? '#3e683e' : 'transparent',
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: selectedSlot === slot ? 'bold' : '500', color: selectedSlot === slot ? '#1a1c19' : '#434741', fontSize: 14 }}>
                        {slot}
                      </Text>
                      {!isFlex && (
                        <Text style={{ fontSize: 10, color: '#e53e3e', fontWeight: 'bold', marginTop: 4 }}>+RM 5.00 Surcharge</Text>
                      )}
                    </View>
                    {selectedSlot === slot ? (
                      <CheckCircle size={24} color="#3e683e" fill="rgba(62,104,62,0.1)" />
                    ) : (
                      <Circle size={24} color="#c2c8be" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>



          {/* Summary */}
          <View style={{ backgroundColor: 'rgba(162, 209, 159, 0.1)', padding: 32, borderRadius: 32 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19', marginBottom: 16 }}>Pickup Summary</Text>
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: '#434741' }}>Recyclables</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>{params.category_name || 'N/A'}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: '#434741' }}>Est. Weight</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19' }}>~{parsedWeight} kg</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: '#434741' }}>Est. Payout</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e' }}>RM{params.estimated_payout || '0.00'}</Text>
              </View>
              <View style={{ width: '100%', height: 1, backgroundColor: 'rgba(194,200,190,0.3)', marginVertical: 4 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: '#434741' }}>Logistics Fee</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: baseFee > 0 ? '#e53e3e' : '#3e683e' }}>
                  {baseFee > 0 ? `-RM${baseFee.toFixed(2)}` : 'Waived'}
                </Text>
              </View>
              {!isFlexibleSlot && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, color: '#434741' }}>Time Block Surcharge</Text>
                  <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#e53e3e' }}>-RM5.00</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        <View style={{ marginTop: 48, alignItems: 'center' }}>
          {userProfile?.account_status === 'LOCKED' && (
            <View style={{ backgroundColor: '#fee2e2', padding: 16, borderRadius: 16, marginBottom: 24, width: '100%', borderWidth: 1, borderColor: '#fca5a5' }}>
              <Text style={{ color: '#b91c1c', fontWeight: 'bold', fontSize: 14, textAlign: 'center', marginBottom: 8 }}>
                Account Locked
              </Text>
              <Text style={{ color: '#b91c1c', fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
                Your account is currently locked due to a negative wallet balance from unpaid logistics or penalty fees. Please top up your wallet to restore access.
              </Text>
              <TouchableOpacity onPress={() => router.push('/wallet')} style={{ marginTop: 16, backgroundColor: '#b91c1c', paddingVertical: 12, borderRadius: 12, alignItems: 'center' }}>
                 <Text style={{ color: 'white', fontWeight: 'bold' }}>Go to Wallet</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity 
            onPress={handleSubmit}
            disabled={submitting || userProfile?.account_status === 'LOCKED' || !selectedDateStr}
            style={{ width: '100%', backgroundColor: (submitting || userProfile?.account_status === 'LOCKED' || !selectedDateStr) ? '#73796e' : '#3e683e', paddingVertical: 20, borderRadius: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}
          >
            {submitting ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Submit Pickup Request</Text>
                <ArrowRight size={16} color="white" />
              </>
            )}
          </TouchableOpacity>
          <Text style={{ marginTop: 16, fontSize: 8, color: 'rgba(67, 71, 65, 0.4)', textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' }}>
            By submitting, you agree to our 2R Environmental Handling Protocols.
          </Text>
        </View>

      </Animated.View>

      {/* Interactive Map Modal */}
      <Modal visible={isMapVisible} animationType="slide">
        <View style={{ flex: 1, backgroundColor: '#f4f4ee' }}>
          <MapView 
            ref={mapRef}
            style={{ flex: 1 }}
            initialRegion={mapRegion}
            onRegionChangeComplete={onRegionChangeComplete}
            showsUserLocation={true}
            showsMyLocationButton={true}
          />
          
          {/* Fixed center pin marker */}
          <View style={{ position: 'absolute', top: '50%', left: '50%', marginTop: -32, marginLeft: -16, pointerEvents: 'none' }}>
            <MapPin size={32} color="#e53e3e" fill="#e53e3e" />
          </View>

          <View style={{ position: 'absolute', top: 60, left: 24, right: 24, zIndex: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
               <TouchableOpacity onPress={() => setIsMapVisible(false)} style={{ backgroundColor: '#ffffff', padding: 12, borderRadius: 24, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }}>
                 <ArrowLeft size={24} color="#1a1c19" />
               </TouchableOpacity>
               <View style={{ flex: 1, backgroundColor: '#ffffff', borderRadius: 24, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}>
                 <TextInput 
                   style={{ flex: 1, paddingVertical: 12, color: '#1a1c19', fontSize: 14 }}
                   placeholder="Search area..."
                   placeholderTextColor="#73796e"
                   value={searchQuery}
                   onChangeText={handleSearchInputChange}
                   onSubmitEditing={handleSearch}
                   returnKeyType="search"
                 />
                 {searching && <ActivityIndicator size="small" color="#3e683e" />}
               </View>
            </View>

            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <View style={{ marginTop: 8, backgroundColor: '#ffffff', borderRadius: 16, padding: 8, elevation: 15, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10 }}>
                {suggestions.map((item, idx) => (
                  <TouchableOpacity 
                    key={idx} 
                    onPress={() => selectSuggestion(item)}
                    style={{ padding: 12, borderBottomWidth: idx < suggestions.length - 1 ? 1 : 0, borderBottomColor: '#f4f4ee' }}
                  >
                    <Text style={{ fontSize: 14, color: '#1a1c19' }} numberOfLines={2}>{item.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {!isKeyboardVisible && (
            <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#ffffff', padding: 32, paddingTop: 24, borderTopLeftRadius: 32, borderTopRightRadius: 32, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, elevation: 20 }}>
              <View style={{ width: 40, height: 4, backgroundColor: '#e2e5de', borderRadius: 2, alignSelf: 'center', marginBottom: 24 }} />
            
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 }}>
              <View style={{ width: 48, height: 48, backgroundColor: 'rgba(62,104,62,0.1)', borderRadius: 24, justifyContent: 'center', alignItems: 'center' }}>
                <MapPin size={24} color="#3e683e" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Pinned Location</Text>
                {fetchingMapAddress ? (
                  <ActivityIndicator size="small" color="#3e683e" style={{ alignSelf: 'flex-start' }} />
                ) : (
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={2}>
                    {mapAddress}
                  </Text>
                )}
              </View>
            </View>

            <TouchableOpacity 
              style={{ width: '100%', backgroundColor: '#3e683e', paddingVertical: 20, borderRadius: 40, alignItems: 'center' }}
              onPress={() => {
                setPickupAddress(mapAddress);
                setPickupPostcode(mapPostcode);
                setLocationCoords({ latitude: mapRegion.latitude, longitude: mapRegion.longitude });
                setIsMapVisible(false);
              }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Confirm Location</Text>
            </TouchableOpacity>
          </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}
