'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';

export default function SignInPage() {
  const router = useRouter();
  const { isDarkTheme, isLoaded } = useTheme();
  const { signIn, error, user } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState(false);

  const [isLoading, setIsLoading] = useState(false);

  // Someone who is already signed in has nothing to do here
  useEffect(() => {
    if (user) router.push('/');
  }, [user, router]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Clear errors when user starts typing
    if (localError) setLocalError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setSuccess(false);
    setIsLoading(true);

    const result = await signIn(formData.email, formData.password, formData.rememberMe);
    
    if (result.success) {
      setSuccess(true);
    } else {
      setLocalError(result.error || 'Giriş başarısız');
    }
    setIsLoading(false);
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