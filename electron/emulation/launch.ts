import { spawn } from 'node:child_process'
import path from 'node:path'

/** Seul gabarit pour l'instant ; RetroArch, par exemple, demandera aussi un cœur. */
export const DEFAULT_ROM_ARGS = '"{rom}"'

/**
 * Découpe un gabarit d'arguments, guillemets compris, et y place la ROM. Le
 * découpage précède le remplacement : le chemin n'est jamais réinterprété,
 * quels que soient ses espaces ou ses guillemets.
 */
export function buildRomArgs(template: string, romPath: string): string[] {
  const args = template.match(/(?:"[^"]*"|[^\s"])+/g) ?? []
  // Remplacement par fonction : un « $& » dans un nom de fichier resterait littéral.
  return args.map((arg) => arg.replace(/"/g, '').replace(/\{rom\}/g, () => romPath))
}

/**
 * Démarre l'émulateur sur la ROM, détaché : il survit à la fermeture d'Unified.
 * Lancé depuis son propre dossier, où beaucoup d'émulateurs rangent leur
 * configuration et leurs sauvegardes. Rejette s'il n'a pas pu démarrer.
 */
export function launchRom(emulatorPath: string, template: string, romPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(emulatorPath, buildRomArgs(template, romPath), {
      cwd: path.dirname(emulatorPath),
      detached: true,
      stdio: 'ignore',
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
