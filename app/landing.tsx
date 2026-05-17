import React from 'react';
import { View, Text, TouchableOpacity, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { Recycle } from 'lucide-react-native';
import Svg, { Path, Rect } from 'react-native-svg';

export default function LandingScreen() {
  const router = useRouter();
  const bgColor = "#A9CFA9";

  return (
    <View className="flex-1 items-center justify-center relative" style={{ backgroundColor: bgColor }}>
      <Animated.View 
        entering={FadeIn.duration(800)}
        className="items-center w-full px-8 z-10 -mt-20"
      >
        <View className="mb-10 relative" style={{ width: 200, height: 240 }}>
          <Svg width={200} height={240} viewBox="0 0 200 240" fill="none">
            <Path d="M100 70 C 60 70, 50 20, 100 10 C 100 40, 80 60, 100 70 Z" fill="#111827"/>
            <Path d="M110 70 C 140 70, 140 30, 110 25 C 110 45, 125 60, 110 70 Z" fill="#111827"/>
            <Rect x="30" y="75" width="140" height="12" rx="6" fill="#111827"/>
            <Path d="M40 87 L160 87 L155 100 L45 100 Z" fill="#111827"/>
            <Path d="M45 100 L155 100 L140 220 L60 220 Z" fill="#111827"/>
            <Path d="M58 115 L142 115 L130 205 L70 205 Z" fill={bgColor}/>
          </Svg>
          <View className="absolute inset-0 items-center justify-center pt-[55px]">
            <Recycle size={64} color="#111827" strokeWidth={2.5} />
          </View>
        </View>

        <View className="items-center w-full">
          <Text className="text-[22px] tracking-wide text-center leading-loose">
            <Text style={{ color: '#5C805C', fontWeight: 'bold' }}>Reuse </Text>
            <Text style={{ color: '#2D372D', fontWeight: '800' }}>the past,{'\n'}</Text>
            <Text style={{ color: '#5C805C', fontWeight: 'bold' }}>Recycle </Text>
            <Text style={{ color: '#2D372D', fontWeight: '800' }}>the present,{'\n'}</Text>
            <Text style={{ color: '#2D372D', fontWeight: '800' }}>Save the future</Text>
          </Text>
        </View>
      </Animated.View>

      <Animated.View 
        entering={SlideInDown.duration(800).delay(300)}
        className="absolute bottom-12 w-full px-8"
      >
        <TouchableOpacity
          onPress={() => router.replace('/signup')}
          className="w-full bg-white py-4 rounded-2xl shadow-lg flex-row justify-center items-center"
        >
          <Text className="font-extrabold text-lg" style={{ color: '#2D372D' }}>
            Get Started
          </Text>
        </TouchableOpacity>
        
        <View className="flex-row justify-center mt-6">
          <Text className="font-medium" style={{ color: '#2D372D' }}>
            Already have an account? 
          </Text>
          <TouchableOpacity onPress={() => router.replace('/login')}>
            <Text className="font-bold underline ml-1" style={{ color: '#2D372D' }}>Log in</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}
