// ---------------------------------------------------------------------------
// Garde-fou de `npm run build` : refuse d'empaqueter sans base de jeux, ou avec
// une base générée pour une autre version du schéma. `npm run syncDB` la régénère.
// ---------------------------------------------------------------------------

import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { SCHEMA_VERSION } from '../electron/gameDb/schema.ts'

const DB_PATH = path.resolve(import.meta.dirname, '..', 'data', 'games.db')

function fail(message: string): never {
  console.error(`✖ ${message} — lancer \`npm run syncDB\` avant le build.`)
  process.exit(1)
}

if (!fs.existsSync(DB_PATH)) fail('data/games.db introuvable')

const db = new DatabaseSync(DB_PATH, { readOnly: true })
const meta = new Map(
  (db.prepare('SELECT key, value FROM meta').all() as { key: string; value: string }[]).map(
    (row) => [row.key, row.value]
  )
)
db.close()

if (meta.get('schema_version') !== String(SCHEMA_VERSION)) {
  fail(`base au schéma ${meta.get('schema_version')}, l'app attend le schéma ${SCHEMA_VERSION}`)
}

console.log(`✔ Base de jeux : ${meta.get('game_count')} jeux, synchronisée le ${meta.get('synced_at')}`)
