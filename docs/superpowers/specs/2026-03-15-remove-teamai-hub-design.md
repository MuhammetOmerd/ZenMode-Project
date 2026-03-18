# Design: TeamAI Hub Modülünü Kaldırma

**Tarih:** 2026-03-15
**Durum:** Onaylandı
**Yaklaşım:** A — Temiz Silme (utilities taşınır, klasör tamamen silinir)

---

## Özet

`/teamai-hub` route'u ve `components/teamai-hub/` klasörü tamamen kaldırılacak.
Ana ZenTeam sayfaları (health-matrix, risks, workflow, team, tasks) korunacak.
Bu sayfaların kullandığı shared utility'ler `components/shared/` altına taşınacak.

---

## Kapsam

### Silinecekler (taşınmadan)
- `frontend/src/app/teamai-hub/` (tüm route klasörü — ÖNCE silinir)
- `components/teamai-hub/pages/` → Dashboard, HealthMatrix, RiskDashboard, WorkflowIntelligence, TeamManagement
- `components/teamai-hub/components/` → Header, Sidebar, SearchModal, NotificationPanel (bunlar hiçbir ana sayfada kullanılmıyor)
- `components/teamai-hub/components/WorkloadAnalysis.jsx` → Ana sayfalar tarafından kullanılmıyor; zaten `components/tasks/` altında TS versiyonu var
- `components/teamai-hub/components/TaskDetailModal.jsx` → Zaten `components/tasks/TaskDetailModal.tsx` mevcut
- `components/teamai-hub/components/NewTaskModal.jsx` → Zaten `components/tasks/NewTaskModal.tsx` mevcut
- `components/teamai-hub/App.ts` → Sadece teamai-hub içinde kullanılan `PageId` tipi, dışarıdan referans yok
- `components/teamai-hub/index.css` → Sadece teamai-hub sayfalarına ait stil

### Taşınacaklar (teamai-hub → shared)

Yalnızca ana ZenTeam sayfalarının aktif olarak import ettiği dosyalar:

| Kaynak | Hedef | Kullanan Sayfalar |
|---|---|---|
| `components/teamai-hub/components/Toast.jsx` | `components/shared/Toast.jsx` | layout, tasks, risks, workflow |
| `components/teamai-hub/hooks/useApi.js` | `components/shared/hooks/useApi.js` | health-matrix, risks, workflow |
| `components/teamai-hub/hooks/useCanvas.js` | `components/shared/hooks/useCanvas.js` | workflow |
| `components/teamai-hub/lib/api.js` | `components/shared/lib/api.js` | health-matrix, risks, workflow |
| `components/teamai-hub/components/HealthReportModal.jsx` | `components/shared/HealthReportModal.jsx` | health-matrix |
| `components/teamai-hub/components/NewMemberModal.jsx` | `components/shared/NewMemberModal.jsx` | team |

### Import Güncellemeleri Gereken Dosyalar

| Dosya | Ne değişir |
|---|---|
| `app/(dashboard)/layout.tsx` | `ToastProvider` → `@/components/shared/Toast` |
| `app/(dashboard)/health-matrix/page.tsx` | `useMultiApi`, `healthApi`, `dashboardApi`, `HealthReportModal` → `@/components/shared/...` |
| `app/(dashboard)/risks/page.tsx` | `useMultiApi`, `riskApi`, `exportApi`, `useToast` → `@/components/shared/...` |
| `app/(dashboard)/workflow/page.tsx` | `useMultiApi`, `workflowApi`, `dashboardApi`, `tasksApi`, `useCanvas`, `useToast` → `@/components/shared/...` |
| `app/(dashboard)/team/page.tsx` | `NewMemberModal` → `@/components/shared/NewMemberModal` |
| `app/(dashboard)/tasks/page.tsx` | `useToast` → `@/components/shared/Toast` (sadece bu; `useMultiApi` bu sayfada `@/hooks/useTasksApi`'den geliyor, değişmez) |
| `components/auth-provider.tsx` | `/teamai-hub` public route listesinden kaldır |
| `app/(dashboard)/dashboard/page.tsx` | `href="/teamai-hub"` linkini kaldır — **`BrainCircuit` import'u kaldırılmaz**, aynı dosyada 2 başka yerde kullanılıyor |

### Sidebar Değişikliği

`components/layout/sidebar.tsx` içinde **iki şey** kaldırılır:

1. Nav item satırı (satır ~20):
```ts
{ href: '/teamai-hub', icon: BrainCircuit, label: 'TeamAI Hub' },
```

2. Lucide import'undan `BrainCircuit` sembolü (satır ~8) — başka hiçbir yerde kullanılmıyor.

---

## Korunacaklar (Değişmez)

- `app/(dashboard)/health-matrix/page.tsx`
- `app/(dashboard)/risks/page.tsx`
- `app/(dashboard)/workflow/page.tsx`
- `app/(dashboard)/team/page.tsx`
- `app/(dashboard)/tasks/page.tsx`
- `app/(dashboard)/dashboard/page.tsx`
- `components/tasks/NewTaskModal.tsx`
- `components/tasks/TaskDetailModal.tsx`
- Diğer tüm ZenTeam sayfaları

---

## Uygulama Sırası

1. `components/shared/` klasörü oluştur (ve alt klasörler: `hooks/`, `lib/`)
2. 6 utility dosyasını `components/shared/` altına kopyala
3. Import path'lerini güncelle (6 dosya)
4. Sidebar'dan TeamAI Hub nav item'ını **ve** `BrainCircuit` import'unu kaldır
5. `auth-provider.tsx`'ten `/teamai-hub` public route kaldır
6. `dashboard/page.tsx`'ten TeamAI Hub linkini kaldır (`BrainCircuit` import'una dokunma)
7. **`app/teamai-hub/` klasörünü sil** (components'tan önce — aksi halde build kırılır)
8. **`components/teamai-hub/` klasörünü sil** (tamamı)
9. Build kontrolü: `npm run build`
