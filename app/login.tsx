import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, ScrollView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Recycle, ArrowRight, Mail, Lock } from 'lucide-react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const formData = React.useRef({ email: '', password: '' });

  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const currentEmail = formData.current.email.trim();
    const currentPassword = formData.current.password.trim();

    if (!currentEmail || !currentPassword) {
      Alert.alert(
        'Missing Fields', 
        `Please enter your email and password.\nEmail: "${currentEmail}"\nPassword: "${currentPassword}"`
      );
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: currentEmail,
      password: currentPassword,
    });
    setLoading(false);

    if (error) {
      Alert.alert('Login Failed', error.message);
    } 
    // We intentionally DO NOT call router.replace('/pickup') here anymore!
    // The Global AuthProvider will instantly detect this login and cleanly throw 
    // the user to their correct dashboard (/driver, /admin, etc.) naturally!
  };

  return (
    <View className="flex-1 bg-[#f9faf4]">
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View className="p-6 pt-12">
            <TouchableOpacity 
              className="flex-row items-center gap-2" 
              onPress={() => router.replace('/landing')}
            >
              <Recycle color="#3e683e" size={32} />
              <Text className="text-2xl font-extrabold tracking-tight text-[#3e683e]">2R</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-1 items-center justify-center p-6 pb-12">
            <Animated.View 
              entering={FadeInUp.duration(600).delay(100)}
              className="w-full max-w-md bg-white p-8 rounded-[32px] border border-[#c2c8be]/20 shadow-sm"
              style={{
                shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3
              }}
            >
              <View className="mb-8 items-center">
                <Text className="text-3xl font-extrabold text-[#1a1c19] mb-2">Welcome Back</Text>
                <Text style={{ color: '#434741' }}>Sign in to continue your recycling journey.</Text>
              </View>

              <View className="gap-6">
                <View className="gap-4">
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
                    <View className="flex-row justify-between items-center mb-1.5">
                      <Text className="text-sm font-bold text-[#1a1c19]">Password</Text>
                      <TouchableOpacity>
                        <Text className="text-xs font-bold text-[#3e683e]">Forgot password?</Text>
                      </TouchableOpacity>
                    </View>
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
                  onPress={handleLogin}
                  className="w-full bg-[#3e683e] h-14 rounded-xl flex-row items-center justify-center gap-2 active:scale-95"
                >
                  <Text className="text-white font-bold tracking-wider uppercase">
                    {loading ? 'Signing In...' : 'Sign In'}
                  </Text>
                  <ArrowRight size={20} color="white" />
                </TouchableOpacity>
              </View>

              <View className="mt-8 items-center gap-4">
                <View className="flex-row items-center cursor-pointer">
                  <Text style={{ color: '#434741' }} className="text-sm">
                    Don't have an account?{' '}
                  </Text>
                  <TouchableOpacity onPress={() => router.replace('/signup')}>
                    <Text className="text-[#3e683e] font-bold">Sign up</Text>
                  </TouchableOpacity>
                </View>
                
                <View className="pt-4 border-t border-[#c2c8be]/20 w-full items-center">
                  <TouchableOpacity onPress={() => router.replace('/admin')}>
                    <Text className="text-sm font-bold text-[#3e683e] underline">
                      Admin Login (Demo)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

