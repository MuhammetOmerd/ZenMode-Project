# ZenMode-Project — Claude Code Handoff Belgesi

Bu belgeyi Claude Code'a yapıştır, devam etmek için yeterli context sağlar.

---

## Proje Hakkında

**ZenMode / ZenTeam** — Türkçe, oyunlaştırılmış bir takım yönetim uygulaması.

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind — `frontend/` klasöründe
- **Backend:** FastAPI + SQLAlchemy (async) + PostgreSQL + Docker Compose — `backend/` klasöründe
- **Çalıştırma:** `.claude/launch.json` dosyasında frontend (port 3000) ve backend (port 8000) konfigürasyonu var

---

## Şu An Ne Yapılıyordu

**Görev:** Backend'i JSON dosyasından gerçek PostgreSQL veritabanına geçirmek + workspace (takım) bazlı veri ayrımı sağlamak.

**Sorun:** `backend/app/data/teamai_data.json` adlı tek bir JSON dosyası tüm veriler için "veritabanı" olarak kullanılıyor. Hiçbir `team_id` filtresi yok, yani tüm takımlar aynı görevleri, aynı workflow verilerini görüyor.

**Hedef:** Her varlık PostgreSQL'de `team_id` ile scope'lanmış olsun. Frontend'de sıfır değişiklik.

---

## Mevcut Altyapı Durumu

PostgreSQL zaten Docker'da çalışıyor ve bağlı:
- `backend/app/core/database.py` — async SQLAlchemy engine (asyncpg)
- `backend/alembic/` — migration sistemi kurulu, 5 migration mevcut
- Zaten SQLAlchemy kullanan endpoint'ler: `auth.py`, `teams.py`, `daily_logs.py`, `daily_reports.py`, `profiles.py`, `rewards.py`, `risks.py`
- Hâlâ JSON kullanan endpoint'ler: `tasks.py`, `columns.py`, `workflow.py`, `dashboard.py`, `risk.py`, `ai.py`, `notifications.py`, `activity.py` + Group 3

---

## Migration Planı (3 Grup)

### Grup 1 — Core + Dashboard + Workflow + Risk (ÖNCE BUNLAR)

**Eklenecek SQLAlchemy modeller:**

| Model | Alanlar |
|-------|---------|
| `Column` | `team_id`, `title`, `position` |
| `Task` (mevcut genişletilir) | `team_id`, `column_id`, `points`, `tags` (JSON), `progress`, `assignee_avatar`, `priority` ekle |
| `WorkflowNode` | `team_id`, `name`, `department_name`, `progress`, `status`, `x`, `y` |
| `WorkflowDependency` | `team_id`, `source_id`, `target_id` |
| `Bottleneck` | `team_id`, `name`, `severity`, `delay_days`, `assigned_to` |
| `DashboardStat` | `team_id`, `key`, `value` (JSON) — UniqueConstraint(`team_id`, `key`) |
| `RiskScenario` | `team_id`, `scenario_type`, `data` (JSON) — UniqueConstraint(`team_id`, `scenario_type`) |
| `AiSuggestion` | `team_id`, `title`, `description`, `impact`, `recommendation` |
| `ProjectVelocity` | `team_id`, `period`, `value` |

**Migration sırası önemli:** `columns` tablosu `tasks`'dan önce oluşturulmalı (FK bağımlılığı).

**Tüm modellere** `Index('ix_<tablo>_team_id', 'team_id')` ekle.

**`risk.py` SİLİNECEK** — `risks.py` canonical dosya.

**Takım oluşturulunca:** `teams.py` POST endpoint'inde yeni takım için 4 varsayılan kolon otomatik seed edilecek:
- Yapılacaklar (pos:0), Devam Ediyor (pos:1), İncelemede (pos:2), Tamamlandı (pos:3)

### Grup 2 — Bildirimler & Aktivite (SONRA BUNLAR)

| Model | Alanlar |
|-------|---------|
| `Notification` | `team_id`, `user_id`, `message`, `type`, `is_read` (bool) |
| `ActivityLog` | `team_id`, `user_id`, `action`, `entity_type`, `entity_id`, `metadata` (JSON) |

### Grup 3 — Ertelenmiş (DOKUNMA)

`TimeEntry`, `Sprint`, `MoodEntry`, `Reward`, `SkillTree`, `Export` — şimdilik JSON'da kalsın.
**`data_store.py` Grup 3 tamamlanana kadar SİLİNMEYECEK.**

---

## Kritik Kurallar

1. **`alembic/env.py`'a her yeni model import ekle** — eklenmezse Alembic tabloları görmez, sessizce başarısız olur
2. **`team_id` query param olarak geçirilecek** — JWT'den implicit çözümleme yok, `risks.py`'daki pattern kullanılacak
3. **Boş state = `[]` dön** — crash yok, frontend boş array'i handle ediyor
4. **Frontend'de değişiklik yok** — URL'ler aynı kalıyor

---

## Detaylı Spec

Tam teknik spec burada:
`docs/superpowers/specs/2026-03-19-json-to-postgres-migration-design.md`

---

## Başlamak İçin

Şu komutu çalıştır ve hazır olduğunu doğrula:

```bash
curl http://localhost:8000/api/teams -H "Authorization: Bearer GECERSIZ_TOKEN"
# Beklenen: {"detail":"Could not validate credentials"} → backend çalışıyor
```

Sonra `superpowers:writing-plans` skill'ini invoke et ve yukarıdaki planı implementation planına dönüştür.
