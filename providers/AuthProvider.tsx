import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { UserAccount } from '../lib/supabase-types';

type AuthContextType = {
  session: Session | null;
  user: User | null;
  userRole: string | null;
  userProfile: UserAccount | null;
  isLoading: boolean;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  userRole: null,
  userProfile: null,
  isLoading: true,
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUserProfile = async (userId: string): Promise<UserAccount | null> => {
    try {
      const { data, error } = await supabase
        .from('user_account')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching user profile:', error.message);
        return null;
      }

      if (data) {
        return data as UserAccount;
      }

      const sessionData = await supabase.auth.getUser();
      const authUser = sessionData.data.user;
      const authEmail = authUser?.email || '';
      const defaultName = authUser?.user_metadata?.name || authEmail.split('@')[0];
      const defaultType = authUser?.user_metadata?.user_type || 'household';

      const { data: newProfile } = await supabase
        .from('user_account')
        .upsert({
          user_id: userId,
          name: defaultName,
          email: authEmail,
          user_type: defaultType,
        })
        .select()
        .single();

      return (newProfile as UserAccount) ?? null;
    } catch (err) {
      console.error('Unexpected error fetching profile:', err);
      return null;
    }
  };

  const handleSession = async (currentSession: Session | null, mounted: { current: boolean }) => {
    if (currentSession?.user) {
      const profile = await fetchUserProfile(currentSession.user.id);
      if (!mounted.current) return;
      setSession(currentSession);
      setUserProfile(profile);
      setUserRole(profile?.user_type ?? 'household');
    } else {
      setSession(null);
      setUserProfile(null);
      setUserRole(null);
    }
    setIsLoading(false);
  };

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    const profile = await fetchUserProfile(session.user.id);
    if (profile) {
      setUserProfile(profile);
      setUserRole(profile.user_type);
    }
  }, [session]);

  useEffect(() => {
    const mounted = { current: true };

    const initialize = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!mounted.current) return;
      await handleSession(currentSession, mounted);
    };

    initialize();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (!mounted.current) return;
        await handleSession(newSession, mounted);
      }
    );

    return () => {
      mounted.current = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{
      session,
      user: session?.user || null,
      userRole,
      userProfile,
      isLoading,
      refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
