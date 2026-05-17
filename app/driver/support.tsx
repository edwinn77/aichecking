import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Bell, RadioTower, MessageSquare, Trash2, Unlock, AlertTriangle, Truck, Leaf } from 'lucide-react-native';

export default function DriverSupportScreen() {
  const issues = [
    { title: 'Bin is full / overflowing', desc: 'Report capacity issue for this location', icon: Trash2 },
    { title: 'Cannot access location', desc: 'Gate code mismatch or physical barrier', icon: Unlock },
    { title: 'Wrong waste type', desc: 'Contamination detected in current bin', icon: AlertTriangle },
    { title: 'Vehicle issue', desc: 'Log mechanical or technical problems', icon: Truck },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#e8e9e3', overflow: 'hidden' }}>
            <Image source={{ uri: "https://i.pravatar.cc/150?u=driver" }} style={{ width: '100%', height: '100%' }} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#1a1c19' }}>2R Driver</Text>
        </View>
        <TouchableOpacity style={{ padding: 8, borderRadius: 24 }}>
          <Bell size={24} color="#3e683e" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Editorial Header */}
        <View style={{ marginBottom: 40 }}>
          <Text style={{ fontSize: 36, fontWeight: '900', color: '#1a1c19', marginBottom: 8, lineHeight: 40 }}>Driver Support</Text>
          <Text style={{ fontSize: 16, fontWeight: '500', color: '#424940' }}>How can we help you stay on route today?</Text>
        </View>

        {/* Primary Actions */}
        <View style={{ gap: 16, marginBottom: 40 }}>
          {/* SOS Dispatch */}
          <TouchableOpacity style={{ backgroundColor: '#ba1a1a', padding: 24, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 4, shadowOpacity: 0.1 }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Emergency Help</Text>
              <Text style={{ fontSize: 24, fontWeight: 'bold', color: 'white' }}>Call Dispatch (SOS)</Text>
            </View>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', padding: 12, borderRadius: 24 }}>
              <RadioTower size={32} color="white" />
            </View>
          </TouchableOpacity>
          
          {/* Live Chat */}
          <TouchableOpacity style={{ backgroundColor: '#3e683e', padding: 24, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 4, shadowOpacity: 0.1 }}>
            <View>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Available Now</Text>
              <Text style={{ fontSize: 24, fontWeight: 'bold', color: 'white' }}>Live Support Chat</Text>
            </View>
            <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', padding: 12, borderRadius: 24 }}>
              <MessageSquare size={32} color="white" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Quick FAQ Section */}
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Common Issues</Text>
            <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#3e683e' }}>VIEW ALL</Text>
          </View>
          
          <View style={{ gap: 16 }}>
            {issues.map((issue, i) => {
              const Icon = issue.icon;
              return (
                <TouchableOpacity key={i} style={{ backgroundColor: 'white', padding: 20, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}>
                  <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: '#3e683e', borderRadius: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: 'bold', color: '#1a1c19', fontSize: 16, marginBottom: 4 }}>{issue.title}</Text>
                    <Text style={{ fontSize: 12, color: '#424940' }}>{issue.desc}</Text>
                  </View>
                  <Icon size={24} color="#727970" />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Informational Card */}
        <View style={{ marginTop: 40, backgroundColor: '#f4f4ee', borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#e2e3dd', overflow: 'hidden' }}>
          <View style={{ width: '70%', zIndex: 10 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#3e683e', marginBottom: 8 }}>Did you know?</Text>
            <Text style={{ fontSize: 14, color: '#424940', lineHeight: 22 }}>
              Most access issues can be resolved by checking the 'Notes' section in your Route Details.
            </Text>
          </View>
          <Leaf size={128} color="#3e683e" style={{ position: 'absolute', right: -24, bottom: -24, opacity: 0.1, transform: [{ rotate: '12deg' }] }} />
        </View>

      </ScrollView>
    </View>
  );
}
