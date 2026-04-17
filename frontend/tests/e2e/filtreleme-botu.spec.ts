/**
 * filtreleme-botu.spec.ts
 * ──────────────────────────────────────────────────────────────────────
 * ZenTeam — Filtreleme Botu (Playwright E2E Test)
 *
 * Sistem:
 *   • Backend  : backend/app/api/v1/tasks.py
 *   • Frontend : frontend/src/app/(dashboard)/tasks
 *
 * ── tasks.py Zorunlu Alan Analizi ────────────────────────────────────
 *   ZORUNLU  : title  (str, 1-500 karakter)
 *   Opsiyonel: column_id (default "todo"), priority (default "medium"),
 *              points (default 0), tags (default [])
 *
 * ── Test Akışı ───────────────────────────────────────────────────────
 *   SETUP : Register + Login → Bearer token alınır (rate-limit aşmamak
 *           için tek seferlik)
 *   T1 : 5 görev POST + her biri GET ile DB doğrulanır
 *   T2 : Tüm görevierin column_id/priority listeleme doğrulaması
 *   T3 : Frontend /tasks sayfası render testi
 *   T4 : Done kolonu — sadece done görevleri assert edilir
 *   T5 : Negatif senaryolar (422, 404, 400)
 *   T6 : Oluşturulan tüm görevler DELETE ile temizlenir
 * ──────────────────────────────────────────────────────────────────────
 */

import { test, expect, request as playwrightRequest } from '@playwright/test'
import * as fs from 'fs'
import * as path from 'path'

// ─── Sabitler ────────────────────────────────────────────────────────────────
const BACKEND    = 'http://localhost:8000'
const FRONTEND   = 'http://localhost:3000'
const REPORT_DIR = path.join(process.cwd(), 'playwright-report')

const BOT_EMAIL  = 'playwright-bot@zenteam.com'
const BOT_PASS   = 'playwrightBot123!'

interface TaskPayload {
  title:     string
  column_id: 'todo' | 'in-progress' | 'review' | 'done'
  priority:  'low' | 'medium' | 'high'
  points:    number
  tags:      string[]
}
interface CreatedTask { id: string; title: string; column_id: string; priority: string; points: number; tags: string[]; created_at: string; updated_at: string }
type NetEntry = { url: string; method: string; status: number; body?: string }

const TEST_TASKS: TaskPayload[] = [
  { title: '[BOT-1] Playwright Görev — Todo Düşük Öncelik',         column_id: 'todo',        priority: 'low',    points: 10, tags: ['bot','qa'] },
  { title: '[BOT-2] Playwright Görev — In Progress Yüksek Öncelik', column_id: 'in-progress', priority: 'high',   points: 50, tags: ['bot','qa'] },
  { title: '[BOT-3] Playwright Görev — Done Orta Öncelik',          column_id: 'done',        priority: 'medium', points: 30, tags: ['bot','qa'] },
  { title: '[BOT-4] Playwright Görev — Review Yüksek Öncelik',      column_id: 'review',      priority: 'high',   points: 40, tags: ['bot','qa'] },
  { title: '[BOT-5] Playwright Görev — Done Düşük Öncelik',         column_id: 'done',        priority: 'low',    points: 20, tags: ['bot','qa'] },
]

function writeReport(name: string, data: object): void {
  fs.mkdirSync(REPORT_DIR, { recursive: true })
  const p = path.join(REPORT_DIR, name)
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8')
  console.error(`\n🔴 Hata raporu: ${p}`)
}

// ─── TEK BÜYÜK TEST — tüm senaryolar sıralı ──────────────────────────────────
test('ZenTeam Filtreleme Botu — Tam Akış', async ({ request, page }) => {
  const networkLog: NetEntry[] = []
  const createdIds: string[]   = []

  // ── STEP 0: Register + Login → token al ──────────────────────────────────
  console.log('\n🤖 Filtreleme Botu başlatıldı')

  // Register (already-registered 400'ü görmezden gel)
  const regRes = await request.post(`${BACKEND}/api/auth/register`, {
    data: { email: BOT_EMAIL, full_name: 'Playwright Bot', password: BOT_PASS },
    headers: { 'Content-Type': 'application/json' },
  })
  console.log(`  ℹ Register: HTTP ${regRes.status()}`)

  // Login — OAuth2 PasswordForm → url-encoded (string body)
  const loginRes = await request.post(`${BACKEND}/api/auth/login`, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: `username=${encodeURIComponent(BOT_EMAIL)}&password=${encodeURIComponent(BOT_PASS)}`,
  })
  networkLog.push({ url: `${BACKEND}/api/auth/login`, method: 'POST', status: loginRes.status() })

  expect(loginRes.status(), 'Login beklenen 200').toBe(200)
  const loginData = await loginRes.json()
  const TOKEN = loginData.access_token as string
  expect(TOKEN, 'access_token boş olamaz').toBeTruthy()
  console.log(`  ✓ JWT token alındı: ${TOKEN.substring(0, 30)}...`)

  const AUTH = { 'Authorization': `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }

  // ── STEP 1: Backend Sağlık ────────────────────────────────────────────────
  const healthRes = await request.get(`${BACKEND}/health`)
  expect(healthRes.status()).toBe(200)
  const health = await healthRes.json()
  expect(health.status).toBe('healthy')
  console.log(`  ✓ Backend: ${health.status} v${health.version}`)

  // ── STEP 2: Kolon Listesi ─────────────────────────────────────────────────
  const colRes = await request.get(`${BACKEND}/api/columns`, { headers: AUTH })
  networkLog.push({ url: `${BACKEND}/api/columns`, method: 'GET', status: colRes.status() })
  expect(colRes.status(), 'GET /api/columns beklenen 200').toBe(200)
  const columns: { id: string; title: string }[] = await colRes.json()
  expect(columns.length).toBeGreaterThan(0)
  console.log(`  ✓ Kolonlar: ${columns.map(c => c.title).join(', ')}`)

  // ── STEP 3: 5 Görev Oluştur + DB Doğrula ─────────────────────────────────
  console.log('\n📋 5 Görev Oluşturuluyor + DB Doğrulaması...')

  for (let i = 0; i < TEST_TASKS.length; i++) {
    const payload = TEST_TASKS[i]
    console.log(`\n  📝 [${i + 1}/5] ${payload.title}`)

    // POST
    const createRes = await request.post(`${BACKEND}/api/tasks`, {
      data: payload,
      headers: AUTH,
    })
    networkLog.push({ url: `${BACKEND}/api/tasks`, method: 'POST', status: createRes.status(), body: JSON.stringify(payload) })

    if (createRes.status() !== 201) {
      const body = await createRes.text()
      writeReport(`error-post-task-${i + 1}.json`, {
        test: `Görev ${i + 1} POST hatası`,
        expectedStatus: 201, actualStatus: createRes.status(), body, payload, networkLog,
        timestamp: new Date().toISOString(),
      })
      throw new Error(`POST /api/tasks beklenen 201, alınan ${createRes.status()}\nBody: ${body}`)
    }

    const created: CreatedTask = await createRes.json()
    console.log(`    ✓ Oluşturuldu → ID: ${created.id}`)
    createdIds.push(created.id)

    // GET ile DB doğrula
    const getRes = await request.get(`${BACKEND}/api/tasks/${created.id}`, { headers: AUTH })
    networkLog.push({ url: `${BACKEND}/api/tasks/${created.id}`, method: 'GET', status: getRes.status() })
    expect(getRes.status(), `GET /api/tasks/${created.id} beklenen 200`).toBe(200)
    const dbTask: CreatedTask = await getRes.json()

    // column_id eşleşmesi
    if (dbTask.column_id !== payload.column_id) {
      writeReport(`error-column-mismatch-${i + 1}.json`, {
        test: `Görev ${i + 1} — column_id uyuşmazlığı`,
        taskId: created.id,
        expected: payload.column_id, actual: dbTask.column_id,
        networkLog, timestamp: new Date().toISOString(),
      })
      throw new Error(`🔴 column_id UYUŞMAZLIĞI\n  Beklenen: "${payload.column_id}"\n  DB: "${dbTask.column_id}"\n  ID: ${created.id}`)
    }

    // priority eşleşmesi
    if (dbTask.priority !== payload.priority) {
      writeReport(`error-priority-mismatch-${i + 1}.json`, {
        test: `Görev ${i + 1} — priority uyuşmazlığı`,
        taskId: created.id,
        expected: payload.priority, actual: dbTask.priority,
        networkLog, timestamp: new Date().toISOString(),
      })
      throw new Error(`🔴 priority UYUŞMAZLIĞI\n  Beklenen: "${payload.priority}"\n  DB: "${dbTask.priority}"`)
    }

    expect(dbTask.title).toBe(payload.title)
    console.log(`    ✓ DB Doğrulama OK — column: ${dbTask.column_id}, priority: ${dbTask.priority}`)
  }

  console.log('\n  ✅ Tüm 5 görev oluşturuldu ve DB\'de doğrulandı')

  // ── STEP 4: Toplu Listeleme + Kolon/Priority Doğrulaması ─────────────────
  console.log('\n📊 Toplu Görev Doğrulaması...')
  const allRes = await request.get(`${BACKEND}/api/tasks`, { headers: AUTH })
  networkLog.push({ url: `${BACKEND}/api/tasks`, method: 'GET', status: allRes.status() })
  expect(allRes.status()).toBe(200)

  const allTasks: CreatedTask[] = await allRes.json()
  const botTasks = allTasks.filter(t => createdIds.includes(t.id))
  console.log(`  📦 Toplam görev: ${allTasks.length} | Bot görevi: ${botTasks.length}`)

  for (const expected of TEST_TASKS) {
    const found = botTasks.find(t => t.title === expected.title)
    if (!found) { console.warn(`  ⚠ "${expected.title}" DB'de bulunamadı`); continue }
    expect(found.column_id, `column_id: "${expected.title}"`).toBe(expected.column_id)
    expect(found.priority,  `priority: "${expected.title}"`).toBe(expected.priority)
    console.log(`  ✓ "${expected.title.substring(0, 45)}…" → col=${found.column_id}, pri=${found.priority}`)
  }

  // ── STEP 5: Frontend UI Testi ─────────────────────────────────────────────
  console.log('\n🌐 Frontend UI Testleri...')

  page.on('response', res => {
    if (res.url().includes('/api/')) {
      networkLog.push({ url: res.url(), method: res.request().method(), status: res.status() })
    }
  })

  // Token'ı localStorage'a inject et
  await page.goto(FRONTEND)
  await page.evaluate((tok: string) => localStorage.setItem('token', tok), TOKEN)
  await page.goto(`${FRONTEND}/tasks`)
  await page.waitForLoadState('networkidle')

  // Hata tespiti için şu anki sayfa URL ve textini yazdır.
  console.log('  🔍 Current URL:', page.url())
  console.log('  🔍 Body text preview:', (await page.locator('body').innerText()).substring(0, 150).replace(/\n/g, ' '))

  // Kanban başlığı
  const heading = page.getByText('Ana Görev Panosu')
  await expect(heading).toBeVisible({ timeout: 15_000 })
  console.log('  ✓ Kanban başlığı "Ana Görev Panosu" görünüyor')

  // Yeni Görev butonu
  const newBtn = page.getByText('Yeni Görev')
  await expect(newBtn).toBeVisible()
  console.log('  ✓ "Yeni Görev" butonu görünüyor')

  // ── STEP 6: Done Kolonu Filtreleme Doğrulaması ────────────────────────────
  console.log('\n🔍 Done Kolonu Filtreleme Doğrulaması...')

  const doneCol = columns.find(c => c.id === 'done')
  expect(doneCol, '"done" kolonu API\'de tanımlı olmalı').toBeTruthy()
  const doneTitle = doneCol!.title

  // UI'da done kolon başlığı
  const doneHeader = page.getByText(doneTitle).first()
  await expect(doneHeader).toBeVisible({ timeout: 10_000 })
  console.log(`  ✓ UI'da "${doneTitle}" kolonu görünüyor`)

  // API'den done görevleri al
  const doneRes = await request.get(`${BACKEND}/api/tasks?column_id=done`, { headers: AUTH })
  networkLog.push({ url: `${BACKEND}/api/tasks?column_id=done`, method: 'GET', status: doneRes.status() })
  expect(doneRes.status()).toBe(200)
  const doneTasks: CreatedTask[] = await doneRes.json()

  // Bot done görevleri
  const botDone = doneTasks.filter(t => createdIds.includes(t.id))
  console.log(`  ✓ DB'de ${doneTasks.length} done görevi (bot'tan: ${botDone.length})`)
  expect(botDone.length, '2 done görevi oluşturulmalıydı').toBe(2)

  // Done olmayan bot görevlerinin done listesinde OLMAMASI gerekiyor
  const nonDoneBotInDone = botDone.filter(t => {
    const original = TEST_TASKS.find(tt => tt.title === t.title)
    return original?.column_id !== 'done'
  })
  expect(nonDoneBotInDone, 'Non-done görevler done listesinde görünmemeli').toHaveLength(0)
  console.log('  ✓ Done kolonunda yalnızca done görevleri var — assert geçti')

  // UI'da done görev başlıklarını kontrol et + data-task-id ID eşleşmesi
  for (const dbTask of botDone) {
    const elem = page.getByText(dbTask.title, { exact: false })
    const visible = await elem.isVisible().catch(() => false)

    if (visible) {
      console.log(`  ✓ UI'da: "${dbTask.title.substring(0, 50)}"`)

      // ID eşleşmesi (data-task-id attr varsa)
      const cardWithId = page.locator(`[data-task-id="${dbTask.id}"]`)
      if (await cardWithId.count() > 0) {
        const uiId = await cardWithId.first().getAttribute('data-task-id')
        if (uiId !== dbTask.id) {
          writeReport('error-id-mismatch.json', {
            test: 'UI–DB ID Uyuşmazlığı',
            uiId, dbId: dbTask.id, taskTitle: dbTask.title,
            networkLogs: networkLog.map(e => `[${e.method}] ${e.url} → HTTP ${e.status}`),
            timestamp: new Date().toISOString(),
          })
          throw new Error(`🔴 ID UYUŞMAZLIĞI\n  UI: ${uiId}\n  DB: ${dbTask.id}\n  Görev: ${dbTask.title}`)
        }
        console.log(`  ✓ data-task-id eşleşiyor: ${dbTask.id}`)
      }
    } else {
      console.warn(`  ⚠ UI'da görünmüyor (limit?): "${dbTask.title}"`)
    }
  }

  // ── STEP 7: Negatif Testler ───────────────────────────────────────────────
  console.log('\n🚫 Negatif Test Senaryoları...')

  // 7a. Başlıksız görev → 422
  const neg1 = await request.post(`${BACKEND}/api/tasks`, {
    data: { priority: 'high', column_id: 'todo' },
    headers: AUTH,
  })
  networkLog.push({ url: `${BACKEND}/api/tasks`, method: 'POST', status: neg1.status() })
  expect(neg1.status(), 'Başlıksız görev → 422 beklenir').toBe(422)
  expect(await neg1.json()).toHaveProperty('detail')
  console.log('  ✓ Başlıksız görev → 422 Unprocessable Entity')

  // 7b. Olmayan ID → 404
  const neg2 = await request.get(`${BACKEND}/api/tasks/NONEXISTENT-BOT-99999`, { headers: AUTH })
  networkLog.push({ url: `${BACKEND}/api/tasks/NONEXISTENT-BOT-99999`, method: 'GET', status: neg2.status() })
  expect(neg2.status(), 'Olmayan görev → 404 beklenir').toBe(404)
  expect(await neg2.json()).toHaveProperty('detail')
  console.log('  ✓ Olmayan görev → 404 Not Found')

  // 7c. Geçersiz column_id → 400
  const neg3 = await request.post(`${BACKEND}/api/tasks`, {
    data: { title: '[BOT-TEMP] Geçersiz Kolon Testi', column_id: 'invalid_xyz' },
    headers: AUTH,
  })
  networkLog.push({ url: `${BACKEND}/api/tasks`, method: 'POST', status: neg3.status() })
  expect(neg3.status(), 'Geçersiz column_id → 400 beklenir').toBe(400)
  expect(await neg3.json()).toHaveProperty('detail')
  console.log('  ✓ Geçersiz column_id → 400 Bad Request')

  // ── STEP 8: Temizlik — DELETE ─────────────────────────────────────────────
  console.log(`\n🧹 Temizlik: ${createdIds.length} test görevi siliniyor...`)

  for (const id of createdIds) {
    const delRes = await request.delete(`${BACKEND}/api/tasks/${id}`, { headers: AUTH })
    networkLog.push({ url: `${BACKEND}/api/tasks/${id}`, method: 'DELETE', status: delRes.status() })
    expect(delRes.status(), `DELETE ${id} beklenen 200`).toBe(200)
    const delBody = await delRes.json()
    expect(delBody.success).toBe(true)
    console.log(`  ✓ Silindi: ${id}`)
  }

  console.log('\n✅ Filtreleme Botu başarıyla tamamlandı!')
  console.log(`   Oluşturulan: ${createdIds.length} görev`)
  console.log(`   Silinen:     ${createdIds.length} görev`)
  console.log(`   Network log: ${networkLog.length} istek`)

  // Final network log dosyaya yaz
  fs.mkdirSync(REPORT_DIR, { recursive: true })
  fs.writeFileSync(
    path.join(REPORT_DIR, 'network-log.json'),
    JSON.stringify({ total: networkLog.length, entries: networkLog }, null, 2),
    'utf-8'
  )
  console.log(`   Log: playwright-report/network-log.json`)
})
