# ZenMode-Project — Claude Code Handoff Belgesi

Bu belgeyi yeni bir Claude Code oturumuna yapıştır. Projeyi sıfırdan anlatmak zorunda kalmadan devam edebilirsin.

---

## Proje Nedir

**ZenTeam** — Türkçe, oyunlaştırılmış bir takım yönetim uygulaması.

### Stack

| Katman | Teknoloji |
|--------|-----------|
| Frontend | **Next.js 15.5.12**, React 18, TypeScript 5, Tailwind CSS |
| UI Bileşenleri | lucide-react, @tanstack/react-query 5, react-hook-form 7 |
| Backend | **FastAPI 0.109**, Python 3.11, SQLAlchemy 2.0 (async/asyncpg) |
| Veritabanı | **PostgreSQL 15** (Docker), Alembic 1.13 migrations |
| Önbellek | Redis 7 (Docker), Celery (async görevler) |
| Çalıştırma | Docker Compose — proje kökünde `docker-compose.yml` |

### Klasör Yapısı

```
ZenMode-Project/
├── frontend/          # Next.js 15 uygulaması
│   └── src/app/(dashboard)/   # Tüm dashboard sayfaları
│       ├── tasks/        ← Kanban görev yönetimi
│       ├── workflow/     ← İş akışı & bağımlılık haritası
│       ├── dashboard/    ← Ana dashboard
│       ├── team/         ← Takım yönetimi
│       ├── inbox/        ← Bildirimler
│       ├── risks/        ← Risk yönetimi
│       ├── daily-report/ ← Günlük raporlar
│       ├── rewards/      ← Ödül sistemi (düşük öncelik)
│       ├── skill-tree/   ← Yetenek ağacı (düşük öncelik)
│       ├── time-tracking/← Zaman takibi (düşük öncelik)
│       ├── sprints/      ← Sprint (düşük öncelik)
│       └── mood/         ← Ruh hali (düşük öncelik)
├── backend/
│   └── app/
│       ├── api/v1/       # Tüm API endpoint'leri
│       ├── models/       # SQLAlchemy modelleri
│       ├── core/         # database.py, config, security
│       ├── data/         # teamai_data.json (LEGACY — silinecek)
│       └── data_store.py # JSON store helper (LEGACY — silinecek)
├── docs/
│   └── superpowers/specs/2026-03-19-json-to-postgres-migration-design.md
└── docker-compose.yml
```

### Sunucuları Başlatmak

`.claude/launch.json` konfigürasyonu var:
- Frontend: `next dev` → port **3000**
- Backend: `docker-compose up --build` → port **8000**

Frontend API istekleri Next.js rewrite ile `/api/*` → `backend:8000/api/*` şeklinde proxy'leniyor.

---

## Şu An Ne Yapılıyordu

### Problem

`backend/app/data/teamai_data.json` tek bir JSON dosyası tüm veriler için "veritabanı" olarak kullanılıyor. `team_id` filtresi yok — yani tüm takımlar aynı görevleri, aynı workflow verilerini görüyor.

### Hedef

Her varlık PostgreSQL'de `team_id` ile scope'lanmış olsun. Farklı takımlar birbirinin verilerini görmesin. **Frontend'de sıfır değişiklik** — URL'ler ve istek formatları aynı kalıyor.

### Mevcut Altyapı Durumu (PostgreSQL ZATEN BAĞLI)

Şu endpoint'ler zaten SQLAlchemy + PostgreSQL kullanıyor:
- `auth.py` — kayıt, giriş, JWT
- `teams.py` — takım yönetimi
- `daily_logs.py`, `daily_reports.py` — günlük loglar
- `profiles.py` — kullanıcı profilleri
- `rewards.py` — ödüller
- `risks.py` — risk (SQLAlchemy versiyonu)

Şu endpoint'ler hâlâ JSON store kullanıyor (bunlar taşınacak):
- `tasks.py`, `columns.py`, `workflow.py`, `dashboard.py`
- `risk.py` (**SİLİNECEK** — `risks.py` canonical)
- `ai.py`, `notifications.py`, `activity.py`

Düşük öncelik, şimdilik JSON'da kalacak:
- `time_tracking.py`, `mood.py`, `sprints.py`, `skill_tree.py`, `rewards.py`, `export.py`

---

## Migration Planı

Detaylı spec: `docs/superpowers/specs/2026-03-19-json-to-postgres-migration-design.md`

### Grup 1 — Core + Dashboard + Workflow + Risk (ÖNCE)

Eklenecek SQLAlchemy modeller (`backend/app/models/` altında yeni dosyalar):

| Model | Kritik Alanlar |
|-------|---------------|
| `Column` | `team_id` FK, `title`, `position` |
| `Task` (mevcut genişlet) | `team_id`, `column_id` FK→columns, `points`, `tags` (JSON), `progress`, `assignee_avatar`, `priority` |
| `WorkflowNode` | `team_id`, `name`, `department_name`, `progress`, `status`, `x`, `y` |
| `WorkflowDependency` | `team_id`, `source_id` FK→workflow_nodes, `target_id` FK→workflow_nodes |
| `Bottleneck` | `team_id`, `name`, `severity`, `delay_days`, `assigned_to` |
| `DashboardStat` | `team_id`, `key`, `value` JSON — `UniqueConstraint(team_id, key)` |
| `RiskScenario` | `team_id`, `scenario_type`, `data` JSON — `UniqueConstraint(team_id, scenario_type)` |
| `AiSuggestion` | `team_id`, `title`, `description`, `impact`, `recommendation` |
| `ProjectVelocity` | `team_id`, `period`, `value` |

**Kritik kurallar:**
1. `alembic/env.py`'a her yeni model import ekle — yoksa Alembic tabloları görmez
2. Migration sırası: önce `columns` tablosu, sonra `tasks` (FK bağımlılığı)
3. Tüm modellere `Index('ix_<tablo>_team_id', 'team_id')` ekle
4. `team_id` query param olarak geçirilecek (JWT'den implicit çözümleme yok)
5. `risk.py` silinecek, `risks.py` canonical kalacak

**Takım seed:** `teams.py` POST'ta yeni takım oluşturulunca 4 varsayılan kolon ekle:
Yapılacaklar (0), Devam Ediyor (1), İncelemede (2), Tamamlandı (3)

### Grup 2 — Bildirimler & Aktivite (SONRA)

| Model | Kritik Alanlar |
|-------|---------------|
| `Notification` | `team_id`, `user_id` FK, `message`, `type`, `is_read` bool |
| `ActivityLog` | `team_id`, `user_id` FK, `action`, `entity_type`, `entity_id`, `metadata` JSON |

### Grup 3 — Ertelenmiş (DOKUNMA)

`TimeEntry`, `Sprint`, `MoodEntry`, `Reward`, `SkillTree`, `Export` — şimdilik JSON'da kalsın.
`data_store.py` **Grup 3 tamamlanana kadar silinmeyecek.**

---

## Başlamadan Önce Kontrol

Backend çalışıyor mu:
```bash
curl http://localhost:8000/api/teams -H "Authorization: Bearer GECERSIZ"
# Beklenen: {"detail":"Could not validate credentials"} → backend ayakta
```

---

## Dikkat Edilecekler

- Boş state'te crash yok — tüm list endpoint'ler veri yoksa `[]` dönsün
- Frontend'de URL değişikliği yok
- `data_store.py` Grup 3 bitmeden silinmeyecek
- `tags` alanı `ARRAY` değil `JSON` tipinde saklanacak
