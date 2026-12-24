'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';
import { createClient } from '../../utils/supabase';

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

function ResetPasswordContent() {
  const router = useRouter();
  const { isDarkTheme, isLoaded } = useTheme();
  const { resetPassword, verifyOtpAndResetPassword, error } = useAuth();
  const [supabase, setSupabase] = useState<ReturnType<typeof createClient> | null>(null);
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [formData, setFormData] = useState({
    email: '',
    otp: '',
    password: '',
    confirmPassword: ''
  });
  const [localError, setLocalError] = useState('');
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Debug success state changes
  useEffect(() => {
  }, [success, successMessage]);

  useEffect(() => {
    // Initialize Supabase client on the client side
    if (typeof window !== 'undefined') {
      try {
        setSupabase(createClient());
      } catch (error) {
        console.error('Failed to create Supabase client:', error);
        setLocalError('Sistem hatası: Kimlik doğrulama servisi başlatılamadı');
      }
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    // Special handling for OTP input - only allow digits and max 6 characters
    if (name === 'otp') {
      // Remove any non-digit characters and limit to 6 digits
      const digitOnlyValue = value.replace(/\D/g, '').slice(0, 6);
      setFormData(prev => ({
        ...prev,
        [name]: digitOnlyValue
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
    
    // Clear errors when user starts typing
    if (localError) setLocalError('');
    if (success) setSuccess(false);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email) {
      setLocalError('Lütfen e-posta adresinizi girin');
      return;
    }

    setIsLoading(true);
    setLocalError('');
    
    const result = await resetPassword(formData.email);
    
    if (result.success) {
      setStep('otp');
      setSuccessMessage(result.message || 'Şifre sıfırlama kodu e-postanıza gönderildi');
    } else {
      setLocalError(result.error || 'Şifre sıfırlama kodu gönderilemedi');
    }
    
    setIsLoading(false);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    // Validation
    if (!formData.otp) {
      setLocalError('Lütfen doğrulama kodunu girin');
      return;
    }
    if (formData.password.length < 6) {
      setLocalError('Şifre en az 6 karakter olmalıdır');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setLocalError('Şifreler eşleşmiyor');
      return;
    }

    setIsLoading(true);
    
    if (!supabase) {
      setLocalError('Sistem hatası: Kimlik doğrulama servisi başlatılamadı');
      setIsLoading(false);
      return;
    }

    try {
      const result = await verifyOtpAndResetPassword(formData.email, formData.otp, formData.password);
      
      if (result && result.success === true) {
        
        setSuccess(true);
        
        const message = (result as { success: true; message: string }).message || 'Şifreniz başarıyla güncellendi';
        setSuccessMessage(message);
        
        // Clear any existing session to ensure clean signin
        try {
          await supabase.auth.signOut();
        } catch (err) {
          console.error('❌ Error signing out:', err);
        }
        
        setTimeout(() => {
          router.push('/signin');
        }, 1000);
      } else {
        const error = (result as { success: false; error: string })?.error || 'Doğrulama başarısız';
        setLocalError(error);
      }
    } catch (error) {
      console.error('❌ Unexpected error in handleVerifyOtp:', error);
      console.error('❌ Error type:', typeof error);
      console.error('❌ Error message:', (error as Error)?.message);
      setLocalError('Beklenmeyen bir hata oluştu');
    } finally {
      setIsLoading(false);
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
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-purple-600/20 to-cyan-600/20"></div>
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-gradient-radial from-blue-400/30 to-transparent rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-3/4 right-1/4 w-96 h-96 bg-gradient-radial from-purple-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '1s'}}></div>
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-gradient-radial from-cyan-400/30 to-transparent rounded-full blur-3xl animate-pulse" style={{animationDelay: '2s'}}></div>
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-conic from-blue-500/10 via-purple-500/10 to-cyan-500/10 rounded-full blur-3xl animate-spin" style={{animationDuration: '30s'}}></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-conic from-purple-500/10 via-cyan-500/10 to-blue-500/10 rounded-full blur-3xl animate-spin" style={{animationDuration: '45s', animationDirection: 'reverse'}}></div>
      </div>

      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          {/* Logo/Brand */}
          <div className="text-center">
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${
              isDarkTheme 
                ? 'bg-gradient-to-br from-purple-500 to-blue-600' 
                : 'bg-gradient-to-br from-blue-500 to-indigo-600'
            }`}>
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m0 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2m0 0V7a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </div>
            <h1 className={`text-3xl font-bold mb-2 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
              Şifre Sıfırlama
            </h1>
            <p className={`text-lg ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
              {step === 'email' ? 'E-posta adresinizi girin' : 'Doğrulama kodu ve yeni şifrenizi girin'}
            </p>
          </div>

          {/* Form */}
          <div className={`backdrop-blur-sm rounded-2xl shadow-2xl p-8 border transition-all duration-300 ${
            isDarkTheme 
              ? 'bg-slate-800/50 border-slate-700/50' 
              : 'bg-white/80 border-gray-200/50'
          }`}>
            {success ? (
              /* Success Message */
              <div className="text-center space-y-6">
                <div className="p-4 rounded-xl bg-green-900/20 border border-green-700/50 text-green-200">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span className="text-sm font-medium">{successMessage}</span>
                  </div>
                </div>
                <p className={`text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                  Giriş sayfasına yönlendiriliyorsunuz...
                </p>
              </div>
            ) : step === 'email' ? (
              /* Email Step */
              <form onSubmit={handleSendOtp} className="space-y-6">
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

                {/* Success Message for Email Step */}
                {successMessage && step === 'email' && (
                  <div className="p-4 rounded-xl bg-green-900/20 border border-green-700/50 text-green-200">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium">{successMessage}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25'
                    } ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {isLoading ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Gönderiliyor...</span>
                      </div>
                    ) : (
                      'Doğrulama Kodu Gönder'
                    )}
                  </button>
                </div>

                <div className="text-center">
                  <Link 
                    href="/signin" 
                    className={`text-sm font-medium transition-colors duration-300 ${
                      isDarkTheme 
                        ? 'text-purple-400 hover:text-purple-300' 
                        : 'text-blue-600 hover:text-blue-500'
                    }`}
                  >
                    Giriş sayfasına dön
                  </Link>
                </div>
              </form>
            ) : (
              /* OTP Step */
              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Doğrulama Kodu (6 Haneli)
                    </label>
                    <input
                      type="text"
                      name="otp"
                      value={formData.otp}
                      onChange={handleInputChange}
                      required
                      maxLength={6}
                      pattern="[0-9]{6}"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 text-center text-2xl font-mono tracking-widest ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="000000"
                    />
                    <p className={`text-xs mt-1 ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`}>
                      {formData.email} adresine gönderilen 6 haneli kodu girin
                    </p>
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Yeni Şifre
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
                      placeholder="En az 6 karakter"
                    />
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Yeni Şifre Tekrar
                    </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      required
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="Şifreyi tekrar girin"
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

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25'
                    } ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {isLoading ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Doğrulanıyor...</span>
                      </div>
                    ) : (
                      'Şifremi Sıfırla'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep('email')}
                    className={`w-full py-3 px-4 rounded-xl font-medium transition-all duration-300 border ${
                      isDarkTheme
                        ? 'bg-slate-700/50 border-slate-600 text-white hover:bg-slate-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Geri Dön
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordOtpPage() {
  return (
    <Suspense fallback={<LoadingComponent />}>
      <ResetPasswordContent />
    </Suspense>
  );
} 