import legacy from '@vitejs/plugin-legacy'
import vue from '@vitejs/plugin-vue'
import { execSync } from 'child_process'
import { readFileSync, rmSync } from 'fs'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import path from 'path'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa';
import { writeSwEnv } from './swEnvBuild.js';

// Set by `yarn build:native`; --mode stays free to pick the .env file.
const isNative = process.env.CAP_NATIVE === '1' || process.env.CAP_NATIVE === 'true'

const appVersion = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version
// Source maps are built and uploaded only in CI, where the Sentry token is set.
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN
if (!sentryAuthToken && process.argv.includes('build')) {
  console.warn('[sentry] SENTRY_AUTH_TOKEN is not set: source maps will not be uploaded to Sentry.')
}

// One Sentry release per commit: the CI commit, else the checked-out commit, else "local".
const gitSha = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'local'
  } catch {
    return 'local'
  }
})()
const sentryRelease = `one-fm-mobile@${appVersion}+${gitSha}`

const WEB_ONLY_PUBLIC_FILES = ['firebase-messaging-sw.js', 'sw-env.js']

const removeWebOnlyAssets = () => ({
  name: 'remove-web-only-assets',
  apply: 'build' as const,
  closeBundle() {
    if (!isNative) return
    for (const file of WEB_ONLY_PUBLIC_FILES) {
      rmSync(path.resolve(__dirname, 'dist', file), { force: true })
    }
  },
})

// apple-app-site-association has no file extension, so preview would serve it without a Content-Type.
const wellKnownJson = () => ({
  name: 'well-known-json',
  configurePreviewServer(server) {
    server.middlewares.use('/.well-known/apple-app-site-association', (_req, res, next) => {
      res.setHeader('Content-Type', 'application/json')
      next()
    })
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    // Writes public/sw-env.js from .env.<mode> before the build.
    {
      name: 'sw-env-build',
      apply: 'build',
      config(_config, { mode }) {
        writeSwEnv(mode)
      },
    },
    vue(),
    legacy(),
    wellKnownJson(),
    ...(process.env.NODE_ENV === 'production' && !isNative ? [VitePWA({ registerType: 'autoUpdate', injectRegister: false })] : []),
    ...(isNative ? [removeWebOnlyAssets()] : []),
    sentryVitePlugin({
      org: 'one-fm',
      project: 'one-fm-mobile',
      url: 'https://de.sentry.io/',
      authToken: sentryAuthToken,
      disable: !sentryAuthToken,
      release: { name: sentryRelease },
      // A failed upload (bad token, de.sentry.io unreachable) must never fail the deploy.
      errorHandler: (err) => console.warn(`[sentry] Source map upload failed, continuing the build: ${err?.message ?? err}`),
      sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] },
      telemetry: false,
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __SENTRY_RELEASE__: JSON.stringify(sentryRelease),
  },
  preview: {
    allowedHosts: ['mobile-staging.one-fm.com'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // Suppress the "Some chunks are larger than 500 kB" warning
    chunkSizeWarningLimit: 1000,
    sourcemap: sentryAuthToken ? 'hidden' : false,
    rollupOptions: {
      output: {
        manualChunks: {
          // Separate heavy vendor libraries into independently-cached chunks.
          // Note: We deliberately leave Ionic out of this so its internal lazy-loading doesn't break.
          'vendor': ['vue', 'vue-router', 'pinia', 'axios', 'dayjs'],
          'v-calendar': ['v-calendar'],
        }
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom'
  }
})
