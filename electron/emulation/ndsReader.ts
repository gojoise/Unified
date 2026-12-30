import { isBlank, readUtf16, uniqueTitles, withRomFile } from './romFile.ts'
import type { RomIcon, RomInfo } from './romFile.ts'

// ---------------------------------------------------------------------------
// ROM Nintendo DS (.nds) : en-tête en clair, qui pointe vers une bannière
// portant l'icône et le titre dans chaque langue.
//
// Le code jeu de l'en-tête n'est volontairement pas remonté : un ROM hack garde
// celui du jeu d'origine et un homebrew n'en a pas, il n'identifie donc rien.
// ---------------------------------------------------------------------------

const HEADER_SIZE = 0x160
const LOGO_OFFSET = 0xc0
const LOGO_CRC_OFFSET = 0x15c
const HEADER_CRC_OFFSET = 0x15e
/** CRC du logo Nintendo, le même dans toutes les cartouches. */
const NINTENDO_LOGO_CRC = 0xcf56

const BANNER_OFFSET_FIELD = 0x68
/** Jusqu'au titre espagnol inclus, présent dans toutes les versions de bannière. */
const BANNER_SIZE = 0x840
const BITMAP_OFFSET = 0x20
const PALETTE_OFFSET = 0x220
const TITLES_OFFSET = 0x240
const TITLE_SIZE = 0x100
const ENGLISH = 1
const FRENCH = 2

const ICON_SIZE = 32
const TILE_SIZE = 8

/** Retourne null si le fichier n'est pas une ROM DS, malgré son extension. */
export function readNdsRom(filePath: string): Promise<RomInfo | null> {
  return withRomFile(filePath, async (range) => {
    const header = await range(0, HEADER_SIZE)
    if (!header || !isNdsHeader(header)) return null

    // Offset nul : homebrew sans bannière.
    const bannerOffset = header.readUInt32LE(BANNER_OFFSET_FIELD)
    const banner = bannerOffset > 0 ? await range(bannerOffset, BANNER_SIZE) : null
    if (!banner) return { titles: [], icon: null }

    const icon = decodeIcon(banner)
    return {
      titles: uniqueTitles([readTitle(banner, FRENCH), readTitle(banner, ENGLISH)]),
      icon: isBlank(icon) ? null : icon,
    }
  })
}

/**
 * Le logo suffit en principe. Le CRC de l'en-tête rattrape les homebrews qui ont
 * remplacé le logo ; l'inverse arrive aussi, un ROM hack oubliant de le recalculer.
 */
function isNdsHeader(header: Buffer): boolean {
  return (
    crc16(header.subarray(LOGO_OFFSET, LOGO_CRC_OFFSET)) === NINTENDO_LOGO_CRC ||
    crc16(header.subarray(0, HEADER_CRC_OFFSET)) === header.readUInt16LE(HEADER_CRC_OFFSET)
  )
}

/** CRC-16/MODBUS, celui du BIOS de la console. */
function crc16(data: Buffer): number {
  let crc = 0xffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1
  }
  return crc
}

/** Titre sur une à trois lignes, dont la dernière est l'éditeur dès qu'il y en a plusieurs. */
function readTitle(banner: Buffer, language: number): string {
  const lines = readUtf16(banner, TITLES_OFFSET + language * TITLE_SIZE, TITLE_SIZE)
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean)
  return (lines.length > 1 ? lines.slice(0, -1) : lines).join(' ').replace(/\s+/g, ' ')
}

/** Icône 32×32 en 16 couleurs, rangée par tuiles de 8×8. La couleur 0 est transparente. */
function decodeIcon(banner: Buffer): RomIcon {
  const rgba = Buffer.alloc(ICON_SIZE * ICON_SIZE * 4)
  const tilesPerRow = ICON_SIZE / TILE_SIZE

  for (let pixel = 0; pixel < ICON_SIZE * ICON_SIZE; pixel++) {
    const byte = banner[BITMAP_OFFSET + (pixel >> 1)]
    const color = pixel & 1 ? byte >> 4 : byte & 0xf
    if (color === 0) continue

    const tile = Math.floor(pixel / (TILE_SIZE * TILE_SIZE))
    const x = (tile % tilesPerRow) * TILE_SIZE + (pixel % TILE_SIZE)
    const y =
      Math.floor(tile / tilesPerRow) * TILE_SIZE + (Math.floor(pixel / TILE_SIZE) % TILE_SIZE)

    const bgr555 = banner.readUInt16LE(PALETTE_OFFSET + color * 2)
    const target = (y * ICON_SIZE + x) * 4
    rgba[target] = expand5(bgr555 & 0x1f)
    rgba[target + 1] = expand5((bgr555 >> 5) & 0x1f)
    rgba[target + 2] = expand5((bgr555 >> 10) & 0x1f)
    rgba[target + 3] = 0xff
  }
  return { width: ICON_SIZE, height: ICON_SIZE, rgba }
}

/** Étend un canal de 5 bits sur 8, sans assombrir le blanc. */
function expand5(value: number): number {
  return (value << 3) | (value >> 2)
}
