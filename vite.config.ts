import { unplugin as stylex } from '@stylexjs/unplugin'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The folder the app is served from, such as /nepali-typing on GitHub Pages. Empty at the root of a domain.
const base = `${process.env.BASE_PATH ?? ''}/`

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    // Generates src/routeTree.gen.ts from src/routes and code-splits routes.
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    // StyleX must run before the React plugin so it sees the original source.
    stylex.vite(),
    react(),
    // Makes the app installable and keeps all of it in the browser, so it works offline.
    VitePWA({
      // A new version waits until it's accepted in <UpdateNotice>: reloading by itself could end a test.
      registerType: 'prompt',
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        // The meanings of all the words come to almost 3 MB, though only a fifth of that is downloaded.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        name: 'Nepali typing test',
        short_name: 'बाँदर टाइप',
        description: 'A typing test for Nepali on the Romanized Unicode keyboard layout.',
        lang: 'en',
        start_url: base,
        display: 'standalone',
        // The dark theme's background, shown while the app starts.
        background_color: '#15181f',
        theme_color: '#15181f',
        // Relative to the manifest, so they follow the base path.
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
