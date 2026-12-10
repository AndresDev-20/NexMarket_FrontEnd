import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // En desarrollo la API se sirve por el mismo origen: sin CORS y la cookie de sesión funciona igual que en producción (Nginx).
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4002', changeOrigin: true },
      // Imágenes de productos servidas por el backend (F5)
      '/uploads': { target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:4002', changeOrigin: true },
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // F19 — Librerías estables en bloques propios: una actualización de NexMarket solo cambia el código de la
        // app y el navegador conserva en caché (un año, ver deploy/nginx) React, datos y animaciones. Íconos y Radix se quedan con cada pantalla diferida.
        codeSplitting: {
          groups: [
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run)[\\/]/, priority: 40 },
            { name: 'vendor-data', test: /node_modules[\\/](@tanstack[\\/]query-core|@tanstack[\\/]react-query|axios)[\\/]/, priority: 30 },
            { name: 'vendor-motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/, priority: 30 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    // Las pruebas de punta a punta (Playwright) viven en e2e/ y se corren aparte con `npm run e2e`
    include: ['src/**/*.test.{js,jsx}'],
    css: true,
    restoreMocks: true,
    // Cada prueba de flujo hace un ingreso completo y carga pantallas diferidas: 5 s se queda corto con la máquina cargada.
    testTimeout: 45000,
    // Los archivos de flujo cargan pantallas diferidas pesadas: en paralelo se ahogan entre sí y fallan por tiempo.
    // Uno tras otro el resultado es estable (decisión 10/12/2026, prueba completa del sistema).
    fileParallelism: false,
  },
})
