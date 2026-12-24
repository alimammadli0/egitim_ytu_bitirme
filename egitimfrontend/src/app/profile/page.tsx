'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { createClient, ChatDatabase } from '../utils/supabase';
import AuthGuard from '../components/AuthGuard';

interface ProfileData {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface UserPreferences {
  score_type_rankings: Record<string, number>;
  score_types?: string[];
  score_type_departments?: Record<string, string[]>;
  score_type_careers?: Record<string, string>;
  university_type: string;
  cities?: string[];
  languages?: string[];
  scholarship_types?: string[];
}

interface Recommendation {
  id?: number;
  university: string;
  department: string;
  faculty: string;
  city: string;
  ranking: number;
  score_type: string;
  min_score: string;
  language: string;
  scholarship_type: string;
  university_type: string;
  category: string;
  custom_order?: number;
}

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const { isDarkTheme } = useTheme();
  const router = useRouter();
  const supabase = createClient();
  const chatDatabase = useMemo(() => new ChatDatabase(), []);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // Data management states
  const [userPreferences, setUserPreferences] = useState<UserPreferences | null>(null);
  const [userRecommendations, setUserRecommendations] = useState<Recommendation[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isDeletingRecommendations, setIsDeletingRecommendations] = useState(false);
  const [isDeletingPreferences, setIsDeletingPreferences] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<'recommendations' | 'preferences' | null>(null);
  
  const [formData, setFormData] = useState({
    fullName: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [activeTab, setActiveTab] = useState<'general' | 'password' | 'data'>('general');

  // Load profile data when component mounts
  useEffect(() => {
    const loadProfile = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (error && error.code === 'PGRST116') {
          // Profile doesn't exist, create a basic one
          const { data: newProfile, error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              full_name: user.email?.split('@')[0] || 'User',
              avatar_url: null,
              created_at: new Date().toISOString(),
              message_count: 5
            })
            .select()
            .single();

          if (insertError) {
            console.error('Error creating profile:', insertError);
            setError('Profil oluşturulamadı');
          } else {
            setProfile(newProfile);
            setFormData(prev => ({ ...prev, fullName: newProfile.full_name || '' }));
          }
        } else if (error) {
          console.error('Error loading profile:', error);
          setError('Profil yüklenemedi');
        } else {
          setProfile(data);
          setFormData(prev => ({ ...prev, fullName: data.full_name || '' }));
        }
      } catch {
        console.error('Error in loadProfile');
        setError('Profil yüklenirken bir hata oluştu');
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [user, supabase]);

  // Load user data (preferences and recommendations) when data tab is active
  useEffect(() => {
    const loadUserData = async () => {
      if (!user || activeTab !== 'data') return;

      try {
        setIsLoadingData(true);
        
        // Load preferences
        const { preferences, error: prefsError } = await chatDatabase.getUserPreferences();
        if (prefsError) {
          console.error('Error loading preferences:', prefsError);
        } else {
          setUserPreferences(preferences);
        }

        // Load recommendations
        const { recommendations, error: recsError } = await chatDatabase.getUserRecommendations();
        if (recsError) {
          console.error('Error loading recommendations:', recsError);
        } else {
          setUserRecommendations(recommendations || []);
        }
      } catch (error) {
        console.error('Error loading user data:', error);
        setError('Veriler yüklenirken bir hata oluştu');
      } finally {
        setIsLoadingData(false);
      }
    };

    loadUserData();
  }, [user, activeTab, chatDatabase]);

  const handleDeleteRecommendations = () => {
    setShowDeleteConfirm('recommendations');
  };

  const handleDeletePreferences = () => {
    setShowDeleteConfirm('preferences');
  };

  const confirmDeleteRecommendations = async () => {
    try {
      setIsDeletingRecommendations(true);
      setError('');
      setShowDeleteConfirm(null);
      
      const { success } = await chatDatabase.deleteUserRecommendations();
      
      if (success) {
        setUserRecommendations([]);
        setSuccess('Öneri listesi başarıyla silindi');
      } else {
        setError('Öneri listesi silinirken bir hata oluştu. Lütfen daha sonra tekrar deneyin.');
      }
    } catch (error) {
      setError('Öneri listesi silinirken bir hata oluştu');
      console.error('Delete recommendations error:', error);
    } finally {
      setIsDeletingRecommendations(false);
    }
  };

  const confirmDeletePreferences = async () => {
    try {
      setIsDeletingPreferences(true);
      setError('');
      setShowDeleteConfirm(null);
      
      const { success} = await chatDatabase.deleteUserPreferences();
      
      if (success) {
        setUserPreferences(null);
        setUserRecommendations([]);
        setSuccess('Tercih ve öneri listesi başarıyla silindi');
      } else {
        setError('Tercih listesi silinirken bir hata oluştu: ');
      }
    } catch (error) {
      setError('Tercih listesi silinirken bir hata oluştu');
      console.error('Delete preferences error:', error);
    } finally {
      setIsDeletingPreferences(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;

    setIsUpdating(true);
    setError('');
    setSuccess('');

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: formData.fullName.trim() })
        .eq('id', user.id)
        .select()
        .single();

      if (error) {
        setError('Profil güncellenemedi. Lütfen daha sonra tekrar deneyin.');
      } else {
        setProfile(data);
        setSuccess('Profil başarıyla güncellendi!');
      }
    } catch {
      setError('Profil güncellenirken bir hata oluştu');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.newPassword.length < 6) {
      setError('Yeni şifre en az 6 karakter olmalıdır');
      return;
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setError('Yeni şifreler eşleşmiyor');
      return;
    }

    setIsUpdating(true);
    setError('');
    setSuccess('');

    try {
      const { error } = await supabase.auth.updateUser({
        password: formData.newPassword
      });

      if (error) {
        setError('Şifre değiştirilemedi. Lütfen daha sonra tekrar deneyin.');
      } else {
        setSuccess('Şifre başarıyla değiştirildi!');
        setFormData(prev => ({ 
          ...prev, 
          currentPassword: '', 
          newPassword: '', 
          confirmPassword: '' 
        }));
      }
    } catch {
      setError('Şifre değiştirilirken bir hata oluştu');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push('/');
    } catch (error) {
      console.error('Sign out error:', error);
      setError('Çıkış yapılırken bir hata oluştu');
    }
  };

  return (
    <AuthGuard>
      <div className={`min-h-screen transition-all duration-300 ${
        isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        {/* Header */}
        <div className={`border-b ${
          isDarkTheme ? 'border-slate-700 bg-slate-800/50' : 'border-gray-200 bg-white/80'
        } backdrop-blur-sm`}>
          <div className="max-w-4xl mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => router.back()}
                  className={`p-2 rounded-lg transition-colors ${
                    isDarkTheme 
                      ? 'hover:bg-slate-700 text-gray-300' 
                      : 'hover:bg-gray-100 text-gray-600'
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <h1 className={`text-2xl font-bold ${
                  isDarkTheme ? 'text-white' : 'text-gray-900'
                }`}>
                  Profil Ayarları
                </h1>
              </div>
              <button
                onClick={handleSignOut}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  isDarkTheme
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-red-500 hover:bg-red-600 text-white'
                }`}
              >
                Çıkış Yap
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Profile Header */}
          <div className={`rounded-2xl p-6 mb-8 transition-all duration-300 ${
            isDarkTheme 
              ? 'bg-slate-800/50 border border-slate-700/50' 
              : 'bg-white border border-gray-200'
          } backdrop-blur-sm ${isLoading ? 'opacity-50' : 'opacity-100'}`}>
            <div className="flex items-center space-x-4">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold text-white ${
                isDarkTheme 
                  ? 'bg-gradient-to-r from-purple-500 to-blue-500' 
                  : 'bg-gradient-to-r from-blue-500 to-indigo-500'
              }`}>
                {profile?.full_name 
                  ? profile.full_name.charAt(0).toUpperCase() 
                  : user?.email?.charAt(0).toUpperCase() || 'U'
                }
              </div>
              <div>
                <h2 className={`text-xl font-semibold ${
                  isDarkTheme ? 'text-white' : 'text-gray-900'
                }`}>
                  {profile?.full_name || user?.email?.split('@')[0] || 'Kullanıcı'}
                </h2>
                <p className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>
                  {user?.email}
                </p>
                <p className={`text-sm ${isDarkTheme ? 'text-gray-500' : 'text-gray-500'}`}>
                  Üyelik Tarihi: {profile?.created_at ? new Date(profile.created_at).toLocaleDateString('tr-TR') : 'Bilinmiyor'}
                </p>
              </div>
              {isLoading && (
                <div className="ml-auto">
                  <div className={`animate-spin rounded-full h-6 w-6 border-b-2 ${
                    isDarkTheme ? 'border-purple-500' : 'border-blue-500'
                  }`}></div>
                </div>
              )}
            </div>
          </div>

          {/* Rest of the content with opacity transition during loading */}
          <div className={`transition-opacity duration-300 ${isLoading ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
            {/* Tabs */}
            <div className="mb-6">
              <div className={`border-b ${isDarkTheme ? 'border-slate-700' : 'border-gray-200'}`}>
                <nav className="flex space-x-8">
                  <button
                    onClick={() => setActiveTab('general')}
                    className={`py-3 px-1 font-medium text-sm border-b-2 transition-colors ${
                      activeTab === 'general'
                        ? isDarkTheme
                          ? 'border-purple-500 text-purple-400'
                          : 'border-blue-500 text-blue-600'
                        : isDarkTheme
                          ? 'border-transparent text-gray-400 hover:text-gray-300'
                          : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Genel Bilgiler
                  </button>
                  <button
                    onClick={() => setActiveTab('password')}
                    className={`py-3 px-1 font-medium text-sm border-b-2 transition-colors ${
                      activeTab === 'password'
                        ? isDarkTheme
                          ? 'border-purple-500 text-purple-400'
                          : 'border-blue-500 text-blue-600'
                        : isDarkTheme
                          ? 'border-transparent text-gray-400 hover:text-gray-300'
                          : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Şifre Değiştir
                  </button>
                  <button
                    onClick={() => setActiveTab('data')}
                    className={`py-3 px-1 font-medium text-sm border-b-2 transition-colors ${
                      activeTab === 'data'
                        ? isDarkTheme
                          ? 'border-purple-500 text-purple-400'
                          : 'border-blue-500 text-blue-600'
                        : isDarkTheme
                          ? 'border-transparent text-gray-400 hover:text-gray-300'
                          : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Verilerim
                  </button>
                </nav>
              </div>
            </div>

            {/* Error/Success Messages */}
            {error && (
              <div className="mb-6 p-4 rounded-xl bg-red-900/20 border border-red-700/50 text-red-200">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium">{error}</span>
                </div>
              </div>
            )}

            {success && (
              <div className="mb-6 p-4 rounded-xl bg-green-900/20 border border-green-700/50 text-green-200">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-sm font-medium">{success}</span>
                </div>
              </div>
            )}

            {/* Content */}
            <div className={`rounded-2xl p-6 ${
              isDarkTheme 
                ? 'bg-slate-800/50 border border-slate-700/50' 
                : 'bg-white border border-gray-200'
            } backdrop-blur-sm`}>
              {activeTab === 'general' && (
                <form onSubmit={handleUpdateProfile} className="space-y-6">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDarkTheme ? 'text-gray-200' : 'text-gray-700'
                    }`}>
                      Ad Soyad
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="Adınızı ve soyadınızı girin"
                    />
                  </div>

                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDarkTheme ? 'text-gray-200' : 'text-gray-700'
                    }`}>
                      E-posta
                    </label>
                    <input
                      type="email"
                      value={user?.email || ''}
                      disabled
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 ${
                        isDarkTheme 
                          ? 'bg-slate-700/30 border-slate-600 text-gray-400' 
                          : 'bg-gray-50 border-gray-300 text-gray-500'
                      } cursor-not-allowed`}
                    />
                    <p className={`text-xs mt-1 ${isDarkTheme ? 'text-gray-500' : 'text-gray-500'}`}>
                      E-posta adresi değiştirilemez
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className={`px-6 py-3 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] ${
                        isDarkTheme
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700'
                          : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                      } ${isUpdating ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      {isUpdating ? 'Güncelleniyor...' : 'Güncelle'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handleChangePassword} className="space-y-6">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDarkTheme ? 'text-gray-200' : 'text-gray-700'
                    }`}>
                      Yeni Şifre
                    </label>
                    <input
                      type="password"
                      name="newPassword"
                      value={formData.newPassword}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="En az 6 karakter"
                      required
                    />
                  </div>

                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDarkTheme ? 'text-gray-200' : 'text-gray-700'
                    }`}>
                      Yeni Şifre Tekrar
                    </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 rounded-xl border transition-all duration-300 focus:ring-2 focus:ring-offset-2 ${
                        isDarkTheme 
                          ? 'bg-slate-700/50 border-slate-600 text-white placeholder-gray-400 focus:border-purple-500 focus:ring-purple-500/50' 
                          : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500 focus:border-blue-500 focus:ring-blue-500/50'
                      }`}
                      placeholder="Yeni şifrenizi tekrar girin"
                      required
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className={`px-6 py-3 rounded-xl font-semibold text-white transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98] ${
                        isDarkTheme
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700'
                          : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700'
                      } ${isUpdating ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      {isUpdating ? 'Değiştiriliyor...' : 'Şifre Değiştir'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'data' && (
                <div className="space-y-6">
                  {isLoadingData ? (
                    <div className="flex items-center justify-center py-12">
                      <div className={`animate-spin rounded-full h-8 w-8 border-b-2 ${
                        isDarkTheme ? 'border-purple-500' : 'border-blue-500'
                      }`}></div>
                      <span className={`ml-3 ${isDarkTheme ? 'text-gray-300' : 'text-gray-600'}`}>
                        Veriler yükleniyor...
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* Preferences Section */}
                      <div className={`p-6 rounded-xl ${
                        isDarkTheme 
                          ? 'bg-slate-700/30 border border-slate-600/50' 
                          : 'bg-gray-50 border border-gray-200'
                      }`}>
                        <div className="flex items-center justify-between mb-4">
                          <h3 className={`text-lg font-semibold ${
                            isDarkTheme ? 'text-white' : 'text-gray-900'
                          }`}>
                            📋 Tercih Bilgilerim
                          </h3>
                          <button
                            onClick={handleDeletePreferences}
                            disabled={isDeletingPreferences}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                              isDarkTheme
                                ? 'bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-700/50'
                                : 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200'
                            } ${isDeletingPreferences ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
                          >
                            {isDeletingPreferences ? 'Siliniyor...' : 'Tercihleri Sil'}
                          </button>
                        </div>
                        
                        {userPreferences ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {/* Score Types & Rankings Combined */}
                            {((userPreferences.score_types || []).length > 0 || Object.keys(userPreferences.score_type_rankings || {}).length > 0) && (
                              <div className={`p-4 rounded-lg ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <h4 className={`font-semibold mb-3 text-sm ${
                                  isDarkTheme ? 'text-white' : 'text-gray-900'
                                }`}>
                                  📊 Puan Türleri & Sıralamalar
                                </h4>
                                {(userPreferences.score_types || []).length > 0 && (
                                  <div className="mb-3">
                                    <div className="flex flex-wrap gap-1">
                                      {(userPreferences.score_types || []).map((scoreType: string, index: number) => (
                                        <span key={index} className={`px-2 py-1 rounded text-xs font-medium ${
                                          isDarkTheme 
                                            ? 'bg-blue-900/30 text-blue-400' 
                                            : 'bg-blue-100 text-blue-800'
                                        }`}>
                                          {scoreType}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {userPreferences.score_type_rankings && Object.keys(userPreferences.score_type_rankings).length > 0 && (
                                  <div className="space-y-1">
                                    {Object.entries(userPreferences.score_type_rankings).map(([scoreType, ranking]: [string, number], index: number) => (
                                      <div key={index} className="flex items-center justify-between text-xs">
                                        <span className={`${
                                          isDarkTheme ? 'text-gray-300' : 'text-gray-600'
                                        }`}>
                                          {scoreType}
                                        </span>
                                        <span className={`px-1 py-0.5 rounded text-xs ${
                                          isDarkTheme 
                                            ? 'bg-purple-900/30 text-purple-400' 
                                            : 'bg-purple-100 text-purple-700'
                                        }`}>
                                          {ranking}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* University Type & Location Combined */}
                            {(userPreferences.university_type || (userPreferences.cities || []).length > 0) && (
                              <div className={`p-4 rounded-lg ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <h4 className={`font-semibold mb-3 text-sm ${
                                  isDarkTheme ? 'text-white' : 'text-gray-900'
                                }`}>
                                  🏛️ Üniversite & Şehir
                                </h4>
                                {userPreferences.university_type && (
                                  <div className="mb-3">
                                    {userPreferences.university_type === 'Her İkisi' ? (
                                      <div className="flex gap-1">
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                                          isDarkTheme 
                                            ? 'bg-green-900/30 text-green-400' 
                                            : 'bg-green-100 text-green-800'
                                        }`}>
                                          Devlet
                                        </span>
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                                          isDarkTheme 
                                            ? 'bg-orange-900/30 text-orange-400' 
                                            : 'bg-orange-100 text-orange-800'
                                        }`}>
                                          Vakıf
                                        </span>
                                      </div>
                                    ) : (
                                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                                        userPreferences.university_type === 'Devlet'
                                          ? isDarkTheme 
                                            ? 'bg-green-900/30 text-green-400' 
                                            : 'bg-green-100 text-green-800'
                                          : isDarkTheme 
                                            ? 'bg-orange-900/30 text-orange-400' 
                                            : 'bg-orange-100 text-orange-800'
                                      }`}>
                                        {userPreferences.university_type === 'Devlet' ? 'Devlet' : 'Vakıf'}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {(userPreferences.cities || []).length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                                                          {(userPreferences.cities || []).map((city: string, index: number) => (
                                      <span key={index} className={`px-2 py-1 rounded text-xs font-medium ${
                                        isDarkTheme 
                                          ? 'bg-indigo-900/30 text-indigo-400' 
                                          : 'bg-indigo-100 text-indigo-800'
                                      }`}>
                                        {city}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Languages & Scholarships Combined */}
                            {((userPreferences.languages || []).length > 0 || ((userPreferences.scholarship_types || []).filter((s: string) => s.toLowerCase() !== 'ücretsiz').length > 0)) && (
                              <div className={`p-4 rounded-lg ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <h4 className={`font-semibold mb-3 text-sm ${
                                  isDarkTheme ? 'text-white' : 'text-gray-900'
                                }`}>
                                  🌐 Dil & Burs
                                </h4>
                                {(userPreferences.languages || []).length > 0 && (
                                  <div className="mb-3">
                                    <div className={`text-xs mb-1 ${
                                      isDarkTheme ? 'text-gray-400' : 'text-gray-600'
                                    }`}>
                                      Diller:
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {(userPreferences.languages || []).map((language: string, index: number) => (
                                        <span key={index} className={`px-2 py-1 rounded text-xs font-medium ${
                                          isDarkTheme 
                                            ? 'bg-teal-900/30 text-teal-400' 
                                            : 'bg-teal-100 text-teal-800'
                                        }`}>
                                          {language}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {(userPreferences.scholarship_types || []).filter((s: string) => s.toLowerCase() !== 'ücretsiz').length > 0 && (
                                  <div>
                                    <div className={`text-xs mb-1 ${
                                      isDarkTheme ? 'text-gray-400' : 'text-gray-600'
                                    }`}>
                                      Burslar:
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {(userPreferences.scholarship_types || [])
                                        .filter((scholarship: string) => scholarship.toLowerCase() !== 'ücretsiz')
                                        .map((scholarship: string, index: number) => (
                                        <span key={index} className={`px-2 py-1 rounded text-xs font-medium ${
                                          isDarkTheme 
                                            ? 'bg-yellow-900/30 text-yellow-400' 
                                            : 'bg-yellow-100 text-yellow-800'
                                        }`}>
                                          {scholarship}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Departments Section - Full Width on Mobile, Spans 2 Columns on Larger Screens */}
                            {userPreferences.score_type_departments && Object.keys(userPreferences.score_type_departments).length > 0 && (
                              <div className={`p-4 rounded-lg md:col-span-2 lg:col-span-3 ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <h4 className={`font-semibold mb-3 text-sm ${
                                  isDarkTheme ? 'text-white' : 'text-gray-900'
                                }`}>
                                  🎓 Bölüm Tercihleri
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {Object.entries(userPreferences.score_type_departments).map(([scoreType, departments]: [string, string[]], index: number) => (
                                    <div key={index} className={`p-3 rounded-lg ${
                                      isDarkTheme 
                                        ? 'bg-slate-700/30' 
                                        : 'bg-gray-50'
                                    }`}>
                                      <div className={`text-xs font-medium mb-2 ${
                                        isDarkTheme ? 'text-blue-400' : 'text-blue-600'
                                      }`}>
                                        {scoreType}:
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {departments.map((dept: string, deptIndex: number) => (
                                          <span key={deptIndex} className={`px-2 py-1 rounded text-xs ${
                                            isDarkTheme 
                                              ? 'bg-green-900/30 text-green-400' 
                                              : 'bg-green-100 text-green-800'
                                          }`}>
                                            {dept}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Career Goals - If Exists, Full Width */}
                            {userPreferences.score_type_careers && Object.keys(userPreferences.score_type_careers).length > 0 && (
                              <div className={`p-4 rounded-lg md:col-span-2 lg:col-span-3 ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <h4 className={`font-semibold mb-3 text-sm ${
                                  isDarkTheme ? 'text-white' : 'text-gray-900'
                                }`}>
                                  🎯 Kariyer Hedefleri
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {Object.entries(userPreferences.score_type_careers).map(([scoreType, career]: [string, string], index: number) => (
                                    <div key={index} className={`p-3 rounded-lg ${
                                      isDarkTheme 
                                        ? 'bg-slate-700/30' 
                                        : 'bg-gray-50'
                                    }`}>
                                      <div className={`text-xs font-medium ${
                                        isDarkTheme ? 'text-blue-400' : 'text-blue-600'
                                      }`}>
                                        {scoreType}:
                                      </div>
                                      <div className={`mt-1 text-xs ${
                                        isDarkTheme ? 'text-gray-300' : 'text-gray-700'
                                      }`}>
                                        {career || 'Belirtilmemiş'}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className={`text-center py-8 ${
                            isDarkTheme ? 'text-gray-400' : 'text-gray-500'
                          }`}>
                            <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <p>Henüz tercih bilginiz bulunmuyor</p>
                            <p className="text-xs mt-1">Chat&apos;te tercih toplama işlemini tamamlayın</p>
                          </div>
                        )}
                      </div>

                      {/* Recommendations Section */}
                      <div className={`p-6 rounded-xl ${
                        isDarkTheme 
                          ? 'bg-slate-700/30 border border-slate-600/50' 
                          : 'bg-gray-50 border border-gray-200'
                      }`}>
                        <div className="flex items-center justify-between mb-4">
                          <h3 className={`text-lg font-semibold ${
                            isDarkTheme ? 'text-white' : 'text-gray-900'
                          }`}>
                            🎯 Öneri Listem ({userRecommendations.length})
                          </h3>
                          <button
                            onClick={handleDeleteRecommendations}
                            disabled={isDeletingRecommendations || userRecommendations.length === 0}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                              isDarkTheme
                                ? 'bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-700/50'
                                : 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200'
                            } ${
                              isDeletingRecommendations || userRecommendations.length === 0 
                                ? 'opacity-50 cursor-not-allowed' 
                                : 'hover:scale-105'
                            }`}
                          >
                            {isDeletingRecommendations ? 'Siliniyor...' : 'Önerileri Sil'}
                          </button>
                        </div>
                        
                        {userRecommendations.length > 0 ? (
                          <div className="space-y-3 max-h-64 overflow-y-auto">
                            {userRecommendations.slice(0, 10).map((rec, index) => (
                              <div key={index} className={`p-3 rounded-lg ${
                                isDarkTheme 
                                  ? 'bg-slate-800/50 border border-slate-600/30' 
                                  : 'bg-white border border-gray-100'
                              }`}>
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <h4 className={`font-medium ${
                                      isDarkTheme ? 'text-white' : 'text-gray-900'
                                    }`}>
                                      {rec.university}
                                    </h4>
                                    <p className={`text-sm ${
                                      isDarkTheme ? 'text-blue-400' : 'text-blue-600'
                                    }`}>
                                      {rec.department}
                                    </p>
                                    <div className="flex items-center space-x-4 mt-2 text-xs">
                                      <span className={`${
                                        isDarkTheme ? 'text-gray-400' : 'text-gray-600'
                                      }`}>
                                        🏆 {rec.ranking?.toLocaleString() || 'N/A'}
                                      </span>
                                      <span className={`${
                                        isDarkTheme ? 'text-gray-400' : 'text-gray-600'
                                      }`}>
                                        📍 {rec.city}
                                      </span>
                                      <span className={`px-2 py-1 rounded text-xs ${
                                        isDarkTheme 
                                          ? 'bg-purple-900/30 text-purple-400' 
                                          : 'bg-purple-100 text-purple-700'
                                      }`}>
                                        {rec.score_type}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                            {userRecommendations.length > 10 && (
                              <div className={`text-center py-2 text-sm ${
                                isDarkTheme ? 'text-gray-400' : 'text-gray-500'
                              }`}>
                                +{userRecommendations.length - 10} daha fazla öneri
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className={`text-center py-8 ${
                            isDarkTheme ? 'text-gray-400' : 'text-gray-500'
                          }`}>
                            <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                            </svg>
                            <p>Henüz öneri listeniz bulunmuyor</p>
                            <p className="text-xs mt-1">Chat&apos;te tercih işlemini tamamlayarak öneriler alın</p>
                          </div>
                        )}
                      </div>

                      {/* Info Section */}
                      <div className={`p-4 rounded-xl ${
                        isDarkTheme 
                          ? 'bg-blue-900/20 border border-blue-700/30' 
                          : 'bg-blue-50 border border-blue-200'
                      }`}>
                        <div className="flex items-start space-x-3">
                          <svg className={`w-5 h-5 mt-0.5 ${
                            isDarkTheme ? 'text-blue-400' : 'text-blue-600'
                          }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <div className={`text-sm ${
                            isDarkTheme ? 'text-blue-300' : 'text-blue-700'
                          }`}>
                            <p className="font-medium">Veri Yönetimi Hakkında</p>
                            <p className="mt-1 text-xs opacity-90">
                              • Tercihleri silmek öneri listesini de siler<br/>
                              • Silme işlemleri geri alınamaz<br/>
                              • Yeni tercihler chat&apos;te yeniden oluşturulabilir
                            </p>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className={`max-w-md w-full rounded-2xl p-6 ${
            isDarkTheme 
              ? 'bg-slate-800 border border-slate-700' 
              : 'bg-white border border-gray-200'
          } shadow-2xl`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-semibold ${
                isDarkTheme ? 'text-white' : 'text-gray-900'
              }`}>
                ⚠️ Silme Onayı
              </h3>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className={`p-1 rounded-lg transition-colors ${
                  isDarkTheme 
                    ? 'hover:bg-slate-700 text-gray-400 hover:text-white' 
                    : 'hover:bg-gray-100 text-gray-500 hover:text-gray-700'
                }`}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className={`mb-6 ${
              isDarkTheme ? 'text-gray-300' : 'text-gray-700'
            }`}>
              {showDeleteConfirm === 'preferences' ? (
                <div>
                  <p className="font-medium mb-3">
                    Tercihlerinizi silmek istediğinizden emin misiniz?
                  </p>
                  <div className={`p-4 rounded-lg ${
                    isDarkTheme ? 'bg-red-900/20 border border-red-700/30' : 'bg-red-50 border border-red-200'
                  }`}>
                    <p className={`font-medium mb-2 ${
                      isDarkTheme ? 'text-red-400' : 'text-red-600'
                    }`}>
                      ⚠️ Bu işlem:
                    </p>
                    <ul className="text-sm space-y-1">
                      <li>• Tüm tercih bilgilerinizi silecek</li>
                      <li>• Öneri listenizi de otomatik olarak silecek</li>
                      <li>• <strong>Geri alınamaz</strong></li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="font-medium mb-3">
                    Öneri listenizi silmek istediğinizden emin misiniz?
                  </p>
                  <div className={`p-4 rounded-lg ${
                    isDarkTheme ? 'bg-orange-900/20 border border-orange-700/30' : 'bg-orange-50 border border-orange-200'
                  }`}>
                    <p className={`font-medium mb-2 ${
                      isDarkTheme ? 'text-orange-400' : 'text-orange-600'
                    }`}>
                      ⚠️ Bu işlem:
                    </p>
                    <ul className="text-sm space-y-1">
                      <li>• Öneri listenizi silecek</li>
                      <li>• Tercih bilgileriniz ile yeni öneri listesi oluşturulabilir</li>
                      <li>• <strong>Geri alınamaz</strong></li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            <div className="flex space-x-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  isDarkTheme
                    ? 'bg-slate-700 hover:bg-slate-600 text-gray-300 border border-slate-600'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300'
                }`}
              >
                İptal
              </button>
              <button
                onClick={showDeleteConfirm === 'preferences' ? confirmDeletePreferences : confirmDeleteRecommendations}
                disabled={isDeletingPreferences || isDeletingRecommendations}
                className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  isDarkTheme
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                } ${(isDeletingPreferences || isDeletingRecommendations) ? 'opacity-70 cursor-not-allowed' : ''}`}
              >
                {(isDeletingPreferences || isDeletingRecommendations) ? 'Siliniyor...' : 'Sil'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthGuard>
  );
} 