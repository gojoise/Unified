import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, net, protocol } from 'electron'

// ---------------------------------------------------------------------------
// Cache des covers — {userData}/covers/<hash>.jpg, servi au renderer par le
// protocole unified-cover://. La bibliothèque ne stocke que le nom du fichier :
// des images en base64 gonfleraient user-library.json, réécrit à chaque favori.
// ---------------------------------------------------------------------------

export const COVER_SCHEME = 'unified-cover'

const coversDir = path.join(app.getPath('userData'), 'covers')

/** Seuls les noms produits par coverFileName sont servis : aucun chemin ne sort du dossier. */
const COVER_FILE_PATTERN = /^[0-9a-f]{16}\.jpg$/

const DOWNLOAD_TIMEOUT_MS = 15_000

/** Image absente à cette adresse : on passe à la source suivante sans réessayer plus tard. */
const MISSING_STATUSES = new Set([403, 404, 410])

/**
 * Déclare le schéma avant app.ready, seul moment où Electron l'accepte.
 * standard + secure : l'image se charge depuis le renderer comme une ressource
 * https, en dev (http://localhost) comme en production (file://).
 */
export function registerCoverScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: COVER_SCHEME, privileges: { standard: true, secure: true } },
  ])
}

/** Sert unified-cover://local/<fichier> depuis le cache. */
export function handleCoverProtocol(): void {
  protocol.handle(COVER_SCHEME, (request) => {
    const file = new URL(request.url).pathname.slice(1)
    if (!COVER_FILE_PATTERN.test(file)) return new Response(null, { status: 400 })
    return net.fetch(pathToFileURL(path.join(coversDir, file)).toString())
  })
}

/**
 * Sources de la cover, de la meilleure à la moins bonne. La jaquette Steam
 * (600×900) est l'officielle et passe avant celle d'IGDB, y compris pour un jeu
 * installé hors de Steam : le même jeu a ainsi la même image quelle que soit
 * sa provenance.
 */
export function coverUrlsFor(
  steamAppId: string | null | undefined,
  coverImageId: string | null | undefined
): string[] {
  const urls: string[] = []
  if (steamAppId) {
    urls.push(`https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppId}/library_600x900.jpg`)
  }
  if (coverImageId) {
    urls.push(`https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${coverImageId}.jpg`)
  }
  return urls
}

/** Nom stable dérivé de l'identité du jeu (son chemin) : un jeu, un fichier. */
function coverFileName(gamePath: string): string {
  return crypto.createHash('sha1').update(gamePath.toLowerCase()).digest('hex').slice(0, 16) + '.jpg'
}

/**
 * - { file } : cover enregistrée dans le cache
 * - 'missing' : aucune source n'a d'image, inutile de réessayer
 * - 'retry' : réseau absent ou serveur en erreur, la cover reste en attente
 */
export type CoverDownload = { file: string } | 'missing' | 'retry'

export async function downloadCover(urls: string[], gamePath: string): Promise<CoverDownload> {
  let retry = false

  for (const url of urls) {
    try {
      const response = await net.fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
      if (!response.ok) {
        if (!MISSING_STATUSES.has(response.status)) retry = true
        continue
      }

      const file = coverFileName(gamePath)
      fs.mkdirSync(coversDir, { recursive: true })
      fs.writeFileSync(path.join(coversDir, file), Buffer.from(await response.arrayBuffer()))
      return { file }
    } catch {
      retry = true
    }
  }
  return retry ? 'retry' : 'missing'
}

/** Supprime une cover du cache ; sans effet si elle n'existe plus. */
export function deleteCover(file: string): void {
  if (!COVER_FILE_PATTERN.test(file)) return
  fs.rmSync(path.join(coversDir, file), { force: true })
}
