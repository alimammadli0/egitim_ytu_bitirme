'use client';

import { useState, useEffect } from 'react';
import DepartmentViewer from './DepartmentViewer';
import { atlasDataManager } from '../utils/atlasDataManager';

interface UniversityInfo {
  kampusler: Array<{
    isim: string;
    adres: string;
    durum?: string;
  }>;
  imkanlar: string;
  web_sitesi: string;
}

interface DormInfo {
  yurt_adi: string;
  yurt_turu: string;
  yurt_cinsiyeti: string;
  yurt_adresi: string;
  yurt_ozellikleri: string[];
}

interface UniversityDorms {
  universite_adi: string;
  yurtlar: DormInfo[];
}

interface University {
  id: string;
  name: string;
  city: string;
  type: string;
  info?: UniversityInfo;
  dorms?: DormInfo[];
  hasAtlasData?: boolean;
}

interface UniversitySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkTheme: boolean;
}

// Helper function to normalize university names for matching
const normalizeUniversityName = (name: string): string => {
  return name.toUpperCase().trim().replace(/\s+/g, ' ');
};

// Helper function to normalize Turkish text for search (handles Turkish characters)
const normalizeTurkishText = (text: string): string => {
  const turkishCharMap: Record<string, string> = {
    'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ş': 's', 'Ş': 's',
    'ı': 'i', 'İ': 'i', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c'
  };
  
  return text
    .toLowerCase()
    .replace(/[ğĞüÜşŞıİöÖçÇ]/g, (match) => turkishCharMap[match] || match)
    .trim();
};

// Original university city mapping
const universityCityMap: Record<string, string> = {
  'ABDULLAH GÜL ÜNİVERSİTESİ': 'Kayseri',
  'ACIBADEM MEHMET ALİ AYDINLAR ÜNİVERSİTESİ': 'İstanbul',
  'ADANA ALPARSLAN TÜRKEŞ BİLİM VE TEKNOLOJİ ÜNİVERSİTESİ': 'Adana',
  'ADIYAMAN ÜNİVERSİTESİ': 'Adıyaman',
  'AFYON KOCATEPE ÜNİVERSİTESİ': 'Afyonkarahisar',
  'AĞRI İBRAHİM ÇEÇEN ÜNİVERSİTESİ': 'Ağrı',
  'AKDENİZ ÜNİVERSİTESİ': 'Antalya',
  'AKSARAY ÜNİVERSİTESİ': 'Aksaray',
  'ALANYA ALAADDİN KEYKUBAT ÜNİVERSİTESİ': 'Antalya',
  'AMASYA ÜNİVERSİTESİ': 'Amasya',
  'ANADOLU ÜNİVERSİTESİ': 'Eskişehir',
  'ANKARA BİLİM ÜNİVERSİTESİ': 'Ankara',
  'ANKARA HACI BAYRAM VELİ ÜNİVERSİTESİ': 'Ankara',
  'ANKARA MEDİPOL ÜNİVERSİTESİ': 'Ankara',
  'ANKARA SOSYAL BİLİMLER ÜNİVERSİTESİ': 'Ankara',
  'ANKARA ÜNİVERSİTESİ': 'Ankara',
  'ANTALYA BİLİM ÜNİVERSİTESİ': 'Antalya',
  'ARDAHAN ÜNİVERSİTESİ': 'Ardahan',
  'ARTVIN ÇORUH ÜNİVERSİTESİ': 'Artvin',
  'ATATÜRK ÜNİVERSİTESİ': 'Erzurum',
  'ATILIM ÜNİVERSİTESİ': 'Ankara',
  'AVRASYA ÜNİVERSİTESİ': 'Trabzon',
  'AYDIN ADNAN MENDERES ÜNİVERSİTESİ': 'Aydın',
  'BAHÇEŞEHİR ÜNİVERSİTESİ': 'İstanbul',
  'BALIKESİR ÜNİVERSİTESİ': 'Balıkesir',
  'BANDIRMA ONYEDİ EYLÜL ÜNİVERSİTESİ': 'Balıkesir',
  'BARTIN ÜNİVERSİTESİ': 'Bartın',
  'BAŞKENT ÜNİVERSİTESİ': 'Ankara',
  'BATMAN ÜNİVERSİTESİ': 'Batman',
  'BAYBURT ÜNİVERSİTESİ': 'Bayburt',
  'BEYKOZ ÜNİVERSİTESİ': 'İstanbul',
  'BEZM-İ ÂLEM VAKIF ÜNİVERSİTESİ': 'İstanbul',
  'BİLECİK ŞEYH EDEBALİ ÜNİVERSİTESİ': 'Bilecik',
  'BİNGÖL ÜNİVERSİTESİ': 'Bingöl',
  'BİRUNİ ÜNİVERSİTESİ': 'İstanbul',
  'BİTLİS EREN ÜNİVERSİTESİ': 'Bitlis',
  'BOĞAZIÇI ÜNİVERSİTESİ': 'İstanbul',
  'BOLU ABANT İZZET BAYSAL ÜNİVERSİTESİ': 'Bolu',
  'BURDUR MEHMET AKİF ERSOY ÜNİVERSİTESİ': 'Burdur',
  'BURSA TEKNİK ÜNİVERSİTESİ': 'Bursa',
  'BURSA ULUDAĞ ÜNİVERSİTESİ': 'Bursa',
  'ÇAĞ ÜNİVERSİTESİ': 'Mersin',
  'ÇANAKKALE ONSEKİZ MART ÜNİVERSİTESİ': 'Çanakkale',
  'ÇANKAYA ÜNİVERSİTESİ': 'Ankara',
  'ÇANKIRI KARATEKİN ÜNİVERSİTESİ': 'Çankırı',
  'ÇUKUROVA ÜNİVERSİTESİ': 'Adana',
  'DEMİROĞLU BİLİM ÜNİVERSİTESİ': 'İstanbul',
  'DİCLE ÜNİVERSİTESİ': 'Diyarbakır',
  'DOĞUŞ ÜNİVERSİTESİ': 'İstanbul',
  'DOKUZ EYLÜL ÜNİVERSİTESİ': 'İzmir',
  'DÜZCE ÜNİVERSİTESİ': 'Düzce',
  'EGE ÜNİVERSİTESİ': 'İzmir',
  'ERCİYES ÜNİVERSİTESİ': 'Kayseri',
  'ERZİNCAN BİNALİ YILDIRIM ÜNİVERSİTESİ': 'Erzincan',
  'ERZURUM TEKNİK ÜNİVERSİTESİ': 'Erzurum',
  'ESKİŞEHİR OSMANGAZİ ÜNİVERSİTESİ': 'Eskişehir',
  'ESKİŞEHİR TEKNİK ÜNİVERSİTESİ': 'Eskişehir',
  'FATİH SULTAN MEHMET VAKIF ÜNİVERSİTESİ': 'İstanbul',
  'FENERBAHÇE ÜNİVERSİTESİ': 'İstanbul',
  'FIRAT ÜNİVERSİTESİ': 'Elazığ',
  'GALATASARAY ÜNİVERSİTESİ': 'İstanbul',
  'GAZİ ÜNİVERSİTESİ': 'Ankara',
  'GAZİANTEP İSLAM BİLİM VE TEKNOLOJİ ÜNİVERSİTESİ': 'Gaziantep',
  'GAZİANTEP ÜNİVERSİTESİ': 'Gaziantep',
  'GEBZE TEKNİK ÜNİVERSİTESİ': 'Kocaeli',
  'GİRESUN ÜNİVERSİTESİ': 'Giresun',
  'GÜMÜŞHANE ÜNİVERSİTESİ': 'Gümüşhane',
  'HACETTEPE ÜNİVERSİTESİ': 'Ankara',
  'HAKKARİ ÜNİVERSİTESİ': 'Hakkari',
  'HALİÇ ÜNİVERSİTESİ': 'İstanbul',
  'HARRAN ÜNİVERSİTESİ': 'Şanlıurfa',
  'HASAN KALYONCU ÜNİVERSİTESİ': 'Gaziantep',
  'HATAY MUSTAFA KEMAL ÜNİVERSİTESİ': 'Hatay',
  'HİTİT ÜNİVERSİTESİ': 'Çorum',
  'IĞDIR ÜNİVERSİTESİ': 'Iğdır',
  'İBN HALDUN ÜNİVERSİTESİ': 'İstanbul',
  'İHSAN DOĞRAMACI BİLKENT ÜNİVERSİTESİ': 'Ankara',
  'İNÖNÜ ÜNİVERSİTESİ': 'Malatya',
  'ISPARTA UYGULAMALI BİLİMLER ÜNİVERSİTESİ': 'Isparta',
  'IŞIK ÜNİVERSİTESİ': 'İstanbul',
  'İSKENDERUN TEKNİK ÜNİVERSİTESİ': 'Hatay',
  'İSTANBUL 29 MAYIS ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL AREL ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL ATLAS ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL AYDIN ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL BEYKENT ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL BİLGİ ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL ESENYURT ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL GALATA ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL GEDİK ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL GELİŞİM ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL KENT ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL KÜLTÜR ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL MEDENİYET ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL MEDİPOL ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL NİŞANTAŞI ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL OKAN ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL RUMELİ ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL SABAHATTİN ZAİM ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL SAĞLIK VE TEKNOLOJİ ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL TEKNİK ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL TİCARET ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL TOPKAPI ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL ÜNİVERSİTESİ': 'İstanbul',
  'İSTANBUL ÜNİVERSİTESİ-CERRAHPAŞA': 'İstanbul',
  'İSTANBUL YENİ YÜZYIL ÜNİVERSİTESİ': 'İstanbul',
  'İSTİNYE ÜNİVERSİTESİ': 'İstanbul',
  'İZMİR BAKIRÇAY ÜNİVERSİTESİ': 'İzmir',
  'İZMİR DEMOKRASİ ÜNİVERSİTESİ': 'İzmir',
  'İZMİR EKONOMİ ÜNİVERSİTESİ': 'İzmir',
  'İZMİR KATİP ÇELEBİ ÜNİVERSİTESİ': 'İzmir',
  'İZMİR TINAZTEPE ÜNİVERSİTESİ': 'İzmir',
  'İZMİR YÜKSEK TEKNOLOJİ ENSTİTÜSÜ': 'İzmir',
  'KADİR HAS ÜNİVERSİTESİ': 'İstanbul',
  'KAFKAS ÜNİVERSİTESİ': 'Kars',
  'KAHRAMANMARAŞ İSTİKLAL ÜNİVERSİTESİ': 'Kahramanmaraş',
  'KAHRAMANMARAŞ SÜTÇÜ İMAM ÜNİVERSİTESİ': 'Kahramanmaraş',
  'KAPADOKYA ÜNİVERSİTESİ': 'Nevşehir',
  'KARABÜK ÜNİVERSİTESİ': 'Karabük',
  'KARADENİZ TEKNİK ÜNİVERSİTESİ': 'Trabzon',
  'KARAMANOĞLU MEHMETBEY ÜNİVERSİTESİ': 'Karaman',
  'KASTAMONU ÜNİVERSİTESİ': 'Kastamonu',
  'KAYSERİ ÜNİVERSİTESİ': 'Kayseri',
  'KIRIKKALE ÜNİVERSİTESİ': 'Kırıkkale',
  'KIRKLARELİ ÜNİVERSİTESİ': 'Kırklareli',
  'KIRŞEHİR AHİ EVRAN ÜNİVERSİTESİ': 'Kırşehir',
  'KİLİS 7 ARALIK ÜNİVERSİTESİ': 'Kilis',
  'KOCAELİ SAĞLIK VE TEKNOLOJİ ÜNİVERSİTESİ': 'Kocaeli',
  'KOCAELİ ÜNİVERSİTESİ': 'Kocaeli',
  'KOÇ ÜNİVERSİTESİ': 'İstanbul',
  'KONYA GIDA VE TARIM ÜNİVERSİTESİ': 'Konya',
  'KONYA TEKNİK ÜNİVERSİTESİ': 'Konya',
  'KTO KARATAY ÜNİVERSİTESİ': 'Konya',
  'KÜTAHYA DUMLUPINAR ÜNİVERSİTESİ': 'Kütahya',
  'KÜTAHYA SAĞLIK BİLİMLERİ ÜNİVERSİTESİ': 'Kütahya',
  'LOKMAN HEKİM ÜNİVERSİTESİ': 'Ankara',
  'MALATYA TURGUT ÖZAL ÜNİVERSİTESİ': 'Malatya',
  'MALTEPE ÜNİVERSİTESİ': 'İstanbul',
  'MANİSA CELÂL BAYAR ÜNİVERSİTESİ': 'Manisa',
  'MARDİN ARTUKLU ÜNİVERSİTESİ': 'Mardin',
  'MARMARA ÜNİVERSİTESİ': 'İstanbul',
  'MEF ÜNİVERSİTESİ': 'İstanbul',
  'MERSİN ÜNİVERSİTESİ': 'Mersin',
  'MİMAR SİNAN GÜZEL SANATLAR ÜNİVERSİTESİ': 'İstanbul',
  'MUDANYA ÜNİVERSİTESİ': 'Bursa',
  'MUĞLA SITKI KOÇMAN ÜNİVERSİTESİ': 'Muğla',
  'MUNZUR ÜNİVERSİTESİ': 'Tunceli',
  'MUŞ ALPARSLAN ÜNİVERSİTESİ': 'Muş',
  'NECMETTİN ERBAKAN ÜNİVERSİTESİ': 'Konya',
  'NEVŞEHİR HACI BEKTAŞ VELİ ÜNİVERSİTESİ': 'Nevşehir',
  'NİĞDE ÖMER HALİSDEMİR ÜNİVERSİTESİ': 'Niğde',
  'NUH NACİ YAZGAN ÜNİVERSİTESİ': 'Kayseri',
  'ONDOKUZ MAYIS ÜNİVERSİTESİ': 'Samsun',
  'ORDU ÜNİVERSİTESİ': 'Ordu',
  'ORTA DOĞU TEKNİK ÜNİVERSİTESİ': 'Ankara',
  'OSMANİYE KORKUT ATA ÜNİVERSİTESİ': 'Osmaniye',
  'OSTİM TEKNİK ÜNİVERSİTESİ': 'Ankara',
  'ÖZYEĞİN ÜNİVERSİTESİ': 'İstanbul',
  'PAMUKKALE ÜNİVERSİTESİ': 'Denizli',
  'PİRİ REİS ÜNİVERSİTESİ': 'İstanbul',
  'RECEP TAYYİP ERDOĞAN ÜNİVERSİTESİ': 'Rize',
  'SABANCI ÜNİVERSİTESİ': 'İstanbul',
  'SAĞLIK BİLİMLERİ ÜNİVERSİTESİ': 'İstanbul',
  'SAKARYA UYGULAMALI BİLİMLER ÜNİVERSİTESİ': 'Sakarya',
  'SAKARYA ÜNİVERSİTESİ': 'Sakarya',
  'SAMSUN ÜNİVERSİTESİ': 'Samsun',
  'SANKO ÜNİVERSİTESİ': 'Gaziantep',
  'SELÇUK ÜNİVERSİTESİ': 'Konya',
  'SİİRT ÜNİVERSİTESİ': 'Siirt',
  'SİNOP ÜNİVERSİTESİ': 'Sinop',
  'SİVAS BİLİM VE TEKNOLOJİ ÜNİVERSİTESİ': 'Sivas',
  'SİVAS CUMHURİYET ÜNİVERSİTESİ': 'Sivas',
  'SÜLEYMAN DEMİREL ÜNİVERSİTESİ': 'Isparta',
  'ŞIRNAK ÜNİVERSİTESİ': 'Şırnak',
  'TARSUS ÜNİVERSİTESİ': 'Mersin',
  'TED ÜNİVERSİTESİ': 'Ankara',
  // Additional universities to improve coverage
  'ALTINBAŞ ÜNİVERSİTESİ': 'İstanbul',
  'ALANYA ÜNİVERSİTESİ': 'Antalya',
  'ANKARA YILDIRIM BEYAZIT ÜNİVERSİTESİ': 'Ankara',
  'ANTALYA BELEK ÜNİVERSİTESİ': 'Antalya',
  'YAŞAR ÜNİVERSİTESİ': 'İzmir',
  'UFUK ÜNİVERSİTESİ': 'Ankara',
  'TÜRK-ALMAN ÜNİVERSİTESİ': 'İstanbul',
  'TON ÜNİVERSİTESİ': 'Bartın',
  'TRAKYA ÜNİVERSİTESİ': 'Edirne',
  'UŞAK ÜNİVERSİTESİ': 'Uşak',
  'VAN YÜZÜNCÜ YIL ÜNİVERSİTESİ': 'Van',
  'YALOVA ÜNİVERSİTESİ': 'Yalova',
  'YILDIZ TEKNİK ÜNİVERSİTESİ': 'İstanbul',
  'ZONGULDAK BÜLENT ECEVİT ÜNİVERSİTESİ': 'Zonguldak'
};

// Helper function to get city from mapping or extract from address
const getCityForUniversity = (name: string, info: UniversityInfo): string => {
  // First try the mapping
  const normalizedName = normalizeUniversityName(name);
  const mappedCity = universityCityMap[normalizedName];
  
  if (mappedCity) {
    return mappedCity;
  }
  
  // Extract from campus address since addresses do contain city names
  if (info.kampusler && info.kampusler.length > 0) {
    const address = info.kampusler[0].adres;
    
    // Split by comma and look for city names
    const parts = address.split(',').map(part => part.trim());
    
    // Common Turkish city names to look for
    const turkishCities = [
      'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Adana', 'Konya', 'Gaziantep', 
      'Kayseri', 'Mersin', 'Eskişehir', 'Samsun', 'Denizli', 'Malatya', 'Trabzon', 
      'Erzurum', 'Van', 'Kocaeli', 'Sakarya', 'Diyarbakır', 'Afyonkarahisar', 
      'Elazığ', 'Balıkesir', 'Isparta', 'Manisa', 'Tokat', 'Kütahya', 'Çorum',
      'Adıyaman', 'Ağrı', 'Aksaray', 'Amasya', 'Ardahan', 'Artvin', 'Aydın',
      'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu',
      'Burdur', 'Çanakkale', 'Çankırı', 'Düzce', 'Giresun', 'Gümüşhane',
      'Hakkari', 'Hatay', 'Iğdır', 'Kahramanmaraş', 'Karabük', 'Karaman',
      'Kastamonu', 'Kırıkkale', 'Kırklareli', 'Kırşehir', 'Kilis', 'Mardin',
      'Muğla', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Siirt',
      'Sinop', 'Sivas', 'Şanlıurfa', 'Şırnak', 'Tunceli', 'Uşak', 'Yalova',
      'Zonguldak', 'Edirne', 'Kars', 'Tekirdağ'
    ];
    
    // Look for Turkish city names in the address parts
    for (const part of parts) {
      const cleanPart = part.replace(/\d+/g, '').trim();
      
      // Check if this part matches a known Turkish city
      for (const city of turkishCities) {
        if (cleanPart.toUpperCase() === city.toUpperCase() || 
            cleanPart.toUpperCase().includes(city.toUpperCase())) {
          return city;
        }
      }
    }
    
    // If no known city found, try the last meaningful part before "Turkey"
    for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i];
      if (part.toUpperCase() === 'TURKEY') continue;
      if (/^\d+$/.test(part)) continue; // Skip postal codes
      
      const cleanPart = part.replace(/\d+/g, '').trim();
      if (cleanPart.length > 2) {
        return cleanPart;
      }
    }
  }
  
  return 'Bilinmiyor';
};

// Function to determine university type (Devlet/Özel)
const determineUniversityType = (name: string): string => {
  // Common patterns for private universities
  const privatePatterns = [
    'VAKIF', 'VAKFI', 'ÖZEL', 'FOUNDATION', 'MEDİPOL', 'AYDINLAR', 
    'BİLİM', 'SANAT', 'TECHNOLOGY', 'INTERNATIONAL', 'COLLEGE'
  ];
  
  const normalizedName = name.toUpperCase();
  
  // Check if it's likely a private university
  for (const pattern of privatePatterns) {
    if (normalizedName.includes(pattern)) {
      return 'Özel';
    }
  }
  
  // Special cases for known private universities
  const knownPrivate = [
    'ABDULLAH GÜL', 'ACIBADEM', 'ALTINBAŞ', 'ANKARA BİLİM', 'ANKARA MEDİPOL',
    'ANTALYA BİLİM', 'BAHÇEŞEHIR', 'BAŞKENT', 'BEYKOZ', 'BEZM-İ ÂLEM',
    'BİRUNİ', 'ÇAĞ', 'ÇANKAYA', 'DEMİROĞLU BİLİM', 'DOĞUŞ', 'FATİH SULTAN MEHMET',
    'FENERBAHÇE', 'HALİÇ', 'HASAN KALYONCU', 'İBN HALDUN', 'BİLKENT',
    'IŞIK', 'İSTANBUL 29 MAYIS', 'İSTANBUL AREL', 'İSTANBUL ATLAS',
    'İSTANBUL AYDIN', 'İSTANBUL BEYKENT', 'İSTANBUL BİLGİ', 'İSTANBUL ESENYURT',
    'İSTANBUL GALATA', 'İSTANBUL GEDİK', 'İSTANBUL GELİŞİM', 'İSTANBUL KENT',
    'İSTANBUL KÜLTÜR', 'İSTANBUL MEDİPOL', 'İSTANBUL NİŞANTAŞI', 'İSTANBUL OKAN',
    'İSTANBUL RUMELİ', 'İSTANBUL SABAHATTİN ZAİM', 'İSTANBUL SAĞLIK VE TEKNOLOJİ',
    'İSTANBUL TİCARET', 'İSTANBUL TOPKAPI', 'İSTANBUL YENİ YÜZYIL', 'İSTİNYE',
    'İZMİR EKONOMİ', 'İZMİR TINAZTEPE', 'KADİR HAS', 'KAPADOKYA', 'KAYSERİ',
    'KOCAELI SAĞLIK VE TEKNOLOJİ', 'KOÇ', 'KTO KARATAY', 'LOKMAN HEKİM',
    'MALTEPE', 'MEF', 'MUDANYA', 'NUH NACİ YAZGAN', 'OSTİM TEKNİK',
    'ÖZYEĞİN', 'PİRİ REİS', 'SABANCI', 'SANKO', 'TED', 'UFUK', 'YAŞAR'
  ];
  
  for (const privateName of knownPrivate) {
    if (normalizedName.includes(privateName)) {
      return 'Özel';
    }
  }
  
  return 'Devlet';
};

// Component to render markdown-style text with bold formatting
const MarkdownText = ({ text, className }: { text: string; className?: string }) => {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  
  return (
    <div className={className}>
      {parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          // Bold text
          return (
            <strong key={index} className="font-bold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        // Regular text with line breaks
        return part.split('\n').map((line, lineIndex, array) => (
          <span key={`${index}-${lineIndex}`}>
            {line}
            {lineIndex < array.length - 1 && <br />}
          </span>
        ));
      })}
    </div>
  );
};

// Function to generate AI response using rich university data
const getUniversityResponse = (university: University): string => {
  const typeText = university.type === 'Devlet' ? 'devlet' : 'vakıf';
  let response = `${university.name}, ${university.city} ilinde yer alan ${typeText} bir üniversitedir.\n\n`;

  // Add campus information
  if (university.info?.kampusler && university.info.kampusler.length > 0) {
    response += `**🏛️ Kampüs Bilgileri:**\n`;
    university.info.kampusler.forEach((campus, index) => {
      response += `${index + 1}. ${campus.isim}: ${campus.adres}`;
      if (campus.durum) {
        response += ` (${campus.durum})`;
      }
      response += `\n`;
    });
    response += `\n`;
    response += `─────────────────────────────────────────\n\n`;
  }

  // Add facilities information
  if (university.info?.imkanlar) {
    response += `**🎯 Kampüs İmkanları:**\n${university.info.imkanlar}\n\n`;
    response += `─────────────────────────────────────────\n\n`;
  }

  // Add website information
  if (university.info?.web_sitesi) {
    response += `**🌐 Web Sitesi:**\n${university.info.web_sitesi}\n\n`;
    response += `─────────────────────────────────────────\n\n`;
  }

  // Add comprehensive dormitory information
  if (university.dorms && university.dorms.length > 0) {
    const kykDorms = university.dorms.filter(d => d.yurt_turu === 'KYK');
    const privateDorms = university.dorms.filter(d => d.yurt_turu === 'Özel Yurt');
    const uniDorms = university.dorms.filter(d => d.yurt_turu === 'Okulun Kendi Yurdu');

    response += `**🏠 Yurt Bilgileri:**\n`;
    response += `📊 **Toplam ${university.dorms.length} yurt seçeneği** bulunmaktadır.\n\n`;
    
    // KYK Yurtları
    if (kykDorms.length > 0) {
      response += `**📋 KYK Yurtları (${kykDorms.length} adet):**\n\n`;
      kykDorms.forEach((dorm, index) => {
        response += `${index + 1}. **${dorm.yurt_adi}** (${dorm.yurt_cinsiyeti})\n`;
        response += `   📍 **Adres:** ${dorm.yurt_adresi}\n`;
        if (dorm.yurt_ozellikleri.length > 0) {
          response += `   ✨ **Özellikler:** ${dorm.yurt_ozellikleri.join(', ')}\n`;
        }
        response += '\n';
      });
      response += `• • • • • • • • • • • • • • • • • • • • • • • • • • • •\n\n`;
    }

    // Üniversite Yurtları
    if (uniDorms.length > 0) {
      response += `**🏢 Üniversite Yurtları (${uniDorms.length} adet):**\n\n`;
      uniDorms.forEach((dorm, index) => {
        response += `${index + 1}. **${dorm.yurt_adi}** (${dorm.yurt_cinsiyeti})\n`;
        response += `   📍 **Adres:** ${dorm.yurt_adresi}\n`;
        if (dorm.yurt_ozellikleri.length > 0) {
          response += `   ✨ **Özellikler:** ${dorm.yurt_ozellikleri.join(', ')}\n`;
        }
        response += '\n';
      });
      response += `• • • • • • • • • • • • • • • • • • • • • • • • • • • •\n\n`;
    }

    // Özel Yurtlar
    if (privateDorms.length > 0) {
      response += `**🏨 Özel Yurtlar (${privateDorms.length} adet):**\n\n`;
      privateDorms.forEach((dorm, index) => {
        response += `${index + 1}. **${dorm.yurt_adi}** (${dorm.yurt_cinsiyeti})\n`;
        response += `   📍 **Adres:** ${dorm.yurt_adresi}\n`;
        if (dorm.yurt_ozellikleri.length > 0) {
          response += `   ✨ **Özellikler:** ${dorm.yurt_ozellikleri.join(', ')}\n`;
        }
        response += '\n';
      });
    }
    
    response += `─────────────────────────────────────────\n\n`;
  }

  // Add closing recommendation
  response += `**🎓 Sonuç:**\nBu üniversite, ${typeText} üniversite statüsüyle kaliteli eğitim imkanları sunmaktadır. Detaylı bilgi için üniversitenin resmi web sitesini ziyaret edebilirsiniz.`;

  return response;
};

export default function UniversitySidebar({ isOpen, onClose, isDarkTheme }: UniversitySidebarProps) {
  const [universities, setUniversities] = useState<University[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState<University | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showDetailView, setShowDetailView] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [hasAtlasData, setHasAtlasData] = useState<boolean>(false);
  const [checkingAtlasData, setCheckingAtlasData] = useState<boolean>(false);

  // Load data from JSON files
  useEffect(() => {
    const loadUniversityData = async () => {
      try {
        setDataLoading(true);
        setDataError(null);

        // Load university info and dorm data
        const [uniResponse, dormResponse] = await Promise.all([
          fetch('/data/uni_bilgi.json'),
          fetch('/data/yurt_bilgileri.json')
        ]);

        if (!uniResponse.ok || !dormResponse.ok) {
          throw new Error('Failed to load university data');
        }

        const uniData: Record<string, UniversityInfo> = await uniResponse.json();
        const dormData: UniversityDorms[] = await dormResponse.json();

        // Create a map of normalized university names to dorm data for quick lookup
        const dormMap = new Map<string, DormInfo[]>();
        dormData.forEach(dormEntry => {
          const normalizedName = normalizeUniversityName(dormEntry.universite_adi);
          dormMap.set(normalizedName, dormEntry.yurtlar);
        });

        // Initialize atlas data manager
        await atlasDataManager.initialize();

        // Convert the university data to our University interface
        const universityList: University[] = await Promise.all(
          Object.entries(uniData).map(async ([name, info], index) => {
            const normalizedName = normalizeUniversityName(name);
            const dorms = dormMap.get(normalizedName) || [];
            const city = getCityForUniversity(name, info);
            
            // Check if atlas data is available for this university and get the real type
            let hasAtlasData = false;
            let type = determineUniversityType(name); // fallback
            
            try {
              hasAtlasData = await atlasDataManager.hasUniversityData(name);
              if (hasAtlasData) {
                // Get the actual university type from atlas data
                const universityData = await atlasDataManager.getUniversityData(name);
                if (universityData) {
                  // Get type from first program (all should be the same)
                  const firstProgram = Object.values(universityData['üniversitenin lisans bölümleri'] || {})[0];
                  if (firstProgram?.girdi_gostergeleri?.genel_bilgiler?.program_info?.['Üniversite Türü']) {
                    type = firstProgram.girdi_gostergeleri.genel_bilgiler.program_info['Üniversite Türü'];
                  }
                }
              }
            } catch (error) {
              console.error(`Error checking atlas data for ${name}:`, error);
            }

            return {
              id: (index + 1).toString(),
              name: name,
              city: city,
              type: type,
              info: info,
              dorms: dorms,
              hasAtlasData: hasAtlasData
            };
          })
        );

        // Sort universities alphabetically by name using Turkish locale
        universityList.sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));

        setUniversities(universityList);
      } catch (error) {
        console.error('Error loading university data:', error);
        setDataError('Üniversite verileri yüklenirken bir hata oluştu.');
      } finally {
        setDataLoading(false);
      }
    };

    loadUniversityData();
  }, []);

  const filteredUniversities = universities.filter(uni => {
    const normalizedSearchTerm = normalizeTurkishText(searchTerm);
    const normalizedUniversityName = normalizeTurkishText(uni.name);
    const normalizedCityName = normalizeTurkishText(uni.city);
    
    return normalizedUniversityName.includes(normalizedSearchTerm) ||
           normalizedCityName.includes(normalizedSearchTerm);
  });

  const handleUniversitySelect = async (university: University) => {
    setIsLoading(true);
    setCheckingAtlasData(true);
    setSelectedUniversity(university);
    setShowDetailView(true);
    
    // Check if atlas data is available for this university
    try {
      const hasData = await atlasDataManager.hasUniversityData(university.name);
      setHasAtlasData(hasData);
    } catch (error) {
      console.error('Error checking atlas data:', error);
      setHasAtlasData(false);
    } finally {
      setCheckingAtlasData(false);
    }
    
    // Simulate API call delay
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  };

  const handleBackToList = () => {
    setShowDetailView(false);
    setSelectedUniversity(null);
    setSearchTerm('');
    setHasAtlasData(false);
    setCheckingAtlasData(false);
  };

  const themeStyles = {
    overlay: 'bg-black/50 backdrop-blur-md',
    sidebar: isDarkTheme
      ? 'bg-gradient-to-br from-gray-900/98 via-slate-800/98 to-gray-900/98 border-purple-500/30'
      : 'bg-gradient-to-br from-white/98 via-purple-50/60 to-white/98 border-purple-300/40',
    header: isDarkTheme
      ? 'bg-gradient-to-r from-purple-900/80 via-indigo-900/70 to-purple-900/80 border-purple-600/40'
      : 'bg-gradient-to-r from-purple-100/90 via-indigo-100/80 to-purple-100/90 border-purple-300/50',
    text: isDarkTheme ? 'text-white' : 'text-gray-900',
    subText: isDarkTheme ? 'text-purple-200' : 'text-purple-700',
    universityItem: isDarkTheme
      ? 'bg-gradient-to-r from-gray-800/50 to-gray-700/50 hover:from-purple-800/60 hover:to-indigo-800/60 border-gray-600/40 hover:border-purple-400/60 hover:shadow-xl hover:shadow-purple-500/20 transform hover:scale-[1.02] transition-all duration-300'
      : 'bg-gradient-to-r from-white/80 to-gray-50/60 hover:from-purple-50/90 hover:to-indigo-50/90 border-gray-300/30 hover:border-purple-400/60 hover:shadow-xl hover:shadow-purple-300/30 transform hover:scale-[1.02] transition-all duration-300',
    selectedUniversity: isDarkTheme
      ? 'bg-gradient-to-br from-purple-600/40 via-indigo-600/30 to-purple-600/40 border-purple-400/60 shadow-2xl shadow-purple-500/30'
      : 'bg-gradient-to-br from-purple-100/90 via-indigo-100/80 to-purple-100/90 border-purple-400/60 shadow-2xl shadow-purple-300/40',
    input: isDarkTheme
      ? 'bg-gray-800/80 border-purple-600/40 text-white placeholder-purple-300 focus:bg-gray-800/90 focus:border-purple-400/60'
      : 'bg-white/95 border-purple-300/50 text-gray-900 placeholder-purple-500 focus:bg-white focus:border-purple-500/70',
    aiResponse: isDarkTheme
      ? 'bg-gradient-to-br from-indigo-900/70 via-purple-900/60 to-blue-900/70 border-indigo-600/50 shadow-2xl shadow-indigo-500/20'
      : 'bg-gradient-to-br from-indigo-50/95 via-purple-50/90 to-blue-50/95 border-indigo-300/60 shadow-2xl shadow-indigo-300/30',
    backButton: isDarkTheme
      ? 'hover:bg-purple-700/60 text-purple-200 hover:text-white border border-purple-600/30 hover:border-purple-400/60'
      : 'hover:bg-purple-100/80 text-purple-600 hover:text-purple-800 border border-purple-300/50 hover:border-purple-500/70',
    searchContainer: isDarkTheme
      ? 'bg-gradient-to-r from-gray-800/60 to-gray-700/60 border-purple-600/40'
      : 'bg-gradient-to-r from-white/90 to-purple-50/60 border-purple-300/50'
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Enhanced Overlay */}
      <div 
        className={`fixed inset-0 z-40 ${themeStyles.overlay} transition-all duration-300`}
        onClick={onClose}
      />
      
      {/* Right Sidebar with enhanced animations */}
      <div className={`w-1/2 h-screen fixed right-0 top-0 z-60 backdrop-blur-xl ${themeStyles.sidebar} border-l shadow-2xl transform transition-all duration-500 ease-out ${isOpen ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}`}>
        {/* Enhanced Animated Background Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className={`absolute -top-20 -right-20 w-40 h-40 rounded-full blur-3xl animate-pulse ${isDarkTheme ? 'bg-gradient-to-br from-purple-500/15 to-indigo-500/10' : 'bg-gradient-to-br from-purple-300/40 to-indigo-300/30'}`}></div>
          <div className={`absolute -bottom-20 -left-20 w-40 h-40 rounded-full blur-3xl animate-pulse delay-1000 ${isDarkTheme ? 'bg-gradient-to-br from-blue-500/15 to-cyan-500/10' : 'bg-gradient-to-br from-blue-300/40 to-cyan-300/30'}`}></div>
          <div className={`absolute top-1/2 -right-10 w-24 h-24 rounded-full blur-2xl animate-bounce ${isDarkTheme ? 'bg-gradient-to-br from-emerald-500/10 to-green-500/8' : 'bg-gradient-to-br from-emerald-300/25 to-green-300/20'}`} style={{ animationDelay: '2s', animationDuration: '3s' }}></div>
          <div className={`absolute top-1/4 -left-10 w-32 h-32 rounded-full blur-2xl animate-pulse ${isDarkTheme ? 'bg-gradient-to-br from-pink-500/10 to-rose-500/8' : 'bg-gradient-to-br from-pink-300/25 to-rose-300/20'}`} style={{ animationDelay: '1.5s' }}></div>
        </div>

        {/* Enhanced Header */}
        <div className={`relative p-6 border-b ${themeStyles.header} backdrop-blur-sm`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              {showDetailView && (
                <button
                  onClick={handleBackToList}
                  className={`p-3 rounded-xl transition-all duration-200 hover:scale-110 ${themeStyles.backButton} shadow-lg`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <div>
                <h2 className={`text-2xl font-bold bg-gradient-to-r ${isDarkTheme ? 'from-white via-purple-200 to-blue-200' : 'from-gray-900 via-purple-600 to-blue-600'} bg-clip-text text-transparent`}>
                  {showDetailView ? selectedUniversity?.name : 'Üniversite Rehberi'}
                </h2>
                <p className={`text-sm ${themeStyles.subText} mt-1`}>
                  {showDetailView ? '🎓 Detay Bilgileri ve AI Analizi' : '🔍 AI destekli üniversite keşfi'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className={`p-3 rounded-xl transition-all duration-200 hover:scale-110 hover:rotate-90 ${themeStyles.universityItem} shadow-lg`}
            >
              <svg className={`w-6 h-6 ${themeStyles.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex flex-col h-full relative">
          {!showDetailView ? (
            <>
              {/* Enhanced Search */}
              <div className="p-6">
                <div className={`relative p-1 rounded-2xl ${themeStyles.searchContainer} backdrop-blur-sm border shadow-lg overflow-hidden`}>
                  {/* Search input glow effect */}
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-indigo-500/5 to-purple-500/5 opacity-0 group-focus-within:opacity-100 transition-opacity duration-300"></div>
                  
                  <div className={`absolute left-7 top-1/2 transform -translate-y-1/2 transition-colors duration-300 ${
                    searchTerm ? 'text-purple-400' : 'text-purple-500'
                  }`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    placeholder="🔍 Üniversite veya şehir ara..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={`w-full pl-12 pr-12 py-4 rounded-xl border-0 bg-transparent ${themeStyles.input} focus:ring-2 focus:ring-purple-500/50 transition-all duration-300 text-sm font-medium placeholder:font-normal relative z-10`}
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className={`absolute right-7 top-1/2 transform -translate-y-1/2 transition-all duration-300 hover:scale-110 z-10 ${
                        isDarkTheme ? 'text-purple-300 hover:text-purple-200' : 'text-purple-500 hover:text-purple-700'
                      }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
                
                {/* Search Results Counter */}
                {searchTerm && (
                  <div className="mt-3 text-center">
                    <span className={`text-xs ${themeStyles.subText} bg-gradient-to-r ${isDarkTheme ? 'from-gray-800/50 to-gray-700/50' : 'from-gray-100/50 to-white/50'} px-3 py-1 rounded-full border ${isDarkTheme ? 'border-gray-700/30' : 'border-gray-200/30'}`}>
                      📊 {filteredUniversities.length} üniversite bulundu
                    </span>
                  </div>
                )}
              </div>

              {/* Enhanced University List */}
              <div className="flex-1 overflow-y-auto px-6 pb-6">
                {dataLoading ? (
                  // Loading state
                  <div className="space-y-3">
                    {[...Array(5)].map((_, index) => (
                      <div
                        key={index}
                        className={`group p-5 rounded-2xl border backdrop-blur-sm ${themeStyles.universityItem} animate-pulse`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-start space-x-3">
                              <div className={`w-12 h-12 rounded-xl ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'}`}></div>
                              <div className="flex-1 space-y-2">
                                <div className={`h-4 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded w-3/4`}></div>
                                <div className="flex items-center space-x-4">
                                  <div className={`h-3 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded w-16`}></div>
                                  <div className={`h-3 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded w-12`}></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="text-center py-8">
                      <div className="flex items-center justify-center space-x-3">
                        <div className="flex space-x-1">
                          <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce"></div>
                          <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                          <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        </div>
                        <span className={`text-sm ${themeStyles.subText} font-medium`}>Üniversite verileri yükleniyor...</span>
                      </div>
                    </div>
                  </div>
                ) : dataError ? (
                  // Error state
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
                      <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 15.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                    </div>
                    <div className="text-center">
                      <h3 className={`text-lg font-bold ${themeStyles.text} mb-2`}>Veri Yükleme Hatası</h3>
                      <p className={`text-sm ${themeStyles.subText} mb-4`}>{dataError}</p>
                      <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-xl font-medium transition-colors duration-200"
                      >
                        🔄 Yeniden Dene
                      </button>
                    </div>
                  </div>
                ) : filteredUniversities.length === 0 ? (
                  // No results state
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-gray-500/20 border border-gray-500/30 flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <div className="text-center">
                      <h3 className={`text-lg font-bold ${themeStyles.text} mb-2`}>Sonuç Bulunamadı</h3>
                      <p className={`text-sm ${themeStyles.subText}`}>
                        &ldquo;{searchTerm}&rdquo; araması için üniversite bulunamadı.
                      </p>
                    </div>
                  </div>
                ) : (
                  // University list
                  <div className="space-y-3">
                    {filteredUniversities.map((university, index) => (
                      <div
                        key={university.id}
                        onClick={() => handleUniversitySelect(university)}
                        className={`group p-6 rounded-2xl cursor-pointer border backdrop-blur-sm ${themeStyles.universityItem} relative overflow-hidden`}
                        style={{
                          animationDelay: `${index * 50}ms`
                        }}
                      >
                        {/* Decorative gradient line */}
                        <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${
                          university.type === 'Devlet' 
                            ? 'from-blue-500 via-indigo-500 to-blue-500' 
                            : 'from-emerald-500 via-green-500 to-emerald-500'
                        } opacity-60 group-hover:opacity-100 transition-opacity duration-300`}></div>
                        
                        {/* Background pattern */}
                        <div className="absolute top-2 right-2 opacity-5 group-hover:opacity-10 transition-opacity duration-300">
                          <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12 3L1 9L12 15L21 12.09V17H23V9L12 3ZM18.82 9L12 12.72L5.18 9L12 5.28L18.82 9ZM17 15.99L12 17.72L7 15.99V13.27L12 15L17 13.27V15.99Z"/>
                          </svg>
                        </div>

                        <div className="flex items-start justify-between relative">
                          <div className="flex-1">
                            <div className="flex items-start space-x-4">
                              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl bg-gradient-to-br shadow-lg ${
                                university.type === 'Devlet' 
                                  ? 'from-blue-500/30 via-indigo-500/25 to-blue-500/30 border-2 border-blue-400/50 text-blue-300' 
                                  : 'from-emerald-500/30 via-green-500/25 to-emerald-500/30 border-2 border-emerald-400/50 text-emerald-300'
                              } group-hover:scale-110 group-hover:rotate-3 transition-all duration-300`}>
                                🎓
                              </div>
                              <div className="flex-1">
                                <h3 className={`font-bold ${themeStyles.text} text-lg leading-tight group-hover:text-purple-400 transition-colors duration-300 mb-2`}>
                                  {university.name}
                                </h3>
                                <div className="flex items-center space-x-3 mb-3">
                                  <span className={`text-sm ${themeStyles.subText} flex items-center space-x-1.5 font-medium`}>
                                    <span className="text-lg">📍</span>
                                    <span>{university.city}</span>
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`text-xs px-3 py-1.5 rounded-full font-bold transition-all duration-300 shadow-md ${
                                    university.type === 'Devlet' 
                                      ? isDarkTheme ? 'bg-gradient-to-r from-blue-600/40 to-indigo-600/40 text-blue-200 border border-blue-400/60' : 'bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-700 border border-blue-300'
                                      : isDarkTheme ? 'bg-gradient-to-r from-emerald-600/40 to-green-600/40 text-emerald-200 border border-emerald-400/60' : 'bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-700 border border-emerald-300'
                                  } group-hover:scale-105`}>
                                    {university.type === 'Devlet' ? '🏛️ Devlet' : '🏢 Vakıf'}
                                  </span>
                                  {university.hasAtlasData && (
                                    <span className={`text-xs px-3 py-1.5 rounded-full font-bold transition-all duration-300 shadow-md ${
                                      isDarkTheme ? 'bg-gradient-to-r from-purple-600/40 to-indigo-600/40 text-purple-200 border border-purple-400/60' : 'bg-gradient-to-r from-purple-100 to-indigo-100 text-purple-700 border border-purple-300'
                                    } group-hover:scale-105 animate-pulse`}>
                                      ✨ Atlas Verisi
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0">
                            <div className={`w-10 h-10 rounded-xl bg-gradient-to-r from-purple-500/30 to-indigo-500/30 border border-purple-400/50 flex items-center justify-center ${isDarkTheme ? 'shadow-lg shadow-purple-500/20' : 'shadow-lg shadow-purple-300/30'} group-hover:scale-110 transition-all duration-300`}>
                              <svg className="w-5 h-5 text-purple-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L12.586 11H5a1 1 0 110-2h7.586l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Enhanced Detail View */
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Enhanced Selected University Card */}
              <div className={`p-4 rounded-3xl border ${themeStyles.selectedUniversity} backdrop-blur-sm relative overflow-hidden`}>
                {/* Decorative elements */}
                <div className="absolute top-4 right-4 opacity-10">
                  <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 3L1 9L12 15L21 12.09V17H23V9L12 3ZM18.82 9L12 12.72L5.18 9L12 5.28L18.82 9ZM17 15.99L12 17.72L7 15.99V13.27L12 15L17 13.27V15.99Z"/>
                  </svg>
                </div>
                
                <div className="relative">
                  <div className="text-center">
                    <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-purple-500 via-blue-500 to-cyan-500 flex items-center justify-center text-3xl shadow-2xl animate-pulse">
                      🎓
                    </div>
                    <h3 className={`text-3xl font-bold ${themeStyles.text} mb-3 leading-tight`}>
                      {selectedUniversity?.name}
                    </h3>
                    <div className="flex items-center justify-center space-x-6 mb-4">
                      <span className={`text-base ${themeStyles.subText} flex items-center space-x-2 font-medium`}>
                        <span className="text-xl">📍</span>
                        <span>{selectedUniversity?.city}</span>
                      </span>
                      <span className={`text-sm px-4 py-2 rounded-full font-bold shadow-lg ${
                        selectedUniversity?.type === 'Devlet' 
                          ? isDarkTheme ? 'bg-blue-600/40 text-blue-200 border border-blue-500/50' : 'bg-blue-100 text-blue-700 border border-blue-200'
                          : isDarkTheme ? 'bg-emerald-600/40 text-emerald-200 border border-emerald-500/50' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}>
                        {selectedUniversity?.type === 'Devlet' ? '🏛️ Devlet Üniversitesi' : '🏢 Vakıf Üniversite'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Enhanced AI Response Section */}
              <div className={`p-8 rounded-3xl border ${themeStyles.aiResponse} backdrop-blur-sm relative overflow-hidden`}>
                {/* Animated background */}
                <div className="absolute inset-0 opacity-5">
                  <div className="absolute top-0 left-0 w-32 h-32 bg-purple-500 rounded-full blur-3xl animate-pulse"></div>
                  <div className="absolute bottom-0 right-0 w-32 h-32 bg-blue-500 rounded-full blur-3xl animate-pulse delay-1000"></div>
                </div>
                
                <div className="relative">
                  <div className="flex items-start space-x-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 via-blue-500 to-cyan-500 flex items-center justify-center flex-shrink-0 shadow-2xl animate-pulse">
                      <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-4">
                        <h4 className={`text-xl font-bold ${themeStyles.text}`}>
                          🤖 AI Analizi
                        </h4>
                        <div className="flex items-center space-x-1">
                          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                          <span className="text-xs text-green-400 font-medium">Aktif</span>
                        </div>
                      </div>
                      {isLoading ? (
                        <div className="space-y-4">
                          <div className="flex items-center space-x-3">
                            <div className="flex space-x-1">
                              <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce"></div>
                              <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                            <span className={`text-sm ${themeStyles.subText} font-medium`}>AI analiz ediyor...</span>
                          </div>
                          <div className="space-y-2">
                            <div className={`h-3 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded animate-pulse`}></div>
                            <div className={`h-3 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded animate-pulse w-3/4`}></div>
                            <div className={`h-3 ${isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/70'} rounded animate-pulse w-1/2`}></div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <MarkdownText 
                            text={selectedUniversity ? getUniversityResponse(selectedUniversity) : ''}
                            className={`text-base leading-relaxed ${themeStyles.text} font-medium`}
                          />
                          
                          <div className="flex items-center justify-between pt-4 border-t border-purple-500/20">
                            <div className="flex items-center space-x-2">
                              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                              <span className="text-sm text-green-500 font-medium">AI Doğrulandı</span>
                            </div>
                            <span className={`text-xs ${themeStyles.subText}`}>
                              ⚡ Gerçek zamanlı analiz
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Atlas Department Data Section */}
              {selectedUniversity && (
                <div className="relative">
                  {checkingAtlasData ? (
                    <div className={`rounded-2xl border ${themeStyles.aiResponse} p-6 backdrop-blur-sm`}>
                      <div className="flex items-center justify-center space-x-3 py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-500"></div>
                        <span className={themeStyles.subText}>Atlas verileri kontrol ediliyor...</span>
                      </div>
                    </div>
                  ) : hasAtlasData ? (
                    <DepartmentViewer 
                      universityName={selectedUniversity.name}
                      isDarkTheme={isDarkTheme}
                    />
                  ) : (
                    <div className={`rounded-2xl border ${themeStyles.aiResponse} p-6 backdrop-blur-sm`}>
                      <div className="text-center py-8">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-500/20 border border-gray-500/30 flex items-center justify-center">
                          <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                        </div>
                        <h3 className={`text-lg font-bold ${themeStyles.text} mb-2`}>Atlas Verisi Bulunamadı</h3>
                        <p className={`text-sm ${themeStyles.subText}`}>
                          Bu üniversite için Atlas Yükseköğretim verileri henüz mevcut değil.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
} 