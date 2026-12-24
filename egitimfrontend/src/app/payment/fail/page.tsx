'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../../hooks/useTheme';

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

function PaymentFailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isDarkTheme } = useTheme();
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');

  // Get error details from URL params
  const errorCode = searchParams.get('error') || 'UNKNOWN_ERROR';
  const planName = searchParams.get('plan') || 'Standart Plan';
  const amount = searchParams.get('amount') || '24.00';

  // Error code to user-friendly message mapping
  const getErrorDetails = (code: string) => {
    const errorMap: { [key: string]: { title: string; description: string; suggestion: string } } = {
      'CARD_DECLINED': {
        title: 'Kart Reddedildi',
        description: 'Bankanız bu işlemi onaylamadı',
        suggestion: 'Başka bir kart deneyin veya bankanızla iletişime geçin'
      },
      'INSUFFICIENT_FUNDS': {
        title: 'Yetersiz Bakiye',
        description: 'Kartınızda yeterli bakiye bulunmuyor',
        suggestion: 'Bakiyenizi kontrol edin veya başka bir ödeme yöntemi kullanın'
      },
      'INVALID_CARD': {
        title: 'Geçersiz Kart Bilgileri',
        description: 'Girilen kart bilgileri hatalı',
        suggestion: 'Kart numarası, son kullanma tarihi ve CVC kodunu kontrol edin'
      },
      'EXPIRED_CARD': {
        title: 'Kartın Süresi Dolmuş',
        description: 'Kullanmaya çalıştığınız kartın süresi dolmuş',
        suggestion: 'Güncel bir kart kullanın'
      },
      'NETWORK_ERROR': {
        title: 'Bağlantı Hatası',
        description: 'İnternet bağlantısında sorun yaşandı',
        suggestion: 'Bağlantınızı kontrol edip tekrar deneyin'
      },
      'UNKNOWN_ERROR': {
        title: 'Bilinmeyen Hata',
        description: 'Beklenmeyen bir hata oluştu',
        suggestion: 'Tekrar deneyebilir veya destek ekibimizle iletişime geçebilirsiniz'
      }
    };

    return errorMap[code] || errorMap['UNKNOWN_ERROR'];
  };

  const errorDetails = getErrorDetails(errorCode);

  const handleRetryPayment = () => {
    router.push('/payment');
  };

  const handleGoBack = () => {
    router.push('/choose-plan');
  };

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSupportModal(false);
    setSupportMessage('');
  };

  const themeStyles = {
    bg: isDarkTheme 
      ? 'bg-gradient-to-br from-slate-900 via-red-900/20 to-slate-900'
      : 'bg-gradient-to-br from-gray-50 via-red-50/50 to-gray-50',
    cardBg: isDarkTheme
      ? 'bg-slate-800/50 backdrop-blur-xl border-white/10'
      : 'bg-white/80 backdrop-blur-xl border-gray-200/50',
    text: isDarkTheme ? 'text-white' : 'text-gray-900',
    subText: isDarkTheme ? 'text-gray-300' : 'text-gray-600',
    inputBg: isDarkTheme ? 'bg-slate-700/50' : 'bg-white',
    inputBorder: isDarkTheme ? 'border-white/20' : 'border-gray-300',
    inputText: isDarkTheme ? 'text-white' : 'text-gray-900'
  };

  return (
    <div className={`min-h-screen ${themeStyles.bg} relative overflow-hidden flex items-center justify-center`}>
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-red-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-orange-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-pink-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Error Icon */}
        <div className="mb-8">
          <div className={`mx-auto w-24 h-24 rounded-full flex items-center justify-center ${
            isDarkTheme ? 'bg-red-500/20' : 'bg-red-100'
          } animate-pulse`}>
            <svg className="w-12 h-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        </div>

        {/* Error Message */}
        <div className={`rounded-2xl border ${themeStyles.cardBg} p-8 shadow-xl mb-8`}>
          <h1 className={`text-4xl md:text-5xl font-bold ${themeStyles.text} mb-4`}>
            😔 Ödeme Başarısız
          </h1>
          <p className={`text-xl ${themeStyles.subText} mb-8`}>
            Ödeme işleminiz tamamlanamadı. Aşağıdaki detayları kontrol edebilirsiniz.
          </p>

          {/* Error Details */}
          <div className={`border rounded-xl p-6 mb-6 ${
            isDarkTheme ? 'border-red-500/20 bg-red-500/10' : 'border-red-200 bg-red-50'
          }`}>
            <h3 className={`text-lg font-semibold ${themeStyles.text} mb-2`}>
              {errorDetails.title}
            </h3>
            <p className={`text-sm ${themeStyles.subText} mb-3`}>
              {errorDetails.description}
            </p>
            <div className="flex items-center">
              <svg className="w-5 h-5 text-blue-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className={`text-sm ${themeStyles.text} font-medium`}>
                {errorDetails.suggestion}
              </span>
            </div>
          </div>

          {/* Payment Details */}
          <div className={`border rounded-xl p-6 mb-6 ${
            isDarkTheme ? 'border-white/10 bg-slate-700/30' : 'border-gray-200 bg-gray-50/50'
          }`}>
            <h4 className={`text-md font-semibold ${themeStyles.text} mb-4`}>İşlem Detayları</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Plan</p>
                <p className={`font-semibold ${themeStyles.text}`}>{planName}</p>
              </div>
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Tutar</p>
                <p className={`font-semibold ${themeStyles.text}`}>{amount} ₺</p>
              </div>
              <div>
                <p className={`text-sm ${themeStyles.subText} mb-1`}>Hata Kodu</p>
                <p className={`font-semibold ${themeStyles.text} text-sm`}>{errorCode}</p>
              </div>
            </div>
          </div>

          {/* Common Solutions */}
          <div className={`border rounded-xl p-6 mb-6 ${
            isDarkTheme ? 'border-blue-500/20 bg-blue-500/10' : 'border-blue-200 bg-blue-50'
          }`}>
            <h3 className={`text-lg font-semibold ${themeStyles.text} mb-4`}>
              🛠️ Çözüm Önerileri
            </h3>
            <div className="space-y-3 text-left">
              <div className="flex items-start">
                <span className="text-blue-500 mr-3 mt-0.5">•</span>
                <span className={`text-sm ${themeStyles.text}`}>Kart bilgilerinizi kontrol edin</span>
              </div>
              <div className="flex items-start">
                <span className="text-blue-500 mr-3 mt-0.5">•</span>
                <span className={`text-sm ${themeStyles.text}`}>İnternet bağlantınızı kontrol edin</span>
              </div>
              <div className="flex items-start">
                <span className="text-blue-500 mr-3 mt-0.5">•</span>
                <span className={`text-sm ${themeStyles.text}`}>Farklı bir kart ile deneyin</span>
              </div>
              <div className="flex items-start">
                <span className="text-blue-500 mr-3 mt-0.5">•</span>
                <span className={`text-sm ${themeStyles.text}`}>Tarayıcı çerezlerini temizleyin</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-6">
          <button
            onClick={handleRetryPayment}
            className={`px-8 py-4 rounded-xl text-lg font-semibold transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-purple-600/80 to-blue-600/80 hover:from-purple-600 hover:to-blue-600 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-purple-500/25'
                : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl'
            }`}
          >
            🔄 Tekrar Dene
          </button>
          
          <button
            onClick={handleGoBack}
            className={`px-8 py-4 rounded-xl text-lg font-semibold transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-slate-600/20 to-gray-600/20 hover:from-slate-600/30 hover:to-gray-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-slate-500/25'
                : 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-lg hover:shadow-xl'
            }`}
          >
            ← Plan Seçimine Dön
          </button>
        </div>

        {/* Support Button */}
        <button
          onClick={() => setShowSupportModal(true)}
          className={`px-6 py-3 rounded-xl text-sm font-medium transition-all duration-300 hover:scale-105 ${
            isDarkTheme
              ? 'bg-gradient-to-r from-orange-600/20 to-red-600/20 hover:from-orange-600/30 hover:to-red-600/30 text-orange-400 border border-orange-500/30'
              : 'bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200'
          } backdrop-blur-md shadow-lg`}
        >
          🆘 Destek Ekibiyle İletişime Geç
        </button>
      </div>

      {/* Support Modal */}
      {showSupportModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className={`rounded-2xl border ${themeStyles.cardBg} p-6 max-w-md w-full shadow-2xl`}>
            <h3 className={`text-xl font-bold ${themeStyles.text} mb-4`}>
              Destek Talebi
            </h3>
            <form onSubmit={handleSupportSubmit}>
              <div className="mb-4">
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  Sorununuzu detaylı olarak açıklayın:
                </label>
                <textarea
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                  rows={4}
                  placeholder="Ödeme sırasında yaşadığınız sorunu detaylı olarak açıklayın..."
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className={`flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-300 ${
                    isDarkTheme
                      ? 'bg-gradient-to-r from-purple-600/80 to-blue-600/80 hover:from-purple-600 hover:to-blue-600 text-white'
                      : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white'
                  }`}
                >
                  Gönder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSupportModal(false);
                    setSupportMessage('');
                  }}
                  className={`flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition-all duration-300 ${
                    isDarkTheme
                      ? 'bg-slate-600/20 hover:bg-slate-600/30 text-white border border-white/10'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200'
                  }`}
                >
                  İptal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentFailPage() {
  return (
    <Suspense fallback={<LoadingComponent />}>
      <PaymentFailContent />
    </Suspense>
  );
} 