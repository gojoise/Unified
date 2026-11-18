// ---------------------------------------------------------------------------
// Rattachements manuels, consultés avant la recherche par titre. Un lanceur
// tiers n'a pas de fiche IGDB mais lance un jeu qui en a une : il en emprunte
// la cover tout en gardant son propre nom (keepTitle).
//
// Lus par l'app, pas par la sync : en ajouter un ne demande pas de régénérer la base.
// ---------------------------------------------------------------------------

export interface NameOverride {
  /** Titres détectés concernés, comparés par toMatchKey. */
  names: string[]
  igdbId: number
  /** Garde le titre détecté au lieu du nom IGDB. */
  keepTitle: boolean
}

export const NAME_OVERRIDES: NameOverride[] = [
  // Minecraft: Java Edition — les lanceurs tiers ne lancent que l'édition Java.
  {
    names: ['Prism Launcher', 'MultiMC', 'PolyMC', 'ATLauncher', 'GDLauncher', 'TLauncher'],
    igdbId: 121,
    keepTitle: true,
  },
]
