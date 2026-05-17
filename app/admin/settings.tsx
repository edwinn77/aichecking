import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Users, Shield, Database, LogOut, ChevronRight } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';

export default function AdminSettingsScreen() {
  const router = useRouter();

  const [adminProfile, setAdminProfile] = useState<{name: string, email: string} | null>(null);

  useEffect(() => {
    async function loadAdmin() {
      const { data: authUser } = await supabase.auth.getUser();
      if (authUser?.user) {
        const { data } = await supabase
          .from('user_account')
          .select('name, email')
          .eq('user_id', authUser.user.id)
          .single();
        if (data) {
          setAdminProfile({ name: data.name, email: data.email });
        }
      }
    }
    loadAdmin();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>2R</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Admin Settings</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Profile Details */}
        <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd', marginBottom: 32 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#cdebc8', overflow: 'hidden' }}>
              <Image source={{ uri: "https://i.pravatar.cc/150?u=admin" }} style={{ width: '100%', height: '100%' }} />
            </View>
            <View>
              {adminProfile ? (
                <>
                  <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>{adminProfile.name}</Text>
                  <Text style={{ fontSize: 14, color: '#424940' }}>{adminProfile.email}</Text>
                </>
              ) : (
                <ActivityIndicator color="#3e683e" size="small" style={{ alignSelf: 'flex-start' }} />
              )}
            </View>
          </View>
        </View>

        {/* Management Options */}
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940', marginLeft: 16, marginBottom: 8 }}>Management</Text>
          
          <TouchableOpacity 
            onPress={() => router.push('/admin/accounts')}
            style={{ width: '100%', backgroundColor: 'white', padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(62,104,62,0.1)', justifyContent: 'center', alignItems: 'center' }}>
                <Users size={20} color="#3e683e" />
              </View>
              <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 16 }}>Manage Accounts</Text>
            </View>
            <ChevronRight size={20} color="#727970" />
          </TouchableOpacity>

          {/* <TouchableOpacity 
            onPress={() => router.push('/admin/roles')}
            style={{ width: '100%', backgroundColor: 'white', padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(62,104,62,0.1)', justifyContent: 'center', alignItems: 'center' }}>
                <Shield size={20} color="#3e683e" />
              </View>
              <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 16 }}>Roles & Permissions</Text>
            </View>
            <ChevronRight size={20} color="#727970" />
          </TouchableOpacity> */}

          <TouchableOpacity 
            onPress={() => router.push('/admin/data')}
            style={{ width: '100%', backgroundColor: 'white', padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(62,104,62,0.1)', justifyContent: 'center', alignItems: 'center' }}>
                <Database size={20} color="#3e683e" />
              </View>
              <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 16 }}>System Data</Text>
            </View>
            <ChevronRight size={20} color="#727970" />
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 32 }}>
          <TouchableOpacity 
            onPress={handleLogout}
            style={{ width: '100%', backgroundColor: '#fef2f2', paddingVertical: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            <LogOut size={20} color="#dc2626" />
            <Text style={{ color: '#dc2626', fontWeight: 'bold', fontSize: 16 }}>Admin Logout</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}
