'use client';
import React, { useEffect, useRef, useState } from 'react';

interface CityDropdownProps {
  onSelectAction: (cities: string[]) => void;
  onConfirmAction?: (cities: string[]) => void;
  selectedCities: string[];
  placeholder?: string;
  maxSelections?: number;
  isDarkTheme?: boolean;
}

const CITIES: string[] = [
    "Adana",
    "Adıyaman",
    "Afyonkarahisar",
    "Aksaray",
    "Amasya",
    "Ankara",
    "Antalya",
    "Ardahan",
    "Artvin",
    "Aydın",
    "Balıkesir",
    "Bartın",
    "Batman",
    "Bayburt",
    "Bilecik",
    "Bingöl",
    "Bitlis",
    "Burdur",
    "Bursa",
    "Çanakkale",
    "Çankırı",
    "Çorum",
    "Denizli",
    "Diyarbakır",
    "Düzce",
    "Edirne",
    "Elazığ",
    "Erzincan",
    "Erzurum",
    "Eskişehir",
    "Gaziantep",
    "Gazimağusa",
    "Giresun",
    "Gümüşhane",
    "Hakkari",
    "Hatay",
    "Iğdır",
    "Isparta",
    "İstanbul",
    "İzmir",
    "Karabük",
    "Karaman",
    "Kars",
    "Kastamonu",
    "Kayseri",
    "Kırıkkale",
    "Kırklareli",
    "Kırşehir",
    "Kilis",
    "Kocaeli",
    "Konya",
    "Kütahya",
    "Malatya",
    "Manisa",
    "Mardin",
    "Mersin",
    "Muğla",
    "Muş",
    "Nevşehir",
    "Niğde",
    "Ordu",
    "Osmaniye",
    "Rize",
    "Sakarya",
    "Samsun",
    "Siirt",
    "Sinop",
    "Sivas",
    "Şanlıurfa",
    "Şırnak",
    "Tekirdağ",
    "Tokat",
    "Trabzon",
    "Tunceli",
    "Uşak",
    "Van",
    "Yalova",
    "Yozgat",
    "Zonguldak",
];

export default function CityDropdown({
  onSelectAction,
  onConfirmAction,
  selectedCities,
  placeholder = 'İl arayın...',
  maxSelections = 10,
  isDarkTheme = false,
}: CityDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredCities, setFilteredCities] = useState<string[]>(CITIES);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const norm = (s: string) => s.toLocaleLowerCase('tr-TR');
    if (searchTerm.trim() === '') {
      setFilteredCities(CITIES);
    } else {
      const filtered = CITIES.filter((city) => norm(city).includes(norm(searchTerm)));
      setFilteredCities(filtered);
    }
  }, [searchTerm]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCityToggle = (city: string) => {
    let newSelected: string[];
    if (selectedCities.includes(city)) {
      newSelected = selectedCities.filter((c) => c !== city);
    } else {
      if (selectedCities.length >= maxSelections) {
        return;
      }
      newSelected = [...selectedCities, city];
    }
    onSelectAction(newSelected);
  };

  const handleRemoveCity = (city: string) => {
    const newSelected = selectedCities.filter((c) => c !== city);
    onSelectAction(newSelected);
  };

  const handleConfirmSelection = () => {
    setIsOpen(false);
    setSearchTerm('');
    if (onConfirmAction) {
      onConfirmAction(selectedCities);
    }
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {selectedCities.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {selectedCities.map((city) => (
            <span
              key={city}
              className={`inline-flex items-center px-3 py-1 rounded-lg text-xs border ${
                isDarkTheme ? 'bg-emerald-900 text-emerald-200 border-emerald-700' : 'bg-emerald-100 text-emerald-800 border-emerald-200'
              }`}
            >
              {city}
              <button
                onClick={() => handleRemoveCity(city)}
                className={`ml-2 transition-colors ${isDarkTheme ? 'text-emerald-300 hover:text-emerald-100' : 'text-emerald-600 hover:text-emerald-800'}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className={`mt-2 text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`}>
        {selectedCities.length}/{maxSelections} il seçildi
      </div>

      <div className="mt-2 mb-3">
        <button
          onClick={handleConfirmSelection}
          className={`w-full px-4 py-2 rounded-lg transition-colors ${
            isDarkTheme
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          Seçimi Tamamla ve Devam Et
        </button>
      </div>

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors ${
            isDarkTheme ? 'bg-gray-800 border-gray-600 text-white placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'
          }`}
        />
        <div className="absolute right-3 top-3">
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {isOpen && (
        <div className={`absolute z-50 w-full mt-1 border rounded-lg shadow-lg max-h-60 overflow-y-auto ${
          isDarkTheme ? 'bg-gray-800 border-gray-600' : 'bg-white border-gray-300'
        }`}>
          {filteredCities.length === 0 ? (
            <div className={`${isDarkTheme ? 'text-gray-400' : 'text-gray-500'} px-4 py-3`}>Aradığınız il bulunamadı</div>
          ) : (
            <>
              {filteredCities.slice(0, 100).map((city) => (
                <button
                  key={city}
                  onClick={() => handleCityToggle(city)}
                  className={`w-full text-left px-4 py-2 flex items-center justify-between transition-colors ${
                    selectedCities.includes(city)
                      ? isDarkTheme
                        ? 'bg-emerald-900/50 text-emerald-300'
                        : 'bg-emerald-50 text-emerald-700'
                      : isDarkTheme
                        ? 'text-gray-100 hover:bg-gray-700'
                        : 'text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <span className="truncate">{city}</span>
                  {selectedCities.includes(city) && (
                    <svg className={`w-4 h-4 ${isDarkTheme ? 'text-emerald-400' : 'text-emerald-600'}`} fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </button>
              ))}
              {filteredCities.length > 100 && (
                <div className={`px-4 py-2 text-sm border-t ${isDarkTheme ? 'text-gray-400 border-gray-600' : 'text-gray-500 border-gray-200'}`}>
                  Ve {filteredCities.length - 100} il daha... Aramayı daraltın.
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}


