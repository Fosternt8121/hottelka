import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './' — чтобы приложение работало и в корне домена, и на GitHub Pages в подпапке
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'favicon-64.png',
        'icons/apple-touch-icon.png',
        'icons/favicon-32.png',
        'splash/*.png',
      ],
      manifest: {
        name: 'Хотелка — список желаний',
        short_name: 'Хотелка',
        description:
          'Красивый вишлист: сохраняйте ссылки на товары с маркетплейсов, а сюрпризы останутся тайной',
        lang: 'ru',
        dir: 'ltr',
        theme_color: '#0b0716',
        background_color: '#0b0716',
        display: 'standalone',
        orientation: 'portrait-primary',
        categories: ['shopping', 'lifestyle', 'utilities'],
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // «Поделиться» из приложения маркетплейса на Android → сразу в «Хотелку»
        share_target: {
          action: './',
          method: 'GET',
          enctype: 'application/x-www-form-urlencoded',
          params: { title: 'title', text: 'text', url: 'url' },
        },
      } as Record<string, unknown>,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // Карточки товаров Wildberries (card.json) и их фото
            urlPattern: /^https:\/\/basket-\d+\.wbbasket\.ru\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'wb-cdn',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/card\.wb\.ru\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'wb-api',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/(?:ir|cdn1?|st)\.ozone\.ru\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ozon-cdn',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Любые фото товаров с других магазинов
            urlPattern: /^https:\/\/.+\.(?:png|jpe?g|webp|avif|gif)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'product-photos',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true, port: 5180 },
  preview: { host: true, port: 4180 },
});
