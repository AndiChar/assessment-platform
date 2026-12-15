# Assessment Platform

Самостоятельный анонимный аудит компании перед внедрением AI-TaskFlow.
Человек указывает только отдел и должность, проходит адаптивное интервью с ИИ,
на выходе — отчёт для руководителя и структурированная анкета для Andi.

## Стек

- **Next.js (App Router)** — интерфейс и API
- **Ollama** — локальная LLM, данные компаний не уходят в облачные API
- **Prisma + Postgres (SQLite для локальной разработки)** — компании, сессии, ответы
- **Docker Compose** — Ollama и Next.js в одной сети, порт Ollama не публикуется наружу
- **PDF/DOCX** — генерация на сервере

## Быстрый старт

```bash
cp .env.example .env
docker compose up -d
docker compose exec ollama ollama pull mistral
npm install
npx prisma migrate dev
npm run dev
