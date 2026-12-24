import { differenceInCalendarDays, isLeapYear, parseISO, startOfDay } from 'date-fns';
import {
  MIN_CALENDAR_YEAR,
  MAX_CALENDAR_YEAR,
  SUPPORTED_YEARS,
  isSupportedYear,
} from './dailyCurriculum.ts';

export type Religion =
  | 'Cristianesimo'
  | 'Ebraismo'
  | 'Islam'
  | 'Induismo'
  | 'Buddhismo'
  | 'Sikhismo'
  | 'Taoismo'
  | 'Shintoismo';

export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  religion: Religion;
}

export const RELIGIONS: Religion[] = [
  'Cristianesimo',
  'Ebraismo',
  'Islam',
  'Induismo',
  'Buddhismo',
  'Sikhismo',
  'Taoismo',
  'Shintoismo',
];

export const RELIGION_EMOJIS: Record<Religion, string> = {
  Cristianesimo: '✝️',
  Ebraismo: '✡️',
  Islam: '☪️',
  Induismo: '🕉️',
  Buddhismo: '☸️',
  Sikhismo: '🪯',
  Taoismo: '☯️',
  Shintoismo: '⛩️',
};

// Deep jewel pigments — guaranteed WCAG AA (>= 4.5:1) contrast with crisp white text
export const RELIGION_COLORS: Record<Religion, string> = {
  Cristianesimo: 'bg-[#1E40AF] text-white',
  Ebraismo: 'bg-[#6D28D9] text-white',
  Islam: 'bg-[#047857] text-white',
  Induismo: 'bg-[#C2410C] text-white',
  Buddhismo: 'bg-[#B45309] text-white',
  Sikhismo: 'bg-[#854D0E] text-white',
  Taoismo: 'bg-[#0F766E] text-white',
  Shintoismo: 'bg-[#BE123C] text-white',
};

export const RELIGION_HEX_COLORS: Record<Religion, string> = {
  Cristianesimo: '#1E40AF',
  Ebraismo: '#6D28D9',
  Islam: '#047857',
  Induismo: '#C2410C',
  Buddhismo: '#B45309',
  Sikhismo: '#854D0E',
  Taoismo: '#0F766E',
  Shintoismo: '#BE123C',
};

// ---------------------------------------------------------------------------
// Astronomical & Liturgical Multi-Year Engine (2026 - 2035)
// ---------------------------------------------------------------------------

function formatUtcIso(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addUtcDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

/**
 * Exact Anonymous Gregorian Computus for Easter Sunday.
 */
function getGregorianEasterUtc(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Astronomical vernal equinox day in March (20 or 21) & Qingming day in April (4 or 5).
 */
function getShunbunDay(year: number): number {
  return year % 4 === 3 ? 21 : 20;
}

function getQingmingDay(year: number): number {
  return year % 4 === 0 || year % 4 === 1 ? 4 : 5;
}

/**
 * Pre-verified Panchang / Theravada / Sikh lunisolar festival dates (2026-2035).
 * Ensures authentic Indian/Southeast-Asian lunisolar observance across the full 10-year span.
 */
interface IndicLunisolarYear {
  mahaShivaratri: string;
  holi: string;
  rakshaBandhan: string;
  janmashtami: string;
  navaratri: string;
  diwali: string;
  maghaPuja: string;
  vesak: string;
  asalhaPuja: string;
  bandiChhor: string;
  guruNanak: string;
}

const INDIC_LUNISOLAR_DATES: Record<number, IndicLunisolarYear> = {
  2026: {
    mahaShivaratri: '2026-02-15',
    holi: '2026-03-03',
    rakshaBandhan: '2026-08-28',
    janmashtami: '2026-09-04',
    navaratri: '2026-10-18',
    diwali: '2026-11-08',
    maghaPuja: '2026-03-03',
    vesak: '2026-05-31',
    asalhaPuja: '2026-07-29',
    bandiChhor: '2026-11-08',
    guruNanak: '2026-11-24',
  },
  2027: {
    mahaShivaratri: '2027-03-06',
    holi: '2027-03-22',
    rakshaBandhan: '2027-08-17',
    janmashtami: '2027-08-25',
    navaratri: '2027-09-30',
    diwali: '2027-10-29',
    maghaPuja: '2027-02-21',
    vesak: '2027-05-20',
    asalhaPuja: '2027-07-18',
    bandiChhor: '2027-10-29',
    guruNanak: '2027-11-14',
  },
  2028: {
    mahaShivaratri: '2028-02-23',
    holi: '2028-03-11',
    rakshaBandhan: '2028-08-05',
    janmashtami: '2028-08-13',
    navaratri: '2028-09-19',
    diwali: '2028-10-17',
    maghaPuja: '2028-02-10',
    vesak: '2028-05-09',
    asalhaPuja: '2028-07-06',
    bandiChhor: '2028-10-17',
    guruNanak: '2028-11-02',
  },
  2029: {
    mahaShivaratri: '2029-02-12',
    holi: '2029-02-28',
    rakshaBandhan: '2029-08-24',
    janmashtami: '2029-09-01',
    navaratri: '2029-10-08',
    diwali: '2029-11-05',
    maghaPuja: '2029-02-28',
    vesak: '2029-05-27',
    asalhaPuja: '2029-07-26',
    bandiChhor: '2029-11-05',
    guruNanak: '2029-11-21',
  },
  2030: {
    mahaShivaratri: '2030-03-02',
    holi: '2030-03-19',
    rakshaBandhan: '2030-08-13',
    janmashtami: '2030-08-21',
    navaratri: '2030-09-28',
    diwali: '2030-10-26',
    maghaPuja: '2030-02-17',
    vesak: '2030-05-16',
    asalhaPuja: '2030-07-15',
    bandiChhor: '2030-10-26',
    guruNanak: '2030-11-10',
  },
  2031: {
    mahaShivaratri: '2031-02-20',
    holi: '2031-03-09',
    rakshaBandhan: '2031-08-03',
    janmashtami: '2031-08-10',
    navaratri: '2031-10-17',
    diwali: '2031-11-14',
    maghaPuja: '2031-02-06',
    vesak: '2031-05-06',
    asalhaPuja: '2031-07-04',
    bandiChhor: '2031-11-14',
    guruNanak: '2031-11-29',
  },
  2032: {
    mahaShivaratri: '2032-03-10',
    holi: '2032-03-27',
    rakshaBandhan: '2032-08-21',
    janmashtami: '2032-08-29',
    navaratri: '2032-10-05',
    diwali: '2032-11-02',
    maghaPuja: '2032-02-26',
    vesak: '2032-05-24',
    asalhaPuja: '2032-07-22',
    bandiChhor: '2032-11-02',
    guruNanak: '2032-11-17',
  },
  2033: {
    mahaShivaratri: '2033-02-27',
    holi: '2033-03-16',
    rakshaBandhan: '2033-08-10',
    janmashtami: '2033-08-18',
    navaratri: '2033-09-24',
    diwali: '2033-10-22',
    maghaPuja: '2033-02-14',
    vesak: '2033-05-14',
    asalhaPuja: '2033-07-12',
    bandiChhor: '2033-10-22',
    guruNanak: '2033-11-06',
  },
  2034: {
    mahaShivaratri: '2034-02-16',
    holi: '2034-03-05',
    rakshaBandhan: '2034-08-29',
    janmashtami: '2034-09-06',
    navaratri: '2034-10-13',
    diwali: '2034-11-10',
    maghaPuja: '2034-03-05',
    vesak: '2034-05-03',
    asalhaPuja: '2034-07-31',
    bandiChhor: '2034-11-10',
    guruNanak: '2034-11-26',
  },
  2035: {
    mahaShivaratri: '2035-03-08',
    holi: '2035-03-24',
    rakshaBandhan: '2035-08-19',
    janmashtami: '2035-08-26',
    navaratri: '2035-10-02',
    diwali: '2035-10-30',
    maghaPuja: '2035-02-22',
    vesak: '2035-05-22',
    asalhaPuja: '2035-07-20',
    bandiChhor: '2035-10-30',
    guruNanak: '2035-11-15',
  },
};

function createSafeIntlFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat | null {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  } catch {
    return null;
  }
}

const HEBREW_FORMATTER = createSafeIntlFormatter('en-u-ca-hebrew', {
  month: 'long',
  day: 'numeric',
});
const ISLAMIC_FORMATTER = createSafeIntlFormatter('en-u-ca-islamic-umalqura', {
  month: 'numeric',
  day: 'numeric',
});
const CHINESE_FORMATTER = createSafeIntlFormatter('en-u-ca-chinese', {
  month: 'numeric',
  day: 'numeric',
});

function getCalendarParts(
  formatter: Intl.DateTimeFormat | null,
  date: Date
): { month: string; day: string } | null {
  if (!formatter) return null;
  const parts = formatter.formatToParts(date);
  let month = '';
  let day = '';
  for (const p of parts) {
    if (p.type === 'month') month = p.value;
    if (p.type === 'day') day = p.value;
  }
  return month && day ? { month, day } : null;
}

const HEBREW_RULES: Record<string, { code: string; name: string }> = {
  'Adar 14': { code: 'e1', name: 'Purim' },
  'Adar II 14': { code: 'e1', name: 'Purim' },
  'Nisan 15': { code: 'e2', name: 'Pesach (Inizio)' },
  'Sivan 6': { code: 'e6', name: 'Shavuot' },
  'Av 9': { code: 'e7', name: "Tisha B'Av" },
  'Tishri 1': { code: 'e3', name: 'Rosh Hashanah' },
  'Tishri 10': { code: 'e4', name: 'Yom Kippur' },
  'Tishri 15': { code: 'e8', name: 'Sukkot (Inizio)' },
  'Kislev 25': { code: 'e5', name: 'Hanukkah (Inizio)' },
};

const ISLAMIC_RULES: Record<string, { code: string; name: string }> = {
  '9-1': { code: 'i1', name: 'Inizio Ramadan' },
  '9-27': { code: 'i5', name: 'Laylat al-Qadr' },
  '10-1': { code: 'i2', name: 'Eid al-Fitr' },
  '12-10': { code: 'i3', name: 'Eid al-Adha' },
  '1-1': { code: 'i4', name: 'Capodanno Islamico' },
  '3-12': { code: 'i6', name: 'Mawlid al-Nabi' },
};

const HOLIDAYS_CACHE = new Map<number, Holiday[]>();
const HOLIDAYS_BY_DATE_YEAR_CACHE = new Map<number, Map<string, Holiday[]>>();

function buildHolidaysForYear(year: number): Holiday[] {
  const safeYear = isSupportedYear(year) ? year : MIN_CALENDAR_YEAR;
  const easter = getGregorianEasterUtc(safeYear);
  const ashWednesday = addUtcDays(easter, -46);
  const goodFriday = addUtcDays(easter, -2);
  const pentecost = addUtcDays(easter, 49);
  const indic = INDIC_LUNISOLAR_DATES[safeYear] || INDIC_LUNISOLAR_DATES[MIN_CALENDAR_YEAR];

  const list: Holiday[] = [
    // Cristianesimo (Fixed + Exact Gregorian Computus)
    { id: `c1-${safeYear}`, date: `${safeYear}-01-06`, name: 'Epifania', religion: 'Cristianesimo' },
    { id: `c2-${safeYear}`, date: formatUtcIso(ashWednesday), name: 'Mercoledì delle Ceneri', religion: 'Cristianesimo' },
    { id: `c3-${safeYear}`, date: formatUtcIso(goodFriday), name: 'Venerdì Santo', religion: 'Cristianesimo' },
    { id: `c4-${safeYear}`, date: formatUtcIso(easter), name: 'Pasqua', religion: 'Cristianesimo' },
    { id: `c7-${safeYear}`, date: formatUtcIso(pentecost), name: 'Pentecoste', religion: 'Cristianesimo' },
    { id: `c8-${safeYear}`, date: `${safeYear}-08-15`, name: 'Assunzione (Ferragosto)', religion: 'Cristianesimo' },
    { id: `c5-${safeYear}`, date: `${safeYear}-11-01`, name: 'Tutti i Santi', religion: 'Cristianesimo' },
    { id: `c9-${safeYear}`, date: `${safeYear}-12-08`, name: 'Immacolata Concezione', religion: 'Cristianesimo' },
    { id: `c6-${safeYear}`, date: `${safeYear}-12-25`, name: 'Natale', religion: 'Cristianesimo' },

    // Induismo
    { id: `h1-${safeYear}`, date: `${safeYear}-01-14`, name: 'Makar Sankranti', religion: 'Induismo' },
    { id: `h5-${safeYear}`, date: indic.mahaShivaratri, name: 'Maha Shivaratri', religion: 'Induismo' },
    { id: `h2-${safeYear}`, date: indic.holi, name: 'Holi', religion: 'Induismo' },
    { id: `h6-${safeYear}`, date: indic.rakshaBandhan, name: 'Raksha Bandhan', religion: 'Induismo' },
    { id: `h3-${safeYear}`, date: indic.janmashtami, name: 'Krishna Janmashtami', religion: 'Induismo' },
    { id: `h7-${safeYear}`, date: indic.navaratri, name: 'Navaratri (Inizio)', religion: 'Induismo' },
    { id: `h4-${safeYear}`, date: indic.diwali, name: 'Diwali', religion: 'Induismo' },

    // Buddhismo (Theravada + Mahayana/Zen)
    { id: `b5-${safeYear}`, date: indic.maghaPuja, name: 'Magha Puja', religion: 'Buddhismo' },
    { id: `b2-${safeYear}`, date: indic.vesak, name: 'Vesak', religion: 'Buddhismo' },
    { id: `b3-${safeYear}`, date: indic.asalhaPuja, name: 'Asalha Puja', religion: 'Buddhismo' },
    { id: `b6-${safeYear}`, date: `${safeYear}-08-13`, name: 'Obon (Inizio)', religion: 'Buddhismo' },
    { id: `b4-${safeYear}`, date: `${safeYear}-12-08`, name: 'Giorno della Bodhi', religion: 'Buddhismo' },

    // Sikhismo
    { id: `s1-${safeYear}`, date: `${safeYear}-04-14`, name: 'Vaisakhi', religion: 'Sikhismo' },
    { id: `s3-${safeYear}`, date: indic.bandiChhor, name: 'Bandi Chhor Divas', religion: 'Sikhismo' },
    { id: `s2-${safeYear}`, date: indic.guruNanak, name: 'Guru Nanak Gurpurab', religion: 'Sikhismo' },

    // Taoismo (Solar Qingming + Lunar New Year & Mid-Autumn below)
    {
      id: `t3-${safeYear}`,
      date: `${safeYear}-04-${String(getQingmingDay(safeYear)).padStart(2, '0')}`,
      name: 'Qingming',
      religion: 'Taoismo',
    },

    // Shintoismo
    { id: `sh1-${safeYear}`, date: `${safeYear}-01-01`, name: 'Oshogatsu (Capodanno)', religion: 'Shintoismo' },
    {
      id: `sh2-${safeYear}`,
      date: `${safeYear}-03-${String(getShunbunDay(safeYear)).padStart(2, '0')}`,
      name: 'Shunbun no Hi',
      religion: 'Shintoismo',
    },
    { id: `sh3-${safeYear}`, date: `${safeYear}-11-15`, name: 'Shichi-Go-San', religion: 'Shintoismo' },
  ];

  // Scan the year once in UTC to resolve exact Hebrew, Islamic (Umm al-Qura), and Chinese lunisolar dates
  const occurrenceCounters = new Map<string, number>();
  const nextOccurrenceId = (code: string): string => {
    const count = (occurrenceCounters.get(code) || 0) + 1;
    occurrenceCounters.set(code, count);
    return count === 1 ? `${code}-${safeYear}` : `${code}-${safeYear}-${count}`;
  };

  const startMs = Date.UTC(safeYear, 0, 1);
  const endMs = Date.UTC(safeYear, 11, 31);
  let hasPurim = false;

  for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
    const dt = new Date(ms);
    const iso = formatUtcIso(dt);

    const heb = getCalendarParts(HEBREW_FORMATTER, dt);
    if (heb) {
      const hKey = `${heb.month} ${heb.day}`;
      const match = HEBREW_RULES[hKey];
      if (match) {
        if (match.code === 'e1') {
          if (hasPurim) {
            // In leap Hebrew years, Purim is observed in Adar II (not Adar I)
            const idx = list.findIndex((item) => item.name === 'Purim' && item.religion === 'Ebraismo');
            if (idx >= 0) list.splice(idx, 1);
          }
          hasPurim = true;
        }
        list.push({
          id: nextOccurrenceId(match.code),
          date: iso,
          name: match.name,
          religion: 'Ebraismo',
        });
      }
    }

    const isl = getCalendarParts(ISLAMIC_FORMATTER, dt);
    if (isl) {
      const iKey = `${isl.month}-${isl.day}`;
      const match = ISLAMIC_RULES[iKey];
      if (match) {
        list.push({
          id: nextOccurrenceId(match.code),
          date: iso,
          name: match.name,
          religion: 'Islam',
        });
      }
    }

    const chi = getCalendarParts(CHINESE_FORMATTER, dt);
    if (chi) {
      const cKey = `${chi.month}-${chi.day}`;
      if (cKey === '1-1') {
        list.push({
          id: nextOccurrenceId('t1'),
          date: iso,
          name: 'Capodanno Cinese',
          religion: 'Taoismo',
        });
        list.push({
          id: nextOccurrenceId('b1'),
          date: iso,
          name: 'Capodanno Lunare (Mahayana)',
          religion: 'Buddhismo',
        });
      } else if (cKey === '8-15') {
        list.push({
          id: nextOccurrenceId('t2'),
          date: iso,
          name: 'Festa di Metà Autunno',
          religion: 'Taoismo',
        });
      }
    }
  }

  list.sort((a, b) => a.date.localeCompare(b.date) || a.religion.localeCompare(b.religion));
  return list;
}

export function getHolidaysForYear(year: number): Holiday[] {
  const safeYear = isSupportedYear(year) ? year : MIN_CALENDAR_YEAR;
  let cached = HOLIDAYS_CACHE.get(safeYear);
  if (!cached) {
    cached = buildHolidaysForYear(safeYear);
    HOLIDAYS_CACHE.set(safeYear, cached);
  }
  return cached;
}

function getDateMapForYear(year: number): Map<string, Holiday[]> {
  const safeYear = isSupportedYear(year) ? year : MIN_CALENDAR_YEAR;
  let map = HOLIDAYS_BY_DATE_YEAR_CACHE.get(safeYear);
  if (!map) {
    map = new Map<string, Holiday[]>();
    for (const holiday of getHolidaysForYear(safeYear)) {
      const existing = map.get(holiday.date);
      if (existing) {
        existing.push(holiday);
      } else {
        map.set(holiday.date, [holiday]);
      }
    }
    HOLIDAYS_BY_DATE_YEAR_CACHE.set(safeYear, map);
  }
  return map;
}

export function getHolidaysForDateKey(dateKey: string): Holiday[] {
  const year = Number(dateKey.slice(0, 4));
  if (!isSupportedYear(year)) return [];
  return getDateMapForYear(year).get(dateKey) ?? [];
}

// Authoritative allowlist of canonical (holidayName, religion) pairs across 2026–2035 (lazily built)
let knownHolidayKeys: Set<string> | null = null;

export function isKnownHoliday(name: string, religion: string): boolean {
  if (!knownHolidayKeys) {
    knownHolidayKeys = new Set<string>();
    for (const year of SUPPORTED_YEARS) {
      for (const h of getHolidaysForYear(year)) {
        knownHolidayKeys.add(`${h.name.toLowerCase()}::${h.religion.toLowerCase()}`);
      }
    }
  }
  return knownHolidayKeys.has(`${name.trim().toLowerCase()}::${religion.trim().toLowerCase()}`);
}

export interface HolidayYearOccurrence {
  year: number;
  holiday: Holiday;
  dateObj: Date;
}

/**
 * Returns every observance date of a given holiday across all supported years (2026–2035).
 */
export function getHolidayDatesAcrossYears(
  holidayName: string,
  religion: Religion
): HolidayYearOccurrence[] {
  const targetName = holidayName.trim().toLowerCase();
  const occurrences: HolidayYearOccurrence[] = [];

  for (const year of SUPPORTED_YEARS) {
    for (const h of getHolidaysForYear(year)) {
      if (h.religion === religion && h.name.toLowerCase() === targetName) {
        occurrences.push({
          year,
          holiday: h,
          dateObj: parseISO(h.date),
        });
      }
    }
  }

  return occurrences;
}

/**
 * Concise pedagogical note explaining how a holiday's calendar date is computed across years.
 */
export function getHolidayCalendarSystemNote(holidayName: string, religion: Religion): string {
  const lower = holidayName.toLowerCase();
  if (religion === 'Islam') {
    return 'Calendario lunare islamico (Hijri, 354/355 giorni): la ricorrenza anticipa di circa 10–11 giorni ogni anno solare.';
  }
  if (religion === 'Ebraismo') {
    return 'Calendario lunisolare ebraico: segue le fasi della luna con mesi intercalari (Adar II) per restare allineato alle stagioni.';
  }
  if (
    religion === 'Cristianesimo' &&
    (lower.includes('pasqua') ||
      lower.includes('ceneri') ||
      lower.includes('venerdì santo') ||
      lower.includes('pentecoste'))
  ) {
    return 'Computo pasquale gregoriano: festa mobile legata alla prima domenica dopo il plenilunio successivo all’equinozio di primavera.';
  }
  if (religion === 'Induismo' && !lower.includes('makar sankranti')) {
    return 'Calendario lunisolare indiano (Panchang): determinata dalle fasi lunari (tithi) e dai cicli stagionali.';
  }
  if (religion === 'Buddhismo' && (lower.includes('vesak') || lower.includes('puja'))) {
    return 'Calendario lunisolare buddhista: legata ai pleniluni tradizionali (Uposatha) del ciclo annuale.';
  }
  if (
    lower.includes('capodanno cinese') ||
    lower.includes('capodanno lunare') ||
    lower.includes('metà autunno')
  ) {
    return 'Calendario lunisolare tradizionale est-asiatico: segue il novilunio o plenilunio stagionale.';
  }
  if (religion === 'Sikhismo' && !lower.includes('vaisakhi')) {
    return 'Calendario Nanakshahi/lunisolare: data mobile legata al ciclo lunare tradizionale indiano.';
  }
  if (lower.includes('shunbun') || lower.includes('qingming')) {
    return 'Calendario solare astronomico: oscilla di un giorno in base al momento esatto dell’equinozio o del termine solare.';
  }
  return 'Calendario solare gregoriano: cade in una data fissa ogni anno.';
}

export interface UpcomingHolidayItem {
  holiday: Holiday;
  dateObj: Date;
  daysAway: number;
  isNextCycle: boolean;
}

export function getUpcomingHolidays(
  fromDate: Date,
  holidays: Holiday[],
  limit = 4
): UpcomingHolidayItem[] {
  if (holidays.length === 0) return [];
  const start = startOfDay(fromDate);
  const yearLength = isLeapYear(start) ? 366 : 365;

  const inCurrentYear: UpcomingHolidayItem[] = [];
  const inNextCycle: UpcomingHolidayItem[] = [];

  for (const holiday of holidays) {
    const dateObj = parseISO(holiday.date);
    const diff = differenceInCalendarDays(dateObj, start);
    if (diff >= 0) {
      inCurrentYear.push({ holiday, dateObj, daysAway: diff, isNextCycle: false });
    } else {
      inNextCycle.push({
        holiday,
        dateObj,
        daysAway: yearLength + diff,
        isNextCycle: true,
      });
    }
  }

  inCurrentYear.sort((a, b) => a.daysAway - b.daysAway);
  inNextCycle.sort((a, b) => a.daysAway - b.daysAway);

  return [...inCurrentYear, ...inNextCycle].slice(0, limit);
}

export interface TraditionEncounter {
  holidayA: Holiday;
  holidayB: Holiday;
  dateA: Date;
  dateB: Date;
  dayGap: number; // 0 = exact same day
}

/**
 * Finds dates in the selected year where two traditions coincide on the same day or fall within maxDayGap days.
 */
export function getTraditionEncounters(
  religionA: Religion,
  religionB: Religion,
  year: number = MIN_CALENDAR_YEAR,
  maxDayGap = 5
): TraditionEncounter[] {
  if (religionA === religionB) return [];
  const yearHolidays = getHolidaysForYear(year);
  const listA = yearHolidays.filter((h) => h.religion === religionA);
  const listB = yearHolidays.filter((h) => h.religion === religionB);
  const encounters: TraditionEncounter[] = [];

  for (const a of listA) {
    const dateA = parseISO(a.date);
    for (const b of listB) {
      const dateB = parseISO(b.date);
      const gap = Math.abs(differenceInCalendarDays(dateA, dateB));
      if (gap <= maxDayGap) {
        encounters.push({ holidayA: a, holidayB: b, dateA, dateB, dayGap: gap });
      }
    }
  }

  return encounters.sort(
    (x, y) => x.dayGap - y.dayGap || x.holidayA.date.localeCompare(y.holidayA.date)
  );
}

export { MIN_CALENDAR_YEAR, MAX_CALENDAR_YEAR };
