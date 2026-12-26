# Journal des modifications

Les nouveautés de chaque version d'Unified. Chaque section sert aussi de texte à
la [release GitHub](https://github.com/gojoise/Unified/releases) correspondante.

La section « en cours » se complète au fil des développements ; elle prend sa
date à la sortie de la version.

---

## 0.2.0-alpha — en cours

### Ajouts

- Unified est distribué sous licence MIT ; l'installeur affiche le contrat de licence avant l'installation
- Licences des composants tiers (Vue, Vuetify, Material Design Icons…) regroupées dans `LICENSES.txt`, généré à chaque build et ouvert depuis le pied des paramètres
- Crédit IGDB en pied des paramètres, comme le demandent ses conditions d'utilisation
- Les liens externes de l'application s'ouvrent dans le navigateur par défaut

---

## 0.1.0-alpha — 14 décembre 2026

Première version, diffusée à quelques testeurs.

### Bibliothèque

- Bibliothèque de jeux : ajout, suppression, lancement, tri alphabétique
- Barre d'en-tête avec recherche par nom, bouton « Ajouter » et accès aux paramètres ; écran d'accueil quand la bibliothèque est vide
- Grille adaptative de vignettes : cover en plein cadre, titre toujours visible, actions au survol, lancement au double-clic ou au clavier
- Jeux favoris épinglés en tête de grille
- Action « Voir le dossier » depuis le menu de la vignette
- Enregistrement de la date de dernier lancement

### Détection et reconnaissance des jeux

- Wizard du premier lancement : dossiers de jeux probables présélectionnés (Program Files, dossiers « Games » de chaque volume, bibliothèques Steam), à valider ou à reporter
- Détection semi-automatique : scan des emplacements configurés, validation avant ajout, mémoire des refus ; le scan des dossiers ajoutés part à la sortie des paramètres
- Détection du titre par manifeste Steam / GOG / Xbox, avec repli sur l'arborescence
- Reconnaissance des jeux dans une base IGDB livrée avec l'app (identifiant de store, titre, rattachements manuels)
- Covers des jeux : téléchargement à l'ajout, cache local, attente hors ligne
- Extraction automatique de l'icône depuis le `.exe`

### Application

- Thème sombre bleu nuit par défaut, thème clair au choix ; la barre de titre Windows suit le thème
- Menu de paramètres par onglets, avec effacement des données utilisateur
- Réduction dans la barre système et comportement configurable au lancement d'un jeu
- Lancement au démarrage de Windows, directement dans la barre système
- Numéro de version et commit du build affichés en bas des paramètres
- Mémorisation de la taille, de la position et de l'état maximisé de la fenêtre
- Raccourcis clavier limités à la fenêtre de l'application
- Service de notifications global
