import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  markSetupWizardSeen,
  saveSearchLocations,
  suggestSearchLocations,
} from '../services/settings.service';
import { useScan } from '../services/scan.service';
import { useNotification } from '../services/notification.service';

/**
 * Wizard du premier lancement. Rien n'y est obligatoire : la liste pré-remplie
 * n'est qu'un brouillon, enregistré par « Valider » seulement.
 */
export default {
  setup() {
    const router = useRouter();
    const { runScan } = useScan();
    const { notifyError } = useNotification();

    const locations = ref<string[]>([]);
    const suggesting = ref(true);
    const saving = ref(false);

    onMounted(async () => {
      try {
        locations.value = await suggestSearchLocations();
      } catch {
        // Pas de suggestion : l'utilisateur ajoute ses dossiers à la main.
      } finally {
        suggesting.value = false;
      }
    });

    /** « Peut-être plus tard » : n'enregistre que le fait d'avoir vu le wizard. */
    const onLater = async () => {
      try {
        await markSetupWizardSeen();
      } catch {
        // Le wizard reviendra au prochain lancement : rien de bloquant.
      }
      await router.replace('/');
    };

    /** « Valider » : enregistre les emplacements, puis la bibliothèque lance le scan. */
    const onValidate = async () => {
      saving.value = true;
      try {
        await saveSearchLocations(locations.value);
        await markSetupWizardSeen();
      } catch {
        saving.value = false;
        notifyError("Impossible d'enregistrer les emplacements de recherche");
        return;
      }

      await router.replace('/');
      if (locations.value.length > 0) void runScan();
    };

    return { locations, suggesting, saving, onLater, onValidate };
  },
};
