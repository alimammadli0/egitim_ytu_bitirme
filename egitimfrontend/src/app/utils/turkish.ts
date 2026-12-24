const PLAIN: Record<string, string> = { 'ğ': 'g', 'ü': 'u', 'ş': 's', 'ı': 'i', 'ö': 'o', 'ç': 'c' };

// Text form used for searching: Turkish letters and upper/lower case are ignored.
// The Turkish locale matters: plain toLowerCase() turns "İ" into two characters.
export const normalizeTurkishText = (text: string): string =>
  text.toLocaleLowerCase('tr-TR').replace(/[ğüşıöç]/g, letter => PLAIN[letter]).trim();
