'use client';

import { useState, useEffect, useCallback } from 'react';
import { User, Session, AuthChangeEvent } from '@supabase/supabase-js';
import { createClient, createClientWithStorage, AuthUser, Profile } from '../utils/supabase';

export const useAuth = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUserProfile = useCallback(async (userId: string) => {
    try {
      const { data: profileData, error } = await getSupabaseClient()
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (!error && profileData) {
        setUser(prev => prev ? { ...prev, profile: profileData } : null);
      }
    } catch (error) {
      console.error('❌ Error loading profile:', error);
    }
  }, []);

  const setUserFromAuth = useCallback((authUser: User) => {
    const userData: AuthUser = {
      id: authUser.id,
      email: authUser.email!,
      email_confirmed_at: authUser.email_confirmed_at || null
    };
    setUser(userData);
    
    // Load profile data separately without blocking auth flow
    loadUserProfile(authUser.id);
  }, [loadUserProfile]);
  
  // Get the appropriate Supabase client based on remember me preference
  const getSupabaseClient = () => {
    const isSessionOnly = sessionStorage.getItem('supabase-session-only') === 'true';
    return isSessionOnly ? createClientWithStorage(true) : createClient();
  };

  // Debug user state changes
  useEffect(() => {
  }, [user]);

  // Force refresh session - useful when tokens exist but state is out of sync
  const refreshSession = async () => {
    try {
      setIsLoading(true);
      
      // First try to refresh the session
      const { data: { session }, error } = await getSupabaseClient().auth.refreshSession();
      
      if (error) {
        // If refresh fails, try to get the current session
        const { data: { session: currentSession }, error: getError } = await getSupabaseClient().auth.getSession();
        
        if (getError) {
          console.error('Error getting current session:', getError);
          setUser(null);
          setError('Session expired. Please sign in again.');
        } else if (currentSession?.user) {
          setUserFromAuth(currentSession.user);
        } else {
          setUser(null);
        }
      } else if (session?.user) {
        setUserFromAuth(session.user);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error('Error in refreshSession:', err);
      setUser(null);
      setError('Failed to refresh session');
    } finally {
      setIsLoading(false);
    }
  };

  // Load user session and profile
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        
        // Simply get the current session - Supabase handles storage automatically
        const { data: { session }, error } = await getSupabaseClient().auth.getSession();
        
        if (error) {
          console.error('❌ Error getting session:', error);
          setUser(null);
          setError('Failed to get session');
        } else if (session?.user) {
          setUserFromAuth(session.user);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('❌ Error in initializeAuth:', err);
        setError('Failed to initialize authentication');
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = getSupabaseClient().auth.onAuthStateChange(
      async (event: AuthChangeEvent, session: Session | null) => {
        
        // Handle different auth events
        if (event === 'SIGNED_IN' && session?.user) {
          try {
          setUserFromAuth(session.user);
          } catch (error) {
            console.error('❌ Error setting user in SIGNED_IN handler:', error);
          }
        } else if (event === 'TOKEN_REFRESHED' && session?.user) {
          try {
          setUserFromAuth(session.user);
          } catch (error) {
            console.error('❌ Error setting user in TOKEN_REFRESHED handler:', error);
          }
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setError(null);
        } else if (event === 'USER_UPDATED' && session?.user) {
          
          try {
          setUserFromAuth(session.user);
          } catch (error) {
            console.error('❌ Error setting user in USER_UPDATED handler:', error);
          }
        }
      }
    );

    // Listen for window focus to check session sync
    const handleWindowFocus = async () => {
      try {
        const { data: { session }, error } = await getSupabaseClient().auth.getSession();
        if (!error && session?.user) {
          setUserFromAuth(session.user);
        }
      } catch (error) {
        console.error('❌ Error checking session on window focus:', error);
      }
    };

    // Handle session cleanup for session-only logins
    const handleBeforeUnload = () => {
      const isSessionOnly = sessionStorage.getItem('supabase-session-only') === 'true';
      if (isSessionOnly) {
        // Clear session storage flags
        sessionStorage.removeItem('supabase-session-only');
        // Note: The actual session cleanup will happen automatically when sessionStorage is cleared
      }
    };

    // Handle page visibility changes - better alternative to beforeunload
    const handleVisibilityChange = () => {
      const isSessionOnly = sessionStorage.getItem('supabase-session-only') === 'true';
      const isRememberMe = localStorage.getItem('supabase-remember-me') === 'true';
      
      // Only apply visibility logic for session-only logins (not remember me)
      if (!isRememberMe && isSessionOnly) {
        if (document.visibilityState === 'hidden') {
            // Set a timestamp for when the page was hidden
          sessionStorage.setItem('supabase-page-hidden-at', Date.now().toString());
        } else if (document.visibilityState === 'visible') {
          const hiddenAt = sessionStorage.getItem('supabase-page-hidden-at');
          
          if (hiddenAt) {
            const hiddenTime = Date.now() - parseInt(hiddenAt);
            // If page was hidden for more than 30 minutes, consider it a new session
            if (hiddenTime > 30 * 60 * 1000) {
              sessionStorage.removeItem('supabase-session-only');
              sessionStorage.removeItem('supabase-page-hidden-at');
              getSupabaseClient().auth.signOut();
            } else {
              // Clear the hidden timestamp
              sessionStorage.removeItem('supabase-page-hidden-at');
            }
          }
        }
      }
    };

    // Handle storage events for cross-tab session management
    const handleStorageChange = (e: StorageEvent) => {
      // Handle session-only cleanup
      if (e.key === 'supabase-session-only' && e.oldValue === 'true' && e.newValue === null) {
        getSupabaseClient().auth.signOut();
      }
      
      // Handle remember me changes
      if (e.key === 'supabase-remember-me' && e.oldValue === 'true' && e.newValue === null) {
        const isSessionOnly = sessionStorage.getItem('supabase-session-only') === 'true';
        if (isSessionOnly) {
        }
      }
    };

    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('storage', handleStorageChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('storage', handleStorageChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [setUserFromAuth]); // setUserFromAuth is stable (defined outside useEffect)




  const signIn = async (email: string, password: string, rememberMe: boolean = false) => {
    try {
      setError(null);
      setIsLoading(true);

      // Set storage preference before making auth request
      if (rememberMe) {
        // Remove session-only flag and let default localStorage be used
        sessionStorage.removeItem('supabase-session-only');
        localStorage.setItem('supabase-remember-me', 'true');
      } else {
        // Set session-only flag to use sessionStorage
        sessionStorage.setItem('supabase-session-only', 'true');
        localStorage.removeItem('supabase-remember-me');
      }

      // Use the appropriate client based on the preference we just set
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        setError(error.message);
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch {
      const errorMessage = 'Giriş sırasında bir hata oluştu';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      setError(null);
      setIsLoading(true);

      const { data, error } = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`
        }
      });

      if (error) {
        setError(error.message);
        return { success: false, error: error.message };
      }

      // Create profile if user was created successfully
      if (data.user && !data.user.email_confirmed_at) {
        // User needs to confirm email
        return { 
          success: true, 
          data,
          message: 'Kayıt başarılı! Lütfen e-postanızı kontrol edin ve doğrulama linkine tıklayın.' 
        };
      }

      return { success: true, data };
    } catch {
      setError('Sign up failed. Please try again.');
      return { success: false, error: 'Sign up failed' };
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    try {
      setError(null);
      const { data, error } = await getSupabaseClient().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`
        }
      });

      if (error) {
        setError(error.message);
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch {
      setError('Google sign in failed. Please try again.');
      return { success: false, error: 'Google sign in failed' };
    }
  };

  const signOut = async () => {
    try {
      setError(null);
      
      // Set user to null immediately to update UI
      setUser(null);
      
      // Clean up remember me flags immediately
      localStorage.removeItem('supabase-remember-me');
      sessionStorage.removeItem('supabase-session-only');
      sessionStorage.removeItem('supabase-page-hidden-at');
      
      // Clear all Supabase auth tokens from localStorage
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('supabase.auth.token') || key.startsWith('sb-') || key.includes('supabase-auth'))) {
          keysToRemove.push(key);
        }
      }
      
      keysToRemove.forEach(key => {
        localStorage.removeItem(key);
      });
      
      // Also clear from sessionStorage
      const sessionKeysToRemove = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && (key.startsWith('supabase.auth.token') || key.startsWith('sb-') || key.includes('supabase-auth'))) {
          sessionKeysToRemove.push(key);
        }
      }
      
      sessionKeysToRemove.forEach(key => {
        sessionStorage.removeItem(key);
      });
      
      // Clear Supabase auth cookies
      const cookies = document.cookie.split(';');
      
      cookies.forEach(cookie => {
        const [name] = cookie.split('=');
        const cookieName = name.trim();
        
        // Check if it's a Supabase auth cookie
        if (cookieName.startsWith('sb-') && cookieName.includes('auth-token')) {
          // Clear the cookie by setting it to expire in the past
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=localhost;`;
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
        }
        
        // Also clear other potential Supabase cookies
        if (cookieName.includes('supabase') || cookieName.includes('sb-')) {
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=localhost;`;
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
          document.cookie = `${cookieName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
        }
      });
      

      // Try to sign out from Supabase with timeout (this should also clear tokens server-side)
      
      const signOutPromise = getSupabaseClient().auth.signOut();
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('SignOut timeout')), 5000);
      });
      
      try {
        const { error } = await Promise.race([signOutPromise, timeoutPromise]) as { error?: Error };
      
        if (error) {
          console.error('❌ Supabase signOut error:', error);
          // Don't return error since we already cleared user state and tokens
        } else {
        }
      } catch (error) {
        console.warn('⚠️ Supabase signOut timed out, but tokens already cleared:', error);
        // Continue anyway since we already cleared the tokens
      }
      
      return { success: true };
      
    } catch {
      setError('Sign out failed. Please try again.');
      return { success: false, error: 'Sign out failed' };
    }
  };

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return { success: false, error: 'Kullanıcı bulunamadı' };

    try {
      setError(null);
      const { data, error } = await getSupabaseClient()
        .from('profiles')
        .upsert({ id: user.id, ...updates })
        .select()
        .single();

      if (error) {
        setError(error.message);
        return { success: false, error: error.message };
      }

      // Update local user state
      setUser(prev => prev ? { ...prev, profile: data } : null);
      return { success: true, data };
    } catch {
      setError('Profile update failed. Please try again.');
      return { success: false, error: 'Profile update failed' };
    }
  };

  const resetPassword = async (email: string) => {
    try {
      setError(null);
      
      // Send password reset OTP email (no redirect needed)
      const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email);


      if (error) {
        console.error('❌ Reset password OTP error:', error);
        setError(error.message);
        return { success: false, error: error.message };
      }

      return { success: true, message: 'Şifre sıfırlama kodu e-postanıza gönderildi' };
    } catch {
      setError('Password reset failed. Please try again.');
      return { success: false, error: 'Password reset failed' };
    }
  };

  const verifyOtpAndResetPassword = async (email: string, token: string, newPassword: string) => {
    try {
      setError(null);
      
      // Step 1: Verify OTP
      const { error } = await getSupabaseClient().auth.verifyOtp({
        email,
        token,
        type: 'recovery'
      });


      if (error) {
        console.error('❌ OTP verification error:', error);
        setError(error.message);
        return { success: false, error: error.message };
      }

      
      // Step 2: Update password
      
      const { error: updateError } = await getSupabaseClient().auth.updateUser({
        password: newPassword
      });


      if (updateError) {
        console.error('❌ Password update error:', updateError);
        setError(updateError.message);
        return { success: false, error: updateError.message };
      }

      const successResult = { success: true, message: 'Şifreniz başarıyla güncellendi. Ana sayfaya yönlendiriliyorsunuz.' };
      return successResult;
    } catch {
      setError('Password reset verification failed. Please try again.');
      return { success: false, error: 'Password reset verification failed' };
    }
  };

  const signUpWithOtp = async (email: string, password: string, fullName: string) => {
    try {
      setError(null);
      setIsLoading(true);

      
      const { data, error } = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName
          }
        }
      });

      if (error) {
        setError(error.message);
        return { success: false, error: error.message };
      }


      return { 
        success: true, 
        data,
        message: 'Doğrulama kodu e-postanıza gönderildi. Lütfen kodu girin.' 
      };
    } catch {
      setError('Sign up failed. Please try again.');
      return { success: false, error: 'Sign up failed' };
    } finally {
      setIsLoading(false);
    }
  };

  const verifySignupOtp = async (email: string, token: string) => {
    try {
      setError(null);
      
      const { data, error } = await getSupabaseClient().auth.verifyOtp({
        email,
        token,
        type: 'signup'
      });

      if (error) {
        console.error('❌ Signup OTP verification error:', error);
        setError(error.message);
        return { success: false, error: error.message };
      }

      return { success: true, data, message: 'E-posta doğrulandı! Giriş yapabilirsiniz.' };
    } catch {
      setError('OTP verification failed. Please try again.');
      return { success: false, error: 'OTP verification failed' };
    }
  };

  const isAuthenticated = () => {
    return user !== null;
  };

  const isEmailConfirmed = () => {
    return user?.email_confirmed_at !== null && user?.email_confirmed_at !== undefined;
  };

  const isProfileComplete = () => {
    return user?.profile?.full_name !== null && user?.profile?.full_name !== undefined && user?.profile?.full_name?.trim() !== '';
  };

  return {
    user,
    isLoading,
    error,
    isAuthenticated: isAuthenticated(),
    isEmailConfirmed: isEmailConfirmed(),
    isProfileComplete: isProfileComplete(),
    signIn,
    signUp,
    signUpWithOtp,
    verifySignupOtp,
    signInWithGoogle,
    signOut,
    updateProfile,
    resetPassword,
    verifyOtpAndResetPassword,
    refreshSession,
    clearError: () => setError(null)
  };
}; 