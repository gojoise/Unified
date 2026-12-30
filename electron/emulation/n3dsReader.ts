import { readUtf16, uniqueTitles, withRomFile } from './romFile.ts'
import type { ReadRange, RomIcon, RomInfo } from './romFile.ts'

// ---------------------------------------------------------------------------
// ROM Nintendo 3DS (.3ds, .cci). Le titre et l'icône sont au bout d'une chaîne
// de conteneurs : NCSD (la cartouche) → partition 0, NCCH (le jeu) → ExeFS →
// fichier « icon », au format SMDH.
// ---------------------------------------------------------------------------

/** Les offsets des conteneurs sont exprimés dans cette unité. */
const MEDIA_UNIT = 0x200

const CONTAINER_HEADER_SIZE = 0x200
const MAGIC_OFFSET = 0x100
const PARTITION_TABLE_OFFSET = 0x120
const EXEFS_OFFSET_FIELD = 0x1a0

const EXEFS_ENTRY_COUNT = 10
const EXEFS_ENTRY_SIZE = 16

const SMDH_SIZE = 0x36c0
const TITLES_OFFSET = 0x8
const TITLE_BLOCK_SIZE = 0x200
const SHORT_TITLE_SIZE = 0x80
const LONG_TITLE_SIZE = 0x100
const ENGLISH = 1
const FRENCH = 2

const ICON_OFFSET = 0x24c0
const ICON_SIZE = 48
const TILE_SIZE = 8

/**
 * Retourne null si le fichier n'est pas une cartouche 3DS : « .3ds » est aussi
 * l'extension des modèles de 3D Studio Max.
 */
export function readN3dsRom(filePath: string): Promise<RomInfo | null> {
  return withRomFile(filePath, async (range) => {
    const ncsd = await range(0, CONTAINER_HEADER_SIZE)
    if (!ncsd || readMagic(ncsd, MAGIC_OFFSET) !== 'NCSD') return null

    const smdh = await findSmdh(range, ncsd)
    if (!smdh) return { titles: [], icon: null }
    return {
      titles: uniqueTitles([
        ...readTitles(smdh, FRENCH),
        ...readTitles(smdh, ENGLISH),
      ]),
      icon: decodeIcon(smdh),
    }
  })
}

/**
 * Suit la chaîne jusqu'au SMDH. Une ROM chiffrée donne du bruit à la place de
 * l'ExeFS : c'est la signature SMDH qui tranche, car le drapeau « NoCrypto » du
 * NCCH reste parfois absent d'une ROM pourtant déchiffrée.
 */
async function findSmdh(range: ReadRange, ncsd: Buffer): Promise<Buffer | null> {
  const ncchOffset = ncsd.readUInt32LE(PARTITION_TABLE_OFFSET) * MEDIA_UNIT
  const ncch = await range(ncchOffset, CONTAINER_HEADER_SIZE)
  if (!ncch || readMagic(ncch, MAGIC_OFFSET) !== 'NCCH') return null

  const exefsOffset = ncchOffset + ncch.readUInt32LE(EXEFS_OFFSET_FIELD) * MEDIA_UNIT
  const exefs = await range(exefsOffset, CONTAINER_HEADER_SIZE)
  if (!exefs) return null

  for (let index = 0; index < EXEFS_ENTRY_COUNT; index++) {
    const entry = index * EXEFS_ENTRY_SIZE
    if (exefs.toString('latin1', entry, entry + 8).split('\0')[0] !== 'icon') continue

    const dataOffset = exefsOffset + CONTAINER_HEADER_SIZE + exefs.readUInt32LE(entry + 8)
    const smdh = await range(dataOffset, SMDH_SIZE)
    return smdh && readMagic(smdh, 0) === 'SMDH' ? smdh : null
  }
  return null
}

function readMagic(buffer: Buffer, offset: number): string {
  return buffer.toString('latin1', offset, offset + 4)
}

/** Titre court puis titre long d'une langue ; l'éditeur a son propre champ. */
function readTitles(smdh: Buffer, language: number): string[] {
  const block = TITLES_OFFSET + language * TITLE_BLOCK_SIZE
  return [
    readUtf16(smdh, block, SHORT_TITLE_SIZE),
    readUtf16(smdh, block + SHORT_TITLE_SIZE, LONG_TITLE_SIZE),
  ].map((title) => title.replace(/\s+/g, ' '))
}

/** Icône 48×48 en RGB565, par tuiles de 8×8 dont les pixels suivent l'ordre de Morton. */
function decodeIcon(smdh: Buffer): RomIcon {
  const rgba = Buffer.alloc(ICON_SIZE * ICON_SIZE * 4)
  const tilesPerRow = ICON_SIZE / TILE_SIZE

  for (let pixel = 0; pixel < ICON_SIZE * ICON_SIZE; pixel++) {
    const tile = Math.floor(pixel / (TILE_SIZE * TILE_SIZE))
    const index = pixel % (TILE_SIZE * TILE_SIZE)
    const x = (tile % tilesPerRow) * TILE_SIZE + evenBits(index)
    const y = Math.floor(tile / tilesPerRow) * TILE_SIZE + evenBits(index >> 1)

    const rgb565 = smdh.readUInt16LE(ICON_OFFSET + pixel * 2)
    const red = rgb565 >> 11
    const green = (rgb565 >> 5) & 0x3f
    const blue = rgb565 & 0x1f
    const target = (y * ICON_SIZE + x) * 4
    rgba[target] = (red << 3) | (red >> 2)
    rgba[target + 1] = (green << 2) | (green >> 4)
    rgba[target + 2] = (blue << 3) | (blue >> 2)
    rgba[target + 3] = 0xff
  }
  return { width: ICON_SIZE, height: ICON_SIZE, rgba }
}

/** Rassemble les bits 0, 2 et 4 : l'une des deux coordonnées d'un index de Morton. */
function evenBits(index: number): number {
  return (index & 1) | ((index >> 1) & 2) | ((index >> 2) & 4)
}
