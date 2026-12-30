import { recognizeRom } from '../gameDb/gameDatabase.ts'
import type { GameMatch } from '../gameDb/gameDatabase.ts'
import { encodePng } from './png.ts'
import type { ConsolePlatform } from './platforms.ts'
import { parseRomName } from './romName.ts'

export interface DetectedRom {
  /** Titre à afficher : celui d'IGDB, sinon celui de la ROM, sinon son nom de fichier. */
  title: string
  match: GameMatch | null
  /** Icône embarquée, en data URL PNG ; vide si la ROM n'en a pas. */
  icon: string
}

/**
 * Identifie une ROM : titres embarqués d'abord, nom de fichier en dernier
 * recours, le tout cherché parmi les jeux de sa console. Retourne null si le
 * fichier n'est pas une ROM de cette console.
 *
 * Une ROM absente d'IGDB (homebrew, ROM hack) est retournée sans `match` : le
 * scan l'écarte, l'ajout manuel l'accepte.
 */
export async function detectRom(
  filePath: string,
  platform: ConsolePlatform,
): Promise<DetectedRom | null> {
  const rom = await platform.readRom(filePath)
  if (!rom) return null

  const titles = [...rom.titles, parseRomName(filePath)]
  const match = recognizeRom(titles, platform.igdbPlatformIds)
  return {
    title: match?.title ?? titles[0],
    match,
    icon: rom.icon ? `data:image/png;base64,${encodePng(rom.icon).toString('base64')}` : '',
  }
}
