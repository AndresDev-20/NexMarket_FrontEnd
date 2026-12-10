/* global process */
// Pruebas de punta a punta (F11): venta completa en el POS contra el sistema real (base de PRUEBAS).
// Requiere el backend y el frontend corriendo. Variables: E2E_BASE_URL, E2E_USER, E2E_PASSWORD, E2E_BARCODE,
// E2E_CHANNEL=chrome para usar el Chrome instalado en vez del navegador descargado por Playwright.
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5175',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.E2E_CHANNEL && { channel: process.env.E2E_CHANNEL }) } }],
})
