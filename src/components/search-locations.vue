<template>
  <div>
    <v-list density="compact" bg-color="transparent">
      <v-list-item
        v-for="location in modelValue"
        :key="location"
        prepend-icon="mdi-folder-outline"
        :title="location"
        @mouseenter="hovered = location"
        @mouseleave="hovered = null"
      >
        <template #append>
          <v-btn
            v-show="hovered === location"
            color="error"
            variant="text"
            size="small"
            @click="onRemove(location)"
          >
            Supprimer
          </v-btn>
        </template>
      </v-list-item>
      <v-list-item v-if="modelValue.length === 0">
        <v-list-item-title class="text-medium-emphasis text-body-2">
          Aucun emplacement configuré
        </v-list-item-title>
      </v-list-item>
    </v-list>

    <v-btn
      class="mt-2"
      color="primary"
      variant="tonal"
      prepend-icon="mdi-folder-plus"
      @click="onAdd"
    >
      Ajouter un dossier
    </v-btn>
  </div>
</template>

<script lang="ts">
  import SearchLocations from './search-locations.component.ts';

  export default SearchLocations;
</script>
