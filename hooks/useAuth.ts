'use client';

import { useEffect, useState, useCallback } from 'react';
import { authService } from '@/lib/auth';
import { networkMessage } from '@/lib/network';
import { useLanguage } from '@/components/language-provider';
import { getSupabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';

export function useAuth() {
  const { language } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState(true);

  useEffect(() => {
    // Check if Supabase is configured
    const supabase = getSupabase();
    
    if (!supabase) {
      setIsConfigured(false);
      setLoading(false);
      return;
    }

    setIsConfigured(true);

    // Subscribe to auth changes
    try {
      const unsubscribe = authService.onAuthStateChange((currentUser) => {
        setUser(currentUser);
        setLoading(false);
      });

      return () => {
        if (unsubscribe) {
          unsubscribe();
        }
      };
    } catch (err) {
      console.warn('[v0] Failed to subscribe to auth changes:', err);
      setLoading(false);
    }
  }, []);

  const sendMagicLink = useCallback(
    async (email: string) => {
      try {
        setError(null);
        await authService.sendMagicLink(email);
        return { success: true };
      } catch (err) {
        const message = networkMessage(err, language);
        setError(message);
        return { success: false, error: message };
      }
    },
    [language]
  );

  
const logout = useCallback(async () => {
  try {
    setError(null);

    const result = await authService.logout();

    if (!result.success) {
      throw new Error('Не удалось завершить сеанс');
    }

    setUser(null);
    return { success: true };
  } catch (err) {
    const message =
      networkMessage(err, language);

    setError(message);
    return { success: false, error: message };
  }
}, [language]);
  return {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    isConfigured,
    sendMagicLink,
    logout,
  };
}
