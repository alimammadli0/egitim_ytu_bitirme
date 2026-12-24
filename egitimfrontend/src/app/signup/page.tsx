'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '../hooks/useTheme';

export default function SignUpPage() {
  const router = useRouter();
  const { isDarkTheme, isLoaded } = useTheme();

  useEffect(() => {
    // Redirect to OTP-based signup
    router.push('/auth/signup-otp');
  }, [router]);

  // Show loading screen while redirecting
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
    <div className={`min-h-screen flex items-center justify-center transition-all duration-300 ${
      isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'
    }`}>
      <div className={`text-center ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
        <div className={`animate-spin rounded-full h-8 w-8 border-b-2 mx-auto mb-4 ${
          isDarkTheme ? 'border-purple-500' : 'border-blue-500'
        }`}></div>
        <p>Yönlendiriliyorsunuz...</p>
      </div>
    </div>
  );
} 