import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, CheckCircle2, Scale, Leaf, Search, ChevronRight, Package, Cpu, Recycle, Box } from 'lucide-react-native';

export default function DriverCompletedScreen() {
  const router = useRouter();

  const completedStops = [
    { id: '12', address: '422 Oakwood Crescent, Maplewood', time: '14:22', weight: '142 kg', type: 'Mixed Paper', icon: Package },
    { id: '11', address: '89 Industrial Way, Tech Park', time: '13:45', weight: '310 kg', type: 'E-Waste', icon: Cpu },
    { id: '10', address: 'Green Valley Plaza, Suite 200', time: '12:10', weight: '85 kg', type: 'Glass & PET', icon: Recycle },
    { id: '09', address: '1542 Sunset Boulevard', time: '11:30', weight: '212 kg', type: 'Cardboard', icon: Box },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#a2d19f', overflow: 'hidden' }}>
            <Image source={{ uri: "https://i.pravatar.cc/150?u=driver" }} style={{ width: '100%', height: '100%' }} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>2R Driver</Text>
        </View>
        <TouchableOpacity style={{ padding: 8, borderRadius: 24 }}>
          <Bell size={24} color="#3e683e" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120 }}>
        {/* Impact Summary Section */}
        <View style={{ marginBottom: 32 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1a1c19', marginBottom: 16 }}>Today's Impact Summary</Text>
          
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {/* Main Progress */}
            <View style={{ width: '100%', backgroundColor: '#3e683e', borderRadius: 24, padding: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', overflow: 'hidden', elevation: 2 }}>
              <View>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: 'rgba(255,255,255,0.8)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Route Progress</Text>
                <Text style={{ fontSize: 40, fontWeight: '900', color: 'white' }}>12/15</Text>
                <Text style={{ fontSize: 14, fontWeight: '500', color: 'white' }}>Stops Completed</Text>
              </View>
              <CheckCircle2 size={64} color="rgba(255,255,255,0.4)" style={{ marginRight: -8, marginBottom: -8 }} />
            </View>

            {/* Minor Stats */}
            <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 24, padding: 20, borderBottomWidth: 4, borderBottomColor: '#3e683e', elevation: 1, justifyContent: 'space-between', height: 128 }}>
              <Scale size={24} color="#3e683e" />
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: '#1a1c19' }}>1.2</Text>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: '#424940' }}>tons</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }}>Collected</Text>
              </View>
            </View>

            <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 24, padding: 20, borderBottomWidth: 4, borderBottomColor: '#4b654a', elevation: 1, justifyContent: 'space-between', height: 128 }}>
              <Leaf size={24} color="#4b654a" />
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: '#1a1c19' }}>45</Text>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: '#424940' }}>kg</Text>
                </View>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }}>CO2 Saved</Text>
              </View>
            </View>
          </View>
        </View>

        {/* List Section */}
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Completed Stops</Text>
            <View style={{ backgroundColor: '#e8e9e3', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#424940' }}>12 TOTAL</Text>
            </View>
          </View>

          {/* Search */}
          <View style={{ position: 'relative', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
              <Search size={20} color="#727970" />
            </View>
            <TextInput 
              placeholder="Search address or stop ID..."
              style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19', borderBottomWidth: 2, borderBottomColor: 'rgba(194, 200, 190, 0.2)' }}
            />
          </View>

          {/* List */}
          <View style={{ gap: 16 }}>
            {completedStops.map((stop) => {
              const Icon = stop.icon;
              return (
                <TouchableOpacity key={stop.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}>
                  <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: '#3e683e', borderRadius: 2 }} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 2 }}>Stop #{stop.id}</Text>
                        <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1a1c19' }}>{stop.address}</Text>
                      </View>
                      <View style={{ backgroundColor: '#eeeee9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#424940' }}>{stop.time}</Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 16 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Scale size={14} color="#424940" />
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }}>{stop.weight}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Icon size={14} color="#424940" />
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940' }}>{stop.type}</Text>
                      </View>
                    </View>
                  </View>
                  <ChevronRight size={20} color="#727970" />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
