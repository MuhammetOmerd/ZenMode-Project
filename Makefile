.PHONY: dev stop logs test migrate shell frontend-shell clean db-local db-supabase migrate-supabase

# Start all services in development mode
dev:
	docker-compose up --build

# Start in detached mode
dev-d:
	docker-compose up --build -d

# Stop all services
stop:
	docker-compose down

# View logs
logs:
	docker-compose logs -f

# View specific service logs
logs-backend:
	docker-compose logs -f backend

logs-frontend:
	docker-compose logs -f frontend

# Run backend tests
test:
	docker-compose exec backend pytest -v

# Run frontend tests
test-frontend:
	docker-compose exec frontend npm test

# Database migrations
migrate:
	docker-compose exec backend alembic upgrade head

# Create new migration
migrate-new:
	@read -p "Migration message: " msg; \
	docker-compose exec backend alembic revision --autogenerate -m "$$msg"

# Shell into backend
shell:
	docker-compose exec backend bash

# Shell into frontend
frontend-shell:
	docker-compose exec frontend sh

# Clean everything (including volumes)
clean:
	docker-compose down -v --remove-orphans
	docker system prune -f

# Rebuild specific service
rebuild-backend:
	docker-compose up --build -d backend

rebuild-frontend:
	docker-compose up --build -d frontend

# Initial setup
init:
	cp .env.example .env
	@echo "Please edit .env file with your settings"

# ─── Database Environment Switching ──────────────────────────────────
# Local PostgreSQL'e geç (Docker ile çalışan zenteam DB)
db-local:
	@cp backend/.env.local backend/.env
	@echo "✓ Local PostgreSQL aktif  →  localhost:5432/zenteam"

# Supabase'e geç
db-supabase:
	@if [ ! -f backend/.env.supabase ]; then \
		cp backend/.env.supabase.example backend/.env.supabase; \
		echo ""; \
		echo "⚠  backend/.env.supabase oluşturuldu."; \
		echo "   Dosyayı aç, [YOUR-PASSWORD] ve [YOUR-PROJECT-REF] değerlerini gir."; \
		echo "   Sonra tekrar 'make db-supabase' çalıştır."; \
	else \
		cp backend/.env.supabase backend/.env; \
		echo "✓ Supabase aktif  →  $(shell grep DATABASE_URL backend/.env.supabase | cut -d@ -f2 | cut -d/ -f1)"; \
	fi

# Supabase üzerinde migration çalıştır (backend/.env.supabase'i okur)
migrate-supabase:
	@if [ ! -f backend/.env.supabase ]; then \
		echo "✗ backend/.env.supabase bulunamadı. Önce 'make db-supabase' çalıştır."; \
		exit 1; \
	fi
	@echo "▶ Supabase migration başlatılıyor..."
	@cd backend && set -a && . .env.supabase && set +a && alembic upgrade head
	@echo "✓ Migration tamamlandı."
