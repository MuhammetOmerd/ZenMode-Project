# ZenTeam

🎮 Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi

## Hızlı Başlangıç

```bash
# Klonla ve başlat
git clone <repo-url>
cd zenteam
cp .env.example .env
docker-compose up --build
```

Açılınca:

- Frontend: <http://localhost:3000>
- API Docs: <http://localhost:8000/docs>

> **Not**: Migration'lar otomatik çalışır, ekstra komut gerekmez.

## Geliştirme Komutları

```bash
make dev          # Başlat
make stop         # Durdur
make logs         # Logları gör
make migrate-new msg="migration_name"  # Yeni migration
make shell        # Backend shell
```

## Yeni Migration Oluşturma

Model değişikliği yaptıktan sonra:

```bash
docker-compose exec backend alembic revision --autogenerate -m "açıklama"
docker-compose restart backend
```

## Proje Yapısı

```
zenteam/
├── backend/          # FastAPI
│   ├── app/
│   │   ├── api/v1/   # API routes
│   │   ├── models/   # Database models
│   │   └── schemas/  # Pydantic schemas
│   └── alembic/      # Migrations
├── frontend/         # Next.js
│   └── src/app/      # Pages
├── docs/             # Dokümantasyon
└── docker-compose.yml
```

## Dokümantasyon

- [Geliştirme Yol Haritası](docs/ROADMAP.md)
- [Versiyon Geçmişi](VERSION.md)
