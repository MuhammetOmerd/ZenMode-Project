# ZenTeam

🎮 Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi

## Hızlı Başlangıç

### Gereksinimler

- Docker & Docker Compose
- Git

### Kurulum

```bash
# Repository'yi klonla
git clone <repo-url>
cd zenteam

# .env dosyasını oluştur
cp .env.example .env
# .env dosyasındaki değerleri düzenle (özellikle OPENAI_API_KEY)

# Docker ile başlat
docker-compose up --build
```

### Erişim

- Frontend: <http://localhost:3000>
- Backend API: <http://localhost:8000>
- API Docs: <http://localhost:8000/docs>

## Proje Yapısı

```
zenteam/
├── backend/          # FastAPI Backend
├── frontend/         # Next.js Frontend  
├── docs/             # Dokümantasyon
├── docker-compose.yml
├── Makefile         # Kolay komutlar
└── VERSION.md       # Versiyon kontrolü
```

## Geliştirme

```bash
# Development mode
make dev

# Logları görüntüle
make logs

# Migration oluştur
make migrate-new msg="migration_name"

# Migration uygula
make migrate

# Backend shell
make shell
```

## Modüller

1. **Gün Sonu Değerlendirme** - AI destekli günlük rapor analizi
2. **Görev Ataması** - AI ile skill matching
3. **Ekip Profilleri** - Performans analizi
4. **Risk Simülatörü** - Proaktif risk tahmini
5. **Ödül Sistemi** - Gamification

## Dokümantasyon

- [Geliştirme Yol Haritası](docs/ROADMAP.md)
- [Versiyon Geçmişi](VERSION.md)

## Lisans

Proprietary - All rights reserved
