import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, Package } from 'lucide-react-native';

export default function AdminDashboardScreen() {
  const router = useRouter();

  const drivers = [
    { name: 'Marcus Chen', route: 'Sector 7G • Zone A', status: 'IN TRANSIT', color: '#3e683e' },
    { name: 'Sarah Jenkins', route: 'Downtown • Zone C', status: 'AT HUB', color: '#c2c8be' },
    { name: 'Amara Okafor', route: 'Highline Park • Zone B', status: 'IN TRANSIT', color: '#3e683e' }
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>2R</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Admin</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <TouchableOpacity style={{ padding: 8 }}>
            <Bell size={24} color="#424940" />
          </TouchableOpacity>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#a2d19f', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#002106' }}>AD</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* System Health Section */}
        <View style={{ marginBottom: 32, marginTop: 16 }}>
          <View style={{ backgroundColor: '#f4f4ee', borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940', marginBottom: 4 }}>System Health</Text>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#3e683e' }}>Operational</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(162, 209, 159, 0.3)', borderRadius: 16 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#3e683e' }} />
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5, color: '#3e683e' }}>99.8% Uptime</Text>
            </View>
          </View>
        </View>

        {/* Quick Stats */}
        <View style={{ flexDirection: 'row', gap: 16, marginBottom: 24 }}>
          {/* Large Card */}
          <View style={{ flex: 1.4, backgroundColor: 'white', borderRadius: 24, padding: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
              <Package size={24} color="#3e683e" />
              <View style={{ backgroundColor: 'rgba(162, 209, 159, 0.4)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e' }}>+12%</Text>
              </View>
            </View>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940', marginBottom: 4 }}>Active Pickups</Text>
              <Text style={{ fontSize: 36, fontWeight: '900', color: '#1a1c19' }}>142</Text>
            </View>
          </View>

          {/* Smaller Stack */}
          <View style={{ flex: 1, gap: 16 }}>
            <View style={{ flex: 1, backgroundColor: '#e2e3dd', borderRadius: 24, padding: 16, justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#424940' }}>On-road</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19' }}>24</Text>
                <Text style={{ fontSize: 10, color: '#424940' }}>fleet</Text>
              </View>
            </View>
            <View style={{ flex: 1, backgroundColor: '#3e683e', borderRadius: 24, padding: 16, justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: 'rgba(255,255,255,0.8)' }}>Yield (kg)</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                <Text style={{ fontSize: 24, fontWeight: 'bold', color: 'white' }}>840</Text>
                <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>kg</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Driver Activity List */}
        <View style={{ gap: 16, marginBottom: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>On-road Drivers</Text>
            <TouchableOpacity onPress={() => router.push('/admin/fleet' as any)}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>View All</Text>
            </TouchableOpacity>
          </View>
          
          <View style={{ gap: 12 }}>
            {drivers.map((driver, i) => (
              <View key={i} style={{ backgroundColor: '#f4f4ee', padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#e2e3dd', overflow: 'hidden' }}>
                    <Image source={{ uri: `https://i.pravatar.cc/150?u=${driver.name}` }} style={{ width: '100%', height: '100%' }} />
                  </View>
                  <View>
                    <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>{driver.name}</Text>
                    <Text style={{ fontSize: 10, fontWeight: '500', color: '#424940', marginTop: 2 }}>Route: {driver.route}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: driver.status === 'IN TRANSIT' ? '#3e683e' : '#727970', textTransform: 'uppercase', letterSpacing: 1 }}>{driver.status}</Text>
                  <View style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: driver.color, marginTop: 4 }} />
                </View>
              </View>
            ))}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}
