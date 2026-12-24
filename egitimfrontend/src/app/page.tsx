"use client";

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from './hooks/useTheme';
import { useAuth } from './hooks/useAuth';

export default function LandingPage() {
  const { isDarkTheme, toggleTheme } = useTheme();
  const { user, signOut, isLoading, refreshSession } = useAuth();
  const router = useRouter();

  // Debug user state
  useEffect(() => {
  }, [user, isLoading]);

  // Check for session sync issues on mount
  useEffect(() => {
    const checkSessionSync = async () => {
      // Only check for session sync after initial loading is complete
      if (isLoading) {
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
          console.error('❌ Failed to refresh session on home page:', error);
        }
      }
    };

    checkSessionSync();
  }, [user, isLoading, refreshSession]);

  const handleToggleTheme = () => {
    toggleTheme();
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      // Stay on home page after logout
    } catch (error) {
      console.error('❌ Home page: Sign out error:', error);
    }
  };

  const handleChatClick = () => {
    router.push('/chat');
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 relative overflow-hidden ${
      isDarkTheme 
        ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white' 
        : 'bg-gradient-to-br from-blue-50 via-white to-indigo-50 text-gray-900'
    }`}>
      {/* Global Animated Background for Dark Mode */}
      {isDarkTheme && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          {/* Base radial gradients */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(168,85,247,0.1),transparent_40%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(59,130,246,0.1),transparent_40%)]"></div>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_60%,rgba(139,92,246,0.08),transparent_40%)]"></div>
          
          {/* Floating animated elements */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-gradient-to-r from-purple-500/8 to-pink-500/8 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-gradient-to-r from-blue-500/6 to-cyan-500/6 rounded-full blur-3xl animate-pulse delay-1000"></div>
          <div className="absolute bottom-1/4 left-1/6 w-72 h-72 bg-gradient-to-r from-indigo-500/7 to-purple-500/7 rounded-full blur-3xl animate-pulse delay-2000"></div>
          <div className="absolute bottom-0 right-1/3 w-64 h-64 bg-gradient-to-r from-cyan-500/5 to-blue-500/5 rounded-full blur-3xl animate-pulse delay-3000"></div>
          
          {/* Large rotating background elements */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-r from-purple-400/3 to-blue-400/3 rounded-full blur-3xl animate-slow-spin"></div>
          <div className="absolute top-1/3 left-1/3 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-indigo-400/4 to-cyan-400/4 rounded-full blur-3xl animate-slow-spin" style={{animationDirection: 'reverse', animationDuration: '45s'}}></div>
          
          {/* Subtle mesh overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(120,119,198,0.05),rgba(255,255,255,0))]"></div>
        </div>
      )}
      
      {/* All content with relative z-index */}
      <div className="relative z-10">
      {/* Header */}
      <header className={`shadow-sm border-b transition-colors duration-300 ${
        isDarkTheme 
          ? 'bg-slate-800/95 backdrop-blur-sm border-slate-700' 
          : 'bg-white border-gray-200'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <Link href="/" className="flex items-center space-x-3">
              <Image 
                src="/images/logowhite.png" 
                alt="AI Rehberim Logo" 
                width={40}
                height={40}
                className="object-contain"
                style={{ width: 'auto', height: '60px' }}
              />
              <h1 className={`text-2xl font-bold ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                AI Rehberim
              </h1>
            </Link>
            <div className="flex items-center space-x-4">
              <button
                onClick={handleToggleTheme}
                className={`p-2 rounded-lg transition-all duration-300 cursor-pointer ${
                  isDarkTheme
                    ? 'bg-slate-700 hover:bg-slate-600 text-yellow-400'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                }`}
                title={isDarkTheme ? 'Açık temaya geç' : 'Koyu temaya geç'}
              >
                {isDarkTheme ? (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                  </svg>
                )}
              </button>
              
              
              {user ? (
                // Authenticated user - show profile and chat button
                <div className="flex items-center space-x-4">
                  <Link 
                    href="/profile"
                    className={`flex items-center space-x-3 px-4 py-2 rounded-lg transition-all duration-200 hover:scale-[1.02] ${
                      isDarkTheme 
                        ? 'bg-slate-700/50 border border-slate-600/50 hover:bg-slate-600/50' 
                        : 'bg-gray-100 border border-gray-200 hover:bg-gray-200'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      isDarkTheme 
                        ? 'bg-gradient-to-r from-purple-500 to-blue-500' 
                        : 'bg-gradient-to-r from-blue-500 to-indigo-500'
                    }`}>
                      <span className="text-white text-sm font-medium">
                        {user.profile?.full_name ? user.profile.full_name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <div className={`text-sm font-medium ${
                        isDarkTheme ? 'text-white' : 'text-gray-900'
                      }`}>
                        {user.profile?.full_name || user.email.split('@')[0]}
                      </div>
                      <div className={`text-xs ${
                        isDarkTheme ? 'text-gray-400' : 'text-gray-600'
                      }`}>
                        {user.email}
                      </div>
                    </div>
                    <svg className={`w-4 h-4 ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                  
                  <button
                    onClick={handleChatClick}
                    className={`px-6 py-2 rounded-lg transition-all duration-300 cursor-pointer hover:scale-105 ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-500/25'
                    }`}
                  >
                    💬 Sohbet Et
                  </button>
                  
                  <button
                    onClick={handleSignOut}
                    className={`text-sm px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                      isDarkTheme 
                        ? 'text-gray-400 hover:text-gray-300 hover:bg-slate-700' 
                        : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'
                    }`}
                    title="Çıkış Yap"
                  >
                    Çıkış
                  </button>
                </div>
              ) : (
                // Non-authenticated user - show signin/signup buttons  
                <>
                  <Link href="/signin" className={`transition-colors cursor-pointer ${
                    isDarkTheme ? 'text-gray-300 hover:text-white' : 'text-gray-600 hover:text-gray-900'
                  }`}>
                    Giriş
                  </Link>
                  <Link href="/signup" className={`px-6 py-2 rounded-lg transition-colors cursor-pointer ${
                    isDarkTheme
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                  }`}>
                    Hesap Oluştur
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>
      {/* Main Content */}
      <main>
        {/* Hero */}
        <section className="relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className={`text-4xl md:text-5xl font-extrabold leading-tight mb-6 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  Türkiye&apos;nin en kapsamlı AI üniversite rehberi
                </h2>
                <p className={`text-lg md:text-xl mb-8 ${isDarkTheme ? 'text-gray-300' : 'text-gray-700'}`}>
                  YÖK Atlas verileri ile desteklenen akıllı asistanımız; tercih listesi oluşturma, bölüm ekleme, liste hakkında sohbet ve genel üniversite sorularınızda size rehberlik eder.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => user ? router.push('/chat') : router.push('/signup')}
                    className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 hover:scale-105 ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-500/25'
                    }`}
                  >
                    {user ? 'Sohbete Başla' : 'Hemen Kaydol'}
                  </button>
                  <button
                    onClick={() => router.push('/choose-plan')}
                    className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 ${
                      isDarkTheme
                        ? 'bg-slate-800/60 hover:bg-slate-700/60 text-white border border-slate-700'
                        : 'bg-white hover:bg-gray-50 text-gray-800 border border-gray-200'
                    }`}
                  >
                    Planları Gör
                  </button>
                </div>
                <div className="mt-6 flex items-center gap-4 text-sm">
                  <div className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>⚡ 10 ücretsiz token ile başlayın</div>
                  <div className={`${isDarkTheme ? 'text-gray-500' : 'text-gray-400'}`}>•</div>
                  <div className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>📄 Sohbet ve listeyi PDF olarak dışa aktarın</div>
                </div>
              </div>
              <div className="relative">
                <div className={`rounded-3xl p-6 border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-2xl backdrop-blur-xl`}>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`text-sm font-semibold ${isDarkTheme ? 'text-purple-200' : 'text-purple-600'}`}>Hızlı Başlangıç</div>
                    <div className={`text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`}>AI Rehberim</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className={`p-4 rounded-2xl border ${isDarkTheme ? 'bg-purple-500/10 border-purple-400/30' : 'bg-purple-50 border-purple-200'}`}>
                      <div className="text-lg mb-1">🎯</div>
                      <div className="text-sm font-semibold">Tercih Listesi Oluştur</div>
                      <div className={`text-xs mt-1 ${isDarkTheme ? 'text-purple-200/80' : 'text-purple-700/80'}`}>Kriterlerinize göre 20+ öneri</div>
                    </div>
                    <div className={`p-4 rounded-2xl border ${isDarkTheme ? 'bg-blue-500/10 border-blue-400/30' : 'bg-blue-50 border-blue-200'}`}>
                      <div className="text-lg mb-1">➕</div>
                      <div className="text-sm font-semibold">Listeye Bölüm Ekle</div>
                      <div className={`text-xs mt-1 ${isDarkTheme ? 'text-blue-200/80' : 'text-blue-700/80'}`}>Binlerce bölüm arasından seç</div>
                    </div>
                    <div className={`p-4 rounded-2xl border ${isDarkTheme ? 'bg-cyan-500/10 border-cyan-400/30' : 'bg-cyan-50 border-cyan-200'}`}>
                      <div className="text-lg mb-1">💬</div>
                      <div className="text-sm font-semibold">Liste Hakkında Sohbet</div>
                      <div className={`text-xs mt-1 ${isDarkTheme ? 'text-cyan-200/80' : 'text-cyan-700/80'}`}>Avantaj/dezavantaj analizi</div>
                    </div>
                    <div className={`p-4 rounded-2xl border ${isDarkTheme ? 'bg-emerald-500/10 border-emerald-400/30' : 'bg-emerald-50 border-emerald-200'}`}>
                      <div className="text-lg mb-1">🧠</div>
                      <div className="text-sm font-semibold">Normal Sohbet</div>
                      <div className={`text-xs mt-1 ${isDarkTheme ? 'text-emerald-200/80' : 'text-emerald-700/80'}`}>Genel danışmanlık</div>
                    </div>
                  </div>
                  <div className={`mt-4 text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>Üniversite rehberi, sürükle-bırak sıralama ve PDF dışa aktarma dahildir.</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <h3 className={`text-2xl md:text-3xl font-bold mb-6 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>Öne Çıkan Özellikler</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">🏛️</div>
                <div className="font-semibold mb-1">Üniversite Rehberi</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Kampüs, yurt ve şehir bilgileriyle ayrıntılı arama yapın.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">🧩</div>
                <div className="font-semibold mb-1">Tercih Listesi Paneli</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>AI önerilerini sürükle-bırak ile sıralayın, düzenleyin ve kaydedin.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">📄</div>
                <div className="font-semibold mb-1">PDF/JSON Dışa Aktarma</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Sohbetinizi ve tercih listenizi tek tıkla paylaşılabilir dosyalara dönüştürün.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">🧮</div>
                <div className="font-semibold mb-1">Token Sistemi</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Ücretsiz başlayın, ihtiyacınıza göre uygun fiyatlı token paketleriyle devam edin.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">🌗</div>
                <div className="font-semibold mb-1">Koyu/Açık Tema</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Göz yormayan, modern arayüz.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-2xl mb-2">🗂️</div>
                <div className="font-semibold mb-1">Sohbet Geçmişi</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Oturumlarınız otomatik kaydedilir, istediğiniz an geri dönün.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Deep Dive: Tercih Listesi Oluştur */}
        <section>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="mb-8">
              <h3 className={`text-2xl md:text-3xl font-bold mb-3 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                Tercih Listesi Oluştur — Sizi öne geçirir
              </h3>
              <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-700'} text-base`}>
                Hiçbir rehberlik platformunun sunmadığı şekilde, kriterlerinizi toplayıp YÖK Atlas verileriyle eşleştirir,
                4 kategoride (Güvenli, Gerçekçi, Zor, Riskli) dengeli bir liste üretir. Üstelik sürükle-bırak ile
                düzenleyebilir, PDF olarak indirebilir ve listeniz hakkında anında sohbet ederek iyileştirebilirsiniz.
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-8">
              {/* Left: Value bullets */}
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <ul className="space-y-4 text-sm">
                  <li className="flex gap-3">
                    <span>📚</span>
                    <div>
                      <div className="font-semibold">Veri temelli ve şeffaf</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>YÖK Atlas verileri ve tercih kriterlerinizle oluşturulur; puan türü, sıralama, şehir, dil, burs gibi filtreler desteklenir.</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span>🧭</span>
                    <div>
                      <div className="font-semibold">Dengeli öneri dağılımı</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Öneriler Güvenli / Gerçekçi / Zor / Riskli olarak gruplanır; hem hedef hem de güvenli seçenekler yan yana sunulur.</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span>🖱️</span>
                    <div>
                      <div className="font-semibold">Sürükle-bırak ve kişisel düzen</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Önerileri kolayca yeniden sıralayın. Kendi sıralamanız kaydedilir ve isterseniz tek tıkla varsayılan sıralamaya dönebilirsiniz.</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span>💬</span>
                    <div>
                      <div className="font-semibold">Listenizle sohbet edin</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>“Liste hakkında sohbet” modu ile artı/eksi analizi yapın, alternatif öneriler isteyin, belirli bölümleri ekleyip çıkarın.</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span>📄</span>
                    <div>
                      <div className="font-semibold">PDF/JSON dışa aktarma</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Paylaşmak veya yazdırmak için listenizi ve sohbetinizi birkaç saniyede dışa aktarın.</p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span>🔒</span>
                    <div>
                      <div className="font-semibold">Güvenli ve adil token sistemi</div>
                      <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Sadece başarılı AI yanıtlarında 1 token kullanılır. Bağlantı hatası gibi durumlarda token düşmez.</p>
                    </div>
                  </li>
                </ul>
                <div className="mt-6">
                  <button
                    onClick={() => router.push('/chat')}
                    className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 hover:scale-105 ${
                      isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-500/25'
                    }`}
                  >
                    Listenizi 1 dakikada oluşturun
                  </button>
                </div>
              </div>

              {/* Right: Visual explainer */}
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/50 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}> 
                <div className="mb-4">
                  <div className="text-sm font-semibold mb-2">Örnek çıktı</div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className={`px-2 py-1 rounded-full border ${isDarkTheme ? 'text-green-300 bg-green-900/20 border-green-700/40' : 'text-green-700 bg-green-50 border-green-200'}`}>Güvenli Tercih</span>
                    <span className={`px-2 py-1 rounded-full border ${isDarkTheme ? 'text-blue-300 bg-blue-900/20 border-blue-700/40' : 'text-blue-700 bg-blue-50 border-blue-200'}`}>Gerçekçi Tercih</span>
                    <span className={`px-2 py-1 rounded-full border ${isDarkTheme ? 'text-orange-300 bg-orange-900/20 border-orange-700/40' : 'text-orange-700 bg-orange-50 border-orange-200'}`}>Zor Tercih</span>
                    <span className={`px-2 py-1 rounded-full border ${isDarkTheme ? 'text-red-300 bg-red-900/20 border-red-700/40' : 'text-red-700 bg-red-50 border-red-200'}`}>Riskli Tercih</span>
                  </div>
                </div>
                <div className={`rounded-xl p-4 border ${isDarkTheme ? 'bg-slate-900/50 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-sm font-semibold">Bilgisayar Mühendisliği</div>
                    <div className={`text-[10px] px-2 py-0.5 rounded-full ${isDarkTheme ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40' : 'bg-purple-100 text-purple-700 border border-purple-200'}`}>SAY • %50 Burs • İstanbul</div>
                  </div>
                  <div className={`text-xs ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Min. Puan: 402.45 • Sıralama: 24.300 • Dil: İngilizce</div>
                </div>
                <div className={`mt-3 rounded-xl p-4 border ${isDarkTheme ? 'bg-slate-900/50 border-slate-700' : 'bg-gray-50 border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-sm font-semibold">Yapay Zeka Mühendisliği</div>
                    <div className={`text-[10px] px-2 py-0.5 rounded-full ${isDarkTheme ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'}`}>SAY • Devlet • Ankara</div>
                  </div>
                  <div className={`text-xs ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Min. Puan: 410.20 • Sıralama: 18.900 • Dil: Türkçe</div>
                </div>
                <div className="mt-4 text-xs">
                  <div className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>Sürükle-bırak ile sıralayın • PDF indirin • Liste hakkında sohbet edin</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h3 className={`text-2xl md:text-3xl font-bold mb-8 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>Nasıl Çalışır?</h3>
            <div className="grid md:grid-cols-3 gap-6">
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-xl mb-3">1️⃣ Kayıt ol / Giriş yap</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Hesabınızı oluşturun ve ücretsiz tokenlarınızla başlayın.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-xl mb-3">2️⃣ Modu seçin</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Tercih listesi oluşturun, listeye bölüm ekleyin veya listeniz hakkında sohbet edin.</p>
              </div>
              <div className={`p-6 rounded-2xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} shadow-md`}>
                <div className="text-xl mb-3">3️⃣ Listeyi düzenleyin</div>
                <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} text-sm`}>Sürükle-bırak ile sıralayın, şehir/dil/burs filtreleriyle kişiselleştirin, PDF olarak indirin.</p>
              </div>
            </div>
            <div className="mt-8 flex justify-center">
              <button
                onClick={() => router.push('/chat')}
                className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 hover:scale-105 ${
                  isDarkTheme
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-500/25'
                }`}
              >
                Şimdi Deneyin
              </button>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h3 className={`text-2xl md:text-3xl font-bold mb-6 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>Sık Sorulan Sorular</h3>
            <div className="space-y-4">
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Ücretsiz başlangıçta neler var?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>10 token ile başlarsınız. Sohbet, üniversite rehberi ve temel önerileri deneyimleyebilirsiniz. Kredi kartı zorunlu değildir.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Tercih listemi dışa aktarabilir miyim?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Evet. Sohbeti ve öneri listenizi PDF veya JSON olarak indirebilirsiniz.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Tokenlarım biterse ne olur?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Sohbet üstünde kalan token sayınızı görürsünüz. İstediğiniz zaman yeni paket satın alabilirsiniz. Başarısız yanıtlar için token düşmeyiz.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Tercih listesi önerileri nasıl oluşturuluyor?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Puan türü, hedef sıralama aralığı, şehir/dil/burs tercihleri ve seçtiğiniz bölümler ile YÖK Atlas verileri eşleştirilir. Çıktı; Güvenli/ Gerçekçi/ Zor/ Riskli kategorilerine dengeli dağıtılır.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Öneriler ne kadar güvenilir?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Öneriler YÖK Atlas verileri ve girdiğiniz kriterlere dayanır. Varsayımlar şeffaftır; listenizi sohbetle gözden geçirip dilediğiniz gibi düzenleyebilirsiniz.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Hangi puan türlerini destekliyorsunuz?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>EA, SAY, SÖZ, DİL ve TYT puan türleri desteklenir. Her öneride puan türü ve min. puan bilgisi görünür.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Tercihlerim değişirse listeyi tekrar oluşturabilir miyim?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Evet. Kriterleri güncelleyip yeniden liste üretebilir, listenizi sohbetle iteratif şekilde geliştirebilirsiniz.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Verilerim güvende mi?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Hesabınıza ait sohbetler ve listeler sizin profilinizde saklanır. Dilediğiniz an silebilir, dışa aktarabilir veya düzenleyebilirsiniz.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Her seferinde aynı öneriler mi gelir?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Kriterler aynıysa öneriler benzer olabilir; ancak sohbetle yönlendirdiğinizde farklı kombinasyonlar üretilebilir. Manuel sıralamanız (kişisel düzen) korunur.</p>
              </details>
              <details className={`group rounded-xl border ${isDarkTheme ? 'bg-slate-800/40 border-slate-700' : 'bg-white/80 border-gray-200'} p-5`}>
                <summary className={`flex items-center justify-between cursor-pointer list-none ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  <span>Ücretsiz plan yeterli mi, kaç token gerekir?</span>
                  <span className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>+</span>
                </summary>
                <p className={`mt-3 text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>Tipik akışta bir liste üretimi 1 token, liste hakkında 1-2 soru daha 1-2 token kullanır. İlk 10 token çoğu öğrenci için denemeye fazlasıyla yeterlidir.</p>
              </details>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="py-12">
          <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 rounded-3xl border ${isDarkTheme ? 'bg-slate-800/60 border-slate-700' : 'bg-white/70 border-gray-200'} p-8 text-center shadow-xl`}>
            <h4 className={`text-2xl font-bold mb-3 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>Hazır mısınız?</h4>
            <p className={`${isDarkTheme ? 'text-gray-300' : 'text-gray-600'} mb-6`}>Binlerce bölüm ve yüzlerce üniversite arasından doğru seçimi, AI ile birlikte yapın.</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => router.push('/chat')}
                className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 hover:scale-105 ${
                  isDarkTheme
                    ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 shadow-lg hover:shadow-purple-500/25'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-700 hover:to-indigo-700 shadow-lg hover:shadow-blue-500/25'
                }`}
              >
                Sohbete Git
              </button>
              <button
                onClick={() => router.push('/choose-plan')}
                className={`cursor-pointer px-6 py-3 rounded-xl font-semibold transition-all duration-300 ${
                  isDarkTheme
                    ? 'bg-slate-800/60 hover:bg-slate-700/60 text-white border border-slate-700'
                    : 'bg-white hover:bg-gray-50 text-gray-800 border border-gray-200'
                }`}
              >
                Planları İncele
              </button>
            </div>
          </div>
        </section>
      </main>

      
      {/* Footer */}
      <footer className={`text-white py-12 transition-colors duration-300 ${
        isDarkTheme ? 'bg-slate-950' : 'bg-black'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-3 mb-4">
                <Image 
                  src="/images/logo2.png" 
                  alt="AI Rehberim Logo" 
                  width={42}
                  height={42}
                  className="object-contain"
                />
                <span className="text-lg font-bold">AI Rehberim</span>
              </div>
              <p className="text-gray-400">Türkiye&apos;nin en kapsamlı AI destekli üniversite rehberlik platformu.</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">Platform</h3>
              <ul className="space-y-2 text-gray-400">
                <li>
                  <button 
                    onClick={() => {}}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Nasıl Çalışır?
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => {}}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Özellikler
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">Destek</h3>
              <ul className="space-y-2 text-gray-400">
                <li>
                  <button 
                    onClick={() => {}}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    İletişim
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => {}}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    SSS
                  </button>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors cursor-pointer">
                    Kullanım Koşulları
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-4">İletişim</h3>
              <ul className="space-y-2 text-gray-400">
                <li>
                  <a 
                    href="mailto:info@airehberim.com"
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    info@airehberim.com
                  </a>
                </li>
                <li className="flex items-center space-x-2">
                  <span>📍</span>
                  <span>İstanbul, Türkiye</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
            <p>&copy; 2025 AI Rehberim. Tüm hakları saklıdır.</p>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
} 