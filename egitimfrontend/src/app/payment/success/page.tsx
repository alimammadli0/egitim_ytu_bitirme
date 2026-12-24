'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../../hooks/useTheme';
import { ChatDatabase } from '../../utils/supabase';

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

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isDarkTheme } = useTheme();
  const [countdown, setCountdown] = useState(10);
  const [isProcessingPayment, setIsProcessingPayment] = useState(true);
  const [paymentProcessed, setPaymentProcessed] = useState(false);

  // Get payment details from URL params (would come from payment processor)
  const planName = searchParams.get('plan') || 'Standart Plan';
  const amount = searchParams.get('amount') || '24.00';
  const transactionId = searchParams.get('id') || `TR${Date.now()}`;
  const tokens = searchParams.get('tokens') || '20';

  // Process payment and add tokens to user account
  useEffect(() => {
    const processPayment = async () => {
      // Prevent duplicate processing
      if (paymentProcessed) return;
      
      // Validate transaction ID to prevent reprocessing
      const storedTransactionId = localStorage.getItem('processed_transaction_id');
      if (storedTransactionId === transactionId) {
        setPaymentProcessed(true);
        setIsProcessingPayment(false);
        return;
      }
      
      try {
        setIsProcessingPayment(true);
        
        // Add tokens to user's account
        const tokenCount = parseInt(tokens);
        if (isNaN(tokenCount) || tokenCount <= 0) {
          console.error('Invalid token count:', tokens);
          return;
        }

        const chatDatabase = new ChatDatabase();
        const { error, alreadyProcessed } = await chatDatabase.addTokensToUser(tokenCount, transactionId);
        
        if (alreadyProcessed) {
          setPaymentProcessed(true);
        } else if (error) {
          console.error('Error adding tokens to user account:', error);
        } else {
          // Mark transaction as processed
          localStorage.setItem('processed_transaction_id', transactionId);
          setPaymentProcessed(true);
        }
      } catch (error) {
        console.error('Error processing payment:', error);
      } finally {
        setIsProcessingPayment(false);
      }
    };

    processPayment();
  }, [tokens, transactionId, paymentProcessed]);

  useEffect(() => {
    // Only start countdown after payment processing is complete
    if (!paymentProcessed || isProcessingPayment) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer); // Clear timer before redirect
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [paymentProcessed, isProcessingPayment]);

  // Separate useEffect for redirect to avoid setState during render
  useEffect(() => {
    if (countdown === 0 && paymentProcessed && !isProcessingPayment) {
      const timeoutId = setTimeout(() => {
        router.push('/chat');
      }, 100); // Small delay to ensure state updates are complete

      return () => clearTimeout(timeoutId);
    }
  }, [countdown, paymentProcessed, isProcessingPayment, router]);

  // Cleanup processed transaction ID after 1 hour
  useEffect(() => {
    if (!paymentProcessed) return;

    const cleanupTimer = setTimeout(() => {
      localStorage.removeItem('processed_transaction_id');
    }, 3600000); // 1 hour

    return () => clearTimeout(cleanupTimer);
  }, [paymentProcessed]);

  const themeStyles = {
    bg: isDarkTheme 
      ? 'bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900'
      : 'bg-gradient-to-br from-gray-50 via-green-50/50 to-gray-50',
    cardBg: isDarkTheme
      ? 'bg-slate-800/50 backdrop-blur-xl border-white/10'
      : 'bg-white/80 backdrop-blur-xl border-gray-200/50',
    text: isDarkTheme ? 'text-white' : 'text-gray-900',
    subText: isDarkTheme ? 'text-gray-300' : 'text-gray-600',
  };

  return (
    <div className={`min-h-screen ${themeStyles.bg} relative overflow-hidden flex items-center justify-center`}>
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-green-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-emerald-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-teal-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Success Icon */}
        <div className="mb-8">
          <div className={`mx-auto w-24 h-24 rounded-full flex items-center justify-center ${
            isDarkTheme ? 'bg-green-500/20' : 'bg-green-100'
          } animate-bounce`}>
            <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        {/* Success Message */}
        <div className={`rounded-2xl border ${themeStyles.cardBg} p-8 shadow-xl mb-8`}>
          <h1 className={`text-4xl md:text-5xl font-bold ${themeStyles.text} mb-4`}>
            🎉 Ödeme Başarılı!
          </h1>
          <p className={`text-xl ${themeStyles.subText} mb-8`}>
            AI Rehberim ailesine hoş geldiniz! Ödemeniz başarıyla işlendi.
          </p>

          {/* Payment Details */}
          <div className={`border rounded-xl p-6 mb-6 ${
            isDarkTheme ? 'border-white/10 bg-slate-700/30' : 'border-gray-200 bg-gray-50/50'
          }`}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-center">
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Plan</p>
                <p className={`font-semibold ${themeStyles.text}`}>{planName}</p>
              </div>
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Token Sayısı</p>
                <p className={`font-semibold ${themeStyles.text}`}>{tokens} token</p>
              </div>
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Tutar</p>
                <p className={`font-semibold ${themeStyles.text}`}>{amount} ₺</p>
              </div>
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>İşlem No</p>
                <p className={`font-semibold ${themeStyles.text} text-sm`}>{transactionId}</p>
              </div>
            </div>
          </div>

          {/* Next Steps */}
          <div className={`border rounded-xl p-6 mb-6 ${
            isDarkTheme ? 'border-green-500/20 bg-green-500/10' : 'border-green-200 bg-green-50'
          }`}>
            <h3 className={`text-lg font-semibold ${themeStyles.text} mb-4`}>
              🚀 Şimdi Ne Olacak?
            </h3>
            <div className="space-y-3 text-left">
              <div className="flex items-center">
                <svg className="w-5 h-5 text-green-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className={`text-sm ${themeStyles.text}`}>
                  {isProcessingPayment ? `${tokens} token hesabınıza ekleniyor...` : `${tokens} token hesabınıza eklendi`}
                </span>
              </div>
              <div className="flex items-center">
                <svg className="w-5 h-5 text-green-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className={`text-sm ${themeStyles.text}`}>Tüm premium özelliklere erişim açık</span>
              </div>
              <div className="flex items-center">
                <svg className="w-5 h-5 text-green-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className={`text-sm ${themeStyles.text}`}>E-posta adresinize onay gönderildi</span>
              </div>
            </div>
          </div>

          {/* Auto Redirect Notice */}
          <div className={`text-center p-4 rounded-xl ${
            isDarkTheme ? 'bg-purple-500/20' : 'bg-purple-50'
          }`}>
            <p className={`text-sm ${themeStyles.subText}`}>
              {countdown} saniye içinde otomatik olarak AI Rehberim&apos;e yönlendirileceksiniz
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => router.push('/chat')}
            className={`px-8 py-4 rounded-xl text-lg font-semibold transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-purple-600/80 to-blue-600/80 hover:from-purple-600 hover:to-blue-600 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-purple-500/25'
                : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl'
            }`}
          >
            🚀 AI Rehberim&apos;i Kullanmaya Başla
          </button>
          
          <button
            onClick={() => router.push('/profile')}
            className={`px-8 py-4 rounded-xl text-lg font-semibold transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-slate-600/20 to-gray-600/20 hover:from-slate-600/30 hover:to-gray-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-slate-500/25'
                : 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-lg hover:shadow-xl'
            }`}
          >
            📝 Profil Ayarları
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<LoadingComponent />}>
      <PaymentSuccessContent />
    </Suspense>
  );
} 