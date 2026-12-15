# Принятые решения (ADR)

## 1. Ollama только внутри Docker-сети
Порт 11434 не публикуется наружу, Next.js обращается по `http://ollama:11434`.

## 2. Сессия — httpOnly-cookie + server-side хранение
Прогресс восстанавливается по `session_id` из БД, `localStorage` — только кэш.

## 3. Prisma + Postgres (SQLite для локалки)
Единая схема для компаний, сессий, ответов и отчётов.

## 4. PDF/DOCX генерируются на сервере
Headless Chromium для PDF, библиотека `docx` для DOCX.
