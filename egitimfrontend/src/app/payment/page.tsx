'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from '../hooks/useTheme';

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

function PaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isDarkTheme, toggleTheme } = useTheme();
  
  // Get plan information from URL parameters
  const [selectedPlan, setSelectedPlan] = useState({
    name: "Pro",
    price: "50",
    originalPrice: "",
    discount: "0",
    tokens: "20",
    tercihDonemi: "false",
    period: "₺"
  });

  useEffect(() => {
    // Read plan information from URL parameters
    const plan = searchParams.get('plan') || 'Pro';
    const price = searchParams.get('price') || '50';
    const originalPrice = searchParams.get('originalPrice') || '';
    const discount = searchParams.get('discount') || '0';
    const tokens = searchParams.get('tokens') || '20';
    const tercihDonemi = searchParams.get('tercihDonemi') || 'false';
    
    setSelectedPlan({
      name: plan,
      price: price,
      originalPrice: originalPrice,
      discount: discount,
      tokens: tokens,
      tercihDonemi: tercihDonemi,
      period: "₺"
    });
  }, [searchParams]);

  const [formData, setFormData] = useState({
    email: '',
    cardNumber: '',
    expiryDate: '',
    cvc: '',
    cardholderName: '',
    agreeToTerms: false
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [showDemoInfo, setShowDemoInfo] = useState(false);

  // Format card number with spaces
  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    if (parts.length) {
      return parts.join(' ');
    } else {
      return v;
    }
  };

  // Format expiry date (MM/YY)
  const formatExpiryDate = (value: string) => {
    const v = value.replace(/\D+/g, '');
    if (v.length >= 2) {
      return v.substring(0, 2) + (v.length > 2 ? '/' + v.substring(2, 4) : '');
    }
    return v;
  };

  // Format CVC (3 digits)
  const formatCvc = (value: string) => {
    return value.replace(/\D+/g, '').substring(0, 3);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    
    let formattedValue = value;
    
    if (name === 'cardNumber') {
      formattedValue = formatCardNumber(value);
    } else if (name === 'expiryDate') {
      formattedValue = formatExpiryDate(value);
    } else if (name === 'cvc') {
      formattedValue = formatCvc(value);
    } else if (name === 'cardholderName') {
      // Only allow letters and spaces
      formattedValue = value.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ\s]/g, '');
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : formattedValue
    }));
  };

  const handleGoBack = () => {
    router.push('/choose-plan');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    // Demo payment processing with different outcomes based on card number
    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 2000));

      const cardNumber = formData.cardNumber.replace(/\s/g, '');
      
      // Demo payment logic - different card numbers for testing
      if (cardNumber === '4242424242424242') {
        // Success case
        const successParams = new URLSearchParams({
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens,
          id: `TR${Date.now()}`
        });
        router.push(`/payment/success?${successParams.toString()}`);
      } else if (cardNumber === '4000000000000002') {
        // Card declined
        const failParams = new URLSearchParams({
          error: 'CARD_DECLINED',
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens
        });
        router.push(`/payment/fail?${failParams.toString()}`);
      } else if (cardNumber === '4000000000009995') {
        // Insufficient funds
        const failParams = new URLSearchParams({
          error: 'INSUFFICIENT_FUNDS',
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens
        });
        router.push(`/payment/fail?${failParams.toString()}`);
      } else if (cardNumber === '4000000000000069') {
        // Expired card
        const failParams = new URLSearchParams({
          error: 'EXPIRED_CARD',
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens
        });
        router.push(`/payment/fail?${failParams.toString()}`);
      } else if (cardNumber === '4000000000000127') {
        // Invalid card
        const failParams = new URLSearchParams({
          error: 'INVALID_CARD',
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens
        });
        router.push(`/payment/fail?${failParams.toString()}`);
      } else if (cardNumber.startsWith('5555')) {
        // Network error
        const failParams = new URLSearchParams({
          error: 'NETWORK_ERROR',
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens
        });
        router.push(`/payment/fail?${failParams.toString()}`);
      } else {
        // Default success for any other card
        const successParams = new URLSearchParams({
          plan: selectedPlan.name,
          amount: selectedPlan.price + '.00',
          tokens: selectedPlan.tokens,
          id: `TR${Date.now()}`
        });
        router.push(`/payment/success?${successParams.toString()}`);
      }
    } catch {
      // Network error
      const failParams = new URLSearchParams({
        error: 'NETWORK_ERROR',
        plan: selectedPlan.name,
        amount: selectedPlan.price + '.00',
        tokens: selectedPlan.tokens
      });
      router.push(`/payment/fail?${failParams.toString()}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const themeStyles = {
    bg: isDarkTheme 
      ? 'bg-gradient-to-br from-slate-900 via-purple-900/20 to-slate-900'
      : 'bg-gradient-to-br from-gray-50 via-blue-50/50 to-gray-50',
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
    <div className={`min-h-screen ${themeStyles.bg} relative overflow-hidden`}>
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-blue-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-cyan-500/30 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      {/* Header */}
      <div className="relative z-10">
        <div className="flex items-center justify-between p-6">
          {/* Back Button */}
          <button
            onClick={handleGoBack}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-gradient-to-r from-slate-600/20 to-gray-600/20 hover:from-slate-600/30 hover:to-gray-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-slate-500/25'
                : 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-lg hover:shadow-xl'
            }`}
          >
            ← Plan Seçimine Dön
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-3 rounded-xl transition-all duration-300 hover:scale-105 ${
              isDarkTheme
                ? 'bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-400 border border-yellow-500/30'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300'
            } backdrop-blur-md shadow-lg`}
          >
            {isDarkTheme ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </div>

        {/* Main Content */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center mb-12">
            <h1 className={`text-4xl md:text-5xl font-bold ${themeStyles.text} mb-6`}>
              Ödeme İşlemini Tamamla
            </h1>
            <p className={`text-xl ${themeStyles.subText} max-w-2xl mx-auto`}>
              AI Rehberim&apos;e katılmaya sadece bir adım kaldı! 🚀
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Order Summary */}
            <div className={`rounded-2xl border ${themeStyles.cardBg} p-8 shadow-xl h-fit`}>
              <h2 className={`text-2xl font-bold ${themeStyles.text} mb-6`}>Sipariş Özeti</h2>
              
              <div className={`border rounded-xl p-6 mb-6 ${
                isDarkTheme ? 'border-white/10 bg-slate-700/30' : 'border-gray-200 bg-gray-50/50'
              }`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className={`text-lg font-semibold ${themeStyles.text}`}>{selectedPlan.name} Plan</h3>
                    <p className={`text-sm ${themeStyles.subText}`}>{selectedPlan.tokens} token paketi</p>
                    {parseInt(selectedPlan.discount) > 0 && (
                      <div className="flex items-center mt-2 gap-2">
                        <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded-full">
                          %{selectedPlan.discount} İndirim
                        </span>
                        {selectedPlan.tercihDonemi === 'true' && (
                          <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full">
                            🎓 Tercih Dönemi
                          </span>
                        )}
                        <span className={`text-xs ${themeStyles.subText} line-through`}>
                          {selectedPlan.originalPrice}₺
                        </span>
                      </div>
                    )}

                  </div>
                  <div className="text-right">
                    <span className={`text-2xl font-bold ${themeStyles.text}`}>{selectedPlan.price}</span>
                    <span className={`text-lg ${themeStyles.subText} ml-1`}>{selectedPlan.period}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className={themeStyles.subText}>Alt Toplam</span>
                  <span className={themeStyles.text}>{(parseFloat(selectedPlan.price) / 1.2).toFixed(2)} ₺</span>
                </div>
                <div className="flex justify-between">
                  <span className={themeStyles.subText}>KDV (%20)</span>
                  <span className={themeStyles.text}>{(parseFloat(selectedPlan.price) * 0.2 / 1.2).toFixed(2)} ₺</span>
                </div>
                <div className={`flex justify-between text-xl font-bold pt-4 border-t ${
                  isDarkTheme ? 'border-white/20' : 'border-gray-200'
                }`}>
                  <span className={themeStyles.text}>Toplam</span>
                  <span className={themeStyles.text}>{parseFloat(selectedPlan.price).toFixed(2)} ₺</span>
                </div>
              </div>



              <div className={`mt-4 p-4 rounded-xl ${
                isDarkTheme ? 'bg-purple-500/20' : 'bg-purple-50'
              }`}>
                <div className="flex items-center">
                  <svg className="h-5 w-5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span className="ml-2 text-sm text-purple-600 font-medium">256-bit SSL şifreleme ile güvenli</span>
                </div>
              </div>
            </div>

            {/* Payment Form */}
            <div className={`rounded-2xl border ${themeStyles.cardBg} p-8 shadow-xl`}>
              <h2 className={`text-2xl font-bold ${themeStyles.text} mb-6`}>Ödeme Bilgileri</h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                    E-posta Adresi
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                    placeholder="ornek@email.com"
                    required
                  />
                </div>

                <div>
                  <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                    Kart Numarası
                  </label>
                  <input
                    type="text"
                    name="cardNumber"
                    value={formData.cardNumber}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                    placeholder="1234 5678 9012 3456"
                    maxLength={19}
                    autoComplete="cc-number"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                      Son Kullanma
                    </label>
                    <input
                      type="text"
                      name="expiryDate"
                      value={formData.expiryDate}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                      placeholder="AA/YY"
                      maxLength={5}
                      autoComplete="cc-exp"
                      required
                    />
                  </div>
                  <div>
                    <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                      CVC
                    </label>
                    <input
                      type="text"
                      name="cvc"
                      value={formData.cvc}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                      placeholder="123"
                      maxLength={3}
                      autoComplete="cc-csc"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                    Kart Sahibi Adı
                  </label>
                  <input
                    type="text"
                    name="cardholderName"
                    value={formData.cardholderName}
                    onChange={handleInputChange}
                    className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-200 ${themeStyles.inputBg} ${themeStyles.inputBorder} ${themeStyles.inputText} backdrop-blur-sm`}
                    placeholder="Ad Soyad"
                    autoComplete="cc-name"
                    required
                  />
                </div>

                <div className={`border-t pt-6 ${isDarkTheme ? 'border-white/20' : 'border-gray-200'}`}>
                  <div className="flex items-start mb-6">
                    <input 
                      type="checkbox" 
                      name="agreeToTerms"
                      checked={formData.agreeToTerms}
                      onChange={handleInputChange}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded mt-1"
                      required 
                    />
                    <label className={`ml-3 block text-sm ${themeStyles.subText}`}>
                      <a href="/terms" className="text-purple-500 hover:text-purple-400 font-medium">Kullanım Şartları</a>
                      {' '}ve{' '}
                      <a href="/privacy" className="text-purple-500 hover:text-purple-400 font-medium">Gizlilik Politikası</a>
                      &apos;nı kabul ediyorum
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={!formData.agreeToTerms || isProcessing}
                    className={`w-full py-4 px-6 rounded-xl text-lg font-semibold transition-all duration-300 hover:scale-105 ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600/80 to-blue-600/80 hover:from-purple-600 hover:to-blue-600 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-purple-500/25'
                        : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl'
                    } disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100`}
                  >
                    {isProcessing ? (
                      <div className="flex items-center justify-center">
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        İşleniyor...
                      </div>
                    ) : (
                      'Ödemeyi Tamamla'
                    )}
                  </button>

                  {/* Demo Information */}
                  <div className={`mt-4 p-4 rounded-xl ${
                    isDarkTheme ? 'bg-blue-500/20' : 'bg-blue-50'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center">
                        <svg className="h-5 w-5 text-blue-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-sm text-blue-600 font-medium">Demo Ödeme Modu</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDemoInfo(!showDemoInfo)}
                        className="text-blue-500 hover:text-blue-600 text-sm underline"
                      >
                        {showDemoInfo ? 'Gizle' : 'Test Kartları'}
                      </button>
                    </div>
                    {showDemoInfo && (
                      <div className="mt-3 space-y-2 text-xs">
                        <div className="grid grid-cols-1 gap-2">
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-green-600">4242 4242 4242 4242</span> - ✅ Başarılı ödeme
                          </div>
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-red-600">4000 0000 0000 0002</span> - ❌ Kart reddedildi
                          </div>
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-red-600">4000 0000 0000 9995</span> - ❌ Yetersiz bakiye
                          </div>
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-red-600">4000 0000 0000 0069</span> - ❌ Kartın süresi dolmuş
                          </div>
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-red-600">4000 0000 0000 0127</span> - ❌ Geçersiz kart
                          </div>
                          <div className={`p-2 rounded ${isDarkTheme ? 'bg-slate-700/50' : 'bg-white/50'}`}>
                            <span className="font-mono text-red-600">5555 ****</span> - ❌ Ağ hatası (5555 ile başlayan kartlar)
                          </div>
                        </div>
                        <p className={`text-xs ${themeStyles.subText} mt-2`}>
                          Son kullanma: Gelecekteki herhangi bir tarih (örn: 12/25), CVC: Herhangi bir 3 haneli sayı
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </form>

              <div className="mt-6 text-center">
                <p className={`text-xs ${themeStyles.subText}`}>
                  🔒 Ödeme bilgileriniz güvenli bir şekilde şifrelenmektedir
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<LoadingComponent />}>
      <PaymentContent />
    </Suspense>
  );
} 