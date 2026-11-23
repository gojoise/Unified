// ---------------------------------------------------------------------------
// Rattachements manuels, consultés avant la recherche par titre. Un lanceur
// ou un mod n'a pas de fiche IGDB mais lance un jeu qui en a une : il en
// emprunte la cover, et son titre est choisi entrée par entrée (voir title).
//
// Lus par l'app, pas par la sync : en ajouter un ne demande pas de régénérer la base.
// ---------------------------------------------------------------------------

export interface NameOverride {
  /** Titres détectés concernés, comparés par toMatchKey. */
  names: string[]
  igdbId: number
  /**
   * Titre affiché : 'detected' garde le titre détecté, une autre chaîne
   * l'impose. Absent, c'est le nom IGDB.
   */
  title?: 'detected' | (string & {})
}

export const NAME_OVERRIDES: NameOverride[] = [
  // Lanceur officiel : c'est Minecraft pour l'utilisateur, pas « Minecraft:
  // Java Edition », nom de la fiche IGDB dont il prend la cover.
  {
    names: ['Minecraft Launcher'],
    igdbId: 121,
    title: 'Minecraft',
  },
  // Lanceurs tiers : ils ne lancent que l'édition Java, mais gardent leur nom
  // pour rester distincts du lanceur officiel.
  {
    names: ['Prism Launcher', 'MultiMC', 'PolyMC', 'ATLauncher', 'GDLauncher', 'TLauncher'],
    igdbId: 121,
    title: 'detected',
  },
  // Mods installés à part : la sync exclut les mods d'IGDB, ils prennent la
  // cover du jeu de base et gardent leur nom pour ne pas se confondre avec lui.
  {
    names: ['Among Us EHR'],
    igdbId: 111469,
    title: 'detected',
  },
]
