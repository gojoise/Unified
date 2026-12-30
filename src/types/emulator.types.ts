/** Une console prise en charge et son émulateur (miroir de electron/emulators.ts). */
export interface EmulatorSlot {
  /** Code de la console, défini par electron/emulation/platforms.ts. */
  platform: string;
  label: string;
  /** Visuel d'une ROM sans icône. */
  icon: string;
  color: string;
  /** missing : l'exécutable a disparu du disque depuis sa configuration. */
  emulator: { path: string; name: string; missing: boolean } | null;
}
