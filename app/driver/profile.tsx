import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { User, Mail, Phone, Truck, LogOut, Edit2, Save, X, Camera, ShieldCheck, Package } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { getCurrentDriver, updateDriverProfile } from '../../lib/services/driverService';

export default function DriverProfileScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  const [userId, setUserId] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<string>('pending');
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    vehicle: '',
    license: '',
    vehicleCapacityKg: ''
  });

  useEffect(() => {
    async function loadData() {
      const driver = await getCurrentDriver();
      if (driver) {
        setUserId(driver.user_id);
        setProfile({
          name: driver.name || '',
          email: driver.email || '',
          phone: driver.phone_number || '',
          vehicle: driver.vehicle_details || '',
          license: driver.license_status || '',
          vehicleCapacityKg: driver.vehicle_capacity_kg != null ? String(driver.vehicle_capacity_kg) : ''
        });
        setApprovalStatus(driver.approval_status || 'pending');
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    const success = await updateDriverProfile(userId, {
      name: profile.name,
      phone_number: profile.phone,
      vehicle_details: profile.vehicle,
      license_status: profile.license,
      vehicle_capacity_kg: profile.vehicleCapacityKg ? parseFloat(profile.vehicleCapacityKg) : null
    });
    setSaving(false);
    
    if (success) {
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } else {
      Alert.alert('Error', 'Failed to update profile.');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#1a1c19' }}>My Profile</Text>
        {!isEditing && (
          <TouchableOpacity onPress={() => setIsEditing(true)} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
            <Edit2 size={20} color="#3e683e" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Avatar Section */}
        <View style={{ alignItems: 'center', marginBottom: 32 }}>
          <View style={{ position: 'relative' }}>
            <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: '#e8e9e3', borderWidth: 4, borderColor: 'white', overflow: 'hidden', elevation: 2 }}>
              <Image source={{ uri: "https://i.pravatar.cc/150?u=driver" }} style={{ width: '100%', height: '100%' }} />
            </View>
            {isEditing && (
              <TouchableOpacity style={{ position: 'absolute', bottom: 0, right: 0, width: 32, height: 32, backgroundColor: '#3e683e', borderRadius: 16, justifyContent: 'center', alignItems: 'center', elevation: 4 }}>
                <Camera size={16} color="white" />
              </TouchableOpacity>
            )}
          </View>
          <Text style={{ fontSize: 24, fontWeight: '900', color: '#1a1c19', marginTop: 16 }}>{profile.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1c19', textTransform: 'uppercase', letterSpacing: 1 }}>Driver Profile</Text>
            <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#c2c8be' }} />
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: approvalStatus === 'active' ? '#22c55e' : '#f59e0b', textTransform: 'uppercase', letterSpacing: 1 }}>
              {approvalStatus === 'active' ? 'Approved' : 'Pending Approval'}
            </Text>
          </View>
        </View>

        {/* Form / Details Section */}
        <View style={{ gap: 24 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 24, shadowOpacity: 0.05, elevation: 2, borderWidth: 1, borderColor: '#e2e3dd', gap: 16 }}>
            {/* Name Field */}
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <User size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>Full Name</Text>
              </View>
              {isEditing ? (
                <TextInput 
                  value={profile.name}
                  onChangeText={(val) => setProfile(prev => ({...prev, name: val}))}
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: 'rgba(194,200,190,0.3)' }}
                />
              ) : (
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#1a1c19', paddingHorizontal: 4 }}>{profile.name}</Text>
              )}
            </View>

            {/* Email Field - ALWAYS READ ONLY per requirements */}
            <View style={{ gap: 6, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(226,227,221,0.5)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Mail size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>Email Address</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#727970', paddingHorizontal: 4, fontStyle: isEditing ? 'italic' : 'normal' }}>
                {profile.email}
              </Text>
            </View>

            {/* Phone Field */}
            <View style={{ gap: 6, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(226,227,221,0.5)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Phone size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>Phone Number</Text>
              </View>
              {isEditing ? (
                <TextInput 
                  value={profile.phone}
                  onChangeText={(val) => setProfile(prev => ({...prev, phone: val}))}
                  keyboardType="phone-pad"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: 'rgba(194,200,190,0.3)' }}
                />
              ) : (
                <Text style={{ fontSize: 16, fontWeight: '600', color: '#1a1c19', paddingHorizontal: 4 }}>{profile.phone || 'Not provided'}</Text>
              )}
            </View>
          </View>

          {/* Work Info Section */}
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#e2e3dd', gap: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19', marginBottom: 8 }}>Work Information</Text>
            
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Truck size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>Assigned Vehicle</Text>
              </View>
              {isEditing ? (
                <TextInput 
                  value={profile.vehicle}
                  onChangeText={(val) => setProfile(prev => ({...prev, vehicle: val}))}
                  placeholder="e.g. Toyota Hilux (WXY 1234)"
                  style={{ backgroundColor: 'white', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#424940', paddingHorizontal: 4 }}>
                  {profile.vehicle || 'Not assigned'}
                </Text>
              )}
            </View>

            <View style={{ gap: 6, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.3)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>License Status</Text>
              </View>
              {isEditing ? (
                <TextInput 
                  value={profile.license}
                  onChangeText={(val) => setProfile(prev => ({...prev, license: val}))}
                  placeholder="e.g. GDL - Active"
                  style={{ backgroundColor: 'white', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#3e683e', paddingHorizontal: 4 }}>
                  {profile.license || 'No record'}
                </Text>
              )}
            </View>

            <View style={{ gap: 6, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.3)' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Package size={14} color="#727970" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>Vehicle Capacity (kg)</Text>
              </View>
              {isEditing ? (
                <TextInput 
                  value={profile.vehicleCapacityKg}
                  onChangeText={(val) => setProfile(prev => ({...prev, vehicleCapacityKg: val}))}
                  placeholder="e.g. 1000"
                  keyboardType="numeric"
                  style={{ backgroundColor: 'white', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#424940', paddingHorizontal: 4 }}>
                  {profile.vehicleCapacityKg ? `${profile.vehicleCapacityKg} kg` : 'Not set'}
                </Text>
              )}
            </View>
          </View>

          {/* Action Buttons */}
          {isEditing ? (
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
              <TouchableOpacity 
                onPress={() => setIsEditing(false)}
                disabled={saving}
                style={{ flex: 1, paddingVertical: 16, borderRadius: 40, backgroundColor: '#e8e9e3', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <X size={20} color="#424940" />
                <Text style={{ color: '#424940', fontWeight: 'bold', fontSize: 14 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={handleSave}
                disabled={saving}
                style={{ flex: 1, paddingVertical: 16, borderRadius: 40, backgroundColor: saving ? '#a2d19f' : '#3e683e', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4 }}
              >
                {saving ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Save size={20} color="white" />
                    <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>Save</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ marginTop: 16 }}>
              <TouchableOpacity 
                onPress={handleLogout}
                style={{ width: '100%', paddingVertical: 16, borderRadius: 40, backgroundColor: 'rgba(255,218,214,0.5)', borderWidth: 1, borderColor: 'rgba(186,26,26,0.2)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <LogOut size={20} color="#ba1a1a" />
                <Text style={{ color: '#ba1a1a', fontWeight: 'bold', fontSize: 14 }}>Log Out</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
