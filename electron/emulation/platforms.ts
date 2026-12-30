import path from 'node:path'
import { readN3dsRom } from './n3dsReader.ts'
import { readNdsRom } from './ndsReader.ts'
import type { RomInfo } from './romFile.ts'

// ---------------------------------------------------------------------------
// Registre des consoles émulées. En prendre une nouvelle en charge, c'est
// ajouter son lecteur de ROM et une entrée ici : le scan, l'onglet Émulateurs
// et le lancement s'appuient tous sur cette liste.
//
// N'importe pas electron, comme tout le dossier : la reconnaissance reste
// exécutable sous Node seul.
// ---------------------------------------------------------------------------

export type ConsoleCode = 'nds' | '3ds'
/** Plateforme d'un jeu de la bibliothèque : 'pc', ou une console émulée. */
export type GamePlatform = 'pc' | ConsoleCode

export interface ConsolePlatform {
  code: ConsoleCode
  label: string
  /** Extensions de ROM, en minuscules, point compris. */
  extensions: string[]
  /** Ids IGDB, variantes de la console comprises (DSi, New 3DS). */
  igdbPlatformIds: number[]
  /** Titres et icône embarqués, ou null si le fichier n'est pas une ROM de la console. */
  readRom: (filePath: string) => Promise<RomInfo | null>
  /** Icône Vuetify : nom mdi, ou tracé « svg:… » sur une grille de 24. */
  icon: string
  color: string
}

// Silhouettes dessinées pour Unified : Material Design Icons n'a ni DS ni 3DS, et
// les logos officiels sont des marques. Grille de 24, écrans et boutons évidés.

/** Deux écrans égaux, croix directionnelle. */
const NDS_ICON = 'svg:' +
  'M4 2h16a1 1 0 0 1 1 1v8h-18v-8a1 1 0 0 1 1-1zM7 4v5h10v-5z' +
  'M3 12h18v8a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2zM8 14v6h8v-6z' +
  'M5 15v1h-1v1h1v1h1v-1h1v-1h-1v-1z' +
  'M18 15v1h1v-1zM17 16v1h1v-1zM19 16v1h1v-1zM18 17v1h1v-1z'

/** Écran du haut panoramique, celui du bas plus petit, pavé circulaire. */
const N3DS_ICON = 'svg:' +
  'M2 2h20a1 1 0 0 1 1 1v8h-22v-8a1 1 0 0 1 1-1zM4 4v5h16v-5z' +
  'M1 12h22v8a2 2 0 0 1-2 2h-18a2 2 0 0 1-2-2zM8 14v5h8v-5z' +
  'M4.5 14a2 2 0 0 0 0 4a2 2 0 0 0 0-4z' +
  'M19 14v1h1v-1zM18 15v1h1v-1zM20 15v1h1v-1zM19 16v1h1v-1z' +
  'M10 20v1h4v-1z'

export const CONSOLE_PLATFORMS: ConsolePlatform[] = [
  {
    code: 'nds',
    label: 'Nintendo DS',
    extensions: ['.nds'],
    igdbPlatformIds: [20, 159],
    readRom: readNdsRom,
    icon: NDS_ICON,
    color: '#8fa3b8',
  },
  {
    code: '3ds',
    label: 'Nintendo 3DS',
    extensions: ['.3ds', '.cci'],
    igdbPlatformIds: [37, 137],
    readRom: readN3dsRom,
    icon: N3DS_ICON,
    color: '#e0525e',
  },
]

export function findConsole(code: string): ConsolePlatform | undefined {
  return CONSOLE_PLATFORMS.find((platform) => platform.code === code)
}

/** Console dont le fichier porte l'extension, sans préjuger de son contenu. */
export function consoleOfFile(filePath: string): ConsolePlatform | undefined {
  const extension = path.extname(filePath).toLowerCase()
  return CONSOLE_PLATFORMS.find((platform) => platform.extensions.includes(extension))
}
