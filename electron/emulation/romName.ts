import path from 'node:path'
import { normalizeTitle } from '../titles.ts'

/** Numéro de sortie des collections : « 0201 - », « 3DS0451 - ». */
const RELEASE_NUMBER = /^(?:3DS)?\d{4}\s*-\s*/i
/** Région, langues, équipe, révision : « (E) », « (En,Fr,De) », « [EU] ». */
const TAGS = /\([^)]*\)|\[[^\]]*\]/g
/** Marques laissées par les outils de correctif et de déchiffrement. */
const TOOL_MARKS = /[\s_-]+(?:apfix|decrypted)(?=[\s_-]|$)/gi
/** Article rejeté après le nom : « Legend of Zelda, The - Ocarina of Time 3D ». */
const TRAILING_ARTICLE = /^(.+?), (The|An?|Les?|La)(?=\s+-\s|\s*$)/i

/**
 * Titre tiré du nom de fichier, selon les conventions No-Intro et des
 * collections numérotées. Repli quand la ROM n'embarque pas de titre.
 */
export function parseRomName(filePath: string): string {
  const name = path.basename(filePath, path.extname(filePath))
  const cleaned = name
    .replace(RELEASE_NUMBER, '')
    .replace(TAGS, ' ')
    .replace(TOOL_MARKS, '')
    .replace(TRAILING_ARTICLE, '$2 $1')
  // Un nom fait seulement de balises (« [EU].nds ») ne doit pas donner un titre vide.
  return normalizeTitle(cleaned) || name
}
