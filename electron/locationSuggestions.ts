import { execFile } from 'node:child_process'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

// ---------------------------------------------------------------------------
// Emplacements de recherche proposés par le wizard du premier lancement.
//
// Trois sources, toutes limitées à ce qui existe sur la machine :
//   - Program Files et Program Files (x86) à la racine de chaque volume ;
//   - les dossiers racine dont le nom contient « games » (Games, XboxGames,
//     GOG Games…), et ceux d'une collection de ROMs (ROMs, Emulation…) ;
//   - les bibliothèques Steam déclarées dans libraryfolders.vdf, qui portent
//     rarement « games » dans leur nom (D:\SteamLibrary).
// Program Files est large, mais le scan ne retient que les jeux reconnus par la
// base IGDB : les logiciels ordinaires n'y sont jamais proposés.
// ---------------------------------------------------------------------------

const PROGRAM_FILES_DIRS = ['Program Files', 'Program Files (x86)']

/** Dossier racine consacré à l'émulation, comparé en minuscules et sans accents. */
const EMULATION_DIR = /^(?:roms?|emulation|emulat(?:eu|o)rs?)$/

/** Retourne les dossiers suggérés, sans doublon ni dossier inclus dans un autre. */
export async function suggestSearchLocations(): Promise<string[]> {
  const [driveDirs, steamLibraries] = await Promise.all([
    collectDriveDirs(),
    collectSteamLibraries(),
  ])
  return dropNested([...driveDirs, ...steamLibraries])
}

/** Program Files, dossiers « *games* » et dossiers d'émulation à la racine de chaque volume. */
async function collectDriveDirs(): Promise<string[]> {
  const letters = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
  // En parallèle : un lecteur optique vide ou un lecteur réseau lent ne doit
  // pas retarder les autres.
  const perDrive = await Promise.all(letters.map((letter) => listDriveDirs(`${letter}:\\`)))
  return perDrive.flat()
}

async function listDriveDirs(root: string): Promise<string[]> {
  let entries
  try {
    entries = await fsp.readdir(root, { withFileTypes: true })
  } catch {
    return [] // Volume absent ou illisible.
  }

  const programFiles = PROGRAM_FILES_DIRS.map((name) => name.toLowerCase())
  return entries
    .filter((entry) => entry.isDirectory())
    .filter((entry) => {
      const name = entry.name.toLowerCase()
      return (
        programFiles.includes(name) ||
        name.includes('games') ||
        EMULATION_DIR.test(name.normalize('NFD').replace(/\p{Diacritic}/gu, ''))
      )
    })
    .map((entry) => path.join(root, entry.name))
}

/** Bibliothèques Steam déclarées dans le libraryfolders.vdf de l'installation Steam. */
async function collectSteamLibraries(): Promise<string[]> {
  const steamDir = await findSteamDir()
  if (!steamDir) return []

  let content: string
  try {
    content = await fsp.readFile(path.join(steamDir, 'steamapps', 'libraryfolders.vdf'), 'utf-8')
  } catch {
    return []
  }

  // Format KeyValues de Valve : "path"		"D:\\SteamLibrary", antislashs doublés.
  const libraries: string[] = []
  for (const match of content.matchAll(/"path"\s+"([^"]+)"/g)) {
    const library = path.resolve(match[1].replace(/\\\\/g, '\\'))
    if (await isDirectory(library)) libraries.push(library)
  }
  return libraries
}

/** Dossier d'installation de Steam : le registre d'abord, l'emplacement par défaut sinon. */
async function findSteamDir(): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('reg', [
      'query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath',
    ], { windowsHide: true })
    const match = stdout.match(/SteamPath\s+REG_SZ\s+(.+)/)
    if (match) {
      const steamDir = path.resolve(match[1].trim())
      if (await isDirectory(steamDir)) return steamDir
    }
  } catch {
    // Clé absente : Steam n'a jamais été installé pour cet utilisateur.
  }

  const fallback = 'C:\\Program Files (x86)\\Steam'
  return (await isDirectory(fallback)) ? fallback : null
}

/**
 * Retire les doublons et les dossiers déjà couverts par un autre : la
 * bibliothèque Steam principale vit dans Program Files (x86), que le scan
 * parcourt déjà.
 */
function dropNested(dirs: string[]): string[] {
  const unique: string[] = []
  for (const dir of dirs) {
    if (!unique.some((other) => sameDir(other, dir))) unique.push(dir)
  }
  return unique.filter((dir) => !unique.some((other) => other !== dir && isInside(dir, other)))
}

function sameDir(a: string, b: string): boolean {
  return path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
}

function isInside(child: string, parent: string): boolean {
  const relative = path.relative(parent.toLowerCase(), child.toLowerCase())
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

async function isDirectory(dir: string): Promise<boolean> {
  try {
    return (await fsp.stat(dir)).isDirectory()
  } catch {
    return false
  }
}
