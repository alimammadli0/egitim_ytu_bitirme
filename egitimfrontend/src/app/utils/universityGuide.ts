// Data of the university guide. Universities and this year's programs come from the backend.
// Placement statistics (gender, cities, schools...) are only in the older static files, so they
// are matched to this year's programs by ÖSYM code and are missing for new programs.
import { api } from './api';
import { normalizeTurkishText } from './turkish';

export interface Campus {
  isim: string;
  adres: string;
  durum?: string;
}

export interface UniversityInfo {
  kampusler: Campus[];
  imkanlar: string;
  web_sitesi: string;
}

export interface Dorm {
  yurt_adi: string;
  yurt_turu: string;
  yurt_cinsiyeti: string;
  yurt_adresi?: string;
  yurt_ozellikleri: string[];
}

export interface University {
  name: string;
  city: string;
  type: string; // Devlet, Vakıf, KKTC or Yurtdışı
  info?: UniversityInfo;
  dorms: Dorm[];
}

interface Share {
  label: string;
  count: number;
  percentage: string;
}

export interface ProgramStatistics {
  averageDiploma?: string;
  ceilingScore?: string;
  ceilingRanking?: string;
  placedAgain?: string; // placed the year before, and placed here with a reduced school score
  registered?: string;
  didNotRegister?: string;
  additionalPlacements?: string;
  male?: Share;
  female?: Share;
  sameCity?: Share;
  differentCity?: Share;
  topCities: Share[];
  regions: Share[];
  educationStatus: Share[];
  graduationYears: Share[];
  highSchoolFields: Share[];
  generalHighSchools: Share[];
  vocationalHighSchools: Share[];
  topHighSchools: Array<{ school: string; total: number; newGraduates: number; previousGraduates: number }>;
}

export interface Program {
  code: string;
  name: string;
  faculty: string;
  level: 'lisans' | 'önlisans';
  scoreType: string;
  score: string;
  ranking: string;
  quota: number;
  placed: number;
  placementRate: string;
  scholarship: string;
  language: string;
  universityType: string;
  quotas: Array<{ type: string; quota: number }>;
  statistics?: ProgramStatistics;
}

interface ProgramRow {
  program_id: string;
  fakulte_adi: string;
  bolum_adi: string;
  ogretim_duzeyi: string;
  puan_turu: string | null;
  siralama: string | null;
  taban_puani: string | null;
  genel_kontenjan: number;
  okul_birincisi_kontenjani: number;
  kontenjan_34_yas_ustu_kadin: number;
  kontenjan_sehit_gazi: number;
  kontenjan_deprem: number;
  toplam_kontenjan: number;
  toplam_yerlesen: number;
  yerlesme_orani: number;
  burs_turu: string;
  ogretim_dili: string | null;
  universite_turu: string;
  codes: string[];
}

type Row = Record<string, string | number | null>;

// One program in the older static files.
interface OldProgram {
  genel_bilgiler: Record<string, Record<string, string>>;
  cinsiyet_dagilimi?: { cinsiyet_dagilimi?: Row[] };
  sehir_dagilimi?: Row[];
  cografi_bolge_dagilimi?: Row[];
  yerlesen_il_dagilimi?: Row[];
  ogrenim_durumu?: Row[];
  mezuniyet_yili_dagilimi?: Row[];
  lise_alani_dagilimi?: Row[];
  lise_grubu_ve_tipi_dagilimi?: { genel_liseler_grubu?: Row[]; meslek_lisesi_grubu?: Row[] };
  lise_bazinda_yerlesen_dagilimi?: { lise_bazinda_yerlesen?: Row[] };
}

type OldUniversity = Record<string, Record<string, { girdi_gostergeleri?: OldProgram } | string>>;

const STATISTICS_YEAR = 2024;
export const UNKNOWN = 'Belirtilmemiş';
const NOT_FILLED = 'Dolmadı'; // only programs with empty places have no last score

// Names in the static files that differ from the current official name.
const RENAMED: Record<string, string> = {
  'BEYKENT ÜNİVERSİTESİ': 'İSTANBUL BEYKENT ÜNİVERSİTESİ',
  'DOĞU AKDENİZ ÜNİVERSİTESİ': 'DOĞU AKDENİZ ÜNİVERSİTESİ (KKTC-GAZİMAĞUSA)',
};

const nameKey = (name: string): string => normalizeTurkishText(RENAMED[name.trim()] ?? name).replace(/\s+/g, ' ');

async function readFile<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function readBackend<T>(path: string): Promise<T> {
  const { data, error } = await api<T>(path);
  if (!data) throw new Error(error ?? path);
  return data;
}

export async function loadUniversities(): Promise<University[]> {
  const [rows, infos, dorms] = await Promise.all([
    readBackend<Array<{ name: string; city: string | null; type: string }>>('/universities'),
    readFile<Record<string, UniversityInfo>>('/data/uni_bilgi.json'),
    readFile<Array<{ universite_adi: string; yurtlar: Dorm[] }>>('/data/yurt_bilgileri.json'),
  ]);
  const infoByName = new Map(Object.entries(infos).map(([name, info]) => [nameKey(name), info]));
  const dormsByName = new Map(dorms.map(entry => [nameKey(entry.universite_adi), entry.yurtlar]));

  return rows
    .map(row => ({
      name: row.name,
      city: row.city ?? 'Yurt dışı',
      type: row.type,
      info: infoByName.get(nameKey(row.name)),
      dorms: dormsByName.get(nameKey(row.name)) ?? [],
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
}

export async function loadPrograms(universityName: string): Promise<Program[]> {
  const [rows, oldPrograms] = await Promise.all([
    readBackend<ProgramRow[]>(`/universities/programs?name=${encodeURIComponent(universityName)}`),
    loadOldPrograms(universityName).catch(error => {
      console.warn('Yerleşme istatistikleri okunamadı:', error);
      return new Map<string, OldProgram>();
    }),
  ]);

  return rows
    .map(row => {
      const old = row.codes.map(code => oldPrograms.get(code)).find(Boolean);
      return toProgram(row, old);
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
}

// Programs of one university in the older files, by ÖSYM code.
async function loadOldPrograms(universityName: string): Promise<Map<string, OldProgram>> {
  const programs = new Map<string, OldProgram>();
  const key = nameKey(universityName);
  const index = await readFile<{ files: Array<{ filename: string; universities: string[] }> }>('/data/atlas-index.json');
  const file = index.files.find(entry => entry.universities.some(name => nameKey(name) === key));
  if (!file) return programs;

  const universities = await readFile<Record<string, OldUniversity>>(`/data/all_json_files/${file.filename}`);
  const university = Object.entries(universities).find(([name]) => nameKey(name) === key)?.[1];

  for (const level of ['üniversitenin lisans bölümleri', 'üniversitenin önlisans bölümleri']) {
    for (const entry of Object.values(university?.[level] ?? {})) {
      if (typeof entry === 'string' || !entry.girdi_gostergeleri) continue;
      programs.set(entry.girdi_gostergeleri.genel_bilgiler.program_info['ÖSYM Program Kodu'], entry.girdi_gostergeleri);
    }
  }
  return programs;
}

function toProgram(row: ProgramRow, old?: OldProgram): Program {
  return {
    code: row.program_id,
    name: programName(row),
    faculty: row.fakulte_adi,
    level: row.ogretim_duzeyi === 'Önlisans' ? 'önlisans' : 'lisans',
    scoreType: row.puan_turu ?? UNKNOWN,
    score: row.taban_puani ?? NOT_FILLED,
    ranking: row.siralama ?? NOT_FILLED,
    quota: row.toplam_kontenjan,
    placed: row.toplam_yerlesen,
    placementRate: `%${row.yerlesme_orani.toLocaleString('tr-TR')}`,
    scholarship: row.burs_turu,
    language: row.ogretim_dili ?? UNKNOWN,
    universityType: row.universite_turu,
    quotas: [
      { type: 'Genel', quota: row.genel_kontenjan },
      { type: 'Okul Birincisi', quota: row.okul_birincisi_kontenjani },
      { type: '34 Yaş Üstü Kadın', quota: row.kontenjan_34_yas_ustu_kadin },
      { type: 'Şehit ve Gazi Yakını', quota: row.kontenjan_sehit_gazi },
      { type: 'Depremzede', quota: row.kontenjan_deprem },
    ].filter(({ quota }) => quota > 0),
    statistics: old && toStatistics(old, row),
  };
}

// "Tıp (İngilizce) (Burslu)": one department can have several programs that differ only in these.
function programName(row: ProgramRow): string {
  const language = (row.ogretim_dili ?? 'Türkçe').replace(/^(.*) \((%\d+)\)$/, '$2 $1');
  return [
    row.bolum_adi,
    language !== 'Türkçe' && !row.bolum_adi.includes(`(${language})`) && `(${language})`,
    row.burs_turu !== 'Ücretsiz' && `(${row.burs_turu})`,
  ].filter(Boolean).join(' ');
}

function toStatistics(old: OldProgram, row: ProgramRow): ProgramStatistics {
  // The files keep the same field in different groups for bachelor's and associate programs.
  const facts: Record<string, string> = Object.assign({}, ...Object.values(old.genel_bilgiler));
  const genders = old.cinsiyet_dagilimi?.cinsiyet_dagilimi;
  const ceilingScore = facts['2024 Tavan Puan(0,12)'];
  const ceilingRanking = facts['2024 Tavan Başarı Sırası(0,12)'];

  return {
    averageDiploma: known(facts['Yerleşenlerin Ortalama Diploma Notu']),
    // The best student cannot be behind this year's last one.
    ceilingScore: row.taban_puani && toNumber(ceilingScore) >= toNumber(row.taban_puani) ? ceilingScore : undefined,
    ceilingRanking: row.siralama && toNumber(ceilingRanking) <= toNumber(row.siralama) ? known(ceilingRanking) : undefined,
    placedAgain: facts["2023'de Yerleşip 2024'de OBP'si Kırılarak Yerleşen Sayısı"],
    registered: facts['Kesin Kayıt Yaptıran'],
    didNotRegister: facts['Yerleşip Kayıt Yaptırmayan'],
    additionalPlacements: facts['Ek Yerleşen'],
    male: shares(genders, 'Type', 'Sayı').find(({ label }) => label === 'Erkek'),
    female: shares(genders, 'Type', 'Sayı').find(({ label }) => label === 'Kız'),
    sameCity: shares(old.sehir_dagilimi, 'Tür').find(({ label }) => label === 'Aynı Şehir'),
    differentCity: shares(old.sehir_dagilimi, 'Tür').find(({ label }) => label === 'Farklı Şehir'),
    topCities: byCount(shares(old.yerlesen_il_dagilimi, 'İl')).slice(0, 5),
    regions: byCount(shares(old.cografi_bolge_dagilimi, 'Bölge').filter(({ label }) => label !== 'Toplam')),
    educationStatus: shares(old.ogrenim_durumu, 'Öğrenim Durumu'),
    graduationYears: shares(old.mezuniyet_yili_dagilimi, 'Mezuniyet Yılı')
      .map(share => ({ ...share, label: yearsAgo(share.label) })),
    highSchoolFields: shares(old.lise_alani_dagilimi, 'Lise Alanı'),
    generalHighSchools: shares(old.lise_grubu_ve_tipi_dagilimi?.genel_liseler_grubu, 'Lise Tipi', 'Yerleşen'),
    vocationalHighSchools: shares(old.lise_grubu_ve_tipi_dagilimi?.meslek_lisesi_grubu, 'Lise Tipi', 'Yerleşen'),
    topHighSchools: (old.lise_bazinda_yerlesen_dagilimi?.lise_bazinda_yerlesen ?? [])
      .map(school => ({
        school: String(school['Lise']),
        total: toNumber(school['Toplam']),
        newGraduates: toNumber(school["Lise'den Yeni Mezun"]),
        previousGraduates: toNumber(school['Önceki Mezun']),
      }))
      .filter(({ total }) => total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5),
  };
}

function shares(rows: Row[] | undefined, label: string, count = 'Yerleşen Sayısı'): Share[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map(row => ({
      label: String(row[label] ?? ''),
      count: toNumber(row[count]),
      percentage: `%${String(row['% Oran'] ?? 0).replace(/[%\s]/g, '').replace('.', ',')}`,
    }))
    .filter(share => share.count > 0);
}

const byCount = (list: Share[]): Share[] => [...list].sort((a, b) => b.count - a.count);

// "15.960" and "423,51546" are Turkish numbers. NaN when there is no number.
const toNumber = (value: string | number | null | undefined): number =>
  typeof value === 'number' ? value : parseFloat((value ?? '').replace(/\./g, '').replace(',', '.'));

const known = (value: string | undefined): string | undefined => (toNumber(value) > 0 ? value : undefined);

function yearsAgo(year: string): string {
  const years = STATISTICS_YEAR - parseInt(year);
  if (Number.isNaN(years)) return 'Bilinmiyor';
  return years <= 0 ? 'Yeni mezun' : `${years} yıl önce mezun`;
}
