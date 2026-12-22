import lightWisdomImg from './images/reflection_light_wisdom_1795369040979.jpg';
import natureHarmonyImg from './images/reflection_nature_harmony_1795369041596.jpg';
import communityDialogueImg from './images/reflection_community_dialogue_1795369041707.jpg';
import innerPeaceImg from './images/reflection_inner_peace_1795369041671.jpg';

const REFLECTION_GALLERY = [
  {
    src: lightWisdomImg,
    alt: 'Luce del mattino tra gli archi di una biblioteca storica con un antico manoscritto aperto',
    keywords: ['luce', 'saggezza', 'verità', 'studio', 'curiosità', 'bellezza', 'vocazione', 'mistero', 'ispirazione'],
  },
  {
    src: natureHarmonyImg,
    alt: 'Uliveto antico e colline all’alba affacciate su acque calme',
    keywords: ['natura', 'creato', 'armonia', 'forma di vita', 'equilibrio', 'speranza', 'rinnovamento', 'pellegrinaggio', 'cammino'],
  },
  {
    src: communityDialogueImg,
    alt: 'Cortile illuminato da lanterne dove persone dialogano intorno a una tavola condivisa',
    keywords: ['comunità', 'dialogo', 'ospitalità', 'fratellanza', 'solidarietà', 'giustizia', 'condivisione', 'gioia', 'diritti', 'anziani', 'servizio', 'amore', 'perdono', 'riconciliazione'],
  },
  {
    src: innerPeaceImg,
    alt: 'Giardino contemplativo con sabbia rastrellata, pietre di fiume e luce diffusa',
    keywords: ['pace', 'silenzio', 'ascolto', 'pazienza', 'attesa', 'impermanenza', 'umiltà', 'sobrietà', 'presente', 'distacco', 'non-violenza', 'riposo', 'resilienza'],
  },
];

export function getThemeImage(theme: string): { src: string; alt: string } {
  const normalized = theme.toLowerCase();

  for (const item of REFLECTION_GALLERY) {
    if (item.keywords.some((kw) => normalized.includes(kw))) {
      return { src: item.src, alt: item.alt };
    }
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash << 5) - hash + normalized.charCodeAt(i);
    hash |= 0;
  }
  const picked = REFLECTION_GALLERY[Math.abs(hash) % REFLECTION_GALLERY.length];
  return { src: picked.src, alt: picked.alt };
}
