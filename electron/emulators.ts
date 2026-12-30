import fs from 'node:fs'
import { dialog } from 'electron'
import { readEmulatorName } from './emulation/emulatorName'
import { DEFAULT_ROM_ARGS } from './emulation/launch'
import { CONSOLE_PLATFORMS, findConsole } from './emulation/platforms'
import type { ConsoleCode } from './emulation/platforms'
import { getSettingValue, saveSettingValue } from './settings'

// ---------------------------------------------------------------------------
// Émulateur de chaque console, choisi par l'utilisateur dans l'onglet
// Émulateurs. Rangé dans les paramètres et non sur chaque jeu : en changer met
// à jour toutes les ROMs de la console d'un coup.
// ---------------------------------------------------------------------------

export interface EmulatorConfig {
  path: string
  /** Nom affiché, déterminé une fois pour toutes au moment du choix. */
  name: string
  /** Gabarit d'arguments, où {rom} est remplacé par le chemin de la ROM. */
  args: string
}

/** Une ligne de l'onglet Émulateurs : la console, et son émulateur s'il est configuré. */
export interface EmulatorSlot {
  platform: ConsoleCode
  label: string
  icon: string
  color: string
  /** missing : l'exécutable a disparu du disque depuis sa configuration. */
  emulator: { path: string; name: string; missing: boolean } | null
}

type EmulatorSettings = Partial<Record<ConsoleCode, EmulatorConfig>>

function loadEmulators(): EmulatorSettings {
  return (getSettingValue('emulators') as EmulatorSettings | null) ?? {}
}

export function getEmulator(platform: ConsoleCode): EmulatorConfig | undefined {
  return loadEmulators()[platform]
}

export function listEmulators(): EmulatorSlot[] {
  const emulators = loadEmulators()
  return CONSOLE_PLATFORMS.map(({ code, label, icon, color }) => {
    const config = emulators[code]
    return {
      platform: code,
      label,
      icon,
      color,
      emulator: config
        ? { path: config.path, name: config.name, missing: !fs.existsSync(config.path) }
        : null,
    }
  })
}

/** Fait choisir l'exécutable de l'émulateur. Retourne faux si le dialogue est fermé sans choix. */
export async function chooseEmulator(platform: string): Promise<boolean> {
  const target = findConsole(platform)
  if (!target) throw new Error(`Console inconnue : ${platform}`)

  const result = await dialog.showOpenDialog({
    title: `Sélectionner l'émulateur ${target.label}`,
    defaultPath: getEmulator(target.code)?.path,
    filters: [{ name: 'Fichiers exécutables', extensions: ['exe'] }],
    properties: ['openFile'],
  })
  if (result.canceled || result.filePaths.length === 0) return false

  const exePath = result.filePaths[0]
  const name = await readEmulatorName(exePath)
  // Relu après l'attente : les paramètres ont pu changer entre-temps.
  saveSettingValue('emulators', {
    ...loadEmulators(),
    [target.code]: { path: exePath, name, args: DEFAULT_ROM_ARGS },
  })
  return true
}

export function removeEmulator(platform: string): void {
  const emulators = loadEmulators()
  delete emulators[platform as ConsoleCode]
  saveSettingValue('emulators', emulators)
}
