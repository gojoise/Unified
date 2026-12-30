import fsp from 'node:fs/promises'

// ---------------------------------------------------------------------------
// Ce que les lecteurs de ROM ont en commun. Une ROM pèse jusqu'à plusieurs Go,
// mais son titre et son icône tiennent dans quelques Ko : on ne lit que les
// plages utiles, jamais le fichier entier.
// ---------------------------------------------------------------------------

/** Image décodée, en RGBA 8 bits par canal. */
export interface RomIcon {
  width: number
  height: number
  rgba: Buffer
}

/** Ce qu'une ROM dit d'elle-même. */
export interface RomInfo {
  /**
   * Titres embarqués, du plus au moins souhaitable (français, puis anglais).
   * Vide si la ROM n'en porte pas ou si elle est chiffrée.
   */
  titles: string[]
  icon: RomIcon | null
}

/** Lit une plage du fichier ; null si elle dépasse sa fin. */
export type ReadRange = (offset: number, length: number) => Promise<Buffer | null>

/** Ouvre la ROM le temps de `read`, et la referme quoi qu'il arrive. */
export async function withRomFile<T>(
  filePath: string,
  read: (range: ReadRange) => Promise<T>,
): Promise<T> {
  const handle = await fsp.open(filePath, 'r')
  try {
    return await read(async (offset, length) => {
      const buffer = Buffer.alloc(length)
      const { bytesRead } = await handle.read(buffer, 0, length, offset)
      return bytesRead === length ? buffer : null
    })
  } finally {
    await handle.close()
  }
}

/** Chaîne UTF-16LE de taille fixe, terminée par un zéro. */
export function readUtf16(buffer: Buffer, offset: number, length: number): string {
  return buffer.toString('utf16le', offset, offset + length).split('\0')[0].trim()
}

/** Retire les titres vides et les doublons, en gardant l'ordre. */
export function uniqueTitles(titles: string[]): string[] {
  return [...new Set(titles.filter(Boolean))]
}

/** Icône entièrement transparente : la bannière était vide, il n'y a rien à montrer. */
export function isBlank(icon: RomIcon): boolean {
  for (let alpha = 3; alpha < icon.rgba.length; alpha += 4) {
    if (icon.rgba[alpha] !== 0) return false
  }
  return true
}
