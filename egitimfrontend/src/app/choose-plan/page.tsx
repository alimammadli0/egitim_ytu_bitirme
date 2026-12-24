'use client';

import { useRouter } from 'next/navigation';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useState } from 'react';

export default function ChoosePlanPage() {
  const router = useRouter();
  const { isDarkTheme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [proTokens, setProTokens] = useState(20);
  const isTercihDonemi = true; // Always apply Tercih Dönemi discount
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    organization: '',
    expectedUsers: '',
    message: ''
  });

  // Pro plan pricing with discounts
  const getProPricing = (tokenCount: number) => {
    const baseTokenPrice = 2.5; // 1 token = 2.5 TL
    let totalPrice = tokenCount * baseTokenPrice;
    let bulkDiscount = 0;
    
    // Bulk discounts
    if (tokenCount >= 50) {
      bulkDiscount = 20; // 20% discount for 50+ tokens
      totalPrice = totalPrice * 0.8;
    } else if (tokenCount >= 40) {
      bulkDiscount = 15; // 15% discount for 40+ tokens
      totalPrice = totalPrice * 0.85;
    } else if (tokenCount >= 30) {
      bulkDiscount = 10; // 10% discount for 30+ tokens
      totalPrice = totalPrice * 0.9;
    }

    const originalPrice = tokenCount * baseTokenPrice;
    
    // Apply Tercih Dönemi discount on top of bulk discount
    let finalPrice = totalPrice;
    let totalDiscount = bulkDiscount;
    
    if (isTercihDonemi) {
      finalPrice = totalPrice * 0.8; // Additional 20% off for Tercih Dönemi
      totalDiscount = Math.round(((originalPrice - finalPrice) / originalPrice) * 100);
    }
    
    return {
      price: Math.round(finalPrice),
      originalPrice: Math.round(originalPrice),
      discount: totalDiscount,
      bulkDiscount: bulkDiscount,
      tercihDonemiDiscount: isTercihDonemi ? 20 : 0
    };
  };

  const proPricing = getProPricing(proTokens);

  const handleGoBack = () => {
    if (isAuthenticated) {
      router.push('/chat');
    } else {
      router.push('/');
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Here you would typically send the form data to your backend
    alert('Talebiniz alındı! En kısa sürede size dönüş yapacağız.');
    setShowContactModal(false);
    setContactForm({ name: '', email: '', organization: '', expectedUsers: '', message: '' });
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
    priceText: isDarkTheme ? 'text-white' : 'text-gray-900',
    modalBg: isDarkTheme ? 'bg-slate-800' : 'bg-white',
    inputBg: isDarkTheme ? 'bg-slate-700 border-slate-600' : 'bg-white border-gray-300'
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
            {isAuthenticated ? '← Sohbete Dön' : '← Ana Sayfaya Dön'}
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className={`text-4xl md:text-5xl font-bold ${themeStyles.text} mb-6`}>
              Planınızı Seçin
            </h1>
            <p className={`text-xl ${themeStyles.subText} max-w-2xl mx-auto`}>
              İhtiyaçlarınıza uygun token paketi seçin ve AI Rehberim ile üniversite yolculuğunuza başlayın
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
            {/* Free Plan */}
            <div className={`relative rounded-2xl border ${themeStyles.cardBg} p-8 transition-all duration-300 hover:scale-105 shadow-xl flex flex-col`}>
              <div className="text-center mb-8">
                <h3 className={`text-2xl font-bold ${themeStyles.text} mb-4`}>Ücretsiz</h3>
                <div className="mb-2">
                  <span className={`text-5xl font-bold ${themeStyles.priceText}`}>0</span>
                  <span className={`text-lg ${themeStyles.subText} ml-1`}>₺</span>
                </div>
              </div>

              <ul className="space-y-4 mb-8 flex-1">
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>10 token hakkı</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Temel AI yardımı</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Üniversite bilgileri</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Mobil uygulama erişimi</p>
                </li>
              </ul>

              <button
                onClick={() => router.push('/chat')}
                className={`w-full py-3 px-6 rounded-xl text-sm font-semibold transition-all duration-300 hover:scale-105 mt-auto cursor-pointer ${
                  isDarkTheme
                    ? 'bg-gradient-to-r from-green-600/20 to-emerald-600/20 hover:from-green-600/30 hover:to-emerald-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-green-500/25'
                    : 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-lg hover:shadow-xl'
                }`}
              >
                Ücretsiz Başla
              </button>
            </div>

            {/* Pro Plan */}
            <div className={`relative rounded-2xl border ${themeStyles.cardBg} p-8 transition-all duration-300 hover:scale-105 ring-2 ring-purple-500 shadow-2xl flex flex-col`}>
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-2 text-sm font-medium rounded-full shadow-lg">
                  ⭐ En Popüler
                </span>
              </div>
              
              <div className="flex flex-col flex-1">
                <div className="text-center mb-4">
                  <h3 className={`text-2xl font-bold ${themeStyles.text} mb-4`}>Pro</h3>
                  <div className="mb-2">
                    {/* Fixed height container for discount to prevent card height changes */}
                    <div className="h-8 flex items-center justify-center mb-2">
                      {proPricing.discount > 0 && (
                        <div className="flex items-center justify-center gap-2">
                          <span className={`text-lg ${themeStyles.subText} line-through`}>{proPricing.originalPrice}₺</span>
                          <div className="flex gap-1">
                            {proPricing.bulkDiscount > 0 && (
                              <span className="bg-blue-500 text-white px-2 py-1 rounded-full text-xs font-bold">
                                %{proPricing.bulkDiscount} Toplu
                              </span>
                            )}
                            {proPricing.tercihDonemiDiscount > 0 && (
                              <span className="bg-red-500 text-white px-2 py-1 rounded-full text-xs font-bold">
                                %{proPricing.tercihDonemiDiscount} Tercih Dönemi
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <span className={`text-5xl font-bold ${themeStyles.priceText}`}>{proPricing.price}</span>
                    <span className={`text-lg ${themeStyles.subText} ml-1`}>₺</span>
                  </div>
                </div>

                {/* Message Slider */}
                <div className="mb-8">
                  <label className={`block text-sm font-medium ${themeStyles.text} mb-4`}>
                    Token Sayısı: {proTokens}
                  </label>
                  <div className="relative">
                    <input
                      type="range"
                      min="20"
                      max="50"
                      step="10"
                      value={proTokens}
                      onChange={(e) => setProTokens(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                    />
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>20</span>
                      <span>30</span>
                      <span>40</span>
                      <span>50</span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-4 mb-8 flex-1">
                  <li className="flex items-start">
                    <div className="flex-shrink-0 mr-3">
                      <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className={`text-sm ${themeStyles.subText}`}>Gelişmiş AI özellikleri</p>
                  </li>
                  <li className="flex items-start">
                    <div className="flex-shrink-0 mr-3">
                      <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className={`text-sm ${themeStyles.subText}`}>Öncelikli destek</p>
                  </li>
                  <li className="flex items-start">
                    <div className="flex-shrink-0 mr-3">
                      <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className={`text-sm ${themeStyles.subText}`}>Detaylı üniversite analizleri</p>
                  </li>
                  <li className="flex items-start">
                    <div className="flex-shrink-0 mr-3">
                      <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className={`text-sm ${themeStyles.subText}`}>Kişiselleştirilmiş öneriler</p>
                  </li>
                </ul>

                <button
                  onClick={() => {
                    const params = new URLSearchParams({
                      plan: 'Pro',
                      tokens: proTokens.toString(),
                      price: proPricing.price.toString(),
                      originalPrice: proPricing.originalPrice.toString(),
                      discount: proPricing.discount.toString(),
                      tercihDonemi: isTercihDonemi.toString()
                    });
                    router.push(`/payment?${params.toString()}`);
                  }}
                  className={`w-full py-3 px-6 rounded-xl text-sm font-semibold transition-all duration-300 hover:scale-105 mt-auto cursor-pointer ${
                    isDarkTheme
                      ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 hover:from-purple-600/30 hover:to-blue-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-purple-500/25'
                      : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl'
                  }`}
                >
                  Hemen Başla
                </button>
              </div>
            </div>

            {/* Premium Plan */}
            <div className={`relative rounded-2xl border ${themeStyles.cardBg} p-8 transition-all duration-300 hover:scale-105 shadow-xl flex flex-col`}>
              <div className="text-center mb-8">
                <h3 className={`text-2xl font-bold ${themeStyles.text} mb-4`}>Premium</h3>
                <p className={`text-sm ${themeStyles.subText}`}>Özel token paketi</p>
              </div>

              <ul className="space-y-4 mb-8 flex-1">
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Öğretmenler için toplu hesap</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Öğrenciler için özel hesaplar</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Esnek token paketleri</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>7/24 özel destek</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Özel entegrasyonlar</p>
                </li>
                <li className="flex items-start">
                  <div className="flex-shrink-0 mr-3">
                    <svg className="h-5 w-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className={`text-sm ${themeStyles.subText}`}>Özel fiyatlandırma</p>
                </li>
              </ul>

              <button
                onClick={() => setShowContactModal(true)}
                className={`w-full py-3 px-6 rounded-xl text-sm font-semibold transition-all duration-300 hover:scale-105 mt-auto cursor-pointer ${
                  isDarkTheme
                    ? 'bg-gradient-to-r from-orange-600/20 to-red-600/20 hover:from-orange-600/30 hover:to-red-600/30 text-white border border-white/10 backdrop-blur-md shadow-lg hover:shadow-orange-500/25'
                    : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white shadow-lg hover:shadow-xl'
                }`}
              >
                Bizimle İletişime Geçin
              </button>
            </div>
          </div>

          {/* Bottom Info */}
          <div className="text-center">
            <p className={`text-sm ${themeStyles.subText}`}>
              Tüm planlar esnek token sistemi ile çalışır. Tokenlarınız bittiğinde yeni paket satın alabilirsiniz.
            </p>
          </div>
        </div>
      </div>

      {/* Contact Modal */}
      {showContactModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className={`${themeStyles.modalBg} rounded-2xl p-8 max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl`}>
            <div className="flex justify-between items-center mb-6">
              <h2 className={`text-2xl font-bold ${themeStyles.text}`}>İletişim Formu</h2>
              <button
                onClick={() => setShowContactModal(false)}
                className={`text-gray-500 hover:text-gray-700 text-2xl cursor-pointer`}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div>
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  İsim Soyisim *
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeStyles.inputBg} ${themeStyles.text}`}
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  E-posta *
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeStyles.inputBg} ${themeStyles.text}`}
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  Kurum/Okul *
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.organization}
                  onChange={(e) => setContactForm({...contactForm, organization: e.target.value})}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeStyles.inputBg} ${themeStyles.text}`}
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  Beklenen Kullanıcı Sayısı *
                </label>
                <input
                  type="number"
                  required
                  value={contactForm.expectedUsers}
                  onChange={(e) => setContactForm({...contactForm, expectedUsers: e.target.value})}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeStyles.inputBg} ${themeStyles.text}`}
                />
              </div>
              
              <div>
                <label className={`block text-sm font-medium ${themeStyles.text} mb-2`}>
                  Mesaj
                </label>
                <textarea
                  rows={4}
                  value={contactForm.message}
                  onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
                  placeholder="İhtiyaçlarınızı ve beklentilerinizi belirtiniz..."
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 ${themeStyles.inputBg} ${themeStyles.text}`}
                />
              </div>
              
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
                  className={`cursor-pointer flex-1 py-2 px-4 rounded-lg border ${themeStyles.text} hover:bg-gray-50 hover:text-gray-700`}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="cursor-pointer flex-1 py-2 px-4 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 font-medium"
                >
                  Gönder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .slider {
          background: linear-gradient(90deg, #8b5cf6 0%, #3b82f6 100%);
        }
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #ffffff;
          cursor: pointer;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          border: 2px solid #8b5cf6;
        }
        .slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #ffffff;
          cursor: pointer;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          border: 2px solid #8b5cf6;
        }
      `}</style>
    </div>
  );
} 