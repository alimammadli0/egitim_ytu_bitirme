type Options = { maxLen?: number; fallbackWords?: number };

const SMALL_TR = new Set(["ve","veya","ile","ya","da","de","mi","mı","mu","mü","bir","bu","şu","için","gibi","olarak","hakkında"]);
const STOP_TR = new Set([
  "merhaba","selam","lütfen","rica","acil","yardım","istiyorum","mümkün","olur",
  "ben","sen","o","biz","siz","onlar","bana","benim","benimki",
  "ne","nedir","nasıl","neden","niye","hangi","hangisi","nerede","ne zaman",
  "hakkında","bilgi","ver","misin","mısın","miyim","mıyım","yapar","mısın","edebilir","misin",
  "puanım","puanın","sıralamam","sıralaman","tercih","listem","listesi","liste","hakkında",
  "sence","sana","göre","mı","mi","mu","mü","ya","da","de","ve","veya","vb","vs"
]);

const DETECT_PREF_REVIEW = /\b(tercih\s+list(em|esi)|listem|listemi)\b/i;
const DETECT_RANK = /\b([0-9]{1,3}(\.[0-9]{3})+|[0-9]{1,6})\b\s*(?:sıralama|sıralamam|bin|k)?/i;
const DETECT_SCORE = /\bpuan(ım|ı|ı|lar|)\b/i;
const DETECT_BEST_UNIS = /(en\s*iyi\s*üniversiteler|en\s*iyi\s*okullar)/i;
const DETECT_CITY = /\b(istanbul|ankara|izmir|bursa|antalya|konya|adana|eskişehir|kayseri|samsun|trabzon|gaziantep|kocaeli|sakarya)\b/i;
const DETECT_RANK_WORD = /\bsıralama\b/i;
const DETECT_DEPT_WORD = /\bbölüm(ü|leri|)\b/i;
const DETECT_COMPARE = /\b(mi|mı)\s+daha\s+iyi\b|\bvs\.?\b|\bkarşılaştır(?:ma)?\b/i;
const DETECT_SHOULD_CHOOSE = /\byazayım\s*m[ıi]\b|\bseçeyim\s*m[ıi]\b|\bhangisini\s*seçeyim\b/i;

const UNI_ALIASES: Record<string,string> = {
  "yıldız teknik":"Yıldız Teknik",
  "ytü":"Yıldız Teknik",
  "istanbul teknik":"İTÜ",
  "itü":"İTÜ",
  "boğaziçi":"Boğaziçi",
  "odtü":"ODTÜ",
  "orta doğu teknik":"ODTÜ",
  "hacettepe":"Hacettepe",
  "istanbul üniversitesi":"İstanbul",
  "i̇stanbul üniversitesi":"İstanbul",
  "istanbul":"İstanbul",
  "marmara":"Marmara",
  "yıldız":"Yıldız Teknik"
};

const FIELD_ALIASES: Record<string,string> = {
  "bilgisayar mühendisliği":"Bilgisayar Mühendisliği",
  "yazılım mühendisliği":"Yazılım Mühendisliği",
  "elektrik mühendisliği":"Elektrik Mühendisliği",
  "elektrik elektronik mühendisliği":"Elektrik-Elektronik Mühendisliği",
  "elektrik-elektronik mühendisliği":"Elektrik-Elektronik Mühendisliği",
  "elektrik elektronik":"Elektrik-Elektronik Mühendisliği",
  "uçak mühendisliği":"Uçak Mühendisliği",
  "havacılık mühendisliği":"Havacılık-Uçak Mühendisliği",
  "uçak ve havacılık":"Havacılık-Uçak",
  "havacılık ve uzay":"Havacılık ve Uzay",
  "makine mühendisliği":"Makine Mühendisliği",
  "endüstri mühendisliği":"Endüstri Mühendisliği",
  "mekatronik mühendisliği":"Mekatronik Mühendisliği"
};

const CANON_FIELDS = Object.values(FIELD_ALIASES);

export function generateChatTitleYKS(raw: string, opts: Options = {}) {
  const { maxLen = 60, fallbackWords = 8 } = opts;
  const text = normalize(raw);
  if (!text) return "Yeni Sohbet";

  // 1) Tercih listesi değerlendirme
  if (DETECT_PREF_REVIEW.test(text)) {
    return clamp("Tercih listesi değerlendirme", maxLen);
  }

  // 2) Şehir + en iyi üniversiteler
  const city = pickCity(text);
  if (city && DETECT_BEST_UNIS.test(text)) {
    return clamp(`${capTR(city)} – En iyi üniversiteler`, maxLen);
  }

  // 3) Üniversite + (bölüm?) + sıralama/puan
  const uni = pickUniversity(text);
  const field = pickField(text);
  const asksRankOrScore = DETECT_RANK_WORD.test(text) || DETECT_SCORE.test(text);
  if (uni && (field || asksRankOrScore)) {
    if (field && asksRankOrScore) {
      return clamp(`${uni} ${field} – Sıralama ve puan`, maxLen);
    }
    if (field) return clamp(`${uni} ${field} – Bilgi`, maxLen);
    return clamp(`${uni} – Sıralama ve puan`, maxLen);
  }

  // 4) Sıralama + alan/bölüm listesi isteği
  const rank = parseRank(text);
  if (rank && (field || DETECT_DEPT_WORD.test(text))) {
    const rankStr = prettyRank(rank);
    const f = field || topNounTR(text, ["bölüm","bölümleri"]) || "bölümleri";
    return clamp(`${rankStr} sıralama – ${f}`, maxLen);
  }

  // 5) “X mi yazayım?” / karşılaştırma / karar
  if (DETECT_SHOULD_CHOOSE.test(text) || DETECT_COMPARE.test(text)) {
    const [a,b] = pickTwoFields(text);
    if (a && b) return clamp(`Tercih kararı: ${a} vs ${b}`, maxLen);
    if (field) return clamp(`Tercih kararı: ${field}`, maxLen);
    const phrase = topNounTR(text);
    if (phrase) return clamp(`Tercih kararı: ${phrase}`, maxLen);
    return clamp("Tercih kararı", maxLen);
  }

  // 6) Sadece alan/bölüm hakkında bilgi
  if (field && /hakkında|bilgi|nedir|nasıl/i.test(text)) {
    return clamp(`${field} – Genel bilgi`, maxLen);
  }

  // 7) Genel istek: şehir/alan odaklı liste
  if (city && field) {
    return clamp(`${capTR(city)} – ${field} bölümleri`, maxLen);
  }

  // 8) Serbest isim öbeği (noun-ish) → başlıklaştır
  const phrase = topNounTR(text);
  if (phrase) return clamp(smartTitleCaseTR(phrase), maxLen);

  // 9) Kısa önizleme fallback
  return clamp(previewTR(text, fallbackWords), maxLen);
}

/* -------------------- Yardımcılar -------------------- */

function normalize(s: string) {
  return s
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function trLower(s: string) { return s.toLocaleLowerCase("tr"); }
function capTR(w: string) { return w.charAt(0).toLocaleUpperCase("tr") + w.slice(1); }

function clamp(s: string, maxLen: number) {
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut) + "…";
}

function cleanTokensTR(s: string) {
  return trLower(s).replace(/[^\p{L}\p{N}\s\-]/gu, " ").split(/\s+/).filter(Boolean);
}

function previewTR(s: string, n: number) {
  return smartTitleCaseTR(cleanTokensTR(s).slice(0, n).join(" "));
}

function smartTitleCaseTR(s: string) {
  return s.split(/\s+/).filter(Boolean)
    .map((w,i)=> (i===0 || !SMALL_TR.has(w) ? capTR(w) : w))
    .join(" ");
}

function prune(s: string) {
  return s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").replace(/\s{2,}/g," ").trim();
}

/* ---------- Domain yakalama ---------- */

function pickUniversity(s: string) {
  const L = trLower(s);
  let best: string | null = null;
  for (const k of Object.keys(UNI_ALIASES)) {
    if (L.includes(k)) { best = UNI_ALIASES[k]; break; }
  }
  return best;
}

function pickCity(s: string) {
  const m = s.match(DETECT_CITY);
  return m ? m[1] : null;
}

function pickField(s: string) {
  const L = trLower(s);
  // doğrudan alias eşleşmesi
  for (const k of Object.keys(FIELD_ALIASES)) {
    if (L.includes(k)) return FIELD_ALIASES[k];
  }
  // esnek yakalama: “… mühendisliği”
  const m = L.match(/([a-zçğıöşü\s]{3,})\s+mühendisliği/);
  if (m) {
    const cand = smartTitleCaseTR(prune(m[0]));
    // ufak normalize (Elektrik Elektronik → Elektrik-Elektronik)
    return cand.replace(/\bElektrik Elektronik\b/i, "Elektrik-Elektronik");
  }
  return null;
}

function pickTwoFields(s: string): [string|null,string|null] {
  const found: string[] = [];
  for (const k of Object.keys(FIELD_ALIASES)) {
    if (trLower(s).includes(k)) found.push(FIELD_ALIASES[k]);
  }
  if (found.length >= 2) return [found[0], found[1]];
  // “A mı B mi” biçimi
  const parts = s.split(/\bmi\b|\bmı\b/i);
  if (parts.length >= 2) {
    const a = pickField(parts[0]);
    const b = pickField(parts[1]);
    return [a, b];
  }
  return [null, null];
}

/* ---------- Sıralama ayrıştırma ---------- */

function parseRank(s: string): number | null {
  const m = s.match(DETECT_RANK);
  if (!m) return null;
  const num = m[1].replace(/\./g, "");
  const n = parseInt(num, 10);
  return isNaN(n) ? null : n;
}
function prettyRank(n: number) {
  if (n >= 1000) {
    const k = Math.round(n/100)/10; // 10k: 9,876 → 9.9k
    return `${k}k`;
  }
  return `${n}`;
}

/* ---------- Noun benzeri öbek çıkarımı ---------- */

function topNounTR(s: string, prefer?: string[]) {
  // tırnak içi
  const q = s.match(/[“”"”'‘’]([^"”'‘’]+)[“”"”'‘’]/);
  if (q) return q[1];

  if (prefer && prefer.length) {
    for (const key of prefer) {
      const m = s.match(new RegExp(`${key}\\s+(hakkında\\s+)?(.{3,80})$`, "i"));
      if (m) {
        const p = prune(m[2]);
        if (p) return p;
      }
    }
  }

  const tokens = cleanTokensTR(s).filter(w => !STOP_TR.has(w));
  const scored = scoreTokens(tokens);
  const top = scored.slice(0, 6).map(x => x.token);
  return top.length ? smartTitleCaseTR(top.join(" ")) : null;
}

function scoreTokens(tokens: string[]) {
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  const arr = [...tf.entries()].map(([token, freq]) => ({
    token,
    score: freq * (1 + Math.min(0.6, token.length / 10))
         * (hasFieldFlavor(token) ? 1.2 : 1)
         * (/\d/.test(token) ? 1.15 : 1)
  }));
  arr.sort((a,b)=> b.score - a.score);
  return arr;
}
function hasFieldFlavor(tok: string) {
  const t = smartTitleCaseTR(tok);
  return CANON_FIELDS.some(f => f.toLowerCase().includes(t.toLowerCase()));
}
