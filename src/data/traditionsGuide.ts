import { Religion } from './holidays';

export interface TraditionProfile {
  religion: Religion;
  origin: string;
  sacredTexts: string;
  worshipPlace: string;
  corePrinciples: string[];
  dialogueBridge: string;
}

export const TRADITION_PROFILES: TraditionProfile[] = [
  {
    religion: 'Cristianesimo',
    origin: 'I secolo d.C. · Palestina / bacino del Mediterraneo',
    sacredTexts: 'Bibbia (Antico Testamento e Nuovo Testamento / Vangeli)',
    worshipPlace: 'Chiesa (cattedrale, parrocchia, cappella)',
    corePrinciples: [
      'Centralità di Gesù di Nazareth e del messaggio evangelico delle Beatitudini.',
      'Amore verso Dio e verso il prossimo senza esclusioni, con attenzione agli ultimi.',
      'Vita comunitaria scandita dai sacramenti e dall’anno liturgico (Avvento, Natale, Quaresima, Pasqua).',
    ],
    dialogueBridge:
      'Condivide con Ebraismo e Islam le radici abramitiche, la centralità della misericordia e la cura per la dignità della persona.',
  },
  {
    religion: 'Ebraismo',
    origin: 'II millennio a.C. · Vicino Oriente antico (tradizione abramitica e mosaica)',
    sacredTexts: 'Tanakh (Torah, Profeti, Scritti) e tradizione orale del Talmud',
    worshipPlace: 'Sinagoga (casa di assemblea, preghiera e studio)',
    corePrinciples: [
      'Monoteismo etico fondato sull’Alleanza (Berit) e sullo studio della Torah.',
      'Centralità della memoria storica liberatrice (Pesach) e del riposo sacro dello Shabbat.',
      'Tikkun Olam: responsabilità morale di "riparare il mondo" attraverso giustizia e solidarietà.',
    ],
    dialogueBridge:
      'Offre al dialogo interreligioso il concetto di custodia del creato, lo studio critico dei testi e l’etica della responsabilità.',
  },
  {
    religion: 'Islam',
    origin: 'VII secolo d.C. · Penisola Arabica (La Mecca e Medina)',
    sacredTexts: 'Corano (rivelazione al Profeta Muhammad) e Sunnah / Hadith',
    worshipPlace: 'Moschea (Masjid, luogo di prosternazione e comunità)',
    corePrinciples: [
      'Unicità di Dio (Tawhid) e vita orientata dai Cinque Pilastri (testimonianza, preghiera, elemosina, digiuno, pellegrinaggio).',
      'Zakat e Sadaqah: dovere sociale della condivisione dei beni con chi è nel bisogno.',
      'Consapevolezza spirituale nel Ramadan e attenzione alla pace interiore ed esteriore (Salam).',
    ],
    dialogueBridge:
      'Riconosce i profeti biblici (Abramo, Mosè, Gesù) e valorizza l’ospitalità, la carità sociale e il digiuno come disciplina interiore.',
  },
  {
    religion: 'Induismo',
    origin: 'II–I millennio a.C. · Subcontinente indiano (Sanatana Dharma)',
    sacredTexts: 'Veda, Upanishad, Bhagavad Gita, poemi Ramayana e Mahabharata',
    worshipPlace: 'Tempio (Mandir) e altare domestico',
    corePrinciples: [
      'Dharma: ordine cosmico, dovere etico e armonia nelle diverse fasi della vita.',
      'Ahimsa (non-violenza attiva), ricerca della verità (Satya) e pluralità delle vie verso il divino.',
      'Simbolismo della luce (Diwali) e della gioia comunitaria che supera le divisioni (Holi).',
    ],
    dialogueBridge:
      'L’inno vedico "La verità è una, i saggi la chiamano con molti nomi" costituisce un riferimento classico per il pluralismo rispettoso.',
  },
  {
    religion: 'Buddhismo',
    origin: 'VI–V secolo a.C. · India settentrionale (Siddhartha Gautama)',
    sacredTexts: 'Canone Pali (Tipitaka), Sutra Mahayana (es. Sutra del Loto, del Cuore)',
    worshipPlace: 'Tempio, monastero (Vihara) e sala di meditazione',
    corePrinciples: [
      'Quattro Nobili Verità sull’origine della sofferenza e sul cammino verso la liberazione.',
      'Ottuplice Sentiero: etica retta, consapevolezza mentale e saggezza pratica.',
      'Karuna (compassione universale) e Metta (benevolenza amorevole verso ogni essere vivente).',
    ],
    dialogueBridge:
      'Dialoga intensamente con la psicologia moderna, l’ecologia e le etiche della non-violenza attraverso l’attenzione al momento presente.',
  },
  {
    religion: 'Sikhismo',
    origin: 'Fine XV secolo · Punjab (fondato da Guru Nanak)',
    sacredTexts: 'Guru Granth Sahib (custodito e onorato come guida spirituale vivente)',
    worshipPlace: 'Gurdwara (porta del Guru, aperta a chiunque senza distinzioni)',
    corePrinciples: [
      'Uguaglianza radicale di tutti gli esseri umani, oltre caste, generi e appartenenze.',
      'Tre pilastri pratici: ricordare il Creatore, lavorare onestamente e condividere con gli altri.',
      'Seva (servizio disinteressato) e Langar (mensa comunitaria gratuita aperta a tutti).',
    ],
    dialogueBridge:
      'Il Guru Granth Sahib include inni di mistici sia induisti sia musulmani, testimoniando una vocazione storica all’incontro.',
  },
  {
    religion: 'Taoismo',
    origin: 'VI–IV secolo a.C. · Cina antica (Laozi e Zhuangzi)',
    sacredTexts: 'Daodejing (Libro della Via e della Virtù) e Zhuangzi',
    worshipPlace: 'Tempio taoista (Guan) e contesti naturali armoniosi',
    corePrinciples: [
      'Il Dao (Tao): la Via profonda e indicibile che sostiene il ritmo spontaneo dell’universo.',
      'Wu Wei: agire naturale, senza forzature violente o arroganza verso gli equilibri della natura.',
      'Complementarità dinamica di Yin e Yang: gli opposti collaborano invece di distruggersi.',
    ],
    dialogueBridge:
      'Stimola il confronto contemporaneo su sostenibilità ambientale, sobrietà, equilibrio tra azione e riposo.',
  },
  {
    religion: 'Shintoismo',
    origin: 'Antichità pre-letteraria · Arcipelago giapponese',
    sacredTexts: 'Kojiki e Nihon Shoki (racconti mitologici e tradizioni orali)',
    worshipPlace: 'Santuario (Jinja), riconoscibile dal portale sacro Torii',
    corePrinciples: [
      'Presenza dei Kami: spiriti o energie sacre presenti in montagne, acque, alberi e fenomeni naturali.',
      'Purificazione (Harae) fisica e morale prima di entrare in relazione con il sacro e gli altri.',
      'Gratitudine per il ciclo delle stagioni, il legame con gli antenati e la crescita delle nuove generazioni.',
    ],
    dialogueBridge:
      'Offre una sensibilità profonda per il rispetto ecologico del paesaggio e per l’educazione alla gratitudine quotidiana.',
  },
];
