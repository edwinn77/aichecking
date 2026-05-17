import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Shield, Check, Plus, Lock, Users } from 'lucide-react-native';

export default function AdminRolesScreen() {
  const router = useRouter();

  const roles = [
    { 
      name: 'Super Admin', 
      users: 2, 
      color: '#7e22ce',
      bg: '#f3e8ff',
      permissions: ['Full System Access', 'Manage Roles', 'Delete Accounts', 'Financial Data']
    },
    { 
      name: 'Dispatcher', 
      users: 5, 
      color: '#1d4ed8',
      bg: '#dbeafe',
      permissions: ['Manage Routes', 'Assign Drivers', 'View User Data', 'Basic Reports']
    },
    { 
      name: 'Support Staff', 
      users: 8, 
      color: '#15803d',
      bg: '#dcfce3',
      permissions: ['View User Data', 'Reset Passwords', 'Handle Tickets']
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <TouchableOpacity onPress={() => router.push('/admin/settings')} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Roles & Permissions</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        <View style={{ backgroundColor: 'rgba(162,209,159,0.3)', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(62,104,62,0.1)', flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginBottom: 24 }}>
          <View style={{ padding: 12, backgroundColor: 'rgba(62,104,62,0.1)', borderRadius: 16 }}>
            <Lock size={24} color="#3e683e" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19', marginBottom: 4 }}>Access Control</Text>
            <Text style={{ fontSize: 12, color: '#424940', lineHeight: 18 }}>Define what different staff members can see and do within the admin dashboard. Changes apply immediately.</Text>
          </View>
        </View>

        <View style={{ gap: 16, marginBottom: 24 }}>
          {roles.map((role, idx) => (
            <View key={idx} style={{ backgroundColor: 'white', padding: 20, borderRadius: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>{role.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    <Users size={12} color="#424940" />
                    <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940' }}>{role.users} Assigned</Text>
                  </View>
                </View>
                <View style={{ backgroundColor: role.bg, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: role.color, textTransform: 'uppercase', letterSpacing: 1 }}>Active</Text>
                </View>
              </View>
              
              <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.2)', gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970', marginBottom: 4 }}>Permissions</Text>
                {role.permissions.map((perm, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(62,104,62,0.1)', justifyContent: 'center', alignItems: 'center' }}>
                      <Check size={12} color="#3e683e" />
                    </View>
                    <Text style={{ fontSize: 14, color: '#1a1c19' }}>{perm}</Text>
                  </View>
                ))}
              </View>
              
              <View style={{ marginTop: 20, flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#f4f4ee', paddingVertical: 10, borderRadius: 12, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Edit Role</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#f4f4ee', paddingVertical: 10, borderRadius: 12, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>View Users</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>

        <TouchableOpacity style={{ width: '100%', backgroundColor: 'white', borderWidth: 2, borderColor: 'rgba(194,200,190,0.3)', borderStyle: 'dashed', paddingVertical: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Plus size={20} color="#3e683e" />
          <Text style={{ color: '#3e683e', fontWeight: 'bold', fontSize: 14 }}>Create Custom Role</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
