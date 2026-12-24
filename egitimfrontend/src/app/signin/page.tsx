'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';

export default function SignInPage() {
  const router = useRouter();
  const { isDarkTheme, isLoaded } = useTheme();
  const { signIn, signInWithGoogle, error, refreshSession, user, isLoading: authLoading } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [urlMessage, setUrlMessage] = useState('');

  const [isLoading, setIsLoading] = useState(false);

  // Check for URL message parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const message = params.get('message');
    if (message) {
      setUrlMessage(message);
      // Clear the URL parameter after displaying
      window.history.replaceState({}, '', window.location.pathname);
      // Auto-hide after 5 seconds
      setTimeout(() => setUrlMessage(''), 5000);
    }
  }, []);

  // Check for session sync issues on mount
  useEffect(() => {
    const checkSessionSync = async () => {

      
      // Check if user is already authenticated, if so redirect to home
      if (user) {
        router.push('/');
        return;
      }
      
      // Only check for session sync after initial loading is complete
      if (authLoading) {
        return;
      }
      
      // Check if there might be a token in cookies but auth state is not synced
      const hasAuthCookie = document.cookie.includes('supabase-auth-token') || 
                           document.cookie.includes('sb-') || 
                           document.cookie.includes('auth-token');
      
      if (hasAuthCookie && !user) {
        try {
          await refreshSession();
        } catch (error) {
          console.error('❌ Failed to refresh session on signin page:', error);
        }
      }
    };

    checkSessionSync();
  }, [user, authLoading, router, refreshSession]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Clear errors when user starts typing
    if (localError) setLocalError('');
    if (resetEmailSent) setResetEmailSent(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setSuccess(false);
    setIsLoading(true);

    const result = await signIn(formData.email, formData.password, formData.rememberMe);
    
    if (result.success) {
      setSuccess(true);
      setTimeout(() => {
        router.push('/');
      }, 1000);
    } else {
      setLocalError(result.error || 'Giriş başarısız');
    }
    setIsLoading(false);
  };

  const handleGoogleSignIn = async () => {
    const result = await signInWithGoogle();
    if (!result.success) {
      setLocalError(result.error || 'Google ile giriş başarısız');
    }
  };


  // Show loading screen until theme is loaded to prevent hydration mismatch
  if (!isLoaded) {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-all duration-300 ${
        isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className={`animate-spin rounded-full h-8 w-8 border-b-2 ${
          isDarkTheme ? 'border-purple-500' : 'border-blue-500'
        }`}></div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-all duration-300 ${isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'}`}>
      {/* Animated Background */}
      <div className="fixed inset-0 z-0">
        {/* Base animated background */}
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-cyan-600/20"></div>
        
        {/* Floating elements */}
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-gradient-radial from-blue-400/30 to-transparent rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-3/4 right-1/4 w-96 h-96 bg-gradient-radial from-purple-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-gradient-radial from-cyan-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '2s'}}></div>
        
        {/* Large rotating elements */}
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-conic from-blue-500/10 via-purple-500/10 to-cyan-500/10 rounded-full blur-3xl animate-spin" style={{animationDuration: '30s'}}></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-conic from-purple-500/10 via-cyan-500/10 to-blue-500/10 rounded-full blur-3xl animate-spin" style={{animationDuration: '45s', animationDirection: 'reverse'}}></div>
      </div>

      <div className="relative z-10 min-h-screen px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <div className="flex items-center justify-start p-6">
          <button
            onClick={() => router.push('/')}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-slate-600/20 to-gray-600/20 hover:from-slate-600/30 hover:to-gray-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-slate-500/25'
                : 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-lg hover:shadow-xl'
            }`}
          >
            ← Ana Sayfaya Dön
          </button>
        </div>

        {/* Main Content */}
        <div className="flex items-center justify-center min-h-[calc(100vh-140px)]">
          <div className="max-w-md w-full space-y-8">
          {/* Logo/Brand */}
          <div className="text-center">
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${
              isDarkTheme 
                ? 'bg-gradient-to-br from-purple-500 to-blue-600' 
                : 'bg-gradient-to-br from-blue-500 to-indigo-600'
            }`}>
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <h1 className={`text-3xl font-bold mb-2 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
              AI Rehberim&apos;e Giriş
            </h1>
            <p className={`text-lg ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
              Üniversite yolculuğunuza devam edin
            </p>
          </div>

          {/* Sign In Form */}
          <div className={`backdrop-blur-sm rounded-2xl shadow-2xl p-8 border transition-all duration-300 ${
            isDarkTheme 
              ? 'bg-slate-800/50 border-slate-700/50' 
              : 'bg-white/80 border-gray-200/50'
          }`}>
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      E-posta Adresi
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      required
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="ornek@email.com"
                    />
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Şifre
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      required
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="••••••••"
                    />
                  </div>
                </div>

                {/* Error Message */}
                {(localError || error) && (
                  <div className="p-4 rounded-xl bg-red-900/20 border border-red-700/50 text-red-200">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium">{localError || error}</span>
                    </div>
                  </div>
                )}

                              {/* Success Message */}
              {success && (
                <div className="p-4 rounded-xl bg-green-900/20 border border-green-700/50 text-green-200">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span className="text-sm font-medium">Giriş başarılı! Ana sayfaya yönlendiriliyorsunuz...</span>
                  </div>
                </div>
              )}

              {/* URL Message (from password reset, etc.) */}
              {urlMessage && (
                <div className="p-4 rounded-xl bg-blue-900/20 border border-blue-700/50 text-blue-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium">{urlMessage}</span>
                    </div>
                    <button
                      onClick={() => setUrlMessage('')}
                      className="text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}

                <div className="flex items-center justify-between">
                  <label className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      name="rememberMe"
                      checked={formData.rememberMe}
                      onChange={handleInputChange}
                      className={`rounded border-2 transition-all duration-300 ${
                        isDarkTheme 
                          ? 'bg-slate-700 border-slate-600 text-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-blue-500 focus:ring-blue-500/50'
                      }`}
                    />
                    <span className={`text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                      Beni hatırla
                    </span>
                  </label>
                  <div className="flex flex-col space-y-1">
                    <Link
                      href="/auth/reset-password-otp"
                      className={`text-sm font-medium transition-colors duration-300 ${
                        isDarkTheme 
                          ? 'text-purple-400 hover:text-purple-300' 
                          : 'text-blue-600 hover:text-blue-500'
                      }`}
                    >
                      Şifremi unuttum
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await refreshSession();
                        } catch (error) {
                          console.error('Manual session refresh failed:', error);
                        }
                      }}
                      className={`text-xs font-medium transition-colors duration-300 ${
                        isDarkTheme 
                          ? 'text-gray-400 hover:text-gray-300' 
                          : 'text-gray-500 hover:text-gray-600'
                      }`}
                    >
                      Giriş sorunu mu yaşıyorsunuz?
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={isLoading || success}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg ${
                      success
                        ? 'bg-green-600 cursor-not-allowed'
                        : isDarkTheme
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-purple-500/25'
                          : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25'
                    } ${(isLoading || success) ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {success ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span>Başarılı!</span>
                      </div>
                    ) : isLoading ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Giriş yapılıyor...</span>
                      </div>
                    ) : (
                      'Giriş Yap'
                    )}
                  </button>

                  {/* Social Login Buttons */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className={`w-full border-t ${isDarkTheme ? 'border-gray-600' : 'border-gray-300'}`}></div>
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className={`px-2 ${isDarkTheme ? 'bg-slate-800/50 text-gray-400' : 'bg-white/80 text-gray-500'}`}>
                        Veya
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    className={`w-full py-3 px-4 rounded-xl font-medium transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] border ${
                      isDarkTheme
                        ? 'bg-slate-700/50 border-slate-600 text-white hover:bg-slate-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex items-center justify-center space-x-2">
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      <span>Google ile Giriş Yap</span>
                    </div>
                  </button>
                </div>

                {/* Sign Up Link */}
                <div className="text-center">
                  <p className={`text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                    Henüz hesabınız yok mu?{' '}
                    <Link 
                      href="/signup" 
                      className={`font-medium transition-colors duration-300 ${
                        isDarkTheme 
                          ? 'text-purple-400 hover:text-purple-300' 
                          : 'text-blue-600 hover:text-blue-500'
                      }`}
                    >
                      Üye olun
                    </Link>
                  </p>
                </div>
              </form>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
} 