'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../hooks/useAuth';

export default function SignUpOtpPage() {
  const router = useRouter();
  const { isDarkTheme, isLoaded } = useTheme();
  const { signUpWithOtp, verifySignupOtp, signInWithGoogle } = useAuth();
  
  const [step, setStep] = useState<'info' | 'otp'>('info');
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreeToTerms: false
  });
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));

    if (error) setError('');

    // Password validation
    if (name === 'password') {
      validatePassword(value);
    }
  };

  const validatePassword = (password: string) => {
    const errors: string[] = [];
    if (password.length < 8) errors.push('En az 8 karakter olmalı');
    if (!/[A-Z]/.test(password)) errors.push('En az bir büyük harf içermeli');
    if (!/[a-z]/.test(password)) errors.push('En az bir küçük harf içermeli');
    if (!/[0-9]/.test(password)) errors.push('En az bir rakam içermeli');
    setPasswordErrors(errors);
  };

  const handleGoogleSignIn = async () => {
    const result = await signInWithGoogle();
    if (!result.success) {
      setError(result.error || 'Google ile giriş başarısız');
    }
  };

  const handleOtpChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
    setOtpCode(value);
    if (error) setError('');
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError('Şifreler eşleşmiyor!');
      return;
    }
    if (!formData.agreeToTerms) {
      setError('Kullanım şartlarını kabul etmelisiniz!');
      return;
    }
    if (passwordErrors.length > 0) {
      setError('Lütfen şifre gereksinimlerini karşılayın!');
      return;
    }

    setIsLoading(true);
    const result = await signUpWithOtp(formData.email, formData.password, formData.fullName);
    
    if (result.success) {
      setStep('otp');
    } else {
      setError(result.error || 'Kayıt sırasında bir hata oluştu');
    }
    setIsLoading(false);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (otpCode.length !== 6) {
      setError('Lütfen 6 haneli kodu girin');
      return;
    }

    setIsLoading(true);
    const result = await verifySignupOtp(formData.email, otpCode);
    
    if (result.success) {
      // Success - redirect to signin
      router.push('/signin?message=E-posta doğrulandı! Giriş yapabilirsiniz.');
    } else {
      setError(result.error || 'OTP doğrulama başarısız');
    }
    setIsLoading(false);
  };

  const handleBackToInfo = () => {
    setStep('info');
    setOtpCode('');
    setError('');
  };

  // Show loading screen until theme is loaded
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

      <div className="relative z-10 min-h-screen px-4 sm:px-6 lg:px-8 py-12">
        {/* Back Button */}
        <div className="flex items-center justify-start mb-6">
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
        <div className="flex items-center justify-center min-h-[calc(100vh-180px)]">
          <div className="max-w-md w-full space-y-8">
          {/* Logo/Brand */}
          <div className="text-center">
            <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${
              isDarkTheme 
                ? 'bg-gradient-to-br from-purple-500 to-blue-600' 
                : 'bg-gradient-to-br from-blue-500 to-indigo-600'
            }`}>
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <h1 className={`text-3xl font-bold mb-2 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
              {step === 'info' ? 'AI Rehberim\'e Katılın' : 'E-posta Doğrulama'}
            </h1>
            <p className={`text-lg ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
              {step === 'info' ? 'Üniversite yolculuğunuza başlayın' : 'E-postanıza gönderilen 6 haneli kodu girin'}
            </p>
          </div>

          {/* Form */}
          <div className={`backdrop-blur-sm rounded-2xl shadow-2xl p-8 border transition-all duration-300 ${
            isDarkTheme 
              ? 'bg-slate-800/50 border-slate-700/50' 
              : 'bg-white/80 border-gray-200/50'
          }`}>
            {step === 'info' ? (
              <form onSubmit={handleSendOtp} className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Ad Soyad
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      required
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="Adınız ve soyadınız"
                    />
                  </div>
                  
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
                    {passwordErrors.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {passwordErrors.map((error, index) => (
                          <p key={index} className="text-sm text-red-400 flex items-center space-x-1">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            <span>{error}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                      Şifre Tekrarı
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
                      placeholder="••••••••"
                    />
                    {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                      <p className="mt-2 text-sm text-red-400 flex items-center space-x-1">
                        <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <span>Şifreler eşleşmiyor</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="flex items-start space-x-3">
                    <input
                      type="checkbox"
                      name="agreeToTerms"
                      checked={formData.agreeToTerms}
                      onChange={handleInputChange}
                      className={`mt-1 rounded border-2 transition-all duration-300 ${
                        isDarkTheme 
                          ? 'bg-slate-700 border-slate-600 text-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-blue-500 focus:ring-blue-500/50'
                      }`}
                      required
                    />
                    <span className={`text-sm leading-relaxed ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                      <Link href="/terms" className={`font-medium transition-colors duration-300 ${
                        isDarkTheme ? 'text-purple-400 hover:text-purple-300' : 'text-blue-600 hover:text-blue-500'
                      }`}>
                        Kullanım Şartları
                      </Link>
                      {' '}ve{' '}
                      <Link href="/privacy" className={`font-medium transition-colors duration-300 ${
                        isDarkTheme ? 'text-purple-400 hover:text-purple-300' : 'text-blue-600 hover:text-blue-500'
                      }`}>
                        Gizlilik Politikası
                      </Link>
                      &apos;nı okudum ve kabul ediyorum
                    </span>
                  </label>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-900/20 border border-red-700/50 text-red-200">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium">{error}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <button
                    type="submit"
                    disabled={isLoading || passwordErrors.length > 0 || !formData.agreeToTerms}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25'
                    } ${(isLoading || passwordErrors.length > 0 || !formData.agreeToTerms) ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {isLoading ? (
                      <div className="flex items-center justify-center space-x-2">
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Kod gönderiliyor...</span>
                      </div>
                    ) : (
                      'Doğrulama Kodu Gönder'
                    )}
                  </button>

                  {/* Social Login Divider */}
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

                  {/* Google Sign-in Button */}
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
                      <span>Google ile Kayıt Ol</span>
                    </div>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-6">
                <div className="text-center">
                  <p className={`text-sm mb-6 ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                    <span className={`font-medium ${isDarkTheme ? 'text-purple-400' : 'text-blue-600'}`}>
                      {formData.email}
                    </span>
                    <br />
                    adresine gönderilen 6 haneli doğrulama kodunu girin
                  </p>
                </div>

                <div>
                  <label className={`block text-sm font-medium mb-2 ${isDarkTheme ? 'text-gray-200' : 'text-gray-700'}`}>
                    Doğrulama Kodu
                  </label>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={handleOtpChange}
                    placeholder="000000"
                    maxLength={6}
                    pattern="[0-9]{6}"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className={`w-full px-4 py-3 rounded-xl border text-center text-lg tracking-widest transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                      isDarkTheme 
                        ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                        : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                    }`}
                  />
                  <p className={`text-xs mt-2 ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`}>
                    Spam klasörünü de kontrol etmeyi unutmayın
                  </p>
                </div>

                {error && (
                  <div className="p-4 rounded-xl bg-red-900/20 border border-red-700/50 text-red-200">
                    <div className="flex items-center space-x-2">
                      <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="text-sm font-medium">{error}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={isLoading || otpCode.length !== 6}
                    className={`w-full py-3 px-4 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] shadow-lg ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25'
                    } ${(isLoading || otpCode.length !== 6) ? 'opacity-70 cursor-not-allowed' : ''}`}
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
                      'Hesabı Oluştur'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleBackToInfo}
                    className={`w-full py-3 px-4 rounded-xl font-medium transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] border ${
                      isDarkTheme
                        ? 'bg-slate-700/50 border-slate-600 text-white hover:bg-slate-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Geri
                  </button>
                </div>
              </form>
            )}

            {/* Sign In Link */}
            <div className="text-center mt-6">
              <p className={`text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                Zaten hesabınız var mı?{' '}
                <Link 
                  href="/signin" 
                  className={`font-medium transition-colors duration-300 ${
                    isDarkTheme 
                      ? 'text-purple-400 hover:text-purple-300' 
                      : 'text-blue-600 hover:text-blue-500'
                  }`}
                >
                  Giriş yapın
                </Link>
              </p>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
} 