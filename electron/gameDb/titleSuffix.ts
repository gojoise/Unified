// ---------------------------------------------------------------------------
// Suffixes d'installation — édition, région, langue. Ils qualifient la copie
// installée, pas le jeu : on les retire pour chercher dans la base, puis on les
// remet derrière le titre IGDB à l'affichage (« World of Tanks EU »).
//
// Liste fermée à dessein : ce qu'elle ne couvre pas est laissé à la recherche
// approchée, plutôt que de risquer de couper un vrai mot du titre.
// ---------------------------------------------------------------------------

const SUFFIXES = [
  // Éditions
  'complete',
  'goty(?: edition)?',
  'game of the year(?: edition)?',
  'collection',
  'gold',
  'deluxe',
  'definitive',
  'ultimate',
  'premium',
  'anniversary',
  // « Black Edition », « Fortune's Edition » : un seul mot devant, sans quoi la
  // regex, qui retient la correspondance la plus à gauche, avalerait le titre.
  "(?:[\\p{L}\\p{N}'’]+ )?edition",
  // Régions — « US » n'en fait pas partie : c'est aussi un mot anglais (« Among Us »).
  'eu',
  'uk',
  'asia',
  'jp',
  // Langues
  'français',
  'francais',
  'french',
  'english',
  'deutsch',
  'español',
  'multi',
  'multilanguage',
]

// Un suffixe est précédé d'un séparateur (espace, tiret, deux-points, parenthèse)
// et termine le titre, éventuellement suivi de sa parenthèse fermante.
const SUFFIX_PATTERN = new RegExp(
  `[\\s\\-–—:_(\\[]+(?:${SUFFIXES.join('|')})[\\s)\\]]*$`,
  'iu'
)

export interface SplitTitle {
  /** Titre sans ses suffixes, à chercher dans la base. */
  base: string
  /** Texte retiré, séparateur compris (« - Français »), à remettre à l'affichage. */
  suffix: string
}

/** Retire les suffixes en fin de titre, plusieurs au besoin (« Gold Edition EU »). */
export function splitTitleSuffix(title: string): SplitTitle {
  let base = title.trim()
  while (true) {
    const match = SUFFIX_PATTERN.exec(base)
    // Un titre réduit à son suffixe (« Gold ») reste entier : c'est alors le nom du jeu.
    if (!match || match.index === 0) break
    base = base.slice(0, match.index)
  }
  return { base, suffix: title.trim().slice(base.length) }
}
