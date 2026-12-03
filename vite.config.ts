import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// The site is served from https://thatsnowymusic.github.io/mymusicjourney/
// so every file path must start with /mymusicjourney/. If the repo is ever
// renamed, change this to match or the live site will show a blank page.
export default defineConfig({
  base: '/mymusicjourney/',
  plugins: [
    react(),
    // Makes the site installable ("Add to Home screen") and lets the app open
    // without internet. Only the app's own files are kept offline: album
    // covers are never stored (Deezer doesn't allow it) and search needs a connection.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/mymusicjourney/',
        name: 'Album Story Maker',
        short_name: 'Story Maker',
        description: 'Turn an album rating into an Instagram story.',
        start_url: '/mymusicjourney/',
        scope: '/mymusicjourney/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#121214',
        theme_color: '#121214',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // woff2 is enough for every browser this app targets; skip the older .woff copies.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
})
