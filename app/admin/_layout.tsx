import React from 'react';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { View, TouchableOpacity, Text } from 'react-native';
import { LayoutDashboard, ClipboardList, Route as RouteIcon, Settings } from 'lucide-react-native';

function AdminBottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { name: 'index', path: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
    { name: 'requests', path: '/admin/requests', icon: ClipboardList, label: 'Requests' },
    { name: 'routes', path: '/admin/routes', icon: RouteIcon, label: 'Routes' },
    { name: 'settings', path: '/admin/settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(249, 250, 244, 0.95)', borderTopWidth: 1, borderTopColor: 'rgba(26, 28, 25, 0.05)', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingBottom: 24, paddingTop: 12, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
        {navItems.map((item) => {
          const isActive = pathname === item.path || (item.name === 'routes' && pathname.startsWith('/admin/route'));
          const Icon = item.icon;
          
          return (
            <TouchableOpacity 
              key={item.name}
              onPress={() => router.push(item.path as any)}
              style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 24, backgroundColor: isActive ? '#3e683e' : 'transparent', minWidth: isActive ? 64 : 48 }}
            >
              <Icon size={24} color={isActive ? 'white' : 'rgba(26,28,25,0.5)'} style={{ marginBottom: 4 }} />
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5, color: isActive ? 'white' : 'rgba(26,28,25,0.5)' }}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function AdminLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4', alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 1024, backgroundColor: '#f9faf4', position: 'relative' }}>
        <Tabs
          tabBar={() => <AdminBottomNav />}
          screenOptions={{ headerShown: false }}
        >
          <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
          <Tabs.Screen name="requests" options={{ title: 'Requests' }} />
          <Tabs.Screen name="routes" options={{ title: 'Routes' }} />
          <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
          <Tabs.Screen name="accounts" options={{ href: null }} />
        </Tabs>
      </View>
    </View>
  );
}
