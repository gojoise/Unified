// ---------------------------------------------------------------------------
// Schéma de la base de jeux livrée avec l'app (resources/games.db).
//
// Générée par `npm run syncDB` depuis IGDB, ouverte en lecture seule par l'app.
// Elle ne contient que des métadonnées : les covers se téléchargent à l'ajout
// d'un jeu depuis images.igdb.com, à partir de cover_image_id.
//
// Ce module n'importe rien : Node l'exécute tel quel depuis scripts/.
// ---------------------------------------------------------------------------

/**
 * À incrémenter à chaque changement du schéma ou de toMatchKey : l'app refuse
 * une base dont la version ne correspond pas plutôt que de mal la lire.
 */
export const SCHEMA_VERSION = 2

export const SCHEMA_SQL = `
CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE game_types (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE games (
  id             INTEGER PRIMARY KEY,   -- id IGDB
  name           TEXT NOT NULL,
  slug           TEXT NOT NULL,
  game_type      INTEGER NOT NULL REFERENCES game_types(id),
  release_year   INTEGER,
  cover_image_id TEXT,
  -- Nombre de notes IGDB : départage les homonymes (Doom 1993 / Doom 2016).
  popularity     INTEGER NOT NULL DEFAULT 0
);

-- Nom principal et noms alternatifs, réduits par toMatchKey.
CREATE TABLE game_names (
  game_id    INTEGER NOT NULL REFERENCES games(id),
  match_key  TEXT NOT NULL,
  is_primary INTEGER NOT NULL
);
CREATE INDEX game_names_by_key ON game_names(match_key);

-- Recherche approchée, dernier recours de la cascade.
CREATE VIRTUAL TABLE game_names_fts USING fts5(
  match_key,
  content = 'game_names',
  tokenize = 'trigram'
);

CREATE TABLE platforms (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  abbreviation TEXT,
  slug         TEXT NOT NULL
);

CREATE TABLE game_platforms (
  game_id     INTEGER NOT NULL,
  platform_id INTEGER NOT NULL,
  PRIMARY KEY (game_id, platform_id)
) WITHOUT ROWID;

-- Identifiants de store : premier niveau de la cascade (appid Steam, id GOG...).
CREATE TABLE store_ids (
  store   TEXT NOT NULL,
  uid     TEXT NOT NULL,
  game_id INTEGER NOT NULL REFERENCES games(id),
  PRIMARY KEY (store, uid)
) WITHOUT ROWID;
`
