import { defineConfig } from 'vite'
import path from 'node:path'
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import electron from 'vite-plugin-electron/simple'
import vue from '@vitejs/plugin-vue'
import license from 'rollup-plugin-license'

// Version affichée en pied des paramètres. Figée au build plutôt que demandée
// au main par IPC : c'est une constante, la même que app.getVersion().
const appVersion: string = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'),
).version

// Commit du build, pour savoir quelle version exacte un testeur a installée.
// Vide hors d'un dépôt git (archive des sources) : le pied s'en passe.
function readCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim()
  } catch {
    return ''
  }
}

// Licences livrées avec l'app : celle d'Unified, puis celles des paquets que
// Vite intègre au bundle du renderer (MIT et Apache exigent de fournir leur
// mention de copyright, que la minification retire). Le main n'embarque aucun
// paquet npm. Copié dans resources/ par electron-builder, ouvert depuis les
// paramètres.

// Paquets embarqués par un import CSS (polices, feuilles de style) : le plugin
// ne suit que les modules JS, il faut les déclarer à la main.
const CSS_ONLY_PACKAGES = ['@mdi/font']

type LicenseEntry = {
  name: string | null
  version: string | null
  license?: string | null
  repository?: string | { url: string } | null
  licenseText?: string | null
  noticeText?: string | null
}

function readCssPackage(name: string): LicenseEntry {
  const dir = path.join(__dirname, 'node_modules', name)
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'))
  return { ...pkg, licenseText: fs.readFileSync(path.join(dir, 'LICENSE'), 'utf-8') }
}

function formatEntry(dep: LicenseEntry): string {
  const repo = typeof dep.repository === 'string' ? dep.repository : dep.repository?.url
  const lines = [`${dep.name} ${dep.version} — ${dep.license ?? 'licence inconnue'}`]
  if (repo) lines.push(repo)
  lines.push('', (dep.licenseText ?? '').trim())
  if (dep.noticeText) lines.push('', dep.noticeText.trim())
  return lines.join('\n')
}

const licenses = license({
  thirdParty: {
    output: {
      file: path.join(__dirname, 'dist', 'LICENSES.txt'),
      template(dependencies) {
        const own = fs.readFileSync(path.join(__dirname, 'LICENSE'), 'utf-8')
        const third = [...dependencies, ...CSS_ONLY_PACKAGES.map(readCssPackage)].map(formatEntry)
        const rule = '-'.repeat(78)
        return [
          'Unified',
          '',
          own.trim(),
          '',
          rule,
          'Composants tiers inclus dans Unified',
          '(Electron et Chromium : voir LICENSE.electron.txt et LICENSES.chromium.html',
          "dans le dossier d'installation)",
          rule,
          '',
          third.join(`\n\n${rule}\n\n`),
          '',
        ].join('\n')
      },
    },
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(readCommit()),
  },
  plugins: [
    vue(),
    { ...licenses, apply: 'build' },
    electron({
      main: {
        // Shortcut of `build.lib.entry`.
        entry: 'electron/main.ts',
      },
      preload: {
        // Shortcut of `build.rollupOptions.input`.
        // Preload scripts may contain Web assets, so use the `build.rollupOptions.input` instead `build.lib.entry`.
        input: path.join(__dirname, 'electron/preload.ts'),
      },
      // Ployfill the Electron and Node.js API for Renderer process.
      // If you want use Node.js in Renderer process, the `nodeIntegration` needs to be enabled in the Main process.
      // See 👉 https://github.com/electron-vite/vite-plugin-electron-renderer
      renderer: process.env.NODE_ENV === 'test'
        // https://github.com/electron-vite/vite-plugin-electron-renderer/issues/78#issuecomment-2053600808
        ? undefined
        : {},
    }),
  ],
})
