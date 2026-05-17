import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Menu, Star } from 'lucide-react-native';

interface TopBarProps {
  title?: string;
  showPoints?: boolean;
  onMenuClick?: () => void;
}

export function TopBar({ title = "2R", showPoints = true, onMenuClick }: TopBarProps) {
  return (
    <View className="w-full px-6 py-4 flex-row justify-between items-center" style={{ backgroundColor: 'rgba(249, 250, 244, 0.9)' }}>
      <View className="flex-row items-center gap-3">
        <TouchableOpacity 
          onPress={onMenuClick}
          className="p-2 rounded-full active:scale-95"
          style={{ backgroundColor: 'transparent' }} // Simplified hover state for mobile
        >
          <Menu size={24} color="#3e683e" />
        </TouchableOpacity>
        <Text className="text-2xl font-black tracking-tighter" style={{ color: '#3e683e' }}>
          {title}
        </Text>
      </View>
      
      {showPoints ? (
        <TouchableOpacity className="flex-row items-center gap-2 px-3 py-1.5 rounded-full active:scale-95" style={{ backgroundColor: 'rgba(62, 104, 62, 0.2)' }}>
          <Star size={16} color="#3e683e" fill="#3e683e" />
          <Text className="text-sm font-bold tracking-tight" style={{ color: '#3e683e' }}>1,250 pts</Text>
        </TouchableOpacity>
      ) : (
        <View className="w-10 h-10 rounded-full overflow-hidden border-2" style={{ borderColor: 'rgba(62, 104, 62, 0.3)', backgroundColor: '#f4f4ee' }}>
          <Image 
            source={{ uri: "https://i.pravatar.cc/150?u=user" }}
            className="w-full h-full"
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      )}
    </View>
  );
}
