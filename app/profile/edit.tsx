import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Save, User, Mail, Lock, Phone, MapPin } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useAuth } from '../../providers/AuthProvider';
import { updateUserProfile } from '../../lib/services/userService';
import { supabase } from '../../lib/supabase';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, userProfile, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: userProfile?.name || '',
    email: userProfile?.email || user?.email || '',
    password: '',
    phone_number: userProfile?.phone_number || '',
    address: userProfile?.address || '',
  });

  const handleChange = (name: string, value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const result = await updateUserProfile(user.id, {
        name: formData.name,
        email: formData.email,
        phone_number: formData.phone_number || null,
        address: formData.address || null,
      });

      if (!result) {
        Alert.alert('Error', 'Failed to update profile. Please try again.');
        setSaving(false);
        return;
      }

      if (formData.password.length > 0) {
        const { error: pwError } = await supabase.auth.updateUser({
          password: formData.password,
        });
        if (pwError) {
          Alert.alert('Warning', 'Profile saved but password update failed: ' + pwError.message);
        }
      }

      await refreshProfile();
      router.back();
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
            <ArrowLeft size={24} color="#1a1c19" />
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19' }}>Edit Profile</Text>
        </View>

        <View style={{ gap: 24 }}>
          <View style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(194,200,190,0.2)', gap: 16 }}>
            
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Full Name</Text>
              <View style={{ position: 'relative', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
                  <User size={20} color="#c2c8be" />
                </View>
                <TextInput 
                  value={formData.name}
                  onChangeText={(val) => handleChange('name', val)}
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19' }}
                />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Email</Text>
              <View style={{ position: 'relative', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
                  <Mail size={20} color="#c2c8be" />
                </View>
                <TextInput 
                  value={formData.email}
                  onChangeText={(val) => handleChange('email', val)}
                  keyboardType="email-address"
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19' }}
                />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>New Password</Text>
              <View style={{ position: 'relative', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
                  <Lock size={20} color="#c2c8be" />
                </View>
                <TextInput 
                  value={formData.password}
                  onChangeText={(val) => handleChange('password', val)}
                  secureTextEntry
                  placeholder="Leave blank to keep current"
                  placeholderTextColor="#c2c8be"
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19' }}
                />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Phone Number</Text>
              <View style={{ position: 'relative', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
                  <Phone size={20} color="#c2c8be" />
                </View>
                <TextInput 
                  value={formData.phone_number}
                  onChangeText={(val) => handleChange('phone_number', val)}
                  keyboardType="phone-pad"
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19' }}
                />
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#434741', textTransform: 'uppercase', letterSpacing: 1, marginLeft: 4 }}>Address</Text>
              <View style={{ position: 'relative' }}>
                <View style={{ position: 'absolute', left: 16, top: 16, zIndex: 10 }}>
                  <MapPin size={20} color="#c2c8be" />
                </View>
                <TextInput 
                  value={formData.address}
                  onChangeText={(val) => handleChange('address', val)}
                  multiline
                  numberOfLines={3}
                  style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19', textAlignVertical: 'top', height: 100 }}
                />
              </View>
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
