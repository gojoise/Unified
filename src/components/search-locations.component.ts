import { defineComponent, ref, type PropType } from 'vue';
import { addSearchLocation } from '../services/settings.service';
import { useNotification } from '../services/notification.service';

/**
 * Liste éditable des emplacements de recherche, partagée par les paramètres et
 * le wizard du premier lancement. Elle ne persiste rien elle-même (v-model) :
 * les paramètres enregistrent à chaque changement, le wizard seulement sur
 * « Valider ».
 */
export default defineComponent({
  name: 'SearchLocations',
  props: {
    modelValue: {
      type: Array as PropType<string[]>,
      required: true,
    },
  },
  emits: {
    'update:modelValue': (locations: string[]) => Array.isArray(locations),
  },
  setup(props, { emit }) {
    const { notifyInfo, notifyError } = useNotification();
    const hovered = ref<string | null>(null);

    const onAdd = async () => {
      let chosen: string | null;
      try {
        chosen = await addSearchLocation();
      } catch {
        notifyError("Impossible d'ajouter l'emplacement de recherche");
        return;
      }
      if (!chosen) return;

      // Windows ne distingue pas la casse : C:\Games et c:\games sont le même dossier.
      const key = chosen.toLowerCase();
      if (props.modelValue.some((location) => location.toLowerCase() === key)) {
        notifyInfo('Cet emplacement est déjà dans la liste');
        return;
      }
      emit('update:modelValue', [...props.modelValue, chosen]);
    };

    const onRemove = (location: string) => {
      emit(
        'update:modelValue',
        props.modelValue.filter((entry) => entry !== location)
      );
    };

    return { hovered, onAdd, onRemove };
  },
});
