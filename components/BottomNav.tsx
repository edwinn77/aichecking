import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Link, usePathname } from 'expo-router';
import { Truck, Store, PlusCircle, User } from 'lucide-react-native';

export function BottomNav() {
  const pathname = usePathname();
  const navItems = [
    { to: '/pickup', icon: Truck, label: 'Pickup' },
    { to: '/market', icon: Store, label: 'Market' },
    { to: '/sell', icon: PlusCircle, label: 'Sell' },
    { to: '/profile', icon: User, label: 'Profile' },
  ];

  return (
    <View 
      className="absolute bottom-0 left-0 w-full pb-6 pt-3 px-4 border-t rounded-t-[32px] overflow-hidden"
      style={{
        backgroundColor: 'rgba(249, 250, 244, 0.95)',
        borderColor: 'rgba(194, 200, 190, 0.2)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.04,
        shadowRadius: 30,
        elevation: 10,
      }}
    >
      <View className="flex-row justify-around items-center w-full">
        {navItems.map(({ to, icon: Icon, label }) => {
          const isActive = pathname === to || pathname?.startsWith(to) || (to === '/pickup' && pathname === '/');
          
          return (
            <Link href={to as any} key={to} asChild>
              <TouchableOpacity className="flex-col items-center justify-center p-2 active:scale-90">
                <View 
                  className={`items-center justify-center px-4 py-2 rounded-2xl`}
                  style={{ backgroundColor: isActive ? 'rgba(62, 104, 62, 0.3)' : 'transparent' }}
                >
                  <Icon 
                    size={24} 
                    color={isActive ? "#3e683e" : "#434741"} 
                    style={{ marginBottom: 4 }}
                  />
                  <Text 
                    className="text-[10px] font-bold uppercase tracking-widest"
                    style={{ color: isActive ? "#3e683e" : "#434741" }}
                  >
                    {label}
                  </Text>
                </View>
              </TouchableOpacity>
            </Link>
          );
        })}
      </View>
    </View>
  );
}
