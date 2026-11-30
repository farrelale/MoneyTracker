import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/MoneyTracker/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['*.png'],
      manifest: {
        name: 'MoniKu',
        short_name: 'MoniKu',
        description: 'Aplikasi pencatat uang pribadi',
        start_url: '/MoneyTracker/',
        scope: '/MoneyTracker/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#10b981',
        background_color: '#ffffff',
        lang: 'id',
        icons: [
          {
            src: '/MoneyTracker/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/MoneyTracker/icon-512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/MoneyTracker/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-stylesheets'
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              }
            }
          },
          {
            urlPattern: /^https:\/\/generativelanguage\.googleapis\.com/,
            handler: 'NetworkOnly'
          },
          {
            // Don't cache any AI API requests (custom providers)
            urlPattern: ({ url }) => {
              // Check if this might be an AI API call
              const path = url.pathname;
              return path.includes('/chat/completions') || 
                     path.includes('/completions') || 
                     path.includes('/v1/models');
            },
            handler: 'NetworkOnly'
          }
        ],
        navigateFallback: '/MoneyTracker/index.html',
        navigateFallbackDenylist: [/^\/api/]
      }
    })
  ]
});
