# 🎯 1.5 Saat Sprint Görevleri (4 Kişi İçin)

**Tarih**: 2026-03-13  
**Sprint Süresi**: 1.5 saat × 4 kişi  
**Toplam İş Yükü**: 6 saat

---

## 👤 Görev 1: Frontend Dashboard & Modal Entegrasyonu
**Sorumlu**: Frontend Developer (Kişi 1)  
**Süre**: 1.5 saat  
**Seviye**: Orta

### Yapılacaklar
- ✅ Dashboard modal syntax hatası FİXLENDİ (zaten tamamlandı)
- [x] Modal açılıp kapanıyor mu test et
- [x] "İş Akışı" kartına tıkla, modal açılıyor mu kontrol et
- [x] "Tam Görünüme Geç" butonunun /workflow sayfasına götürüp götürmediğini test et
- [x] Modal overlay kapanışını test et (dışına tıkla)
- [x] X butonunun kapatıp kapatmadığını kontrol et
- [x] Responsive test et (mobil)
- [x] Browser console'da error yok mu kontrol et

### Kabul Kriterleri
- Modal hatasız açılıyor ve kapanıyor
- Tüm butonlar çalışıyor
- Responsive tasarım doğru
- Console error yok

### Delivery
- Screenshot: Modal açık durumun
- Browser console output (hatasız)

---

## 🔧 Görev 2: Teams API & CRUD Endpoints
**Sorumlu**: Backend Developer (Kişi 2)  
**Süre**: 1.5 saat  
**Seviye**: Yüksek (API)

### Yapılacaklar
- [x] `backend/app/services/team_service.py` oluştur (boş Template)
- [x] Teams CRUD endpoint'lerini test et:
  - `GET /api/v1/teams` - tüm takımları listele
  - `POST /api/v1/teams` - yeni takım oluştur
  - `GET /api/v1/teams/{id}` - tek takım detayı
  - `PUT /api/v1/teams/{id}` - takım güncelle
  - `DELETE /api/v1/teams/{id}` - takım sil
- [x] Postman/curl ile her endpoint'i test et
- [x] Hata durumlarını test et (401, 403, 404, 422)
- [x] Response formatlarını kontrol et

### Kabul Kriterleri
- 5 endpoint de çalışıyor
- Status kodları doğru (200, 201, 400, 404, 500 vb)
- Error handling var
- Database'e veri kaydediliyor

### Delivery
- API test sonuçları (Postman export veya curl log)
- Endpoint başarı oranı raporu

---

## 📋 Görev 3: Tasks API Service Layer
**Sorumlu**: Backend Developer (Kişi 3)  
**Süre**: 1.5 saat  
**Seviye**: Yüksek (iş mantığı)

### Yapılacaklar
- [x] `backend/app/services/task_service.py` oluştur
- [x] Temel business logic metodları:
  - `create_task(team_id, data)` - görev oluştur
  - `get_task(task_id)` - görev getir
  - `list_tasks(team_id, filters)` - görevleri listele (filtreli)
  - `update_task_status(task_id, status)` - durumu güncelle
  - `assign_task(task_id, user_id)` - görevi kullanıcıya ata
- [x] Unit testler yaz (test_task_service.py)
- [x] Edge case'leri test et:
  - Eksik alanlar (validation)
  - Yanlış team_id
  - Yanlış status değerleri

### Kabul Kriterleri
- 6 metod implement edilmiş
- Unit testler yazılmış
- %80+ test coverage
- Tüm testler pass

### Delivery
- task_service.py dosyası
- test_task_service.py dosyası
- Test sonuçları (coverage report)

---

## 🗄️ Görev 4: Database Models & Migrations
**Sorumlu**: Database/DevOps (Kişi 4)  
**Süre**: 1.5 saat  
**Seviyey**: Orta (SQL)

### Yapılacaklar
- [x] Models'ı inceleme:
  - `backend/app/models/task.py` - tam mı?
  - `backend/app/models/team.py` - relationships doğru mu?
  - `backend/app/models/user.py` - user_id references var mı?
- [x] Migration'ları çalıştır:
  ```bash
  cd backend
  alembic upgrade head
  ```
- [x] İlk migration'ı oluştur (eğer yoksa):
  ```bash
  alembic revision --autogenerate -m "initial_schema"
  alembic upgrade head
  ```
- [x] Database table'larını kontrol et:
  - users tablo var mı?
  - teams tablo var mı?
  - tasks tablo var mı?
  - relationships doğru mu (foreign keys)?
- [x] Test veri ekle (seed.py yaz veya SQL)
- [x] pgAdmin/psql ile verification yap

### Kabul Kriterleri
- Migration başarıyla çalıştı
- Tüm table'lar oluştu
- Foreign keys doğru
- Test veri var
- Database bağlantı stable

### Delivery
- Migration log (terminal output)
- Schema diagram veya `\d` output (psql)
- Test data sayısı raporu

---

## 🎬 Başlangıç Checklist

Görevlere başlamadan önce:

- [x] Tüm 4 kişi kod klonladı
- [x] Backend: `pip install -r requirements.txt`
- [x] Frontend: `npm install` in frontend/
- [x] `.env` dosyası ayarlandı (DATABASE_URL, API_URL)
- [x] Backend server başlıyor: `python -m uvicorn app.main:app --reload`
- [x] Frontend server başlıyor: `npm run dev`
- [x] Database çalışıyor (PostgreSQL/SQLite)

---

## 📊 Progress Tracking

| Görev | Kişi | Status | Tamamlama % | Delivery | ✅ |
|-------|------|--------|------------|----------|-----|
| 1. Dashboard Modal | Kişi 1 | 🟢 tamamlandı | 100% | Dosyalar eklendi | [x] |
| 2. Teams API | Kişi 2 | 🟢 tamamlandı | 100% | Test logları eklendi | [x] |
| 3. Tasks Service | Kişi 3 | 🟢 tamamlandı | 100% | Coverage eklendi | [x] |
| 4. DB Migrations | Kişi 4 | 🟢 tamamlandı | 100% | Schema logu eklendi | [x] |

---

## ⏰ Timeline

```
00:00 - 00:05: Kickoff & checklist
00:05 - 01:35: Çalışma (1.5 saat)
01:35 - 01:45: Demo & review
```

---

## 🚀 Sonraki Adımlar (Görev 5)

1.5 saat sonra tüm görevler bittiğinde:
1. **Kişi 1 + 2**: Frontend-Backend integrasyon (Dashboard ↔ Teams API)
2. **Kişi 3 + 4**: Onboarding wizard ve veri flow
