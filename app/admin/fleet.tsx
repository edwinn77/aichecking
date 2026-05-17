import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Zap, Map, ArrowLeft } from 'lucide-react-native';

export default function AdminFleetScreen() {
  const router = useRouter();

  const drivers = [
    { name: 'Marcus Chen', vehicle: 'Eco EV Van #24', status: 'On Route', location: 'Greenway Plastics Hub' },
    { name: 'Sarah J. Miller', vehicle: 'Heavy Truck XL', status: 'Available', location: 'Sector 4' },
    { name: "Liam O'Connell", vehicle: 'Heavy Collector', status: 'On Route', fullness: '92%' }
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Fleet Status</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Stats */}
        <View style={{ flexDirection: 'row', gap: 16, marginBottom: 24 }}>
          <View style={{ flex: 1, backgroundColor: 'white', padding: 20, borderRadius: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd' }}>
            <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Active Drivers</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 16 }}>
              <Text style={{ fontSize: 36, fontWeight: '900', color: '#3e683e' }}>12</Text>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e' }}>/ 18</Text>
            </View>
          </View>
          <View style={{ flex: 1, backgroundColor: '#cdebc8', padding: 20, borderRadius: 24, justifyContent: 'space-between' }}>
            <Zap size={24} color="#08200b" />
            <View>
              <Text style={{ fontSize: 24, fontWeight: '900', color: '#08200b' }}>85%</Text>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(8,32,11,0.8)', textTransform: 'uppercase', letterSpacing: 1 }}>EV Usage</Text>
            </View>
          </View>
        </View>

        {/* Drivers */}
        <View style={{ gap: 16 }}>
          {drivers.map((driver, i) => (
            <View key={i} style={{ backgroundColor: 'white', borderRadius: 32, padding: 24, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#f4f4ee', overflow: 'hidden' }}>
                    <Image source={{ uri: `https://i.pravatar.cc/150?u=${driver.name}` }} style={{ width: '100%', height: '100%' }} />
                  </View>
                  <View>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19' }}>{driver.name}</Text>
                    <Text style={{ fontSize: 12, color: '#424940', marginTop: 2 }}>{driver.vehicle}</Text>
                  </View>
                </View>
                <View style={{ backgroundColor: driver.status === 'On Route' ? 'rgba(62,104,62,0.1)' : '#cdebc8', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: driver.status === 'On Route' ? '#3e683e' : '#08200b', textTransform: 'uppercase', letterSpacing: 1 }}>{driver.status}</Text>
                </View>
              </View>

              {driver.fullness ? (
                <View style={{ marginBottom: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#1a1c19' }}>Capacity</Text>
                    <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e' }}>{driver.fullness}</Text>
                  </View>
                  <View style={{ height: 8, backgroundColor: '#f4f4ee', borderRadius: 4, overflow: 'hidden' }}>
                    <View style={{ height: '100%', backgroundColor: '#3e683e', width: driver.fullness as any, borderRadius: 4 }} />
                  </View>
                </View>
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1a1c19', marginBottom: 16 }}>{driver.location}</Text>
              )}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: '#e2e3dd', paddingVertical: 12, borderRadius: 12, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>Chat</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 2, backgroundColor: '#3e683e', paddingVertical: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Map size={16} color="white" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: 'white' }}>Live Track</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
