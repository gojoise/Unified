<template>
  <div class="welcome">
    <v-card class="welcome-card" flat>
      <v-card-item>
        <v-icon size="48" color="primary" class="mb-3"
          >mdi-gamepad-variant-outline</v-icon
        >
        <v-card-title class="text-h4 px-0">Bienvenue dans Unified</v-card-title>
        <v-card-subtitle class="text-body-1 px-0">
          Tous vos jeux, quel que soit le magasin, réunis dans une seule
          bibliothèque.
        </v-card-subtitle>
      </v-card-item>

      <v-card-text>
        <div class="text-h6 mb-2">Où sont installés vos jeux ?</div>
        <p class="text-body-2 text-medium-emphasis mb-2">
          Unified parcourt les dossiers ci-dessous pour y trouver vos jeux.
          Chaque jeu reconnu vous est proposé, et c'est vous qui choisissez ceux
          qui rejoignent la bibliothèque.
        </p>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Nous avons présélectionné les dossiers où les jeux s'installent
          d'habitude : Program Files, dossiers « Games », bibliothèques Steam et
          dossiers de ROMs. Retirez ceux qui ne vous concernent pas, ajoutez les
          vôtres ; la liste reste modifiable dans les paramètres.
        </p>

        <div v-if="suggesting" class="py-6">
          <div class="text-body-2 text-medium-emphasis mb-2">
            Recherche des dossiers de jeux…
          </div>
          <v-progress-linear indeterminate color="primary" rounded />
        </div>
        <search-locations v-else v-model="locations" />
      </v-card-text>

      <v-card-actions class="px-4 pb-4">
        <v-spacer></v-spacer>
        <v-btn variant="text" :disabled="saving" @click="onLater">
          Peut-être plus tard
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="suggesting"
          :loading="saving"
          @click="onValidate"
        >
          Valider
        </v-btn>
      </v-card-actions>
    </v-card>
  </div>
</template>

<script lang="ts">
  import Welcome from './welcome.component.ts';
  import SearchLocations from './search-locations.vue';

  export default {
    components: { SearchLocations },
    setup: Welcome.setup,
  };
</script>

<style scoped>
  @import '../assets/welcome.css';
</style>
