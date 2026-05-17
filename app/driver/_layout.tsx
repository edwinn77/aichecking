import React, { useEffect } from 'react';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { View, TouchableOpacity, Text, Alert } from 'react-native';
import { Route, CheckCircle2, Headset, User } from 'lucide-react-native';
import * as Location from 'expo-location';
import { getCurrentDriver, updateDriverLocation } from '../../lib/services/driverService';

function DriverBottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  // Hide the navigation bar on specific detail screens (like stop verification)
  if (pathname.includes('/stop/')) return null;

  const navItems = [
    { name: 'index', path: '/driver', icon: Route, label: 'My Route' },
    { name: 'completed', path: '/driver/completed', icon: CheckCircle2, label: 'Completed' },
    { name: 'support', path: '/driver/support', icon: Headset, label: 'Support' },
    { name: 'profile', path: '/driver/profile', icon: User, label: 'Profile' },
  ];

  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(244, 244, 238, 0.95)', borderTopWidth: 1, borderTopColor: 'rgba(194, 200, 190, 0.2)', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingBottom: 24, paddingTop: 12, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
        {navItems.map((item) => {
          const isActive = pathname === item.path || (item.name === 'index' && pathname.startsWith('/driver/stop'));
          const Icon = item.icon;
          
          return (
            <TouchableOpacity 
              key={item.name}
              onPress={() => router.push(item.path as any)}
              style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, backgroundColor: isActive ? '#cdebc8' : 'transparent' }}
            >
              <Icon size={24} color={isActive ? '#08200b' : '#424940'} style={{ marginBottom: 4 }} />
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: isActive ? '#08200b' : '#424940' }}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function DriverLayout() {

  // Background Live Location Watcher
  useEffect(() => {
    let locationSubscription: Location.LocationSubscription | null = null;
    let isActive = true;

    async function initLocationTracker() {
      try {
        const driver = await getCurrentDriver();
        if (!driver || !isActive) return;

        // 1. Request foreground permissions
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          console.warn('Location permission denied');
          Alert.alert(
            'Location Access Needed',
            'Please grant location access in your device settings. This allows calculating optimum routes and live tracking.'
          );
          return;
        }

        // 2. Start the watcher
        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 10, // Only push updates if moved by at least 10 meters
          },
          async (location) => {
            if (isActive && driver.user_id) {
              await updateDriverLocation(
                driver.user_id,
                location.coords.latitude,
                location.coords.longitude
              );
            }
          }
        );
      } catch (err) {
        console.error('Error starting location watcher:', err);
      }
    }

    initLocationTracker();

    return () => {
      // 3. Clean up on unmount
      isActive = false;
      if (locationSubscription) {
        locationSubscription.remove();
      }
    };
  }, []);

  return (
    <View className="flex-1 bg-[#f9faf4]">
      <Tabs
        tabBar={() => <DriverBottomNav />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" options={{ title: 'Route' }} />
        <Tabs.Screen name="completed" options={{ title: 'Completed' }} />
        <Tabs.Screen name="support" options={{ title: 'Support' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="stop/[id]" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
