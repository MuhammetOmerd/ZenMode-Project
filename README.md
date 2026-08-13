# 🎯 ZenTeam — Oyunlaştırmalı AI Destekli Takım Yönetim Sistemi

ZenTeam, takım iş birliğini oyunlaştırma, yapay zeka destekli görev önerileri ve gerçek zamanlı izleme ile güçlendiren modern bir yönetim platformudur.

## ✨ Özellikler

### 🔐 Kimlik Doğrulama & Yetkilendirme
- JWT tabanlı güvenli oturum yönetimi
- Kullanıcı kayıt & giriş (Zod validasyonlu)
- Rol tabanlı erişim kontrolü (Admin / Kullanıcı)

### 📊 Dashboard & İzleme
- Gerçek zamanlı takım performans metrikleri
- Sprint planlama ve ilerleme takibi
- Kanban görev tahtası
- Haftalık raporlar ve analitik grafikler
- Takvim entegrasyonu

### 🤖 Yapay Zeka Modülleri
- AI destekli görev atama ve öneri sistemi
- Günlük raporların otomatik analizi
- Risk simülasyonu ve erken uyarı
- Akıllı beceri ağacı ve gelişim önerileri

### 🎮 Oyunlaştırma
- Rozet ve ödül sistemi
- Beceri ağacı (Skill Tree)
- Takım sıralamaları ve liderlik tablosu
- Ruh hali takibi (Mood Tracking)

### 🛡️ Admin Paneli
- Kullanıcı yönetimi (askıya alma, rol atama, toplu işlem)
- Takım yönetimi ve yaşam döngüsü
- Sistem ayarları ve özellik bayrakları (Feature Flags)
- Denetim kayıtları (Audit Logs)
- Güvenlik merkezi
- Kriz modu ve lisans tahmini

### 🔄 Gerçek Zamanlı İletişim
- WebSocket ile canlı bildirimler
- Çevrimiçi durum göstergesi (Presence)
- Duyuru banner sistemi

## 🛠️ Teknoloji Yığını

| Katman | Teknoloji |
|--------|----------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS, Zustand |
| Backend | FastAPI, SQLAlchemy 2.0 (Async), Pydantic v2 |
| Veritabanı | PostgreSQL 15, Alembic (Migration) |
| Önbellek | Redis 7 |
| Kuyruk | Celery |
| AI | LangChain, LangGraph, OpenAI |
| Konteyner | Docker & Docker Compose |
| Gerçek Zamanlı | WebSocket (native) |

## 🚀 Hızlı Başlangıç

### Gereksinimler
- Docker & Docker Compose
- Git

### Kurulum

```bash
# Projeyi klonla
git clone <repo-url>
# veya ZIP olarak indirip açabilirsiniz
cd ZenMode-Project

# Ortam değişkenlerini ayarla
cp .env.example .env

# Servisleri başlat (PostgreSQL, Redis, Backend, Frontend)
docker-compose up --build
```

### Erişim

| Servis | URL |
|--------|-----|
| Frontend | http://localhost:3002 |
| API Docs (Swagger) | http://localhost:8000/docs |
| API ReDoc | http://localhost:8000/redoc |

> **Not**: Migration'lar backend başlatılırken otomatik çalışır.

## 📁 Proje Yapısı

```
ZenMode-Project/
├── backend/                 # FastAPI Backend
│   ├── app/
│   │   ├── api/v1/          # API endpoint'leri (30+ modül)
│   │   ├── models/          # SQLAlchemy veritabanı modelleri
│   │   ├── schemas/         # Pydantic validasyon şemaları
│   │   ├── services/        # İş mantığı katmanı
│   │   ├── core/            # Veritabanı, güvenlik, middleware
│   │   ├── ai_agents/       # AI ajan entegrasyonu
│   │   └── workers/         # Celery arka plan görevleri
│   └── alembic/             # Veritabanı migration'ları
├── frontend/                # Next.js Frontend
│   └── src/
│       ├── app/             # Sayfa rotaları (App Router)
│       ├── components/      # Yeniden kullanılabilir bileşenler
│       ├── stores/          # Zustand durum yönetimi
│       └── lib/             # Yardımcı fonksiyonlar & API istemcisi
├── docs/                    # Proje dokümantasyonu
├── docker-compose.yml       # Tüm servislerin orkestrasyonu
└── Makefile                 # Geliştirme komut kısayolları
```

## 🔧 Geliştirme Komutları

```bash
make dev            # Tüm servisleri başlat
make dev-d          # Arka planda başlat
make stop           # Servisleri durdur
make logs           # Tüm logları izle
make logs-backend   # Backend loglarını izle
make logs-frontend  # Frontend loglarını izle
make test           # Backend testlerini çalıştır
make shell          # Backend shell'e bağlan
make migrate        # Migration'ları uygula
make clean          # Tüm container ve volume'ları temizle
make db-supabase    # Supabase veritabanına geç
```

## 📡 API Endpoint'leri

Tüm endpoint'ler `/api` prefix'i altındadır. Detaylı dökümantasyon için: http://localhost:8000/docs

| Modül | Prefix | Açıklama |
|-------|--------|----------|
| Auth | `/api/auth` | Kimlik doğrulama & JWT |
| Tasks | `/api/tasks` | Görev CRUD & Kanban |
| Teams | `/api/teams` | Takım yönetimi |
| Sprints | `/api/sprints` | Sprint planlama |
| Profiles | `/api/profiles` | Kullanıcı profilleri |
| Dashboard | `/api/dashboard` | Performans metrikleri |
| Rewards | `/api/rewards` | Rozet & ödüller |
| Notifications | `/api/notifications` | Bildirimler |
| Daily Logs | `/api/daily-logs` | Günlük kayıtlar |
| AI Workflow | `/api/ai-task-workflow` | AI görev önerileri |
| Skill Tree | `/api/skill-tree` | Beceri ağacı |
| Risks | `/api/risks` | Risk simülasyonu |
| Admin | `/api/admin` | Yönetim paneli |

## 🗄️ Veritabanı Değiştirme

```bash
# Yerel PostgreSQL (Docker)
make db-local

# Supabase bulut veritabanı
make db-supabase
```

## 📄 Lisans

Bu proje eğitim amaçlı geliştirilmiştir.
