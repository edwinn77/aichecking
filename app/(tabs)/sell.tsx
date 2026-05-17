import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ImageBackground } from 'react-native';
import { useRouter } from 'expo-router';
import { Camera, Image as ImageIcon, Lightbulb, ChevronRight, Focus } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';

export default function SellScreen() {
  const router = useRouter();

  const openCamera = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) {
      alert("You've refused to allow this app to access your camera!");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      router.push({
        pathname: '/sell/verify',
        params: { imageUri: result.assets[0].uri }
      });
    }
  };

  const openGallery = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      alert("You've refused to allow this app to access your photos!");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled) {
      router.push({
        pathname: '/sell/verify',
        params: { imageUri: result.assets[0].uri }
      });
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
      <Animated.View entering={FadeInUp} style={{ alignItems: 'center', width: '100%' }}>
        
        {/* Step Indicator */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 32 }}>
          <View style={{ height: 6, width: 48, borderRadius: 3, backgroundColor: '#3e683e' }} />
          <View style={{ height: 6, width: 48, borderRadius: 3, backgroundColor: '#f4f4ee' }} />
          <Text style={{ marginLeft: 8, fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>
            Step 1 of 2
          </Text>
        </View>

        <View style={{ marginBottom: 40, alignItems: 'center' }}>
          <Text style={{ fontSize: 36, fontWeight: 'bold', color: '#1a1c19', marginBottom: 8 }}>Sell an Item</Text>
          <Text style={{ color: '#434741', textAlign: 'center' }}>
            Capture your item to list it on our sustainable marketplace.
          </Text>
        </View>

        {/* Camera Viewfinder */}
        <View style={{ width: '100%', position: 'relative', marginBottom: 80 }}>
          <View style={{ aspectRatio: 3/4, borderRadius: 40, overflow: 'hidden', backgroundColor: '#f4f4ee', position: 'relative' }}>
            <ImageBackground 
              source={{ uri: "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&q=80&w=800" }} 
              style={{ width: '100%', height: '100%', opacity: 0.9 }}
              resizeMode="cover"
            >
              <View style={{ flex: 1, justifyContent: 'space-between', padding: 32 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ width: 40, height: 40, borderTopWidth: 3, borderLeftWidth: 3, borderColor: 'rgba(255,255,255,0.8)', borderTopLeftRadius: 16 }} />
                  <View style={{ width: 40, height: 40, borderTopWidth: 3, borderRightWidth: 3, borderColor: 'rgba(255,255,255,0.8)', borderTopRightRadius: 16 }} />
                </View>

                <View style={{ alignSelf: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' }}>
                    <Focus size={16} color="white" />
                    <Text style={{ color: 'white', fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1 }}>Align Item</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ width: 40, height: 40, borderBottomWidth: 3, borderLeftWidth: 3, borderColor: 'rgba(255,255,255,0.8)', borderBottomLeftRadius: 16 }} />
                  <View style={{ width: 40, height: 40, borderBottomWidth: 3, borderRightWidth: 3, borderColor: 'rgba(255,255,255,0.8)', borderBottomRightRadius: 16 }} />
                </View>
              </View>
            </ImageBackground>
          </View>

          {/* Capture Button */}
          <TouchableOpacity 
            onPress={openCamera}
            activeOpacity={0.8}
            style={{
              position: 'absolute',
              bottom: -40,
              left: '50%',
              marginLeft: -40,
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: '#ffffff',
              padding: 4,
              shadowColor: '#000',
              shadowOpacity: 0.2,
              shadowOffset: { width: 0, height: 10 },
              shadowRadius: 20,
              elevation: 10
            }}
          >
            <View style={{ flex: 1, backgroundColor: '#3e683e', borderRadius: 40, justifyContent: 'center', alignItems: 'center' }}>
              <Camera size={32} color="white" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Alternative Action */}
        <TouchableOpacity 
          onPress={openGallery}
          activeOpacity={0.8}
          style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, backgroundColor: '#ffffff', borderRadius: 24, borderWidth: 1, borderColor: 'rgba(194, 200, 190, 0.2)' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(162, 209, 159, 0.2)', justifyContent: 'center', alignItems: 'center' }}>
              <ImageIcon size={24} color="#3e683e" />
            </View>
            <View>
              <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 16 }}>Import from Gallery</Text>
              <Text style={{ fontSize: 12, color: '#434741', fontWeight: '500' }}>Use a photo you've already taken</Text>
            </View>
          </View>
          <ChevronRight size={24} color="#434741" />
        </TouchableOpacity>

        {/* Tips Section */}
        <View style={{ width: '100%', marginTop: 32, padding: 24, paddingRight: 32, borderRadius: 32, backgroundColor: 'rgba(244, 244, 238, 0.5)', overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
            <Lightbulb size={24} color="#3e683e" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Photography Tip</Text>
              <Text style={{ fontSize: 14, color: '#434741', lineHeight: 22 }}>
                Natural lighting works best. Place your item on a plain background to help buyers see the details clearly.
              </Text>
            </View>
          </View>
        </View>

      </Animated.View>
    </ScrollView>
  );
}
