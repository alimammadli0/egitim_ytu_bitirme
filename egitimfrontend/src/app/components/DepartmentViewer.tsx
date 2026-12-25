'use client';

import { useState, useEffect, useCallback } from 'react';
import { loadPrograms, UNKNOWN, type Program } from '../utils/universityGuide';
import { normalizeTurkishText } from '../utils/turkish';

interface DepartmentViewerProps {
  universityName: string;
  isDarkTheme: boolean;
}

const TYPE_ICONS: Record<string, string> = { Devlet: '🏛️', Vakıf: '🏢', KKTC: '🏝️', Yurtdışı: '🌍' };

export default function DepartmentViewer({ universityName, isDarkTheme }: DepartmentViewerProps) {
  const [departments, setDepartments] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState<string>('all');
  const [selectedProgramType, setSelectedProgramType] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);
  const [expandedDept, setExpandedDept] = useState<string | null>(null);

  const displayLimit = 20; // Reduced since we have more detailed cards now

  const loadDepartmentData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setDepartments(await loadPrograms(universityName));
    } catch (err) {
      console.error('Error loading department data:', err);
      setError('Bölüm bilgileri yüklenirken hata oluştu.');
    } finally {
      setLoading(false);
    }
  }, [universityName]);

  useEffect(() => {
    loadDepartmentData();
  }, [loadDepartmentData]);

  const filteredDepartments = departments.filter(dept => {
    const normalizedSearchTerm = normalizeTurkishText(searchTerm);
    const normalizedDepartmentName = normalizeTurkishText(dept.name);
    const normalizedFacultyName = normalizeTurkishText(dept.faculty);
    
    const matchesSearch = normalizedDepartmentName.includes(normalizedSearchTerm) ||
                         normalizedFacultyName.includes(normalizedSearchTerm);
    const matchesFaculty = selectedFaculty === 'all' || dept.faculty === selectedFaculty;
    const matchesProgramType = selectedProgramType === 'all' || dept.level === selectedProgramType;
    return matchesSearch && matchesFaculty && matchesProgramType;
  });

  const displayedDepartments = showAll ? filteredDepartments : filteredDepartments.slice(0, displayLimit);
  const faculties = Array.from(new Set(departments.map(dept => dept.faculty))).sort();
  
  // Calculate program type counts
  const lisansCount = departments.filter(dept => dept.level === 'lisans').length;
  const onlisansCount = departments.filter(dept => dept.level === 'önlisans').length;
  
  // Get university type (should be the same for all programs in a university)
  const universityType = departments.length > 0 ? departments[0].universityType : null;

  const themeStyles = {
    container: isDarkTheme
      ? 'bg-gradient-to-br from-gray-800/50 via-gray-700/50 to-gray-800/50 border-gray-600/30'
      : 'bg-gradient-to-br from-gray-50/80 via-white/90 to-gray-50/80 border-gray-200/30',
    text: isDarkTheme ? 'text-white' : 'text-gray-900',
    subText: isDarkTheme ? 'text-gray-300' : 'text-gray-600',
    card: isDarkTheme
      ? 'bg-gradient-to-br from-gray-700/40 via-gray-600/30 to-gray-700/40 border-gray-500/20 hover:border-purple-400/30'
      : 'bg-gradient-to-br from-gray-100 via-gray-50/80 to-gray-200/90 border-gray-200/90 hover:border-purple-300/40',
    expandedCard: isDarkTheme
      ? 'bg-gradient-to-br from-gray-800/70 via-gray-700/60 to-gray-800/70 border-purple-400/40'
      : 'bg-gradient-to-br from-gray-100 via-white to-gray-200 border-purple-400/60',
    input: isDarkTheme
      ? 'bg-gray-700/50 border-gray-600/50 text-white placeholder-gray-400'
      : 'bg-white/80 border-gray-200/50 text-gray-900 placeholder-gray-500',
    button: isDarkTheme
      ? 'bg-gradient-to-r from-purple-600 via-purple-500 to-indigo-600 hover:from-purple-500 hover:via-purple-400 hover:to-indigo-500 text-white shadow-lg'
      : 'bg-gradient-to-r from-purple-500 via-purple-600 to-indigo-600 hover:from-purple-400 hover:via-purple-500 hover:to-indigo-500 text-white shadow-lg',
    sectionCard: isDarkTheme
      ? 'bg-gradient-to-br from-gray-600/40 via-gray-600/30 to-gray-700/40 border border-gray-500/30 rounded-xl p-4 backdrop-blur-sm'
      : 'bg-gradient-to-br from-white/80 via-gray-50/60 to-white/80 border border-gray-200/50 rounded-xl p-4 backdrop-blur-sm',
    badge: {
      SAY: isDarkTheme 
        ? 'bg-gradient-to-r from-blue-500/30 to-cyan-500/30 text-cyan-300 border border-cyan-400/50 shadow-lg shadow-cyan-500/20' 
        : 'bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-700 border border-blue-300 shadow-lg shadow-blue-500/20',
      SÖZ: isDarkTheme 
        ? 'bg-gradient-to-r from-green-500/30 to-emerald-500/30 text-emerald-300 border border-emerald-400/50 shadow-lg shadow-green-500/20' 
        : 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border border-green-300 shadow-lg shadow-green-500/20',
      EA: isDarkTheme 
        ? 'bg-gradient-to-r from-orange-500/30 to-amber-500/30 text-amber-300 border border-amber-400/50 shadow-lg shadow-orange-500/20' 
        : 'bg-gradient-to-r from-orange-100 to-amber-100 text-orange-700 border border-orange-300 shadow-lg shadow-orange-500/20',
      default: isDarkTheme 
        ? 'bg-gradient-to-r from-gray-500/30 to-slate-500/30 text-gray-300 border border-gray-400/50 shadow-lg shadow-gray-500/20' 
        : 'bg-gradient-to-r from-gray-100 to-slate-100 text-gray-700 border border-gray-300 shadow-lg shadow-gray-500/20'
    },
    // Color schemes for different sections
    colors: {
      gender: {
        male: isDarkTheme ? 'from-blue-600 to-indigo-600' : 'from-blue-500 to-indigo-500',
        female: isDarkTheme ? 'from-pink-500 to-rose-500' : 'from-pink-500 to-rose-500',
        maleText: isDarkTheme ? 'text-blue-300' : 'text-blue-600',
        femaleText: isDarkTheme ? 'text-pink-300' : 'text-pink-600'
      },
      geography: {
        cities: isDarkTheme ? 'text-emerald-300' : 'text-emerald-600',
        regions: isDarkTheme ? 'text-teal-300' : 'text-teal-600'
      },
      education: {
        status: isDarkTheme ? 'text-violet-300' : 'text-violet-600',
        years: isDarkTheme ? 'text-indigo-300' : 'text-indigo-600'
      },
      schools: {
        fields: isDarkTheme ? 'text-amber-300' : 'text-amber-600',
        types: isDarkTheme ? 'text-orange-300' : 'text-orange-600',
        top: isDarkTheme ? 'text-yellow-300' : 'text-yellow-600'
      },
      stats: {
        quota: isDarkTheme ? 'text-cyan-300' : 'text-cyan-600',
        score: isDarkTheme ? 'text-purple-300' : 'text-purple-600'
      }
    }
  };

  const getBadgeStyle = (scoreType: string) => {
    return themeStyles.badge[scoreType as keyof typeof themeStyles.badge] || themeStyles.badge.default;
  };

  if (loading) {
    return (
      <div className={`rounded-2xl border ${themeStyles.container} p-6 backdrop-blur-sm`}>
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
            <span className={themeStyles.subText}>Bölüm verileri yükleniyor...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`rounded-2xl border ${themeStyles.container} p-6 backdrop-blur-sm`}>
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className={`text-lg font-bold ${themeStyles.text} mb-2`}>Veri Yüklenirken Hata</h3>
          <p className={`text-sm ${themeStyles.subText} mb-4`}>{error}</p>
          <button
            onClick={loadDepartmentData}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${themeStyles.button} transition-all duration-300`}
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  if (departments.length === 0) {
    return (
      <div className={`rounded-2xl border ${themeStyles.container} p-6 backdrop-blur-sm`}>
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-500/20 border border-gray-500/30 flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <h3 className={`text-lg font-bold ${themeStyles.text} mb-2`}>Bölüm Verisi Bulunamadı</h3>
          <p className={`text-sm ${themeStyles.subText}`}>
            Bu üniversitenin 2026 kılavuzunda programı yok.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border ${themeStyles.container} p-6 backdrop-blur-sm`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="relative">
          <div className="relative">
            <h3 className={`text-2xl font-bold bg-gradient-to-r from-pink-600 via-purple-600 to-purple-600 bg-clip-text text-transparent mb-2`}>
              📊 Atlas Bölüm Verileri
            </h3>
            <div className="flex items-center space-x-4">
              <p className={`text-sm ${themeStyles.colors.stats.quota} font-medium flex items-center`}>
                🎯 {departments.length} bölüm
              </p>
              {lisansCount > 0 && (
                <p className={`text-sm ${themeStyles.colors.education.years} font-medium flex items-center`}>
                  🎓 {lisansCount} Lisans
                </p>
              )}
              {onlisansCount > 0 && (
                <p className={`text-sm ${themeStyles.colors.geography.cities} font-medium flex items-center`}>
                  🎓 {onlisansCount} Önlisans
                </p>
              )}
              {universityType && (
                <p className={`text-sm ${
                  universityType === 'Vakıf'
                    ? themeStyles.colors.schools.fields
                    : themeStyles.colors.stats.score
                } font-medium flex items-center`}>
                  {TYPE_ICONS[universityType]} {universityType}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Bölüm veya fakülte ara..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full pl-10 pr-4 py-2 rounded-lg border ${themeStyles.input} focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all duration-300`}
          />
        </div>
        <select
          value={selectedFaculty}
          onChange={(e) => setSelectedFaculty(e.target.value)}
          className={`px-4 py-2 rounded-lg border ${themeStyles.input} focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all duration-300`}
        >
          <option value="all">Tüm Fakülteler</option>
          {faculties.map(faculty => (
            <option key={faculty} value={faculty}>{faculty}</option>
          ))}
        </select>
        <select
          value={selectedProgramType}
          onChange={(e) => setSelectedProgramType(e.target.value)}
          className={`px-4 py-2 rounded-lg border ${themeStyles.input} focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 transition-all duration-300`}
        >
          <option value="all">Tüm Program Türleri</option>
          <option value="lisans">🎓 Lisans</option>
          <option value="önlisans">🎓 Önlisans</option>
        </select>
      </div>

      {/* Results Summary */}
      <div className="flex items-center justify-between mb-4">
        <span className={`text-sm ${themeStyles.subText}`}>
          {filteredDepartments.length} sonuç bulundu
          {searchTerm && ` "${searchTerm}" için`}
          {selectedProgramType !== 'all' && ` (${selectedProgramType === 'lisans' ? 'Lisans' : 'Önlisans'} programları)`}
        </span>
        {filteredDepartments.length > displayLimit && (
          <button
            onClick={() => setShowAll(!showAll)}
            className={`text-sm font-medium text-purple-500 hover:text-purple-600 transition-colors duration-300`}
          >
            {showAll ? 'Daha Az Göster' : `${filteredDepartments.length - displayLimit} Daha Fazla Göster`}
          </button>
        )}
      </div>

      {/* Department Cards */}
      <div className="space-y-4">
        {displayedDepartments.map((dept, index) => {
          const isExpanded = expandedDept === dept.code;
          const statistics = dept.statistics;
          const totalStudents = Math.max(1, (statistics?.educationStatus ?? []).reduce((total, { count }) => total + count, 0));
          const genders = [
            { share: statistics?.male, title: '👨 Erkek', color: themeStyles.colors.gender.male, text: themeStyles.colors.gender.maleText },
            { share: statistics?.female, title: '👩 Kadın', color: themeStyles.colors.gender.female, text: themeStyles.colors.gender.femaleText },
          ];
          const scoreTiles = [
            { color: isDarkTheme ? 'bg-purple-600/20 border border-purple-500/30' : 'bg-purple-50 border border-purple-200', label: isDarkTheme ? 'text-purple-300' : 'text-purple-600', text: isDarkTheme ? 'text-purple-200' : 'text-purple-700', title: 'Son Kişi Başarı Sırası', value: dept.ranking },
            { color: isDarkTheme ? 'bg-indigo-600/20 border border-indigo-500/30' : 'bg-indigo-50 border border-indigo-200', label: isDarkTheme ? 'text-indigo-300' : 'text-indigo-600', text: isDarkTheme ? 'text-indigo-200' : 'text-indigo-700', title: 'Tavan Puan', value: statistics?.ceilingScore },
            { color: isDarkTheme ? 'bg-cyan-600/20 border border-cyan-500/30' : 'bg-cyan-50 border border-cyan-200', label: isDarkTheme ? 'text-cyan-300' : 'text-cyan-600', text: isDarkTheme ? 'text-cyan-200' : 'text-cyan-700', title: 'Tavan Başarı Sırası', value: statistics?.ceilingRanking },
            { color: isDarkTheme ? 'bg-emerald-600/20 border border-emerald-500/30' : 'bg-emerald-50 border border-emerald-200', label: isDarkTheme ? 'text-emerald-300' : 'text-emerald-600', text: isDarkTheme ? 'text-emerald-200' : 'text-emerald-700', title: 'Önceki Yıl Yerleşip Yeniden Yerleşen', value: statistics?.placedAgain && `${statistics.placedAgain} öğrenci` },
          ].filter(({ value }) => value);
          const registrationTiles = [
            { color: isDarkTheme ? 'bg-green-600/20 border border-green-500/30' : 'bg-green-50 border border-green-200', label: isDarkTheme ? 'text-green-300' : 'text-green-600', text: isDarkTheme ? 'text-green-200' : 'text-green-700', title: 'Kayıt Yapan', value: statistics?.registered },
            { color: isDarkTheme ? 'bg-red-600/20 border border-red-500/30' : 'bg-red-50 border border-red-200', label: isDarkTheme ? 'text-red-300' : 'text-red-600', text: isDarkTheme ? 'text-red-200' : 'text-red-700', title: 'Kayıt Yapmayan', value: statistics?.didNotRegister },
            { color: isDarkTheme ? 'bg-purple-600/20 border border-purple-500/30' : 'bg-purple-50 border border-purple-200', label: isDarkTheme ? 'text-purple-300' : 'text-purple-600', text: isDarkTheme ? 'text-purple-200' : 'text-purple-700', title: 'Ek Yerleşen', value: statistics?.additionalPlacements },
          ].filter(({ value }) => value);
          const totalGender = genders.reduce((total, { share }) => total + (share?.count ?? 0), 0);
          
          return (
            <div
              key={dept.code}
              className={`border rounded-xl p-6 transition-all duration-300 cursor-pointer ${
                isExpanded ? themeStyles.expandedCard : themeStyles.card
              }`}
              onClick={() => setExpandedDept(isExpanded ? null : dept.code)}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              {/* Department Header */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex-1">
                  <div className="relative mb-3">
                    <h4 className={`text-xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent leading-tight`}>
                      {dept.name}
                    </h4>
                    <div className="absolute -bottom-1 left-0 w-12 h-0.5 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full"></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mb-4">
                    <span className={`text-xs px-4 py-2 rounded-full border ${getBadgeStyle(dept.scoreType)} font-bold transform hover:scale-110 transition-all duration-300 shadow-lg`}>
                      📊 {dept.scoreType}
                    </span>
                    {dept.level === 'önlisans' && (
                      <span className={`text-xs px-4 py-2 rounded-full border ${
                        isDarkTheme 
                          ? 'bg-gradient-to-r from-orange-600/30 to-amber-600/30 border-orange-400/50 text-orange-300' 
                          : 'bg-gradient-to-r from-orange-100 to-amber-100 border-orange-400/60 text-orange-700'
                      } font-bold transform hover:scale-110 transition-all duration-300 shadow-lg`}>
                        🎓 ÖNLISANS
                      </span>
                    )}
                    <span className={`text-xs px-4 py-2 rounded-full border ${
                      dept.universityType === 'Devlet' 
                        ? (isDarkTheme 
                            ? 'bg-gradient-to-r from-blue-600/30 to-indigo-600/30 border-blue-400/50 text-blue-300' 
                            : 'bg-gradient-to-r from-blue-100 to-indigo-100 border-blue-400/60 text-blue-700')
                        : dept.universityType === 'Vakıf'
                        ? (isDarkTheme 
                            ? 'bg-gradient-to-r from-emerald-600/30 to-teal-600/30 border-emerald-400/50 text-emerald-300' 
                            : 'bg-gradient-to-r from-emerald-100 to-teal-100 border-emerald-400/60 text-emerald-700')
                        : themeStyles.badge.default
                    } font-medium transform hover:scale-110 transition-all duration-300 shadow-lg`}>
                      {TYPE_ICONS[dept.universityType]} {dept.universityType.toLocaleUpperCase('tr-TR')}
                    </span>
                    <span className={`text-xs px-4 py-2 rounded-full border ${themeStyles.badge.default} font-medium transform hover:scale-110 transition-all duration-300 shadow-lg`}>
                      🏛️ {dept.faculty}
                    </span>
                    <span className={`text-xs px-4 py-2 rounded-full border ${themeStyles.badge.default} font-medium transform hover:scale-110 transition-all duration-300 shadow-lg`}>
                      👥 {dept.quota} kontenjan
                    </span>
                  </div>
                  
                  {/* Basic Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                    <div className={`${themeStyles.sectionCard} hover:scale-105 transition-all duration-300 group`}>
                      <div className={`text-xs ${themeStyles.subText} mb-1 group-hover:${themeStyles.colors.stats.score} transition-colors`}>🎯 Son Kişi Puanı</div>
                      <div className={`text-lg font-bold ${themeStyles.colors.stats.score} group-hover:scale-110 transition-all duration-300`}>{dept.score}</div>
                    </div>
                    <div className={`${themeStyles.sectionCard} hover:scale-105 transition-all duration-300 group`}>
                      <div className={`text-xs ${themeStyles.subText} mb-1 group-hover:${themeStyles.colors.stats.score} transition-colors`}>🏆 Son Kişi Sıralaması</div>
                      <div className={`text-lg font-bold ${themeStyles.colors.stats.score} group-hover:scale-110 transition-all duration-300`}>{dept.ranking}</div>
                    </div>
                    <div className={`${themeStyles.sectionCard} hover:scale-105 transition-all duration-300 group`}>
                      <div className={`text-xs ${themeStyles.subText} mb-1 group-hover:${themeStyles.colors.geography.cities} transition-colors`}>📊 Yerleşme Oranı</div>
                      <div className={`text-lg font-bold ${themeStyles.colors.geography.cities} group-hover:scale-110 transition-all duration-300`}>{dept.placementRate}</div>
                    </div>
                    <div className={`${themeStyles.sectionCard} hover:scale-105 transition-all duration-300 group`}>
                      <div className={`text-xs ${themeStyles.subText} mb-1 group-hover:${themeStyles.colors.education.status} transition-colors`}>🎓 Ortalama Diploma</div>
                      <div className={`text-lg font-bold ${themeStyles.colors.education.status} group-hover:scale-110 transition-all duration-300`}>{statistics?.averageDiploma ?? UNKNOWN}</div>
                    </div>
                  </div>
                </div>
                
                <div className="ml-4 flex items-center">
                  <svg 
                    className={`w-5 h-5 ${themeStyles.subText} transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Expanded Content */}
              {isExpanded && (
                <div className="mt-6 space-y-6 border-t border-gray-200/20 pt-6">
                  
                  {/* Program Details */}
                  <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                    <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-blue-500/10 to-purple-500/10 rounded-full -mr-8 -mt-8"></div>
                    <h5 className={`text-sm font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                      🎯 Program Detayları
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                      <div className={`p-3 rounded-lg ${isDarkTheme ? 'bg-indigo-500/20 border border-indigo-400/30' : 'bg-indigo-50 border border-indigo-200'} hover:scale-105 transition-all duration-300`}>
                        <div className={`text-xs font-medium ${isDarkTheme ? 'text-indigo-300' : 'text-indigo-600'} mb-1`}>📌 ÖSYM Kodu</div>
                        <div className={`font-bold ${isDarkTheme ? 'text-indigo-200' : 'text-indigo-700'}`}>{dept.code}</div>
                      </div>
                      <div className={`p-3 rounded-lg ${isDarkTheme ? 'bg-purple-500/20 border border-purple-400/30' : 'bg-purple-50 border border-purple-200'} hover:scale-105 transition-all duration-300`}>
                        <div className={`text-xs font-medium ${isDarkTheme ? 'text-purple-300' : 'text-purple-600'} mb-1`}>💰 Burs Türü</div>
                        <div className={`font-bold ${isDarkTheme ? 'text-purple-200' : 'text-purple-700'}`}>{dept.scholarship}</div>
                      </div>
                      <div className={`p-3 rounded-lg ${
                        dept.universityType === 'Devlet' 
                          ? (isDarkTheme ? 'bg-blue-500/20 border border-blue-400/30' : 'bg-blue-50 border border-blue-200')
                          : dept.universityType === 'Vakıf'
                          ? (isDarkTheme ? 'bg-emerald-500/20 border border-emerald-400/30' : 'bg-emerald-50 border border-emerald-200')
                          : (isDarkTheme ? 'bg-pink-500/20 border border-pink-400/30' : 'bg-pink-50 border border-pink-200')
                      } hover:scale-105 transition-all duration-300`}>
                        <div className={`text-xs font-medium ${
                          dept.universityType === 'Devlet' 
                            ? (isDarkTheme ? 'text-blue-300' : 'text-blue-600')
                            : dept.universityType === 'Vakıf'
                            ? (isDarkTheme ? 'text-emerald-300' : 'text-emerald-600')
                            : (isDarkTheme ? 'text-pink-300' : 'text-pink-600')
                        } mb-1`}>
                          {TYPE_ICONS[dept.universityType]} Üniversite Türü
                        </div>
                        <div className={`font-bold ${
                          dept.universityType === 'Devlet' 
                            ? (isDarkTheme ? 'text-blue-200' : 'text-blue-700')
                            : dept.universityType === 'Vakıf'
                            ? (isDarkTheme ? 'text-emerald-200' : 'text-emerald-700')
                            : (isDarkTheme ? 'text-pink-200' : 'text-pink-700')
                        }`}>
                          {TYPE_ICONS[dept.universityType]} {dept.universityType.toLocaleUpperCase('tr-TR')}
                        </div>
                      </div>
                      <div className={`p-3 rounded-lg ${isDarkTheme ? 'bg-cyan-500/20 border border-cyan-400/30' : 'bg-cyan-50 border border-cyan-200'} hover:scale-105 transition-all duration-300`}>
                        <div className={`text-xs font-medium ${isDarkTheme ? 'text-cyan-300' : 'text-cyan-600'} mb-1`}>🗣️ Öğretim Dili</div>
                        <div className={`font-bold ${isDarkTheme ? 'text-cyan-200' : 'text-cyan-700'}`}>{dept.language}</div>
                      </div>
                      <div className={`p-3 rounded-lg ${isDarkTheme ? 'bg-amber-500/20 border border-amber-400/30' : 'bg-amber-50 border border-amber-200'} hover:scale-105 transition-all duration-300`}>
                        <div className={`text-xs font-medium ${isDarkTheme ? 'text-amber-300' : 'text-amber-600'} mb-1`}>🪑 Yerleşen / Kontenjan</div>
                        <div className={`font-bold ${isDarkTheme ? 'text-amber-200' : 'text-amber-700'}`}>{dept.placed} / {dept.quota}</div>
                      </div>
                    </div>
                  </div>

                  {/* Gender Distribution */}
                  {totalGender > 0 && (
                    <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-purple-500/10 to-pink-500/10 rounded-full -mr-10 -mt-10"></div>
                      <h5 className={`text-sm font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                        👥 Cinsiyet Dağılımı
                        <span className={`ml-3 text-xs px-2 py-1 rounded-full ${isDarkTheme ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-600'} font-medium`}>
                          {totalGender} öğrenci
                        </span>
                      </h5>
                      <div className="space-y-4">
                        {genders.map(({ share, title, color, text }) => (
                          <div key={title} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-3">
                                <div className="relative">
                                  <div className={`w-4 h-4 bg-gradient-to-r ${color} rounded-full shadow-lg`}></div>
                                  <div className={`absolute inset-0 w-4 h-4 bg-gradient-to-r ${color} rounded-full animate-ping opacity-20`}></div>
                                </div>
                                <span className={`text-sm font-medium ${text}`}>{title}</span>
                              </div>
                              <div className="text-right">
                                <div className={`text-sm font-bold ${text}`}>{share?.count ?? 0}</div>
                                <div className={`text-xs ${themeStyles.subText}`}>{share?.percentage ?? '%0'}</div>
                              </div>
                            </div>
                            <div className={`w-full ${isDarkTheme ? 'bg-gray-600/30' : 'bg-gray-200'} rounded-full h-3 overflow-hidden`}>
                              <div
                                className={`bg-gradient-to-r ${color} h-3 rounded-full transition-all duration-1000 shadow-lg relative`}
                                style={{ width: `${((share?.count ?? 0) / totalGender) * 100}%` }}
                              >
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-pulse"></div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Geographic Information */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Top Cities */}
                    {statistics && statistics.topCities.length > 0 && (
                      <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                        <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 rounded-full -mr-8 -mt-8"></div>
                        <h5 className={`text-sm font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                          🌍 En Çok Öğrenci Gelen Şehirler
                        </h5>
                        <div className="space-y-3">
                          {statistics.topCities.map((city, cityIndex) => (
                            <div key={cityIndex} className="group hover:scale-105 transition-all duration-300">
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center space-x-2">
                                  <div className={`w-2 h-2 rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 group-hover:scale-150 transition-all duration-300`}></div>
                                  <span className={`text-sm font-medium ${themeStyles.colors.geography.cities} group-hover:font-bold transition-all`}>
                                    {city.label}
                                  </span>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <span className={`text-sm font-bold ${themeStyles.colors.geography.cities}`}>{city.count}</span>
                                  <span className={`text-xs px-2 py-1 rounded-full ${isDarkTheme ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-600'} font-medium`}>
                                    {city.percentage}
                                  </span>
                                </div>
                              </div>
                              <div className={`w-full ${isDarkTheme ? 'bg-gray-600/30' : 'bg-gray-200'} rounded-full h-1.5 overflow-hidden`}>
                                <div 
                                  className="bg-gradient-to-r from-emerald-400 to-teal-400 h-1.5 rounded-full transition-all duration-1000 group-hover:shadow-lg"
                                  style={{ width: `${(city.count / totalStudents) * 100}%` }}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* City Distribution */}
                    {statistics && (statistics.sameCity || statistics.differentCity) && (
                      <div className={`${themeStyles.sectionCard}`}>
                        <h5 className={`text-sm font-bold ${themeStyles.text} mb-3 flex items-center`}>
                          📍 Şehir Dağılımı
                        </h5>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${themeStyles.text}`}>Aynı Şehir</span>
                            <div className={`text-xs ${themeStyles.subText}`}>
                              {statistics.sameCity?.count ?? 0} ({statistics.sameCity?.percentage ?? '%0'})
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${themeStyles.text}`}>Farklı Şehir</span>
                            <div className={`text-xs ${themeStyles.subText}`}>
                              {statistics.differentCity?.count ?? 0} ({statistics.differentCity?.percentage ?? '%0'})
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Regional Distribution */}
                  {statistics && statistics.regions.length > 0 && (
                    <div className={`${themeStyles.sectionCard}`}>
                      <h5 className={`text-sm font-bold ${themeStyles.text} mb-3 flex items-center`}>
                        🗺️ Coğrafi Bölge Dağılımı
                      </h5>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {statistics.regions.map((region, regionIndex) => (
                          <div key={regionIndex} className="text-center">
                            <div className={`text-xs font-medium ${themeStyles.text}`}>{region.label}</div>
                            <div className={`text-xs ${themeStyles.subText}`}>
                              {region.count} ({region.percentage})
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Education Background */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Education Status */}
                    {statistics && statistics.educationStatus.length > 0 && (
                      <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                        <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-violet-500/10 to-purple-500/10 rounded-full -mr-10 -mt-10"></div>
                        <h5 className={`text-sm font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                          🎯 Öğrenim Durumu
                        </h5>
                        <div className="space-y-3">
                          {statistics.educationStatus.map((status, statusIndex) => (
                            <div key={statusIndex} className="group hover:scale-105 transition-all duration-300">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center space-x-2 flex-1">
                                  <div className={`w-2 h-2 rounded-full bg-gradient-to-r from-violet-400 to-purple-400 group-hover:scale-150 transition-all duration-300`}></div>
                                  <span className={`text-xs ${themeStyles.colors.education.status} group-hover:font-bold transition-all flex-1`}>
                                    {status.label}
                                  </span>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <span className={`text-sm font-bold ${themeStyles.colors.education.status}`}>{status.count}</span>
                                  <span className={`text-xs px-2 py-1 rounded-full ${isDarkTheme ? 'bg-violet-500/20 text-violet-300' : 'bg-violet-100 text-violet-600'} font-medium`}>
                                    {status.percentage}
                                  </span>
                                </div>
                              </div>
                              <div className={`w-full ${isDarkTheme ? 'bg-gray-600/30' : 'bg-gray-200'} rounded-full h-1.5 overflow-hidden`}>
                                <div 
                                  className="bg-gradient-to-r from-violet-400 to-purple-400 h-1.5 rounded-full transition-all duration-1000 group-hover:shadow-lg"
                                  style={{ width: `${status.percentage}` }}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Graduation Years */}
                    {statistics && statistics.graduationYears.length > 0 && (
                      <div className={`${themeStyles.sectionCard}`}>
                        <h5 className={`text-sm font-bold ${themeStyles.text} mb-3 flex items-center`}>
                          📅 Mezuniyet Yılı Dağılımı
                        </h5>
                        <div className="space-y-2">
                          {statistics.graduationYears.slice(0, 5).map((year, yearIndex) => (
                            <div key={yearIndex} className="flex items-center justify-between">
                              <span className={`text-xs ${themeStyles.text}`}>{year.label}</span>
                              <span className={`text-xs font-medium ${themeStyles.text}`}>
                                {year.count} ({year.percentage})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* High School Information */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* High School Fields */}
                    {statistics && statistics.highSchoolFields.length > 0 && (
                      <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                        <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-amber-500/10 to-yellow-500/10 rounded-full -mr-8 -mt-8"></div>
                        <h5 className={`text-sm font-bold bg-gradient-to-r from-amber-600 to-yellow-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                          📖 Lise Alanı Dağılımı
                        </h5>
                        <div className="space-y-3">
                          {statistics.highSchoolFields.map((field, fieldIndex) => (
                            <div key={fieldIndex} className="group hover:scale-105 transition-all duration-300">
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center space-x-2">
                                  <div className={`w-2 h-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 group-hover:scale-150 transition-all duration-300`}></div>
                                  <span className={`text-sm font-medium ${themeStyles.colors.schools.fields} group-hover:font-bold transition-all`}>
                                    {field.label.replace(/^\(\d+\)/, '')}
                                  </span>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <span className={`text-sm font-bold ${themeStyles.colors.schools.fields}`}>{field.count}</span>
                                  <span className={`text-xs px-2 py-1 rounded-full ${isDarkTheme ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-600'} font-medium`}>
                                    {field.percentage}
                                  </span>
                                </div>
                              </div>
                              <div className={`w-full ${isDarkTheme ? 'bg-gray-600/30' : 'bg-gray-200'} rounded-full h-1.5 overflow-hidden`}>
                                <div 
                                  className="bg-gradient-to-r from-amber-400 to-yellow-400 h-1.5 rounded-full transition-all duration-1000 group-hover:shadow-lg"
                                  style={{ width: `${field.percentage}` }}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* High School Types */}
                    {statistics && (statistics.generalHighSchools.length > 0 || statistics.vocationalHighSchools.length > 0) && (
                      <div className={`${themeStyles.sectionCard}`}>
                        <h5 className={`text-sm font-bold ${themeStyles.text} mb-3 flex items-center`}>
                          🏫 Lise Türü Dağılımı
                        </h5>
                        <div className="space-y-3">
                          
                          {statistics.generalHighSchools.length > 0 && (
                            <div>
                              <h6 className={`text-xs font-medium ${themeStyles.subText} mb-2`}>Genel Liseler</h6>
                              <div className="space-y-1">
                                {statistics.generalHighSchools.slice(0, 3).map((type, typeIndex) => (
                                  <div key={typeIndex} className="flex items-center justify-between">
                                    <span className={`text-xs ${themeStyles.text}`}>{type.label}</span>
                                    <span className={`text-xs font-medium ${themeStyles.text}`}>
                                      {type.count} ({type.percentage})
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {statistics.vocationalHighSchools.length > 0 && (
                            <div>
                              <h6 className={`text-xs font-medium ${themeStyles.subText} mb-2`}>Meslek Liseleri</h6>
                              <div className="space-y-1">
                                {statistics.vocationalHighSchools.slice(0, 3).map((type, typeIndex) => (
                                  <div key={typeIndex} className="flex items-center justify-between">
                                    <span className={`text-xs ${themeStyles.text}`}>{type.label}</span>
                                    <span className={`text-xs font-medium ${themeStyles.text}`}>
                                      {type.count} ({type.percentage})
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quota Details */}
                  {dept.quotas.length > 0 && (
                    <div className={`${themeStyles.sectionCard}`}>
                      <h5 className={`text-sm font-bold ${themeStyles.text} mb-3 flex items-center`}>
                        📊 Kontenjan Detayları
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {dept.quotas.map(({ type, quota }) => (
                          <div key={type} className={`p-3 rounded-lg ${isDarkTheme ? 'bg-gray-500/20' : 'bg-gray-100/50'}`}>
                            <div className={`text-xs font-medium ${themeStyles.text} mb-1`}>{type}</div>
                            <div className={`text-xs ${themeStyles.subText}`}>Kontenjan: {quota}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Top High Schools */}
                  {statistics && statistics.topHighSchools.length > 0 && (
                    <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-yellow-500/10 to-orange-500/10 rounded-full -mr-12 -mt-12"></div>
                      <h5 className={`text-sm font-bold bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                        🏆 En Çok Öğrenci Gelen Liseler
                        <span className={`ml-3 text-xs px-2 py-1 rounded-full ${isDarkTheme ? 'bg-yellow-500/20 text-yellow-300' : 'bg-yellow-100 text-yellow-600'} font-medium`}>
                          İlk {statistics.topHighSchools.length}
                        </span>
                      </h5>
                      <div className="space-y-3 max-h-60 overflow-y-auto custom-scrollbar">
                        {statistics.topHighSchools.map((school, schoolIndex) => (
                          <div key={schoolIndex} className={`group p-4 rounded-xl transition-all duration-300 border ${
                            isDarkTheme 
                              ? 'bg-gradient-to-br from-gray-600/30 to-gray-700/30 border-gray-500/30 hover:border-yellow-400/50' 
                              : 'bg-gradient-to-br from-white/80 to-gray-50/80 border-gray-200/50 hover:border-yellow-400/50'
                          } hover:shadow-lg relative overflow-hidden`}>
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-yellow-400 to-orange-400"></div>
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <div className={`w-6 h-6 rounded-full bg-gradient-to-r from-yellow-400 to-orange-400 flex items-center justify-center text-xs font-bold text-white shadow-lg`}>
                                  #{schoolIndex + 1}
                                </div>
                                <div className="flex-1">
                                  <div className={`text-sm font-bold ${themeStyles.colors.schools.top} group-hover:text-yellow-600 transition-colors line-clamp-2`}>
                                    {school.school.replace(/\s*\([^)]*\)\s*$/, '')}
                                  </div>
                                </div>
                              </div>
                              <div className={`text-lg font-bold ${themeStyles.colors.schools.top} group-hover:scale-110 transition-all duration-300`}>
                                {school.total}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div className={`p-2 rounded-lg ${isDarkTheme ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                <div className={`font-medium ${isDarkTheme ? 'text-green-300' : 'text-green-600'}`}>Yeni Mezun</div>
                                <div className={`text-lg font-bold ${isDarkTheme ? 'text-green-400' : 'text-green-700'}`}>{school.newGraduates}</div>
                              </div>
                              <div className={`p-2 rounded-lg ${isDarkTheme ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                <div className={`font-medium ${isDarkTheme ? 'text-blue-300' : 'text-blue-600'}`}>Önceki Mezun</div>
                                <div className={`text-lg font-bold ${isDarkTheme ? 'text-blue-400' : 'text-blue-700'}`}>{school.previousGraduates}</div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Score Statistics & Rankings */}
                  <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                    <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-purple-500/10 to-indigo-500/10 rounded-full -mr-10 -mt-10"></div>
                    <h5 className={`text-sm font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                      📊 Puan ve Başarı Sırası İstatistikleri
                    </h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {scoreTiles.map(tile => (
                        <div key={tile.title} className={`p-4 rounded-xl ${tile.color}`}>
                          <div className={`text-xs ${tile.label} mb-1 font-medium`}>{tile.title}</div>
                          <div className={`text-lg font-bold ${tile.text}`}>{tile.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Registration Data */}
                  {registrationTiles.length > 0 && (
                    <div className={`${themeStyles.sectionCard} hover:shadow-xl transition-all duration-300 relative overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-full -mr-8 -mt-8"></div>
                      <h5 className={`text-sm font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent mb-4 flex items-center relative`}>
                        📝 Kayıt İstatistikleri
                      </h5>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {registrationTiles.map(tile => (
                          <div key={tile.title} className={`p-3 rounded-xl text-center ${tile.color}`}>
                            <div className={`text-xs ${tile.label} mb-1 font-medium`}>{tile.title}</div>
                            <div className={`text-xl font-bold ${tile.text}`}>{tile.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Load More Button */}
      {!showAll && filteredDepartments.length > displayLimit && (
        <div className="text-center mt-8">
          <div className="relative inline-block">
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 rounded-lg blur opacity-30"></div>
            <button
              onClick={() => setShowAll(true)}
              className={`relative px-8 py-4 rounded-xl font-bold ${themeStyles.button} transition-all duration-300 hover:scale-110 hover:shadow-2xl transform hover:-translate-y-1 flex items-center space-x-2 group`}
            >
              <span>✨ {filteredDepartments.length - displayLimit} Bölümü Daha Göster</span>
              <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
            </button>
          </div>
        </div>
      )}
      
      {/* Custom CSS for scrollbars */}
      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: ${isDarkTheme ? 'rgba(75, 85, 99, 0.3)' : 'rgba(243, 244, 246, 0.8)'};
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: linear-gradient(to bottom, #8b5cf6, #ec4899);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(to bottom, #7c3aed, #db2777);
        }
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
} 