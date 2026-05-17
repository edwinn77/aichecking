import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform, Alert, KeyboardAvoidingView } from 'react-native';
import { useRouter } from 'expo-router';
import { Recycle, ArrowRight, Mail, Lock, User, Home, Building2, Truck } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';

type UserType = 'household' | 'business' | 'driver';

export default function SignupScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userType, setUserType] = useState<UserType>('household');
  const formData = React.useRef({ name: '', email: '', password: '', userType: 'household' });

  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    const currentName = formData.current.name.trim();
    const currentEmail = formData.current.email.trim();
    const currentPassword = formData.current.password.trim();
    const currentUserType = formData.current.userType;

    if (!currentEmail || !currentPassword || !currentName) {
      Alert.alert(
        'Missing Fields', 
        `Please fill all fields.\nName: "${currentName}"\nEmail: "${currentEmail}"\nPassword: "${currentPassword}"`
      );
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: currentEmail,
      password: currentPassword,
      options: {
        data: {
          name: currentName,
          email: currentEmail,
          user_type: currentUserType,
        },
      },
    });
    setLoading(false);

    if (error) {
      Alert.alert('Signup Failed', error.message);
    } else {
      Alert.alert('Success', 'Account created!');
      // Global AuthProvider handles routing natively!
    }
  };

  return (
    <View className="flex-1 bg-[#f9faf4]">
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 40}
      >
        <ScrollView 
          keyboardShouldPersistTaps="handled" 
          contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, paddingBottom: 40 }}
        >
          <View className="absolute top-12 left-6">
            <TouchableOpacity 
              className="flex-row items-center gap-2" 
              onPress={() => router.replace('/landing')}
            >
              <Recycle color="#3e683e" size={32} />
              <Text className="text-2xl font-extrabold tracking-tight text-[#3e683e]">2R</Text>
            </TouchableOpacity>
          </View>

          <Animated.View 
            entering={FadeInUp.duration(600).delay(100)}
            className="w-full max-w-md bg-white p-6 sm:p-8 rounded-[32px] border border-[#c2c8be]/20 shadow-sm mt-16"
            style={{
              shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3
            }}
          >
            <View className="mb-8 items-center">
              <Text className="text-3xl font-extrabold text-[#1a1c19] mb-2">Create Account</Text>
              <Text style={{ color: '#434741', textAlign: 'center' }}>Join the circular economy revolution.</Text>
            </View>

            <View className="gap-6">
              {/* User Type Selection */}
              <View className="flex-row justify-between mb-2 gap-2">
                <TouchableOpacity
                  onPress={() => {
                    setUserType('household');
                    formData.current.userType = 'household';
                  }}
                  className={`flex-1 flex-col items-center gap-2 p-3 rounded-xl border-2 ${userType === 'household' ? "border-[#3e683e] bg-[#a2d19f]" : "border-[#c2c8be]/30 bg-[#f4f4ee]"}`}
                >
                  <Home size={24} color={userType === 'household' ? "#042104" : "#434741"} />
                  <Text adjustsFontSizeToFit numberOfLines={1} className="text-xs font-bold" style={{ color: userType === 'household' ? "#042104" : "#434741" }}>Household</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={() => {
                    setUserType('business');
                    formData.current.userType = 'business';
                  }}
                  className={`flex-1 flex-col items-center gap-2 p-3 rounded-xl border-2 ${userType === 'business' ? "border-[#3e683e] bg-[#a2d19f]" : "border-[#c2c8be]/30 bg-[#f4f4ee]"}`}
                >
                  <Building2 size={24} color={userType === 'business' ? "#042104" : "#434741"} />
                  <Text adjustsFontSizeToFit numberOfLines={1} className="text-xs font-bold" style={{ color: userType === 'business' ? "#042104" : "#434741" }}>Business</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setUserType('driver');
                    formData.current.userType = 'driver';
                  }}
                  className={`flex-1 flex-col items-center gap-2 p-3 rounded-xl border-2 ${userType === 'driver' ? "border-[#3e683e] bg-[#a2d19f]" : "border-[#c2c8be]/30 bg-[#f4f4ee]"}`}
                >
                  <Truck size={24} color={userType === 'driver' ? "#042104" : "#434741"} />
                  <Text adjustsFontSizeToFit numberOfLines={1} className="text-xs font-bold" style={{ color: userType === 'driver' ? "#042104" : "#434741" }}>Driver</Text>
                </TouchableOpacity>
              </View>

              <View className="gap-4">
                <View>
                  <Text className="text-sm font-bold text-[#1a1c19] mb-1.5">Full Name</Text>
                  <View className="relative justify-center">
                    <View className="absolute left-4 z-10">
                      <User size={20} color="#73796e" />
                    </View>
                    <TextInput 
                      value={name}
                      onChangeText={(text) => {
                        setName(text);
                        formData.current.name = text;
                      }}
                      className="w-full pl-11 pr-4 h-12 bg-[#f4f4ee] rounded-xl text-[#1a1c19]"
                      placeholder="John Doe"
                      placeholderTextColor="#c2c8be"
                    />
                  </View>
                </View>

                <View>
                  <Text className="text-sm font-bold text-[#1a1c19] mb-1.5">Email Address</Text>
                  <View className="relative justify-center">
                    <View className="absolute left-4 z-10">
                      <Mail size={20} color="#73796e" />
                    </View>
                    <TextInput 
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        formData.current.email = text;
                      }}
                      className="w-full pl-11 pr-4 h-12 bg-[#f4f4ee] rounded-xl text-[#1a1c19]"
                      placeholder="you@example.com"
                      placeholderTextColor="#c2c8be"
                    />
                  </View>
                </View>

                <View>
                  <Text className="text-sm font-bold text-[#1a1c19] mb-1.5">Password</Text>
                  <View className="relative justify-center">
                    <View className="absolute left-4 z-10">
                      <Lock size={20} color="#73796e" />
                    </View>
                    <TextInput 
                      secureTextEntry
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        formData.current.password = text;
                      }}
                      className="w-full pl-11 pr-4 h-12 bg-[#f4f4ee] rounded-xl text-[#1a1c19]"
                      placeholder="••••••••"
                      placeholderTextColor="#c2c8be"
                    />
                  </View>
                </View>
              </View>

              <TouchableOpacity 
                onPress={handleSignup}
                className="w-full bg-[#3e683e] h-14 rounded-xl flex-row items-center justify-center gap-2 active:scale-95"
              >
                <Text className="text-white font-bold tracking-wider uppercase">
                  {loading ? 'Creating...' : 'Create Account'}
                </Text>
                <ArrowRight size={20} color="white" />
              </TouchableOpacity>
            </View>

            <View className="mt-8 items-center gap-4">
              <View className="flex-row items-center cursor-pointer">
                <Text style={{ color: '#434741' }} className="text-sm">
                  Already have an account?{' '}
                </Text>
                <TouchableOpacity onPress={() => router.replace('/login')}>
                  <Text className="text-[#3e683e] font-bold">Sign in</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
