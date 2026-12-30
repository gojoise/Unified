import { onMounted } from 'vue';
import { useEmulators } from '../services/emulators.service';

/** Onglet Émulateurs : une ligne par console, avec l'exécutable qui lance ses ROMs. */
export default {
  setup() {
    const { consoles, load, choose, remove } = useEmulators();

    // Relu à chaque ouverture : un émulateur a pu être déplacé ou supprimé.
    onMounted(load);

    return { consoles, onChoose: choose, onRemove: remove };
  },
};
