# TeamAI Hub Kaldırma Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/teamai-hub` route'unu ve `components/teamai-hub/` klasörünü tamamen kaldır; shared utility'leri `components/shared/` altına taşı; ana ZenTeam sayfaları bozulmadan kalır.

**Architecture:** Shared utility'ler (Toast, useApi, useCanvas, lib/api, HealthReportModal, NewMemberModal) önce `components/shared/` altına kopyalanır, ardından 6 tüketici dosyadaki import path'leri güncellenir, sonra teamai-hub klasörü ve route'u silinir.

**Tech Stack:** Next.js 15, React, TypeScript/JSX

> ⚠️ **Çalışma dizini:** Tüm bash komutları **repo root'undan** çalıştırılmalı: `ZenMode-Project/`
> Örnek: `cd "/c/Users/doruk/OneDrive/Masaüstü/Yeni klasör (2)/ZenMode-Project"`

---

## Chunk 1: Shared Klasör Oluştur ve Utility'leri Taşı

### Task 1: `components/shared/` Dizin Yapısını Oluştur

**Files:**
- Create: `frontend/src/components/shared/hooks/` (dizin)
- Create: `frontend/src/components/shared/lib/` (dizin)

- [ ] **Step 1: Dizinleri oluştur**

```bash
mkdir -p frontend/src/components/shared/hooks
mkdir -p frontend/src/components/shared/lib
```

- [ ] **Step 2: Dizinlerin oluştuğunu doğrula**

```bash
ls frontend/src/components/shared/
```

Expected output: `hooks/  lib/`

---

### Task 2: Toast.jsx Dosyasını Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/components/Toast.jsx` → `frontend/src/components/shared/Toast.jsx`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/components/Toast.jsx" "frontend/src/components/shared/Toast.jsx"
```

- [ ] **Step 2: Kopyalandığını doğrula**

```bash
head -5 frontend/src/components/shared/Toast.jsx
```

Expected: Dosyanın ilk 5 satırı görünmeli.

---

### Task 3: useApi.js Hook'unu Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/hooks/useApi.js` → `frontend/src/components/shared/hooks/useApi.js`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/hooks/useApi.js" "frontend/src/components/shared/hooks/useApi.js"
```

- [ ] **Step 2: Doğrula**

```bash
ls frontend/src/components/shared/hooks/
```

Expected: `useApi.js`

---

### Task 4: useCanvas.js Hook'unu Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/hooks/useCanvas.js` → `frontend/src/components/shared/hooks/useCanvas.js`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/hooks/useCanvas.js" "frontend/src/components/shared/hooks/useCanvas.js"
```

---

### Task 5: lib/api.js'i Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/lib/api.js` → `frontend/src/components/shared/lib/api.js`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/lib/api.js" "frontend/src/components/shared/lib/api.js"
```

---

### Task 6: HealthReportModal.jsx'i Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/components/HealthReportModal.jsx` → `frontend/src/components/shared/HealthReportModal.jsx`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/components/HealthReportModal.jsx" "frontend/src/components/shared/HealthReportModal.jsx"
```

---

### Task 7: NewMemberModal.jsx'i Taşı

**Files:**
- Copy: `frontend/src/components/teamai-hub/components/NewMemberModal.jsx` → `frontend/src/components/shared/NewMemberModal.jsx`

- [ ] **Step 1: Dosyayı kopyala**

```bash
cp "frontend/src/components/teamai-hub/components/NewMemberModal.jsx" "frontend/src/components/shared/NewMemberModal.jsx"
```

- [ ] **Step 2: Tüm shared dosyaların mevcut olduğunu doğrula**

```bash
find frontend/src/components/shared -type f | sort
```

Expected output:
```
frontend/src/components/shared/HealthReportModal.jsx
frontend/src/components/shared/NewMemberModal.jsx
frontend/src/components/shared/Toast.jsx
frontend/src/components/shared/hooks/useApi.js
frontend/src/components/shared/hooks/useCanvas.js
frontend/src/components/shared/lib/api.js
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/shared/
git commit -m "chore: copy shared utilities from teamai-hub to components/shared"
```

---

## Chunk 2: Import Path'lerini Güncelle

### Task 8: `app/(dashboard)/layout.tsx` — ToastProvider Import'unu Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/layout.tsx:2`

Mevcut durum (satır 2):
```ts
import { ToastProvider } from '@/components/teamai-hub/components/Toast'
```

- [ ] **Step 1: Import'u güncelle**

```ts
import { ToastProvider } from '@/components/shared/Toast'
```

Dosyanın tamamı bu hale gelmeli:
```tsx
import { Sidebar } from '@/components/layout/sidebar'
import { ToastProvider } from '@/components/shared/Toast'

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <ToastProvider>
            <div className="flex h-screen bg-[#f4f5f7]">
                <Sidebar />
                <main className="flex-1 overflow-y-auto p-8 bg-[#f4f5f7]">
                    {children}
                </main>
            </div>
        </ToastProvider>
    )
}
```

- [ ] **Step 2: Değişikliği doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/layout.tsx
```

Expected: **Hiçbir çıktı yok** (teamai-hub referansı kalmadı).

---

### Task 9: `health-matrix/page.tsx` — 3 Import'u Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/health-matrix/page.tsx:5-7`

Mevcut durum (satır 5-7):
```ts
import { useMultiApi } from '@/components/teamai-hub/hooks/useApi';
import { healthApi, dashboardApi } from '@/components/teamai-hub/lib/api';
import HealthReportModal from '@/components/teamai-hub/components/HealthReportModal';
```

- [ ] **Step 1: 3 satırı güncelle**

```ts
import { useMultiApi } from '@/components/shared/hooks/useApi';
import { healthApi, dashboardApi } from '@/components/shared/lib/api';
import HealthReportModal from '@/components/shared/HealthReportModal';
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/health-matrix/page.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 10: `risks/page.tsx` — 3 Import'u Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/risks/page.tsx:4-6`

Mevcut durum (satır 4-6):
```ts
import { useMultiApi } from '@/components/teamai-hub/hooks/useApi';
import { riskApi, exportApi } from '@/components/teamai-hub/lib/api';
import { useToast } from '@/components/teamai-hub/components/Toast';
```

- [ ] **Step 1: 3 satırı güncelle**

```ts
import { useMultiApi } from '@/components/shared/hooks/useApi';
import { riskApi, exportApi } from '@/components/shared/lib/api';
import { useToast } from '@/components/shared/Toast';
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/risks/page.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 11: `workflow/page.tsx` — 4 Import'u Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/workflow/page.tsx:4-7`

Mevcut durum (satır 4-7):
```ts
import { useMultiApi } from '@/components/teamai-hub/hooks/useApi';
import { workflowApi, dashboardApi, tasksApi } from '@/components/teamai-hub/lib/api';
import { useCanvas } from '@/components/teamai-hub/hooks/useCanvas';
import { useToast } from '@/components/teamai-hub/components/Toast';
```

- [ ] **Step 1: 4 satırı güncelle**

```ts
import { useMultiApi } from '@/components/shared/hooks/useApi';
import { workflowApi, dashboardApi, tasksApi } from '@/components/shared/lib/api';
import { useCanvas } from '@/components/shared/hooks/useCanvas';
import { useToast } from '@/components/shared/Toast';
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/workflow/page.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 12: `team/page.tsx` — NewMemberModal Import'unu Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/team/page.tsx:73`

Mevcut durum (satır 73):
```ts
import NewMemberModal from '@/components/teamai-hub/components/NewMemberModal';
```

- [ ] **Step 1: Import'u güncelle**

```ts
import NewMemberModal from '@/components/shared/NewMemberModal';
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/team/page.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 13: `tasks/page.tsx` — useToast Import'unu Güncelle

**Files:**
- Modify: `frontend/src/app/(dashboard)/tasks/page.tsx:10`

Mevcut durum (satır 10):
```ts
import { useToast } from '@/components/teamai-hub/components/Toast';
```

- [ ] **Step 1: Import'u güncelle**

```ts
import { useToast } from '@/components/shared/Toast';
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/tasks/page.tsx
```

Expected: **Hiçbir çıktı yok.**

- [ ] **Step 3: Tüm import güncellemelerini doğrula**

```bash
grep -r "teamai-hub" frontend/src/app/(dashboard)/ --include="*.tsx" --include="*.ts"
```

Expected: **Hiçbir çıktı yok.** Hepsi temizlendi.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/app/(dashboard)/
git commit -m "refactor: update all imports from teamai-hub to components/shared"
```

---

## Chunk 3: Sidebar, Auth ve Dashboard Temizliği

### Task 14: Sidebar'dan TeamAI Hub Kaldır

**Files:**
- Modify: `frontend/src/components/layout/sidebar.tsx:8,20`

Mevcut durum — satır 5-11 (import bloğu):
```ts
import {
    LayoutDashboard, CheckSquare, FileText, Users, AlertTriangle,
    Trophy, Settings, LogOut, BrainCircuit, Activity, Network,
} from 'lucide-react'
```

Mevcut durum — satır 20 (navItems dizisi):
```ts
{ href: '/teamai-hub',       icon: BrainCircuit,    label: 'TeamAI Hub' },
```

- [ ] **Step 1: `BrainCircuit`'i import'tan kaldır**

```ts
import {
    LayoutDashboard, CheckSquare, FileText, Users, AlertTriangle,
    Trophy, Settings, LogOut, Activity, Network,
} from 'lucide-react'
```

- [ ] **Step 2: navItems'tan TeamAI Hub satırını kaldır**

navItems dizisi şu hale gelmeli:
```ts
const navItems = [
    { href: '/dashboard',        icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/tasks',            icon: CheckSquare,     label: 'Görevler' },
    { href: '/daily-evaluation', icon: FileText,        label: 'Gün Sonu Değerlendirme' },
    { href: '/team',             icon: Users,           label: 'Takım' },
    { href: '/risks',            icon: AlertTriangle,   label: 'Risk Analizi' },
    { href: '/health-matrix',    icon: Activity,        label: 'Sağlık Matrisi' },
    { href: '/workflow',         icon: Network,         label: 'İş Akışı & Bağımlılık' },
    { href: '/rewards',          icon: Trophy,          label: 'Ödüller' },
]
```

- [ ] **Step 3: Doğrula**

```bash
grep -n "teamai-hub\|BrainCircuit" frontend/src/components/layout/sidebar.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 15: auth-provider.tsx'ten `/teamai-hub` Public Route Kaldır

**Files:**
- Modify: `frontend/src/components/auth-provider.tsx:9`

Mevcut durum (satır 9):
```ts
const publicRoutes = ['/', '/login', '/register', '/daily-evaluation', '/teamai-hub']
```

- [ ] **Step 1: `/teamai-hub`'ı listeden çıkar**

```ts
const publicRoutes = ['/', '/login', '/register', '/daily-evaluation']
```

- [ ] **Step 2: Doğrula**

```bash
grep "teamai-hub" frontend/src/components/auth-provider.tsx
```

Expected: **Hiçbir çıktı yok.**

---

### Task 16: Dashboard'dan TeamAI Hub Linkini Kaldır

**Files:**
- Modify: `frontend/src/app/(dashboard)/dashboard/page.tsx:408-415`

Kaldırılacak blok (satır 408-415 civarı):
```tsx
<Link
    href="/teamai-hub"
    className="mt-4 flex items-center justify-center gap-2 p-2.5 bg-violet-50 border border-violet-200 rounded-xl text-[12px] font-medium text-violet-300 hover:bg-violet-500/20 transition-colors"
>
    <Flame size={12} />
    TeamAI Hub&apos;ı Aç
</Link>
```

- [ ] **Step 1: Tüm `<Link href="/teamai-hub" ...>` bloğunu sil**

Bu `<Link>` bileşeni tamamen kaldırılır. `BrainCircuit` import'una **dokunma** — aynı dosyada 2 başka yerde kullanılıyor.

- [ ] **Step 2: `Flame` import'unu kaldır**

`Flame` yalnızca o Link bloğunun içinde kullanılıyordu (satır 411). Blok silinince `Flame` artık kullanılmıyor. Dashboard'un import satırı (satır 8) şu hale getirilmeli:

```ts
    Zap, Users, Bell, ListTodo, X,
```

(`Flame` çıkarıldı, diğer her şey aynı kalır.)

- [ ] **Step 3: Doğrula**

```bash
grep "teamai-hub" frontend/src/app/(dashboard)/dashboard/page.tsx
```

Expected: **Hiçbir çıktı yok.**

```bash
grep "Flame" frontend/src/app/(dashboard)/dashboard/page.tsx
```

Expected: **Hiçbir çıktı yok.** (Artık kullanılmıyor.)

```bash
grep "BrainCircuit" frontend/src/app/(dashboard)/dashboard/page.tsx
```

Expected: En az 2 satır çıkmalı (bu import kaldırılmadı, doğru).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/layout/sidebar.tsx
git add frontend/src/components/auth-provider.tsx
git add frontend/src/app/(dashboard)/dashboard/page.tsx
git commit -m "chore: remove TeamAI Hub nav item, public route, and dashboard link"
```

---

## Chunk 4: Klasörleri Sil ve Build Doğrula

### Task 17: `app/teamai-hub/` Route Klasörünü Sil (ÖNCE)

**Files:**
- Delete: `frontend/src/app/teamai-hub/` (tümü)

> ⚠️ Bu klasör `components/teamai-hub/`'dan önce silinmeli. Ters sıra kırık build üretir.

- [ ] **Step 1: Route klasörünü sil**

```bash
rm -rf "frontend/src/app/teamai-hub"
```

- [ ] **Step 2: Silindi mi doğrula**

```bash
ls frontend/src/app/teamai-hub 2>&1
```

Expected: `ls: cannot access '...': No such file or directory`

---

### Task 18: `components/teamai-hub/` Klasörünü Sil (SONRA)

**Files:**
- Delete: `frontend/src/components/teamai-hub/` (tümü)

- [ ] **Step 1: Components klasörünü sil**

```bash
rm -rf "frontend/src/components/teamai-hub"
```

- [ ] **Step 2: Silindi mi doğrula**

```bash
ls frontend/src/components/teamai-hub 2>&1
```

Expected: `ls: cannot access '...': No such file or directory`

- [ ] **Step 3: Hiçbir yerde teamai-hub referansı kalmadığını doğrula**

```bash
grep -r "teamai-hub" frontend/src --include="*.tsx" --include="*.ts" --include="*.jsx" --include="*.js"
```

Expected: **Hiçbir çıktı yok.**

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: remove TeamAI Hub module — route and components deleted, utilities moved to shared"
```

---

### Task 19: Build Kontrolü

- [ ] **Step 1: Frontend dizinine gir ve build al**

```bash
cd frontend && npm run build
```

Expected: `✓ Compiled successfully` veya `Route (app)` tablosu hatasız.

- [ ] **Step 2: Eğer build hatası varsa**

Hata mesajına bak:
- `Module not found: '@/components/teamai-hub/...'` → İlgili dosyada import güncellenmemiş, Task 8-13'e geri dön
- `BrainCircuit is not defined` in sidebar → Task 14'e geri dön, import eksik kalmış

- [ ] **Step 3: Dev server'ı başlat ve manuel test**

```bash
npm run dev
```

Tarayıcıda kontrol et:
- [ ] `/dashboard` açılıyor, sol sidebar'da "TeamAI Hub" **yok**
- [ ] `/health-matrix` açılıyor, Rapor Oluştur butonu çalışıyor
- [ ] `/risks` açılıyor, simülasyon çalışıyor
- [ ] `/workflow` açılıyor, canvas yükleniyor
- [ ] `/team` açılıyor, "Üye Ekle" butonu çalışıyor
- [ ] `/tasks` açılıyor, toast bildirimleri çalışıyor
- [ ] `/teamai-hub` adresine gidince 404 dönüyor

- [ ] **Step 4: Final commit (gerekirse)**

```bash
git add frontend/src/app/(dashboard)/
git commit -m "chore: verify build passes after teamai-hub removal"
```
