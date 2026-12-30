// ---------------------------------------------------------------------------
// Reconnaissance d'un jeu dans la base IGDB livrée avec l'app.
//
// Cascade, de la plus à la moins sûre :
//   1. identifiant de store (appid Steam, id GOG, StoreId Microsoft)
//   2. rattachement manuel (overrides.ts)
//   3. titre exact, nom principal ou alias
//   4. titre sans ses suffixes d'installation (titleSuffix.ts)
//   5. recherche approchée : titre IGDB commençant par les mots cherchés
//
// N'importe pas electron : le chemin de la base est fourni par main.ts, ce qui
// laisse ce module testable sous Node seul.
// ---------------------------------------------------------------------------

import fs from 'node:fs'
import { DatabaseSync, type StatementSync } from 'node:sqlite'
import { toMatchKey } from './matchKey.ts'
import { NAME_OVERRIDES } from './overrides.ts'
import { SCHEMA_VERSION } from './schema.ts'
import { splitTitleSuffix } from './titleSuffix.ts'

export type Store = 'steam' | 'gog' | 'microsoft' | 'xbox' | 'epic'

export interface StoreRef {
  store: Store
  uid: string
}

export interface RecognitionHints {
  /** Titre détecté (manifeste, dossier, exécutable) ou saisi par l'utilisateur. */
  title: string
  storeRef?: StoreRef | null
}

/** Étape de la cascade qui a reconnu le jeu — la recherche approchée reste à confirmer. */
export type MatchSource = 'store' | 'override' | 'title' | 'suffix' | 'search'

export interface GameMatch {
  igdbId: number
  /** Titre à afficher : nom IGDB, suffixe d'installation remis s'il y en avait un. */
  title: string
  coverImageId: string | null
  /** Appid Steam de la fiche, pour la cover d'un jeu installé hors de Steam. */
  steamAppId: string | null
  source: MatchSource
}

interface GameRow {
  id: number
  name: string
  cover_image_id: string | null
  game_type: number
}

/** Homonymes départagés en faveur de la version PC. */
const PC_PLATFORM_ID = 6
/** Candidats remontés par la recherche approchée avant le filtrage par mots entiers. */
const SEARCH_LIMIT = 200
/** Le tokenizer trigram ne trouve rien en dessous de trois caractères. */
const MIN_SEARCH_LENGTH = 3

const RANKING = `
  EXISTS (SELECT 1 FROM game_platforms p WHERE p.game_id = g.id AND p.platform_id = ${PC_PLATFORM_ID}) DESC,
  g.popularity DESC`

// Une ROM n'est cherchée que parmi les jeux de sa console, donnés en tableau
// JSON d'ids : une requête préparée ne sait pas lier une liste de longueur variable.
const ON_CONSOLE = `EXISTS (
  SELECT 1 FROM game_platforms p
  WHERE p.game_id = g.id AND p.platform_id IN (SELECT value FROM json_each(?)))`

let statements: {
  byStore: StatementSync
  byId: StatementSync
  byKey: StatementSync
  steamAppId: StatementSync
  search: StatementSync
  byKeyOnConsole: StatementSync
  searchOnConsole: StatementSync
} | null = null
let bundleTypeId: number | null = null

const overridesByKey = new Map(
  NAME_OVERRIDES.flatMap((override) => override.names.map((name) => [toMatchKey(name), override]))
)

/**
 * Ouvre la base en lecture seule. Absente ou d'un autre schéma, la
 * reconnaissance est simplement désactivée : les jeux s'ajoutent comme avant,
 * avec leur titre détecté et leur icône.
 */
export function openGameDatabase(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    console.warn(`Base de jeux introuvable (${filePath}) : reconnaissance désactivée.`)
    return
  }

  const db = new DatabaseSync(filePath, { readOnly: true })
  const version = (
    db.prepare(`SELECT value FROM meta WHERE key = 'schema_version'`).get() as
      | { value: string }
      | undefined
  )?.value
  if (version !== String(SCHEMA_VERSION)) {
    console.warn(`Base de jeux au schéma ${version}, attendu ${SCHEMA_VERSION} : reconnaissance désactivée.`)
    db.close()
    return
  }

  bundleTypeId =
    (db.prepare(`SELECT id FROM game_types WHERE name = 'Bundle'`).get() as { id: number } | undefined)
      ?.id ?? null

  statements = {
    byStore: db.prepare(`
      SELECT g.id, g.name, g.cover_image_id, g.game_type
      FROM store_ids s JOIN games g ON g.id = s.game_id
      WHERE s.store = ? AND s.uid = ?`),
    byId: db.prepare('SELECT id, name, cover_image_id, game_type FROM games g WHERE id = ?'),
    // Un nom principal l'emporte sur l'alias d'un autre jeu.
    byKey: db.prepare(`
      SELECT g.id, g.name, g.cover_image_id, g.game_type
      FROM game_names n JOIN games g ON g.id = n.game_id
      WHERE n.match_key = ?
      ORDER BY n.is_primary DESC, ${RANKING}
      LIMIT 1`),
    // Une fiche peut porter plusieurs appids (démo, réédition) : le plus
    // ancien est en général le jeu lui-même.
    steamAppId: db.prepare(`
      SELECT uid FROM store_ids
      WHERE game_id = ? AND store = 'steam'
      ORDER BY CAST(uid AS INTEGER)
      LIMIT 1`),
    search: db.prepare(`
      SELECT g.id, g.name, g.cover_image_id, g.game_type, n.match_key
      FROM game_names_fts f
        JOIN game_names n ON n.rowid = f.rowid
        JOIN games g ON g.id = n.game_id
      WHERE game_names_fts MATCH ?
      ORDER BY ${RANKING}
      LIMIT ${SEARCH_LIMIT}`),
    byKeyOnConsole: db.prepare(`
      SELECT g.id, g.name, g.cover_image_id, g.game_type
      FROM game_names n JOIN games g ON g.id = n.game_id
      WHERE n.match_key = ? AND ${ON_CONSOLE}
      ORDER BY n.is_primary DESC, g.popularity DESC
      LIMIT 1`),
    searchOnConsole: db.prepare(`
      SELECT g.id, g.name, g.cover_image_id, g.game_type, n.match_key
      FROM game_names_fts f
        JOIN game_names n ON n.rowid = f.rowid
        JOIN games g ON g.id = n.game_id
      WHERE game_names_fts MATCH ? AND ${ON_CONSOLE}
      ORDER BY g.popularity DESC
      LIMIT ${SEARCH_LIMIT}`),
  }
}

/** Reconnaît un jeu, ou retourne null s'il n'est pas dans la base (ou si elle est absente). */
export function recognizeGame(hints: RecognitionHints): GameMatch | null {
  if (!statements) return null

  const { base, suffix } = splitTitleSuffix(hints.title)
  const baseKey = toMatchKey(base)

  if (hints.storeRef) {
    const row = statements.byStore.get(hints.storeRef.store, hints.storeRef.uid) as unknown as
      | GameRow
      | undefined
    if (row && isSameGame(row, baseKey)) return toMatch(row, 'store')
  }

  const overridden = findOverride(hints.title)
  if (overridden) return overridden

  const exact = statements.byKey.get(toMatchKey(hints.title)) as unknown as GameRow | undefined
  if (exact) return toMatch(exact, 'title')

  if (suffix) {
    const row = statements.byKey.get(baseKey) as unknown as GameRow | undefined
    if (row) return toMatch(row, 'suffix', row.name + suffix)
  }

  const { search } = statements
  const found = searchByPrefix(baseKey, (match) => search.all(match))
  return found ? toMatch(found, 'search', suffix ? found.name + suffix : undefined) : null
}

/** Fiche désignée par un rattachement manuel, avec le titre qu'il impose. */
function findOverride(detectedTitle: string): GameMatch | null {
  const override = overridesByKey.get(toMatchKey(detectedTitle))
  const row = override && (statements?.byId.get(override.igdbId) as unknown as GameRow | undefined)
  if (!row) return null
  return toMatch(row, 'override', override.title === 'detected' ? detectedTitle : override.title)
}

/**
 * Reconnaît une ROM parmi les jeux de sa console. `titles` va du plus au moins
 * fiable, mais un titre exact l'emporte toujours sur une recherche approchée :
 * la bannière « Pokémon Mystery Dungeon » peut désigner plusieurs jeux, là où le
 * nom de fichier qui la suit n'en désigne qu'un.
 */
export function recognizeRom(titles: string[], platformIds: number[]): GameMatch | null {
  if (!statements) return null
  const { byKeyOnConsole, searchOnConsole } = statements
  const platforms = JSON.stringify(platformIds)
  const keys = titles.map(toMatchKey).filter(Boolean)

  for (const title of titles) {
    const overridden = findOverride(title)
    if (overridden) return overridden
  }
  for (const key of keys) {
    const row = byKeyOnConsole.get(key, platforms) as unknown as GameRow | undefined
    if (row) return toMatch(row, 'title')
  }
  for (const key of keys) {
    const row = searchByPrefix(key, (match) => searchOnConsole.all(match, platforms))
    if (row) return toMatch(row, 'search')
  }
  return null
}

/**
 * Titre IGDB qui commence par les mots cherchés : « Tactical Ops » trouve
 * « Tactical Ops: Assault on Terror ». Mots entiers seulement — une simple
 * sous-chaîne ferait trouver « Darkspore » à « Spore » et « Pokémon Zafiro » à
 * « Pokémon Z ». Le titre le plus court l'emporte, puis le classement SQL.
 */
function searchByPrefix(key: string, search: (match: string) => unknown[]): GameRow | null {
  if (key.length < MIN_SEARCH_LENGTH) return null

  const rows = search(`"${key}"`) as (GameRow & { match_key: string })[]
  const extraWords = (row: { match_key: string }) => row.match_key.split(' ').length
  const candidates = rows.filter((row) => row.match_key.startsWith(`${key} `))
  // Tri stable : à longueur égale, l'ordre du classement SQL est conservé.
  candidates.sort((a, b) => extraWords(a) - extraWords(b))
  return candidates[0] ?? null
}

/**
 * Un identifiant de store peut désigner un bundle. On le garde s'il s'agit d'une
 * édition du jeu détecté (« Fallout 3 » → « Fallout 3: Game of the Year
 * Edition »), pas s'il en regroupe plusieurs (« Metro 2033 Redux » → « Metro
 * Redux ») : la cascade continue alors par le titre.
 */
function isSameGame(row: GameRow, detectedKey: string): boolean {
  if (row.game_type !== bundleTypeId) return true
  const bundleKey = toMatchKey(row.name)
  return bundleKey === detectedKey || bundleKey.startsWith(`${detectedKey} `)
}

function toMatch(row: GameRow, source: MatchSource, title = row.name): GameMatch {
  const steam = statements?.steamAppId.get(row.id) as { uid: string } | undefined
  return { igdbId: row.id, title, coverImageId: row.cover_image_id, steamAppId: steam?.uid ?? null, source }
}
