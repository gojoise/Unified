import type { Dirent } from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { SKIP_DIRS } from '../scanPaths.ts'
import { consoleOfFile } from './platforms.ts'
import type { ConsolePlatform } from './platforms.ts'

// ---------------------------------------------------------------------------
// Recensement des ROMs d'un emplacement de recherche. Séparé du scan des jeux
// PC, qui raisonne en dossiers (un dossier, un jeu) : ici chaque fichier est un
// jeu, et un même dossier en contient des dizaines.
// ---------------------------------------------------------------------------

/** Au-delà, on est dans les entrailles d'un logiciel, pas dans une collection. */
const MAX_ROM_DEPTH = 5

export interface RomFile {
  path: string
  platform: ConsolePlatform
}

/** Fichiers portant une extension de ROM ; leur contenu n'est pas encore vérifié. */
export async function collectRoms(
  root: string,
  isAborted: () => boolean = () => false,
): Promise<RomFile[]> {
  const roms: RomFile[] = []
  // Parcours par niveau, dossiers d'un même niveau lus en parallèle : un
  // emplacement comme Program Files en compte des milliers.
  let level = [root]

  for (let depth = 0; depth <= MAX_ROM_DEPTH && level.length > 0; depth++) {
    const next: string[] = []
    for (let start = 0; start < level.length; start += PARALLEL_READS) {
      if (isAborted()) return roms
      const batch = level.slice(start, start + PARALLEL_READS)
      const listings = await Promise.all(batch.map(listEntries))

      listings.forEach((entries, index) => {
        for (const entry of entries) {
          const fullPath = path.join(batch[index], entry.name)
          if (entry.isDirectory()) {
            if (!isSkipped(entry.name)) next.push(fullPath)
          } else if (entry.isFile()) {
            const platform = consoleOfFile(entry.name)
            if (platform) roms.push({ path: fullPath, platform })
          }
        }
      })
    }
    level = next
  }
  return roms
}

const PARALLEL_READS = 32

/** Une bibliothèque Steam ne contient que des jeux PC, et ses dossiers sont très fournis. */
function isSkipped(dirName: string): boolean {
  const name = dirName.toLowerCase()
  return name === 'steamapps' || name.startsWith('.') || SKIP_DIRS.has(name)
}

async function listEntries(dir: string): Promise<Dirent[]> {
  try {
    return await fsp.readdir(dir, { withFileTypes: true })
  } catch {
    return [] // Dossier protégé ou disparu.
  }
}
