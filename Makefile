.PHONY: dev stop logs test migrate shell frontend-shell clean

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
