import { defineConfig, devices } from '@playwright/test';

const chromium = process.env.CHROMIUM;
export default defineConfig({
  testDir: 'e2e',
  // Els comptes i les partides compartides es proven contra l'emulador de Firebase: PROVES=1 i `firebase emulators:start --project demo-rius --only auth,firestore`
  testIgnore: process.env.PROVES ? [] : [/comptes/, /directe/],
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173/albatros/', locale: 'ca-ES', timezoneId: 'Europe/Madrid',
    // L'app surt en castellà; les proves van en català, que és la clau de tots els textos
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'idioma', value: 'ca' }, { name: 'idioma-triat', value: '1' }] }] }, trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4173/albatros/', env: { BASE: '/albatros/', ...(process.env.PROVES ? { PROVES: '1' } : {}) }, reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    // Mides i toc d'iPhone amb Chromium: prova també el service worker i el mode avió
    { name: 'iphone-chromium', use: { ...devices['iPhone 15'], defaultBrowserType: 'chromium', browserName: 'chromium', launchOptions: chromium ? { executablePath: chromium } : {} } },
    // El motor de Safari
    { name: 'iphone-webkit', use: { ...devices['iPhone 15'] }, grepInvert: /@chromium/ },
  ],
});
