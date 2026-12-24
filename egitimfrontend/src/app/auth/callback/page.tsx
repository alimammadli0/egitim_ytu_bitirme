'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../../hooks/useTheme';
import { createClient } from '../../utils/supabase';
import { User, Session } from '@supabase/supabase-js';

function LoadingComponent() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-600 dark:text-gray-300">İşlem yapılıyor...</p>
      </div>
    </div>
  );
}

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isDarkTheme } = useTheme();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('İşlem yapılıyor...');

  useEffect(() => {
    const ensureProfileExists = async (userId: string, user: User): Promise<boolean> => {
      try {
        const supabase = createClient();
        
        // Check if profile exists
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (profileError && profileError.code === 'PGRST116') {
          // Profile doesn't exist, create a basic one
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: userId,
              full_name: user.user_metadata?.full_name || 
                        user.user_metadata?.name || 
                        user.email?.split('@')[0] || 'User',
              avatar_url: user.user_metadata?.avatar_url || null,
              created_at: new Date().toISOString(),
              message_count: 5
            });

          if (insertError) {
            console.error('Error creating profile:', insertError);
            return false;
          } else {
            return false; // New profile, needs completion
          }
        } else if (profileError) {
          console.error('Error checking profile:', profileError);
          return false;
        } else {
          // Check if profile is complete (has necessary fields)
          const isComplete = profile.full_name && profile.full_name !== 'User';
          return isComplete;
        }
      } catch (err) {
        console.error('Error in ensureProfileExists:', err);
        return false;
      }
    };

    const handleAuthCallback = async () => {
      try {
        const supabase = createClient();
        
        // Get the code, next, and type parameters from the URL
        const code = searchParams.get('code');
        const next = searchParams.get('next');
        const type = searchParams.get('type');
        
        if (code) {
          // Handle different types of auth callbacks
          if (type === 'recovery') {
          } else {
          }
          
          // For password recovery, just redirect directly since auth should be handled automatically
          if (type === 'recovery') {
            setStatus('success');
            setMessage('Şifre sıfırlama için yetkilendirildiniz. Yönlendiriliyorsunuz...');
            
            // Direct redirect for password recovery
            setTimeout(() => {
              router.push(next || '/auth/reset-password');
            }, 1000);
            return;
          }
          
          // For email confirmation, try to get session with timeout
          
          let data: { session: Session | null } | null = null;
          let error: Error | null = null;
          
          try {
            // Add timeout to getSession call
            const sessionPromise = supabase.auth.getSession();
            const timeoutPromise = new Promise((_, reject) => {
              setTimeout(() => reject(new Error('Session timeout')), 5000);
            });
            
            const result = await Promise.race([sessionPromise, timeoutPromise]) as { data: { session: Session | null }, error: Error | null };
            data = result.data;
            error = result.error;
            
          } catch (sessionError) {
            console.error('❌ Session retrieval failed or timed out:', sessionError);
            // Continue anyway, the session might be established
            data = { session: null };
            error = null;
          }
          
          if (error) {
            console.error('Error exchanging code for session:', error);
            setStatus('error');
            if (type === 'recovery') {
              setMessage('Şifre sıfırlama kodu geçersiz veya süresi dolmuş.');
            } else {
              setMessage('E-posta doğrulama sırasında bir hata oluştu.');
            }
            
            setTimeout(() => {
              router.push('/signin');
            }, 3000);
            return;
          }
          
          if (data.session && data.session.user) {
            if (type === 'recovery') {
              // Password recovery successful - redirect to reset password page
              setStatus('success');
              setMessage('Şifre sıfırlama için yetkilendirildiniz. Yönlendiriliyorsunuz...');
              
              // Redirect to reset password page
              setTimeout(() => {
                router.push(next || '/auth/reset-password');
              }, 1500);
            } else {
              // Email confirmation successful - user is now fully authenticated
              setStatus('success');
              setMessage('E-posta doğrulandı! Otomatik olarak giriş yapılıyor...');
              
              // Ensure profile exists
              const profileExists = await ensureProfileExists(data.session.user.id, data.session.user);
              
              // Check if this is a new user who needs to complete their profile
              const isNewUser = !profileExists;
              
              if (isNewUser) {
                // Redirect to profile setup for new users
                setTimeout(() => {
                  router.push('/profile/setup');
                }, 1500);
              } else {
                // Redirect to home page for existing users
                setTimeout(() => {
                  router.push('/');
                }, 1500);
              }
            }
          } else {
            setStatus('error');
            if (type === 'recovery') {
              setMessage('Şifre sıfırlama yetkilendirmesi başarısız. Lütfen yeni bir şifre sıfırlama talebinde bulunun.');
            } else {
              setMessage('E-posta doğrulandı ancak oturum açılamadı. Lütfen giriş yapın.');
            }
            
            setTimeout(() => {
              router.push('/signin');
            }, 3000);
          }
        } else {
          // No code parameter, check for existing session (OAuth callback)
          const { data, error } = await supabase.auth.getSession();

          if (error) {
            console.error('Auth callback error:', error);
            setStatus('error');
            setMessage('Kimlik doğrulama sırasında bir hata oluştu.');
            
            setTimeout(() => {
              router.push('/signin');
            }, 3000);
            return;
          }

          if (data.session) {
            // User is authenticated (could be OAuth flow or email confirmation)
            setStatus('success');
            setMessage('Giriş başarılı! Yönlendiriliyorsunuz...');
            
            // Ensure profile exists
            const profileExists = await ensureProfileExists(data.session.user.id, data.session.user);
            
            // Check if this is a new user who needs to complete their profile
            const isNewUser = !profileExists;
            
            if (isNewUser) {
              // Redirect to profile setup for new users
              setTimeout(() => {
                router.push('/profile/setup');
              }, 2000);
            } else {
              // Redirect to home page for existing users
              setTimeout(() => {
                router.push('/');
              }, 2000);
            }
          } else {
            // No session found - this shouldn't happen with the new flow
            setStatus('error');
            setMessage('Oturum bulunamadı. Lütfen tekrar giriş yapmayı deneyin.');
            
            setTimeout(() => {
              router.push('/signin');
            }, 3000);
          }
        }
      } catch (err) {
        console.error('Unexpected error in auth callback:', err);
        setStatus('error');
        setMessage('Beklenmeyen bir hata oluştu.');
        
        setTimeout(() => {
          router.push('/signin');
        }, 3000);
      }
    };

    handleAuthCallback();
  }, [router, searchParams]);

  return (
    <div className={`min-h-screen transition-all duration-300 ${
      isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'
    }`}>
      {/* Animated Background */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-cyan-600/20"></div>
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-gradient-radial from-blue-400/30 to-transparent rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-3/4 right-1/4 w-96 h-96 bg-gradient-radial from-purple-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-gradient-radial from-cyan-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '2s'}}></div>
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full text-center">
          <div className={`backdrop-blur-sm rounded-2xl shadow-2xl p-8 border transition-all duration-300 ${
            isDarkTheme 
              ? 'bg-slate-800/50 border-slate-700/50' 
              : 'bg-white/80 border-gray-200/50'
          }`}>
            {/* Logo */}
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-6 ${
              status === 'success' 
                ? 'bg-gradient-to-br from-green-500 to-emerald-600'
                : status === 'error'
                  ? 'bg-gradient-to-br from-red-500 to-red-600'
                  : isDarkTheme 
                    ? 'bg-gradient-to-br from-purple-500 to-blue-600' 
                    : 'bg-gradient-to-br from-blue-500 to-indigo-600'
            }`}>
              {status === 'loading' && (
                <svg className="w-8 h-8 text-white animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {status === 'success' && (
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              )}
              {status === 'error' && (
                <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              )}
            </div>

            <h2 className={`text-2xl font-bold mb-4 ${
              isDarkTheme ? 'text-white' : 'text-gray-900'
            }`}>
              {status === 'loading' && 'Hesabınız Aktifleştiriliyor'}
              {status === 'success' && 'Hoş Geldiniz!'}
              {status === 'error' && 'Hata Oluştu'}
            </h2>

            <p className={`text-lg mb-6 ${
              isDarkTheme ? 'text-gray-300' : 'text-gray-600'
            }`}>
              {message}
            </p>

            {status === 'loading' && (
              <div className="flex items-center justify-center space-x-2">
                <div className={`w-2 h-2 rounded-full animate-bounce ${
                  isDarkTheme ? 'bg-purple-400' : 'bg-blue-500'
                }`}></div>
                <div className={`w-2 h-2 rounded-full animate-bounce ${
                  isDarkTheme ? 'bg-purple-400' : 'bg-blue-500'
                }`} style={{animationDelay: '0.1s'}}></div>
                <div className={`w-2 h-2 rounded-full animate-bounce ${
                  isDarkTheme ? 'bg-purple-400' : 'bg-blue-500'
                }`} style={{animationDelay: '0.2s'}}></div>
              </div>
            )}

            {status === 'error' && (
              <button
                onClick={() => router.push('/signin')}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl font-medium transition-all duration-300 ${
                  isDarkTheme
                    ? 'bg-slate-700 hover:bg-slate-600 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Giriş Sayfasına Dön</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<LoadingComponent />}>
      <CallbackContent />
    </Suspense>
  );
} 