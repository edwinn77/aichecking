import React from 'react';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { TopBar } from '../../components/TopBar';
import { BottomNav } from '../../components/BottomNav';

export default function TabLayout() {
  return (
    <View className="flex-1 bg-[#f9faf4]">
      <TopBar />
      <Tabs
        tabBar={() => <BottomNav />}
        screenOptions={{ 
          headerShown: false
        }}
      >
        <Tabs.Screen name="pickup" options={{ title: 'Pickup' }} />
        <Tabs.Screen name="market" options={{ title: 'Market' }} />
        <Tabs.Screen name="sell" options={{ title: 'Sell' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </View>
  );
}
