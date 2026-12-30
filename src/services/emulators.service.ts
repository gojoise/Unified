import { ref } from 'vue';
import type { EmulatorSlot } from '../types/emulator.types';
import { useNotification } from './notification.service';

// Singleton au niveau du module : l'onglet Émulateurs, le dialogue de scan et la
// grille lisent la même liste. Configurer un émulateur fait donc disparaître les
// puces « Émulateur non configuré » sans relancer de recherche.
const consoles = ref<EmulatorSlot[]>([]);

/** Consoles prises en charge et leur émulateur, tel que configuré dans les paramètres. */
export function useEmulators() {
  const { notifySuccess, notifyError } = useNotification();

  const load = async () => {
    try {
      consoles.value = await window.ipcRenderer.listEmulators();
    } catch {
      notifyError('Impossible de charger les émulateurs');
    }
  };

  /** Fait choisir l'exécutable de l'émulateur, ou le remplace s'il y en a déjà un. */
  const choose = async (slot: EmulatorSlot) => {
    try {
      if (!(await window.ipcRenderer.chooseEmulator(slot.platform))) return;
      await load();
      notifySuccess(`Émulateur ${slot.label} enregistré`);
    } catch {
      notifyError("Impossible d'enregistrer l'émulateur");
    }
  };

  const remove = async (slot: EmulatorSlot) => {
    try {
      await window.ipcRenderer.removeEmulator(slot.platform);
      await load();
      notifySuccess(`Émulateur ${slot.label} retiré`);
    } catch {
      notifyError("Impossible de retirer l'émulateur");
    }
  };

  /** Console d'un jeu, ou undefined pour un jeu PC. */
  const consoleOf = (platform: string): EmulatorSlot | undefined =>
    consoles.value.find((slot) => slot.platform === platform);

  return { consoles, load, choose, remove, consoleOf };
}
