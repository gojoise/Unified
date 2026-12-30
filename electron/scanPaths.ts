import path from 'node:path'

// ---------------------------------------------------------------------------
// Règles de parcours communes au scan des jeux PC et à celui des ROMs.
// N'importe pas electron : utilisé par electron/emulation/.
// ---------------------------------------------------------------------------

/** Dossiers jamais explorés : ils ne contiennent ni l'exécutable d'un jeu ni de ROM. */
export const SKIP_DIRS = new Set([
  '_commonredist', 'commonredist', 'redist', 'redists', 'redistributable',
  'redistributables', 'directx', 'dotnet', 'dotnetfx', 'vcredist', 'support',
  'tools', 'toolkit', 'editor', 'sdk', 'docs', 'doc', 'manual', 'save', 'saves',
  'savegames', 'screenshots', 'mods', 'logs', 'cache', 'temp', 'installers',
  'node_modules', '$recycle.bin', 'system volume information', 'windowsapps',
])

/** Clé de comparaison de chemins, insensible à la casse et au séparateur final. */
export function normalizeKey(target: string): string {
  return path.resolve(target).toLowerCase().replace(/[\\/]+$/, '')
}

/** Vrai si `target` se trouve dans `dir` (ou est `dir` lui-même). */
export function isInside(target: string, dir: string): boolean {
  const relative = path.relative(normalizeKey(dir), normalizeKey(target))
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}
