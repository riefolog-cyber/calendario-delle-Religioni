export const MIN_CALENDAR_YEAR = 2026;
export const MAX_CALENDAR_YEAR = 2035;

export const SUPPORTED_YEARS: readonly number[] = Array.from(
  { length: MAX_CALENDAR_YEAR - MIN_CALENDAR_YEAR + 1 },
  (_, idx) => MIN_CALENDAR_YEAR + idx
);

const DAILY_THEMES: readonly string[] = [
  'la pace interiore e globale',
  'il perdono e la riconciliazione',
  'il rispetto per la natura e la cura del creato',
  'la luce come metafora di consapevolezza e verità',
  "la compassione e l'empatia verso gli altri",
  "il valore dell'attesa e della pazienza",
  "la giustizia sociale e l'equità",
  'la gratitudine e il riconoscimento',
  "la speranza nei momenti d'ombra",
  'il coraggio di affrontare le sfide',
  'la fratellanza e la solidarietà umana',
  "l'accettazione dell'impermanenza e del cambiamento",
  'la curiosità e la ricerca della saggezza',
  'il rispetto per gli anziani e la memoria storica',
  'il valore della comunità e dello stare insieme',
  "l'umiltà di fronte all'infinito o al divino",
  'la gioia condivisa',
  'il superamento dei propri pregiudizi',
  "la forza e l'onestà della vulnerabilità",
  'la dignità inalienabile di ogni essere umano',
  "il ruolo del silenzio e dell'ascolto profondo",
  'creatività e ispirazione interiore',
  'il bilanciamento tra impegno e riposo',
  'l’accettazione e il rispetto per se stessi',
  'il valore della sincerità e della verità',
  'il dono della libertà e le sue responsabilità',
  'il superamento delle prove e la resilienza',
  'la ricerca del proprio senso profondo e vocazione',
  "il sacro valore dell'ospitalità verso lo straniero",
  'il dialogo autentico e fecondo tra culture diverse',
  "il mistero dell'invisibile e del trascendente",
  "l'importanza del rito come collante sociale",
  'la via della sobrietà e il rifiuto del superfluo',
  'il rispetto incondizionato per ogni forma di vita',
  "l'azione disinteressata e il servizio per gli altri",
  "la via di mezzo e l'armonia interiore",
  'il rinnovamento personale e la rinascita interiore',
  'la consapevolezza del momento presente (qui e ora)',
  'la bellezza artistica come porta verso il divino',
  'la condivisione dei beni con chi ha meno',
  "il distacco dall'egoismo e dall'attaccamento materiale",
  'il valore dello studio e della formazione continua',
  'la perseveranza davanti agli ostacoli',
  'la cura per le parole e il peso del linguaggio',
  "l'amore universale che supera i confini",
  "l'essere luce e ispirazione nel quotidiano",
  'il cammino della vita come pellegrinaggio interiore',
  'la difesa dei diritti degli ultimi e degli indifesi',
  "la ricerca dell'armonia cosmica e dell'equilibrio",
  'la riparazione del mondo (Tikkun Olam)',
  'la non-violenza attiva (Ahimsa) in pensieri e azioni',
];

const DAILY_TRADITIONS: readonly string[] = [
  'il Cristianesimo',
  "l'Ebraismo",
  "l'Islam",
  "l'Induismo",
  'il Buddhismo',
  'il Taoismo',
  'il Sikhismo',
  'lo Shintoismo',
  'le tradizioni Indigene e concetti sapienziali (es. Ubuntu)',
  'le antiche filosofie stoiche e umanistiche',
];

const ISO_DATE_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const ITALIAN_MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
] as const;

export function isSupportedYear(year: number): boolean {
  return Number.isInteger(year) && year >= MIN_CALENDAR_YEAR && year <= MAX_CALENDAR_YEAR;
}

export function isValidIsoDate(dateKey: string): boolean {
  const match = ISO_DATE_PATTERN.exec(dateKey);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!isSupportedYear(y)) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function formatIsoDateItalian(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${d} ${ITALIAN_MONTHS[m - 1]} ${y}`;
}

function getDailySeed(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getDailyCurriculumForDate(dateKey: string): {
  dateLabel: string;
  theme: string;
  tradition: string;
  seed: number;
} {
  const dateLabel = isValidIsoDate(dateKey) ? formatIsoDateItalian(dateKey) : dateKey;
  const seed = getDailySeed(dateLabel);
  const theme = DAILY_THEMES[seed % DAILY_THEMES.length];
  const traditionIndex = Math.floor(seed / DAILY_THEMES.length) % DAILY_TRADITIONS.length;
  const tradition = DAILY_TRADITIONS[traditionIndex];
  return { dateLabel, theme, tradition, seed };
}
