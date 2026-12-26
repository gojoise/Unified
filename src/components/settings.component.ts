import { ref, toRaw, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import {
  useSettingsStore,
  saveSettingValue,
  forgetPaths,
  clearUserData,
} from '../services/settings.service';
import { useScan } from '../services/scan.service';
import { FEATURES } from '../features';
import { useNotification } from '../services/notification.service';
import { openLicenses } from '../services/shell.service';
import {
  type AppSettings,
  type GameStartBehavior,
  SETTINGS_LABELS,
} from '../types/settings.types';

export default {
  setup() {
    const { notifySuccess, notifyError } = useNotification();
    const tab = ref('option-1');
    const settings = useSettingsStore();
    const { runScan } = useScan();

    // toRaw : l'IPC ne sait pas cloner le proxy réactif d'un tableau.
    const watchKey = (key: keyof AppSettings) =>
      watch(
        () => settings[key],
        async (v) => {
          await saveSettingValue(key, toRaw(v));
          notifySuccess(`Paramètre "${SETTINGS_LABELS[key]}" enregistré`);
        }
      );

    watchKey('enableNotifications');
    watchKey('enableAutoUpdate');
    watchKey('launchAtWindowsBoot');
    watchKey('enableDarkTheme');
    watchKey('confirmBeforeDelete');
    watchKey('autoScan');
    watchKey('minimizeToTray');
    watchKey('gameStartBehavior');
    // Le composant search-locations remplace le tableau à chaque modification.
    watchKey('searchLocations');

    // Les dossiers ajoutés ne sont pas scannés un par un pendant l'édition :
    // un seul scan, ciblé sur les nouveaux, part à la sortie de l'écran et
    // s'affiche par-dessus la bibliothèque.
    const initialLocations = new Set(
      settings.searchLocations.map((location) => location.toLowerCase())
    );
    onBeforeRouteLeave(() => {
      const added = settings.searchLocations.filter(
        (location) => !initialLocations.has(location.toLowerCase())
      );
      if (added.length > 0) void runScan([...added]);
    });

    /** Vide une mémoire de recherche : les jeux concernés redeviennent proposables. */
    const onForget = async (key: 'ignoredPaths' | 'dismissedPaths') => {
      await forgetPaths(key);
      notifySuccess('Les jeux concernés seront de nouveau proposés');
    };

    const clearDialog = ref(false);
    const clearing = ref(false);

    /** En cas de succès la page est rechargée par le main : seul l'échec revient ici. */
    const onClearUserData = async () => {
      clearing.value = true;
      try {
        await clearUserData();
      } catch {
        clearing.value = false;
        clearDialog.value = false;
        notifyError("Impossible d'effacer les données utilisateur");
      }
    };

    const gameStartBehaviorOptions: {
      title: string;
      value: GameStartBehavior;
    }[] = [
      { title: 'Ne rien faire', value: 'nothing' },
      { title: "Réduire l'application", value: 'minimize' },
      { title: 'Fermer dans le tray', value: 'close-to-tray' },
      { title: "Fermer l'application", value: 'close' },
    ];

    return {
      features: FEATURES,
      appVersion: __APP_VERSION__,
      appCommit: __APP_COMMIT__,
      openLicenses,
      tab,
      settings,
      gameStartBehaviorOptions,
      onForget,
      clearDialog,
      clearing,
      onClearUserData,
    };
  },
};
