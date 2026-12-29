import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const pagesUrl = process.env.CI_PAGES_URL
const base = pagesUrl ? new URL(pagesUrl).pathname.replace(/\/?$/, '/') : '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'AAA CRYPTO HUNTER',
        short_name: 'AAA HUNTER',
        description: 'Pemantauan aset dan peluang kripto yang sah.',
        lang: 'ms-MY',
        theme_color: '#07111f',
        background_color: '#07111f',
        display: 'standalone',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      }
    })
  ]
})
