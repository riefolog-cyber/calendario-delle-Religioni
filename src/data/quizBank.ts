import { Religion } from './holidays';

export interface CuratedQuizItem {
  id: string;
  religion: Religion | 'Dialogo Interreligioso';
  domanda: string;
  opzioni: string[];
  rispostaCorretta: number;
  spiegazione: string;
}

export const QUIZ_BANK: CuratedQuizItem[] = [
  {
    id: 'q1',
    religion: 'Cristianesimo',
    domanda: 'Quale festività cristiana celebra la discesa dello Spirito Santo sugli Apostoli cinquanta giorni dopo la Pasqua?',
    opzioni: ['Epifania', 'Pentecoste', 'Assunzione', 'Mercoledì delle Ceneri'],
    rispostaCorretta: 1,
    spiegazione: 'Il termine Pentecoste deriva dal greco pentēkostē (cinquantesimo giorno) e ricorda la nascita della Chiesa cristiana.',
  },
  {
    id: 'q2',
    religion: 'Cristianesimo',
    domanda: 'Chi realizzò la prima rappresentazione vivente del Presepe a Greccio nel 1223?',
    opzioni: ['San Benedetto', "San Francesco d'Assisi", "Sant'Agostino", "San Tommaso d'Aquino"],
    rispostaCorretta: 1,
    spiegazione: "San Francesco d'Assisi allestì a Greccio la prima rappresentazione della Natività per rendere tangibile l'umiltà del Natale.",
  },
  {
    id: 'q21',
    religion: 'Cristianesimo',
    domanda: 'Quale tempo liturgico di quaranta giorni di preparazione spirituale precede la Pasqua cristiana?',
    opzioni: ['Avvento', 'Quaresima', 'Tempo Ordinario', 'Epifania'],
    rispostaCorretta: 1,
    spiegazione: 'La Quaresima inizia il Mercoledì delle Ceneri ed è dedicata a preghiera, digiuno e carità in preparazione alla Pasqua.',
  },
  {
    id: 'q3',
    religion: 'Ebraismo',
    domanda: 'Quale testo viene letto durante la cena rituale del Seder di Pesach per narrare la liberazione dall’Egitto?',
    opzioni: ['Talmud', 'Haggadah', 'Mishnah', 'Zohar'],
    rispostaCorretta: 1,
    spiegazione: "L'Haggadah contiene la narrazione dell'Esodo, i canti e le benedizioni che guidano la cena del Seder.",
  },
  {
    id: 'q4',
    religion: 'Ebraismo',
    domanda: 'Che cos’è lo Shofar suonato durante Rosh Hashanah e alla conclusione di Yom Kippur?',
    opzioni: [
      'Un candelabro a nove bracci',
      'Un corno di montone usato come strumento rituale',
      'Una pergamena posta sugli stipiti delle porte',
      'Un pane intrecciato del sabato',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Lo Shofar è un antico corno di montone il cui suono chiama al risveglio morale e al pentimento nei Giorni Terribili.',
  },
  {
    id: 'q5',
    religion: 'Ebraismo',
    domanda: 'Quale candelabro a nove bracci viene acceso progressivamente durante gli otto giorni di Hanukkah?',
    opzioni: ['Menorah a sette bracci', 'Hanukkiah', 'Mezuzah', 'Tallit'],
    rispostaCorretta: 1,
    spiegazione: "La Hanukkiah possiede otto bracci principali per i giorni della festa più un nono lume di servizio chiamato Shamash.",
  },
  {
    id: 'q6',
    religion: 'Islam',
    domanda: 'Che cosa indica il termine "Iftar" durante il mese sacro di Ramadan?',
    opzioni: [
      'Il pellegrinaggio verso La Mecca',
      'Il pasto serale con cui si rompe il digiuno al tramonto',
      'La preghiera comunitaria del venerdì',
      'L’elemosina rituale annuale',
    ],
    rispostaCorretta: 1,
    spiegazione: "L'Iftar è il pasto serale al tramonto (Maghrib) spesso iniziato mangiando datteri e bevendo acqua in famiglia o comunità.",
  },
  {
    id: 'q7',
    religion: 'Islam',
    domanda: 'Quale notte sacra del Ramadan commemora la prima rivelazione del Corano al Profeta Muhammad?',
    opzioni: ['Eid al-Adha', 'Laylat al-Qadr', 'Ashura', 'Mawlid al-Nabi'],
    rispostaCorretta: 1,
    spiegazione: 'Laylat al-Qadr ("Notte del Destino" o "della Potenza") cade negli ultimi dieci giorni del Ramadan.',
  },
  {
    id: 'q8',
    religion: 'Islam',
    domanda: 'Quale festa islamica conclude il periodo del pellegrinaggio annuale (Hajj) ricordando la fede di Abramo?',
    opzioni: ['Eid al-Fitr', 'Eid al-Adha', 'Capodanno Islamico', 'Laylat al-Miraj'],
    rispostaCorretta: 1,
    spiegazione: 'Eid al-Adha (Festa del Sacrificio) celebra la disponibilità di Abramo (Ibrahim) a obbedire a Dio e promuove la condivisione con i poveri.',
  },
  {
    id: 'q9',
    religion: 'Induismo',
    domanda: 'Quale divinità della prosperità e della luce interiore viene invocata durante Diwali?',
    opzioni: ['Saraswati', 'Lakshmi', 'Indra', 'Ganesha'],
    rispostaCorretta: 1,
    spiegazione: 'Durante Diwali, la Festa delle Luci, le famiglie accendono lampade a olio (diyas) per accogliere le benedizioni di Lakshmi.',
  },
  {
    id: 'q10',
    religion: 'Induismo',
    domanda: 'Qual è il significato principale della festa primaverile di Holi, celebre per il lancio di polveri colorate?',
    opzioni: [
      'Il digiuno rigoroso di inizio inverno',
      'La vittoria del bene sul male e il superamento delle barriere sociali nella gioia',
      'La commemorazione dei defunti',
      'Il solstizio d’estate',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Holi celebra l’arrivo della primavera, l’amore divino e la riconciliazione, sospendendo simbolicamente le distinzioni sociali.',
  },
  {
    id: 'q22',
    religion: 'Induismo',
    domanda: 'Che cosa indica il principio etico di "Ahimsa", centrale nella spiritualità indiana e ripreso anche da Gandhi?',
    opzioni: [
      'Il pellegrinaggio lungo il fiume Gange',
      'La non-violenza attiva e il rispetto per ogni forma di vita',
      'Il canto liturgico dei mantra mattutini',
      'La rinuncia totale al lavoro manuale',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Ahimsa significa letteralmente "assenza di volontà di nuocere" e guida pensieri, parole e azioni verso tutte le creature.',
  },
  {
    id: 'q11',
    religion: 'Buddhismo',
    domanda: 'Quali tre momenti fondamentali della vita di Siddhartha Gautama sono ricordati insieme nel Vesak?',
    opzioni: [
      'Nascita, Risveglio (Illuminazione) e Parinirvana',
      'Infanzia, matrimonio e pellegrinaggio',
      'Creazione del mondo, diluvio e rinascita',
      'Esilio, ritorno e incoronazione',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Il Vesak è la ricorrenza buddhista più importante: commemora la nascita, l’illuminazione sotto l’albero della Bodhi e il passaggio finale del Buddha.',
  },
  {
    id: 'q12',
    religion: 'Buddhismo',
    domanda: 'Che cosa commemora la festa di Asalha Puja (Giorno del Dharma)?',
    opzioni: [
      'Il primo discorso del Buddha a Sarnath sulle Quattro Nobili Verità',
      'La costruzione del primo stupa in Tibet',
      'L’arrivo del Buddhismo in Giappone',
      'La fine della stagione secca',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Ad Asalha Puja si ricorda la "messa in moto della Ruota del Dharma", il primo insegnamento del Buddha ai cinque asceti.',
  },
  {
    id: 'q23',
    religion: 'Buddhismo',
    domanda: 'Quale valore esprime il termine "Karuna" nella tradizione buddhista?',
    opzioni: [
      'La compassione attiva verso la sofferenza di tutti gli esseri viventi',
      'Il digiuno notturno nei monasteri',
      'La disciplina del silenzio durante il solstizio',
      'La trascrizione dei sutra antichi',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Insieme alla saggezza (Prajna), Karuna (compassione universale) è uno dei due pilastri della pratica buddhista.',
  },
  {
    id: 'q13',
    religion: 'Sikhismo',
    domanda: 'Quale importante pratica comunitaria nei Gurdwara sikh offre un pasto gratuito a chiunque, senza distinzione di religione o ceto?',
    opzioni: ['Seva', 'Langar', 'Kirtan', 'Amrit'],
    rispostaCorretta: 1,
    spiegazione: 'Il Langar (mensa comunitaria gratuita) incarna concretamente l’uguaglianza di tutti gli esseri umani insegnata da Guru Nanak.',
  },
  {
    id: 'q14',
    religion: 'Sikhismo',
    domanda: 'Quale festa celebra nel Sikhismo sia la raccolta primaverile sia la nascita della comunità della Khalsa nel 1699?',
    opzioni: ['Vaisakhi', 'Bandi Chhor Divas', 'Gurpurab', 'Maghi'],
    rispostaCorretta: 0,
    spiegazione: 'Durante Vaisakhi (14 aprile) Guru Gobind Singh istituì la Khalsa, affermando l’identità e l’uguaglianza dei Sikh.',
  },
  {
    id: 'q24',
    religion: 'Sikhismo',
    domanda: 'Come viene considerato e onorato il libro sacro "Guru Granth Sahib" nella comunità sikh?',
    opzioni: [
      'Come un testo storico riservato solo agli studiosi',
      'Come il Guru eterno e guida spirituale vivente della comunità',
      'Come una raccolta esclusivamente giuridica',
      'Come un calendario astronomico agricolo',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Dal 1708 il Guru Granth Sahib è riconosciuto come Guru perpetuo e racchiude anche inni di mistici induisti e musulmani.',
  },
  {
    id: 'q15',
    religion: 'Taoismo',
    domanda: 'Quale principio espresso da Laozi nel Daodejing indica l’"agire senza sforzo forzato", in armonia con il flusso della natura?',
    opzioni: ['Ahimsa', 'Wu Wei', 'Dharma', 'Tikkun Olam'],
    rispostaCorretta: 1,
    spiegazione: 'Wu Wei significa letteralmente "non-azione" nel senso di agire spontaneo e armonioso, senza forzare il corso naturale delle cose.',
  },
  {
    id: 'q16',
    religion: 'Taoismo',
    domanda: 'Che cosa rappresenta il simbolo dello Yin e dello Yang nella filosofia taoista?',
    opzioni: [
      'La lotta eterna tra bene e male inconciliabili',
      'La complementarità dinamica delle forze opposte che generano armonia',
      'La divisione delle quattro stagioni lunari',
      'I tre livelli del cielo imperiale',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Yin e Yang mostrano che gli opposti (luce/ombra, quiete/movimento) sono interdipendenti e si trasformano l’uno nell’altro.',
  },
  {
    id: 'q25',
    religion: 'Taoismo',
    domanda: 'Quale ricorrenza primaverile della tradizione cinese e taoista è dedicata alla cura delle tombe e alla memoria grata degli antenati?',
    opzioni: ['Qingming', 'Festa di Metà Autunno', 'Solstizio d’Inverno', 'Festa delle Lanterne'],
    rispostaCorretta: 0,
    spiegazione: 'Qingming ("Pura Luminosità") unisce il rispetto per gli antenati alla celebrazione del risveglio primaverile della natura.',
  },
  {
    id: 'q17',
    religion: 'Shintoismo',
    domanda: 'Che cosa segna architettonicamente il "Torii", il tradizionale portale rosso dei santuari shintoisti?',
    opzioni: [
      'Il confine tra il mondo profano e lo spazio sacro abitato dai Kami',
      'L’ingresso di un antico mercato imperiale',
      'La direzione geografica del sorgere della luna',
      'Il luogo riservato esclusivamente ai monaci zen',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Attraversare un Torii invita alla purificazione interiore prima di entrare nello spazio naturale e sacro dei Kami.',
  },
  {
    id: 'q18',
    religion: 'Shintoismo',
    domanda: 'Quale ricorrenza shintoista del 15 novembre celebra la crescita e la salute dei bambini di 3, 5 e 7 anni?',
    opzioni: ['Oshogatsu', 'Shichi-Go-San', 'Shunbun no Hi', 'Setsubun'],
    rispostaCorretta: 1,
    spiegazione: 'Shichi-Go-San significa letteralmente "Sette-Cinque-Tre" ed è dedicata alla gratitudine e alla benedizione per la crescita dei figli.',
  },
  {
    id: 'q26',
    religion: 'Shintoismo',
    domanda: 'Che cosa indica il termine "Harae" prima di accedere alla preghiera in un santuario shintoista?',
    opzioni: [
      'La purificazione simbolica con acqua di mani e bocca per rinnovare l’animo',
      'La lettura pubblica degli annali imperiali',
      'Lo scambio di doni tra i villaggi',
      'La meditazione notturna sul monte Fuji',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Il rito di purificazione (Harae / Misogi) esprime il desiderio di accostarsi al sacro e agli altri con cuore limpido e sincero.',
  },
  {
    id: 'q19',
    religion: 'Dialogo Interreligioso',
    domanda: 'Che cosa accomuna la "Regola d’Oro" presente in Cristianesimo, Ebraismo, Islam, Induismo, Buddhismo e Confucianesimo?',
    opzioni: [
      'Il divieto di viaggiare durante i mesi invernali',
      'Il principio etico di trattare gli altri come vorremmo essere trattati',
      'L’uso dello stesso calendario lunare',
      'La costruzione di templi orientati a occidente',
    ],
    rispostaCorretta: 1,
    spiegazione: 'La reciprocità morale ("fai agli altri ciò che vorresti fosse fatto a te") costituisce un ponte etico condiviso da quasi tutte le tradizioni.',
  },
  {
    id: 'q20',
    religion: 'Dialogo Interreligioso',
    domanda: 'Che cosa significa il concetto ebraico di "Tikkun Olam", spesso citato nel dialogo interculturale sull’ecologia e la giustizia?',
    opzioni: [
      'Ritiro contemplativo nel deserto',
      'Riparazione e cura responsabile del mondo',
      'Lettura silenziosa delle scritture',
      'Pellegrinaggio annuale verso Gerusalemme',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Tikkun Olam esprime la responsabilità condivisa di ogni persona nel "riparare il mondo" attraverso giustizia, solidarietà e cura del creato.',
  },
  {
    id: 'q27',
    religion: 'Dialogo Interreligioso',
    domanda: 'Quali tre tradizioni condividono il riferimento storico-spirituale alla figura del patriarca Abramo (Ibrahim)?',
    opzioni: [
      'Induismo, Buddhismo e Sikhismo',
      'Ebraismo, Cristianesimo e Islam',
      'Taoismo, Shintoismo e Buddhismo',
      'Cristianesimo, Shintoismo e Induismo',
    ],
    rispostaCorretta: 1,
    spiegazione: 'Ebraismo, Cristianesimo e Islam sono definite religioni abramitiche per la comune radice monoteistica legata ad Abramo.',
  },
  {
    id: 'q28',
    religion: 'Dialogo Interreligioso',
    domanda: 'Quale simbolo universale accomuna festività lontane come Diwali, Hanukkah e il Natale?',
    opzioni: [
      'La luce che vince le tenebre come segno di speranza e conoscenza',
      'Il pellegrinaggio verso l’oceano',
      'L’uso esclusivo di strumenti a corda',
      'La celebrazione nel mese di agosto',
    ],
    rispostaCorretta: 0,
    spiegazione: 'Le lampade diyas di Diwali, la Hanukkiah di Hanukkah e le luci natalizie esprimono un linguaggio simbolico universale di speranza.',
  },
];

export type QuizTopicFilter = Religion | 'Tutte' | 'Dialogo Interreligioso';

export function getTopicQuestionCount(filter: QuizTopicFilter): number {
  if (filter === 'Tutte') return Math.min(5, QUIZ_BANK.length);
  return QUIZ_BANK.filter((q) => q.religion === filter).length;
}

export function getQuizSession(
  filter: QuizTopicFilter,
  limit = 5
): CuratedQuizItem[] {
  const pool =
    filter === 'Tutte'
      ? QUIZ_BANK
      : QUIZ_BANK.filter((q) => q.religion === filter);

  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(limit, copy.length));
}
