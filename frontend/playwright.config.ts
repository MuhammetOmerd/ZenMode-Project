import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright Konfigürasyonu — ZenTeam Filtreleme Botu
 *
 * Frontend: http://localhost:3000
 * Backend:  http://localhost:8000
 */
export default defineConfig({
  // Test dosyalarının bulunduğu dizin
  testDir: './tests/e2e',

  // Her test için maksimum süre (ms)
  timeout: 60_000,

  // Assertion için timeout
  expect: {
    timeout: 10_000,
  },

  // Paralel çalıştırmayı kapat (veri tutarlılığı için sıralı)
  fullyParallel: false,
  workers: 1,

  // Başarısız testte yeniden deneme yok (hata raporunu hemen al)
  retries: 0,

  // HTML ve JSON raporları
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'playwright-report/results.json' }],
    ['list'],
  ],

  use: {
    // Frontend URL
    baseURL: 'http://localhost:3000',

    // Her testte tarayıcıyı görünür çalıştır (headed mode)
    headless: true,

    // Ekran boyutu
    viewport: { width: 1400, height: 900 },

    // Hata durumunda ekran görüntüsü al
    screenshot: 'only-on-failure',

    // Network tracing — hatalı ID eşleşmesi tespiti için
    trace: 'on-first-retry',

    // Navigation timeout
    navigationTimeout: 30_000,

    // Backend API base URL (request fixture için)
    extraHTTPHeaders: {
      'Content-Type': 'application/json',
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
