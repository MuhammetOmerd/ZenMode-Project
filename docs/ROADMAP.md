# 🗺️ ZenTeam Geliştirme Yol Haritası

Bu belge, her modül için hangi dosyalarda değişiklik yapılacağını, nelere dikkat edilmesi gerektiğini ve öncelik sırasını detaylı olarak açıklar.

---

## 📌 Öncelik Sırası

```
1. Auth & Users (Tamamlandı - Temel yapı mevcut)
2. Teams (Temel CRUD)
3. Onboarding (Anket sistemi)
4. Task Assignment + AI (Asıl değer)
5. Daily Reports + AI (Asıl değer)
6. Team Profiles + AI
7. Rewards System
8. Risk Simulator + AI
```

---

## 1️⃣ Auth & Users Modülü ✅

**Durum**: Temel yapı hazır, form validasyonu ve hata yönetimi eklenmeli.

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `frontend/src/app/login/page.tsx` | Form submit, API entegrasyonu, hata gösterimi | 🔴 High |
| `frontend/src/app/register/page.tsx` | Zod validation, API entegrasyonu | 🔴 High |
| `frontend/src/stores/auth-store.ts` | Login sonrası redirect, persist kontrolü | 🟡 Medium |

### Dikkat Edilecekler

- Token'ı hem localStorage hem Zustand'da tut
- JWT expire kontrolü yap
- Protected route middleware ekle

---

## 2️⃣ Teams Modülü

**Bağımlılık**: Auth modülü

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/api/v1/teams.py` | CRUD implementasyonu | 🔴 High |
| `backend/app/services/team_service.py` | Oluşturulacak - iş mantığı | 🔴 High |
| `backend/app/models/team.py` | Relationship'ler aktif edilecek | 🟡 Medium |
| `frontend/src/app/(dashboard)/team/page.tsx` | Üye listesi, ekleme modal | 🔴 High |
| `frontend/src/hooks/use-team.ts` | React Query hooks | 🟡 Medium |

### Dikkat Edilecekler

- Bir kullanıcı birden fazla takımda olabilir
- Takım rolleri (owner, admin, member) kontrolü
- Takım silme işleminde cascade kontrol

---

## 3️⃣ Onboarding Modülü

**Bağımlılık**: Auth, Teams

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `frontend/src/app/onboarding/page.tsx` | Multi-step wizard, form state | 🔴 High |
| `backend/app/api/v1/onboarding.py` | Yeni dosya - anket kaydetme | 🔴 High |
| `backend/app/schemas/onboarding.py` | Yeni dosya - anket şemaları | 🟡 Medium |
| `backend/app/models/team.py` | `onboarding_answers` JSON alanı kullanılacak | 🟢 Low |

### Dikkat Edilecekler

- Sektör seçimine göre şablon yükleme
- Adım adım ilerleme (wizard pattern)
- Sonradan düzenleme imkanı

---

## 4️⃣ Görev Ataması Modülü (AI) ⭐

**Bağımlılık**: Teams, Profiles (kısmen)

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/api/v1/tasks.py` | Tüm endpoint'ler implement | 🔴 High |
| `backend/app/services/task_service.py` | Oluşturulacak | 🔴 High |
| `backend/app/ai/prompts/task_analysis.py` | Yeni - görev analiz prompt'u | 🔴 High |
| `backend/app/ai/prompts/skill_matching.py` | Yeni - beceri eşleştirme | 🔴 High |
| `backend/app/ai/client.py` | OpenAI client wrapper | 🔴 High |
| `backend/app/workers/ai_tasks.py` | `calculate_skill_match` implement | 🟡 Medium |
| `frontend/src/app/(dashboard)/tasks/page.tsx` | Task listesi, oluşturma modal | 🔴 High |
| `frontend/src/components/tasks/task-card.tsx` | Yeni - görev kartı | 🟡 Medium |
| `frontend/src/components/tasks/ai-suggestions.tsx` | Yeni - AI önerileri panel | 🟡 Medium |

### AI Akışı

```
1. Yönetici görev oluşturur
2. AI görev içeriğini analiz eder
3. Ekip üyelerinin profillerini çeker
4. Skill matching puanları hesaplar
5. Önerileri döndürür
```

### Dikkat Edilecekler

- AI çağrılarını async yap (Celery)
- Rate limiting için cache kullan
- Yöneticinin AI önerisini reddetmesini logla (öğrenme için)

---

## 5️⃣ Gün Sonu Değerlendirme Modülü (AI) ⭐

**Bağımlılık**: Tasks, Teams

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/api/v1/daily_reports.py` | Tüm endpoint'ler | 🔴 High |
| `backend/app/services/daily_report_service.py` | Oluşturulacak | 🔴 High |
| `backend/app/ai/prompts/report_validation.py` | Yeni - rapor doğrulama prompt'u | 🔴 High |
| `backend/app/workers/ai_tasks.py` | `analyze_daily_report` implement | 🔴 High |
| `frontend/src/app/(dashboard)/daily-report/page.tsx` | Form, görev seçimi | 🔴 High |
| `frontend/src/components/reports/ai-feedback.tsx` | Yeni - AI geri bildirim | 🟡 Medium |

### AI Mantığı

```
1. Kullanıcı rapor gönderir
2. AI eksik detayları tespit eder
   - "Çalıştım" → yetersiz
   - Zaman bilgisi eksik mi?
   - Hangi görevde çalışıldı?
3. Puanlama yapar (0-100)
4. İyileştirme önerileri sunar
```

### Dikkat Edilecekler

- Günde tek rapor kontrolü
- Geçmiş günler için rapor girilemez (veya uyarı)
- Rapor sonradan düzenlenebilir mi? (Policy kararı)

---

## 6️⃣ Ekip Üye Profili Modülü (AI)

**Bağımlılık**: Tasks, Daily Reports

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/models/profile.py` | Yeni model oluştur | 🔴 High |
| `backend/app/api/v1/profiles.py` | Tüm endpoint'ler | 🔴 High |
| `backend/app/services/profile_service.py` | Oluşturulacak | 🔴 High |
| `backend/app/ai/agents/profile_analyzer.py` | Yeni - profil analiz agent | 🟡 Medium |
| `frontend/src/app/(dashboard)/team/[userId]/page.tsx` | Yeni - profil detay sayfası | 🟡 Medium |
| `frontend/src/components/profiles/skill-chart.tsx` | Yeni - beceri grafiği | 🟢 Low |

### Dikkat Edilecekler

- İlk başta veri eksik olacak (cold start)
- Görev tamamlama sürelerini otomatik hesapla
- Ekip lideri notlarını AI analiz etsin

---

## 7️⃣ Ödül ve Teşvik Modülü

**Bağımlılık**: Tasks, Daily Reports, Profiles

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/api/v1/rewards.py` | Tüm endpoint'ler | 🟡 Medium |
| `backend/app/services/reward_service.py` | Oluşturulacak | 🟡 Medium |
| `backend/app/workers/ai_tasks.py` | `award_badges` implement | 🟡 Medium |
| `frontend/src/app/(dashboard)/rewards/page.tsx` | Rozetler, liderlik tablosu | 🟡 Medium |
| `frontend/src/components/rewards/badge-card.tsx` | Yeni - rozet kartı | 🟢 Low |
| `frontend/src/components/rewards/leaderboard.tsx` | Yeni - sıralama tablosu | 🟢 Low |

### Rozet Kuralları (Örnek)

```python
BADGE_RULES = {
    "fast_solver": {
        "condition": "3 görevi süresinden önce tamamla",
        "points": 50
    },
    "team_player": {
        "condition": "Aynı hafta 5 farklı kişiyle çalış",
        "points": 75
    },
    "consistent_performer": {
        "condition": "30 gün boyunca dailiy report gir",
        "points": 100
    }
}
```

### Dikkat Edilecekler

- Ödül enflasyonu önleme (tier sistemi)
- Decay mekanizması (rozetler zaman içinde devalüe olabilir mi?)
- Custom kurallar ekleme imkanı

---

## 8️⃣ Risk Simülatörü Modülü (AI)

**Bağımlılık**: Tasks, Profiles (tamamlanmış olmalı)

### Değiştirilecek Dosyalar

| Dosya | Yapılacak | Öncelik |
|-------|-----------|---------|
| `backend/app/models/risk.py` | Yeni model | 🟡 Medium |
| `backend/app/api/v1/risks.py` | Tüm endpoint'ler | 🟡 Medium |
| `backend/app/services/risk_service.py` | Oluşturulacak | 🟡 Medium |
| `backend/app/ai/agents/risk_analyzer.py` | Yeni - risk analiz agent | 🟡 Medium |
| `frontend/src/app/(dashboard)/risks/page.tsx` | Risk dashboard | 🟡 Medium |
| `frontend/src/components/risks/critical-path.tsx` | Kritik yol görselleştirme | 🟢 Low |

### Dikkat Edilecekler

- Yeterli veri olmadan anlamsız sonuçlar çıkar
- Kullanıcıya "yeterli veri yok" mesajı göster
- Simülasyon sonuçlarını cache'le

---

## 🔧 Ortak AI Altyapısı

Bu dosyalar tüm AI modüllerinde kullanılacak:

| Dosya | Açıklama |
|-------|----------|
| `backend/app/ai/client.py` | OpenAI API wrapper, rate limiting, retry |
| `backend/app/ai/embeddings.py` | Text embedding ve ChromaDB entegrasyonu |
| `backend/app/ai/prompts/base.py` | Temel prompt template'leri |
| `backend/app/core/cache.py` | Redis cache yardımcıları |

---

## 📊 Migration Sırası

```bash
# 1. İlk migration (users, teams, team_members)
alembic revision --autogenerate -m "initial_schema"
alembic upgrade head

# 2. Tasks migration
alembic revision --autogenerate -m "add_tasks"

# 3. Daily reports migration
alembic revision --autogenerate -m "add_daily_reports"

# 4. Profiles migration
alembic revision --autogenerate -m "add_user_profiles"

# 5. Rewards migration
alembic revision --autogenerate -m "add_rewards"

# 6. Risk assessments migration
alembic revision --autogenerate -m "add_risk_assessments"
```

---

## 🧪 Test Stratejisi

Her modül için:

1. Unit testler (`backend/tests/test_services/`)
2. API testler (`backend/tests/test_api/`)
3. Frontend component testler (opsiyonel)
4. E2E testler (Faz 2)

---

## ⏱️ Tahmini Süre

| Modül | Tahmini Süre |
|-------|--------------|
| Auth form completion | 1-2 gün |
| Teams CRUD | 2-3 gün |
| Onboarding wizard | 2-3 gün |
| Task Assignment + AI | 5-7 gün |
| Daily Reports + AI | 4-5 gün |
| Team Profiles + AI | 3-4 gün |
| Rewards System | 3-4 gün |
| Risk Simulator | 4-5 gün |
| **TOPLAM** | **25-35 gün** |
