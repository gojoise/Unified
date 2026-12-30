import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { normalizeTitle } from '../titles.ts'

const execFileAsync = promisify(execFile)

/**
 * Émulateurs connus, reconnus à leur nom de fichier : ni DeSmuME ni Citra ne
 * déclarent de nom de produit dans leur exécutable.
 */
const KNOWN_EMULATORS: { pattern: RegExp; name: string }[] = [
  { pattern: /^desmume/i, name: 'DeSmuME' },
  { pattern: /^melonds/i, name: 'melonDS' },
  { pattern: /^no\$gba/i, name: 'No$GBA' },
  { pattern: /^citra/i, name: 'Citra' },
  { pattern: /^lime3ds/i, name: 'Lime3DS' },
  { pattern: /^azahar/i, name: 'Azahar' },
  { pattern: /^mandarine/i, name: 'Mandarine' },
  { pattern: /^(?:alber|panda3ds)/i, name: 'Panda3DS' },
]

/** Nom affiché d'un émulateur : table, nom de produit de l'exécutable, nom de fichier. */
export async function readEmulatorName(exePath: string): Promise<string> {
  const baseName = path.basename(exePath, path.extname(exePath))
  const known = KNOWN_EMULATORS.find(({ pattern }) => pattern.test(baseName))
  return known?.name ?? ((await readProductName(exePath)) || normalizeTitle(baseName) || baseName)
}

async function readProductName(exePath: string): Promise<string> {
  try {
    // Le chemin passe par l'environnement : interpolé dans la commande, une
    // apostrophe suffirait à la casser.
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::OutputEncoding = [Text.Encoding]::UTF8; (Get-Item -LiteralPath $env:UNIFIED_EXE).VersionInfo.ProductName',
      ],
      { env: { ...process.env, UNIFIED_EXE: exePath }, windowsHide: true, timeout: 5000 },
    )
    return stdout.trim()
  } catch {
    return ''
  }
}
