.PHONY: help install dev build test lint format clean docker-up docker-down docker-build docker-logs

help: ## Show this help message
	@echo 'Usage: make [target]'
	@echo ''
	@echo 'Available targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  %-20s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install all dependencies
	npm install
	cd backend && npm install
	cd frontend && npm install

dev-backend: ## Start backend in development mode
	cd backend && npm run dev

dev-frontend: ## Start frontend in development mode
	cd frontend && npm run dev

build: ## Build both frontend and backend
	cd backend && npm run build
	cd frontend && npm run build

test: ## Run all tests
	cd backend && npm test
	cd frontend && npm test

test-backend: ## Run backend tests
	cd backend && npm test

test-frontend: ## Run frontend tests
	cd frontend && npm test

test-coverage: ## Run tests with coverage
	cd backend && npm run test:coverage
	cd frontend && npm run test:coverage

lint: ## Lint all code
	cd backend && npm run lint
	cd frontend && npm run lint

lint-fix: ## Lint and fix all code
	cd backend && npm run lint:fix
	cd frontend && npm run lint:fix

format: ## Format all code with Prettier
	npm run format

clean: ## Clean all build artifacts and dependencies
	rm -rf node_modules
	rm -rf backend/node_modules backend/dist
	rm -rf frontend/node_modules frontend/.next frontend/out

docker-build: ## Build Docker images
	docker-compose build

docker-up: ## Start all Docker services
	docker-compose up -d

docker-down: ## Stop all Docker services
	docker-compose down

docker-down-volumes: ## Stop all Docker services and remove volumes
	docker-compose down -v

docker-logs: ## View Docker logs
	docker-compose logs -f

docker-dev-up: ## Start development Docker services
	docker-compose -f docker-compose.dev.yml up -d

docker-dev-down: ## Stop development Docker services
	docker-compose -f docker-compose.dev.yml down

docker-dev-logs: ## View development Docker logs
	docker-compose -f docker-compose.dev.yml logs -f
