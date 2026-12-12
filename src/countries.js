'use strict';
/* Mapowanie kraj -> lista języków (kolejność jak w navigator.languages).
 * Listy wzorowane na domyślnych ustawieniach lokalizowanych wersji Firefoksa,
 * żeby nagłówek wyglądał jak u prawdziwego użytkownika z danego kraju. */
const ILS_LANGS = {
  // anglojęzyczne
  US: ['en-US', 'en'], GB: ['en-GB', 'en'], IE: ['en-IE', 'en'], AU: ['en-AU', 'en'],
  NZ: ['en-NZ', 'en'], CA: ['en-CA', 'en'], ZA: ['en-ZA', 'en'], NG: ['en-NG', 'en'],
  SG: ['en-SG', 'en'], PH: ['en-PH', 'en'], IN: ['en-IN', 'en'], MY: ['en-MY', 'en', 'ms'],
  KE: ['en-KE', 'en'], GH: ['en-GH', 'en'], MT: ['en-MT', 'en', 'mt'], JM: ['en-JM', 'en'],
  // niemieckojęzyczne
  DE: ['de', 'en-US', 'en'], AT: ['de-AT', 'de', 'en-US', 'en'], CH: ['de-CH', 'de', 'en-US', 'en'],
  LI: ['de-CH', 'de', 'en-US', 'en'],
  // francuskojęzyczne
  FR: ['fr', 'fr-FR', 'en-US', 'en'], BE: ['fr-BE', 'fr', 'nl-BE', 'en-US', 'en'], LU: ['fr-LU', 'fr', 'de', 'en-US', 'en'],
  MC: ['fr-MC', 'fr', 'en-US', 'en'],
  // hiszpańsko/portugalskojęzyczne
  ES: ['es-ES', 'es', 'en-US', 'en'], MX: ['es-MX', 'es', 'en-US', 'en'], AR: ['es-AR', 'es', 'en-US', 'en'],
  CL: ['es-CL', 'es', 'en-US', 'en'], CO: ['es-CO', 'es', 'en-US', 'en'], PE: ['es-PE', 'es', 'en-US', 'en'],
  VE: ['es-VE', 'es', 'en-US', 'en'], EC: ['es-EC', 'es', 'en-US', 'en'], UY: ['es-UY', 'es', 'en-US', 'en'],
  PY: ['es-PY', 'es', 'en-US', 'en'], BO: ['es-BO', 'es', 'en-US', 'en'], CR: ['es-CR', 'es', 'en-US', 'en'],
  PA: ['es-PA', 'es', 'en-US', 'en'], GT: ['es-GT', 'es', 'en-US', 'en'], DO: ['es-DO', 'es', 'en-US', 'en'],
  PT: ['pt-PT', 'pt', 'en-US', 'en'], BR: ['pt-BR', 'pt', 'en-US', 'en'],
  // reszta Europy
  IT: ['it-IT', 'it', 'en-US', 'en'], NL: ['nl', 'en-US', 'en'], PL: ['pl', 'en-US', 'en'],
  CZ: ['cs', 'sk', 'en-US', 'en'], SK: ['sk', 'cs', 'en-US', 'en'], HU: ['hu-HU', 'hu', 'en-US', 'en'],
  RO: ['ro-RO', 'ro', 'en-US', 'en'], MD: ['ro-MD', 'ro', 'en-US', 'en'], BG: ['bg', 'en-US', 'en'],
  HR: ['hr', 'hr-HR', 'en-US', 'en'], SI: ['sl', 'en-GB', 'en'], RS: ['sr', 'sr-RS', 'en-US', 'en'],
  BA: ['bs', 'hr', 'sr', 'en-US', 'en'], ME: ['sr-ME', 'sr', 'en-US', 'en'], MK: ['mk', 'en-US', 'en'],
  AL: ['sq', 'sq-AL', 'en-US', 'en'], GR: ['el-GR', 'el', 'en-US', 'en'], CY: ['el-CY', 'el', 'en-US', 'en'],
  SE: ['sv-SE', 'sv', 'en-US', 'en'], NO: ['nb-NO', 'nb', 'no', 'nn', 'en-US', 'en'], DK: ['da', 'en-US', 'en'],
  FI: ['fi-FI', 'fi', 'en-US', 'en'], IS: ['is', 'en-US', 'en'], EE: ['et', 'et-EE', 'en-US', 'en'],
  LV: ['lv', 'en-US', 'en'], LT: ['lt', 'en-US', 'en'], UA: ['uk', 'en-US', 'en'], BY: ['be', 'ru', 'en-US', 'en'],
  RU: ['ru-RU', 'ru', 'en-US', 'en'], TR: ['tr-TR', 'tr', 'en-US', 'en'], GE: ['ka', 'en-US', 'en'],
  AM: ['hy-AM', 'hy', 'en-US', 'en'], AZ: ['az', 'en-US', 'en'], KZ: ['kk', 'ru', 'en-US', 'en'],
  // Bliski Wschód / Afryka
  IL: ['he', 'he-IL', 'en-US', 'en'], AE: ['ar-AE', 'ar', 'en-US', 'en'], SA: ['ar-SA', 'ar', 'en-US', 'en'],
  QA: ['ar-QA', 'ar', 'en-US', 'en'], EG: ['ar-EG', 'ar', 'en-US', 'en'], MA: ['fr-MA', 'fr', 'ar', 'en-US', 'en'],
  TN: ['fr-TN', 'fr', 'ar', 'en-US', 'en'], DZ: ['fr-DZ', 'fr', 'ar', 'en-US', 'en'], JO: ['ar-JO', 'ar', 'en-US', 'en'],
  IR: ['fa-IR', 'fa', 'en-US', 'en'],
  // Azja
  JP: ['ja', 'en-US', 'en'], KR: ['ko-KR', 'ko', 'en-US', 'en'], CN: ['zh-CN', 'zh', 'en-US', 'en'],
  TW: ['zh-TW', 'zh', 'en-US', 'en'], HK: ['zh-HK', 'zh', 'en-US', 'en'], TH: ['th', 'en-US', 'en'],
  VN: ['vi-VN', 'vi', 'en-US', 'en'], ID: ['id', 'en-US', 'en'], PK: ['ur-PK', 'ur', 'en-US', 'en'],
  BD: ['bn-BD', 'bn', 'en-US', 'en'], KH: ['km', 'en-US', 'en'], MN: ['mn', 'en-US', 'en'],
  NP: ['ne-NP', 'ne', 'en-US', 'en'], LK: ['si-LK', 'si', 'en-US', 'en']
};
const ILS_DEFAULT_LANGS = ['en-US', 'en'];

/* Strefa zastępcza, gdy serwisy nie podały strefy albo kraj ustawiono ręcznie. */
const ILS_TZ = {
  US: 'America/New_York', CA: 'America/Toronto', GB: 'Europe/London', IE: 'Europe/Dublin',
  AU: 'Australia/Sydney', NZ: 'Pacific/Auckland', ZA: 'Africa/Johannesburg', NG: 'Africa/Lagos',
  SG: 'Asia/Singapore', PH: 'Asia/Manila', IN: 'Asia/Kolkata', MY: 'Asia/Kuala_Lumpur', KE: 'Africa/Nairobi',
  GH: 'Africa/Accra', MT: 'Europe/Malta', JM: 'America/Jamaica',
  DE: 'Europe/Berlin', AT: 'Europe/Vienna', CH: 'Europe/Zurich', LI: 'Europe/Vaduz',
  FR: 'Europe/Paris', BE: 'Europe/Brussels', LU: 'Europe/Luxembourg', MC: 'Europe/Monaco',
  ES: 'Europe/Madrid', MX: 'America/Mexico_City', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago',
  CO: 'America/Bogota', PE: 'America/Lima', VE: 'America/Caracas', EC: 'America/Guayaquil',
  UY: 'America/Montevideo', PY: 'America/Asuncion', BO: 'America/La_Paz', CR: 'America/Costa_Rica',
  PA: 'America/Panama', GT: 'America/Guatemala', DO: 'America/Santo_Domingo',
  PT: 'Europe/Lisbon', BR: 'America/Sao_Paulo', IT: 'Europe/Rome', NL: 'Europe/Amsterdam', PL: 'Europe/Warsaw',
  CZ: 'Europe/Prague', SK: 'Europe/Bratislava', HU: 'Europe/Budapest', RO: 'Europe/Bucharest',
  MD: 'Europe/Chisinau', BG: 'Europe/Sofia', HR: 'Europe/Zagreb', SI: 'Europe/Ljubljana', RS: 'Europe/Belgrade',
  BA: 'Europe/Sarajevo', ME: 'Europe/Podgorica', MK: 'Europe/Skopje', AL: 'Europe/Tirane', GR: 'Europe/Athens',
  CY: 'Asia/Nicosia', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', DK: 'Europe/Copenhagen', FI: 'Europe/Helsinki',
  IS: 'Atlantic/Reykjavik', EE: 'Europe/Tallinn', LV: 'Europe/Riga', LT: 'Europe/Vilnius', UA: 'Europe/Kyiv',
  BY: 'Europe/Minsk', RU: 'Europe/Moscow', TR: 'Europe/Istanbul', GE: 'Asia/Tbilisi', AM: 'Asia/Yerevan',
  AZ: 'Asia/Baku', KZ: 'Asia/Almaty', IL: 'Asia/Jerusalem', AE: 'Asia/Dubai', SA: 'Asia/Riyadh', QA: 'Asia/Qatar',
  EG: 'Africa/Cairo', MA: 'Africa/Casablanca', TN: 'Africa/Tunis', DZ: 'Africa/Algiers', JO: 'Asia/Amman',
  IR: 'Asia/Tehran', JP: 'Asia/Tokyo', KR: 'Asia/Seoul', CN: 'Asia/Shanghai', TW: 'Asia/Taipei',
  HK: 'Asia/Hong_Kong', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', ID: 'Asia/Jakarta', PK: 'Asia/Karachi',
  BD: 'Asia/Dhaka', KH: 'Asia/Phnom_Penh', MN: 'Asia/Ulaanbaatar', NP: 'Asia/Kathmandu', LK: 'Asia/Colombo'
};

/* Nazwa kraju (np. z am.i.mullvad.net) -> kod ISO. */
const ILS_NAME_TO_CODE = (() => {
  const map = Object.create(null);
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        let name;
        try { name = dn.of(code); } catch (e) { continue; }
        if (name && name !== code) map[name.toLowerCase()] = code;
      }
    }
  } catch (e) { /* brak Intl.DisplayNames */ }
  const aliases = {
    'usa': 'US', 'united states': 'US', 'united states of america': 'US', 'uk': 'GB', 'united kingdom': 'GB',
    'great britain': 'GB', 'england': 'GB', 'czechia': 'CZ', 'czech republic': 'CZ', 'south korea': 'KR',
    'republic of korea': 'KR', 'korea': 'KR', 'russia': 'RU', 'netherlands': 'NL', 'the netherlands': 'NL',
    'turkey': 'TR', 'türkiye': 'TR', 'turkiye': 'TR', 'hong kong': 'HK', 'uae': 'AE',
    'united arab emirates': 'AE', 'viet nam': 'VN', 'vietnam': 'VN', 'moldova': 'MD', 'taiwan': 'TW',
    'macedonia': 'MK', 'north macedonia': 'MK', 'bosnia and herzegovina': 'BA', 'ivory coast': 'CI'
  };
  for (const k in aliases) map[k] = aliases[k];
  return map;
})();

function ilsCountryCode(value) {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase();
  return ILS_NAME_TO_CODE[v.toLowerCase()] || null;
}

/* Nagłówek Accept-Language liczony tak jak robi to Firefox
 * (nsHttpHandler: q maleje o 1/n, zaokrąglenie (q+0.05)*10). */
function ilsAcceptLanguage(langs) {
  const n = langs.length;
  if (!n) return '';
  const dec = 1.0 / n;
  let q = 1.0;
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) { out.push(langs[i]); continue; }
    q -= dec;
    if (n < 10) {
      const wq = Math.floor((q + 0.05) * 10);
      out.push(langs[i] + ';q=0.' + wq);
    } else {
      const wq = Math.floor((q + 0.005) * 100);
      out.push(langs[i] + ';q=0.' + String(wq).padStart(2, '0'));
    }
  }
  return out.join(',');
}

if (typeof module !== 'undefined') {
  module.exports = { ILS_LANGS, ILS_DEFAULT_LANGS, ILS_TZ, ilsCountryCode, ilsAcceptLanguage };
}
