// ---------------------------------------------------------------------------
// Génère data/games.db depuis IGDB — `npm run syncDB`, avant un build de release.
//
// Sync complète : la base est reconstruite de zéro à chaque exécution, aucun
// état n'est conservé. Elle est écrite à côté puis renommée à la fin, si bien
// qu'une sync interrompue laisse la base précédente intacte.
//
// Identifiants Twitch dans .env.local (non commité, voir .env.local.example).
// ---------------------------------------------------------------------------

import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { toMatchKey } from '../electron/gameDb/matchKey.ts'
import { SCHEMA_SQL, SCHEMA_VERSION } from '../electron/gameDb/schema.ts'

const ROOT_DIR = path.resolve(import.meta.dirname, '..')
const DATA_DIR = path.join(ROOT_DIR, 'data')
const DB_PATH = path.join(DATA_DIR, 'games.db')
const TMP_DB_PATH = `${DB_PATH}.tmp`

const API_URL = 'https://api.igdb.com/v4'
const PAGE_SIZE = 500
// IGDB limite à 4 requêtes par seconde ; séquentielles et espacées ainsi, on
// ne la touche jamais.
const REQUEST_INTERVAL_MS = 260
const MAX_ATTEMPTS = 5

// Types exclus, comparés par nom réduit (voir labelKey). Les éditions
// (« Expanded Game », « Bundle ») restent : Fallout 4 GOTY garde sa fiche.
const EXCLUDED_GAME_TYPES = new Set([
  'dlc',
  'dlcaddon',
  'addon',
  'expansion',
  'mod',
  'episode',
  'season',
  'pack',
  'packaddon',
  'update',
])

// Stores dont on garde les identifiants, par nom de source IGDB réduit.
const STORE_SOURCES: Record<string, string> = {
  steam: 'steam',
  gog: 'gog',
  epicgamesstore: 'epic',
  microsoft: 'microsoft',
  xboxmarketplace: 'xbox',
}

interface IgdbGame {
  id: number
  name: string
  slug: string
  game_type: number
  first_release_date?: number
  total_rating_count?: number
  cover?: { image_id: string }
  platforms?: number[]
  alternative_names?: { name: string }[]
}

interface IgdbExternalGame {
  id: number
  uid?: string
  game?: number
  external_game_source: number
}

type Query = <T>(endpoint: string, body: string) => Promise<T>

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** « DLC / Addon » → « dlcaddon » : insensible à la casse et à la ponctuation. */
const labelKey = (label: string) => label.toLowerCase().replace(/[^a-z]/g, '')

function readCredentials(): { clientId: string; clientSecret: string } {
  try {
    process.loadEnvFile(path.join(ROOT_DIR, '.env.local'))
  } catch {
    // Absent : les variables peuvent aussi venir de l'environnement.
  }
  const clientId = process.env.IGDB_CLIENT_ID
  const clientSecret = process.env.IGDB_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error(
      'IGDB_CLIENT_ID et IGDB_CLIENT_SECRET manquants — copier .env.local.example en .env.local et le remplir.'
    )
  }
  return { clientId, clientSecret }
}

async function getAccessToken(clientId: string, clientSecret: string): Promise<string> {
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  })
  const response = await fetch(`https://id.twitch.tv/oauth2/token?${params}`, { method: 'POST' })
  if (!response.ok) {
    throw new Error(`Authentification Twitch refusée : ${response.status} ${await response.text()}`)
  }
  const { access_token } = (await response.json()) as { access_token: string }
  return access_token
}

function createClient(clientId: string, token: string): Query {
  let lastRequestAt = 0

  return async function query<T>(endpoint: string, body: string): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      const wait = lastRequestAt + REQUEST_INTERVAL_MS - Date.now()
      if (wait > 0) await sleep(wait)
      lastRequestAt = Date.now()

      let failure: string
      try {
        const response = await fetch(`${API_URL}/${endpoint}`, {
          method: 'POST',
          headers: { 'Client-ID': clientId, Authorization: `Bearer ${token}` },
          body,
        })
        if (response.ok) return (await response.json()) as T
        failure = `${response.status} ${await response.text()}`
        // Seuls le dépassement de quota et les erreurs serveur valent une nouvelle tentative.
        if (response.status !== 429 && response.status < 500) attempt = MAX_ATTEMPTS
      } catch (error) {
        failure = String(error)
      }

      if (attempt >= MAX_ATTEMPTS) throw new Error(`IGDB /${endpoint} : ${failure}`)
      await sleep(1000 * attempt)
    }
  }
}

/**
 * Parcourt un endpoint par pages, en reprenant après le dernier id reçu plutôt
 * que par offset : la pagination reste stable sur des centaines de milliers d'entrées.
 */
async function* paginate<T extends { id: number }>(
  query: Query,
  endpoint: string,
  fields: string,
  where?: string
): AsyncGenerator<T[]> {
  let lastId = 0
  while (true) {
    const conditions = [where, `id > ${lastId}`].filter(Boolean).join(' & ')
    const page = await query<T[]>(
      endpoint,
      `fields ${fields}; where ${conditions}; sort id asc; limit ${PAGE_SIZE};`
    )
    if (page.length > 0) yield page
    if (page.length < PAGE_SIZE) return
    lastId = page[page.length - 1].id
  }
}

async function count(query: Query, endpoint: string, where: string): Promise<number> {
  const result = await query<{ count: number }>(`${endpoint}/count`, `where ${where};`)
  return result.count
}

function progress(label: string, done: number, total: number): void {
  const percent = total > 0 ? Math.floor((done / total) * 100) : 100
  process.stdout.write(`\r  ${label} : ${done} / ${total} (${percent} %)`)
}

/** Insère les types de jeux et retourne les ids conservés. */
async function syncGameTypes(query: Query, db: DatabaseSync): Promise<number[]> {
  const types = await query<{ id: number; type: string }[]>(
    'game_types',
    `fields type; limit ${PAGE_SIZE};`
  )
  const insert = db.prepare('INSERT INTO game_types (id, name) VALUES (?, ?)')
  const kept: string[] = []
  const excluded: string[] = []
  for (const type of types) {
    insert.run(type.id, type.type)
    ;(EXCLUDED_GAME_TYPES.has(labelKey(type.type)) ? excluded : kept).push(type.type)
  }

  console.log(`  Types conservés : ${kept.join(', ')}`)
  console.log(`  Types exclus    : ${excluded.join(', ')}`)
  // Un renommage côté IGDB ferait passer un type exclu dans les conservés sans bruit.
  if (excluded.length < 7) {
    console.warn('  ⚠ Moins de types exclus que prévu — vérifier EXCLUDED_GAME_TYPES.')
  }
  return types.filter((type) => !EXCLUDED_GAME_TYPES.has(labelKey(type.type))).map((type) => type.id)
}

async function syncPlatforms(query: Query, db: DatabaseSync): Promise<void> {
  const insert = db.prepare(
    'INSERT INTO platforms (id, name, abbreviation, slug) VALUES (?, ?, ?, ?)'
  )
  for await (const page of paginate<{ id: number; name: string; abbreviation?: string; slug: string }>(
    query,
    'platforms',
    'name,abbreviation,slug'
  )) {
    for (const platform of page) {
      insert.run(platform.id, platform.name, platform.abbreviation ?? null, platform.slug)
    }
  }
}

async function syncGames(query: Query, db: DatabaseSync, keptTypeIds: number[]): Promise<number> {
  const where = `game_type = (${keptTypeIds.join(',')})`
  const total = await count(query, 'games', where)

  const insertGame = db.prepare(
    `INSERT INTO games (id, name, slug, game_type, release_year, cover_image_id, popularity)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  const insertName = db.prepare(
    'INSERT INTO game_names (game_id, match_key, is_primary) VALUES (?, ?, ?)'
  )
  const insertPlatform = db.prepare(
    'INSERT OR IGNORE INTO game_platforms (game_id, platform_id) VALUES (?, ?)'
  )

  let done = 0
  for await (const page of paginate<IgdbGame>(
    query,
    'games',
    'name,slug,game_type,first_release_date,total_rating_count,cover.image_id,platforms,alternative_names.name',
    where
  )) {
    db.exec('BEGIN')
    for (const game of page) {
      const releaseYear = game.first_release_date
        ? new Date(game.first_release_date * 1000).getUTCFullYear()
        : null
      insertGame.run(
        game.id,
        game.name,
        game.slug,
        game.game_type,
        releaseYear,
        game.cover?.image_id ?? null,
        game.total_rating_count ?? 0
      )

      // Un alias qui se réduit à la même clé que le nom principal n'apporte rien.
      const primaryKey = toMatchKey(game.name)
      const aliasKeys = new Set(
        (game.alternative_names ?? []).map((alias) => toMatchKey(alias.name))
      )
      aliasKeys.delete(primaryKey)
      aliasKeys.delete('')
      if (primaryKey) insertName.run(game.id, primaryKey, 1)
      for (const key of aliasKeys) insertName.run(game.id, key, 0)

      for (const platformId of game.platforms ?? []) insertPlatform.run(game.id, platformId)
    }
    db.exec('COMMIT')
    done += page.length
    progress('Jeux', done, total)
  }
  process.stdout.write('\n')
  return done
}

async function syncStoreIds(query: Query, db: DatabaseSync): Promise<void> {
  const sources = await query<{ id: number; name: string }[]>(
    'external_game_sources',
    `fields name; limit ${PAGE_SIZE};`
  )
  const storeBySource = new Map<number, string>()
  for (const source of sources) {
    const store = STORE_SOURCES[labelKey(source.name)]
    if (store) storeBySource.set(source.id, store)
  }
  const found = new Set(storeBySource.values())
  const missing = Object.values(STORE_SOURCES).filter((store) => !found.has(store))
  if (missing.length > 0) {
    console.warn(`  ⚠ Sources introuvables chez IGDB : ${missing.join(', ')} — vérifier STORE_SOURCES.`)
  }

  const where = `external_game_source = (${[...storeBySource.keys()].join(',')})`
  const total = await count(query, 'external_games', where)
  // Un même uid peut être rattaché à plusieurs jeux : le premier rencontré gagne.
  const insert = db.prepare('INSERT OR IGNORE INTO store_ids (store, uid, game_id) VALUES (?, ?, ?)')

  let done = 0
  for await (const page of paginate<IgdbExternalGame>(
    query,
    'external_games',
    'uid,game,external_game_source',
    where
  )) {
    db.exec('BEGIN')
    for (const external of page) {
      const store = storeBySource.get(external.external_game_source)
      if (store && external.uid && external.game) insert.run(store, external.uid, external.game)
    }
    db.exec('COMMIT')
    done += page.length
    progress('Identifiants de store', done, total)
  }
  process.stdout.write('\n')
}

/** Retire ce qui pointe vers un jeu exclu (DLC, mod...) ou une plateforme inconnue. */
function removeOrphans(db: DatabaseSync): void {
  db.exec(`
    DELETE FROM store_ids WHERE game_id NOT IN (SELECT id FROM games);
    DELETE FROM game_platforms WHERE platform_id NOT IN (SELECT id FROM platforms);
  `)
}

function finalize(db: DatabaseSync, gameCount: number): void {
  db.exec(`INSERT INTO game_names_fts (game_names_fts) VALUES ('rebuild')`)
  const insertMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)')
  insertMeta.run('schema_version', String(SCHEMA_VERSION))
  insertMeta.run('synced_at', new Date().toISOString())
  insertMeta.run('game_count', String(gameCount))
  db.exec('VACUUM')
}

async function main(): Promise<void> {
  const startedAt = Date.now()
  const { clientId, clientSecret } = readCredentials()
  const query = createClient(clientId, await getAccessToken(clientId, clientSecret))

  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.rmSync(TMP_DB_PATH, { force: true })
  // Les identifiants de store arrivent aussi pour les DLC exclus : ils sont
  // insérés puis purgés par removeOrphans, la contrainte les rejetterait avant.
  const db = new DatabaseSync(TMP_DB_PATH, { enableForeignKeyConstraints: false })
  // Base jetable tant qu'elle n'est pas renommée : la journalisation ne protège rien.
  db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;')
  db.exec(SCHEMA_SQL)

  try {
    console.log('Types de jeux')
    const keptTypeIds = await syncGameTypes(query, db)
    console.log('Plateformes')
    await syncPlatforms(query, db)
    console.log('Jeux')
    const gameCount = await syncGames(query, db, keptTypeIds)
    console.log('Identifiants de store')
    await syncStoreIds(query, db)

    removeOrphans(db)
    finalize(db, gameCount)
    db.close()
  } catch (error) {
    db.close()
    fs.rmSync(TMP_DB_PATH, { force: true })
    throw error
  }

  fs.renameSync(TMP_DB_PATH, DB_PATH)
  const sizeMb = (fs.statSync(DB_PATH).size / 1024 / 1024).toFixed(1)
  const minutes = ((Date.now() - startedAt) / 60000).toFixed(1)
  console.log(`\n✔ ${path.relative(ROOT_DIR, DB_PATH)} — ${sizeMb} Mo, généré en ${minutes} min`)
}

main().catch((error) => {
  console.error(`\n✖ ${error instanceof Error ? error.message : error}`)
  process.exit(1)
})
