<template>
  <div>
    <p class="text-body-2 text-medium-emphasis mb-2">
      Unified lance vos ROMs avec l'émulateur choisi ici pour chaque console. Le
      changer s'applique aussitôt à tous les jeux de cette console.
    </p>
    <p class="text-body-2 text-medium-emphasis mb-4">
      Les ROMs elles-mêmes sont trouvées dans les emplacements de recherche de
      l'onglet Général, comme vos autres jeux.
    </p>

    <v-list lines="two" bg-color="transparent">
      <v-list-item v-for="slot in consoles" :key="slot.platform">
        <template #prepend>
          <v-icon :color="slot.color">{{ slot.icon }}</v-icon>
        </template>

        <v-list-item-title>{{ slot.label }}</v-list-item-title>
        <v-list-item-subtitle v-if="!slot.emulator">
          Aucun émulateur configuré
        </v-list-item-subtitle>
        <v-list-item-subtitle v-else :title="slot.emulator.path">
          {{ slot.emulator.path }}
        </v-list-item-subtitle>

        <template #append>
          <v-btn
            v-if="!slot.emulator"
            color="primary"
            variant="tonal"
            prepend-icon="mdi-folder-search-outline"
            @click="onChoose(slot)"
          >
            Parcourir
          </v-btn>
          <template v-else>
            <v-chip
              v-if="slot.emulator.missing"
              color="warning"
              variant="tonal"
              prepend-icon="mdi-alert-outline"
            >
              Émulateur introuvable
            </v-chip>
            <span v-else class="font-weight-medium">{{
              slot.emulator.name
            }}</span>
            <v-btn
              class="ml-4"
              color="primary"
              variant="text"
              size="small"
              @click="onChoose(slot)"
            >
              Changer
            </v-btn>
            <v-btn
              color="error"
              variant="text"
              size="small"
              @click="onRemove(slot)"
            >
              Retirer
            </v-btn>
          </template>
        </template>
      </v-list-item>
    </v-list>
  </div>
</template>

<script lang="ts">
  import Emulators from './emulators.component.ts';

  export default {
    setup: Emulators.setup,
  };
</script>
