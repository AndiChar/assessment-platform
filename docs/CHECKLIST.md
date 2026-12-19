# Чек-лист по мелким шагам

## Этап 0. Репозиторий и каркас
- [x] GitHub-репозиторий `assessment-platform`
- [x] `.gitignore`
- [x] `README.md`
- [x] `docs/SPEC.md` (v2.1)
- [x] `docs/DECISIONS.md`
- [x] `docs/CHECKLIST.md`
- [x] Каркас Next.js + React + TypeScript
- [x] `tsconfig.json` (алиас `@/* -> ./src/*`)
- [x] `next.config.ts` (`serverExternalPackages`)
- [x] Docker Compose + Dockerfile (Next.js + Ollama + SQLite volume)

## Этап 1. Данные и пул вопросов
- [x] `questions/pool.interview.json` (4 блока × 5 = 20 общих вопросов)
- [x] `questions/pool.roles.json` (5 вопросов под роли)
- [x] `questions/pool.universal.json` / `pool.topics.json` (резерв)
- [x] `questions/README.md`
- [x] `prisma/schema.prisma` (Company, Session, Question, Answer, BlockSummary, Report)
- [x] Миграции SQLite + сид DEMO
- [x] `src/lib/db.ts` (Prisma 7 + better-sqlite3 adapter)
- [x] `src/lib/questions.ts` (20–25 вопросов, ролевой матчинг)
- [x] `src/lib/quickReplies.ts` (чипы быстрых ответов)

## Этап 2. Вход и сессия
- [x] `/start`: компания обязательна (код или название), отдел/должность опциональны
- [x] Мотивационный блок на `/start`
- [x] Поиск компании по коду или названию + автосоздание новой
- [x] `POST /api/session` + httpOnly-cookie
- [x] `GET /api/session/current` + продолжение сессии по cookie
- [x] Сброс cookie после завершения

## Этап 3. Движок интервью
- [x] `POST /api/session/[id]/answer`
- [x] Формы open / choice / scale + чипы + пропуск вопроса
- [x] Прогресс-карта из 6 этапов
- [x] Плавный прогресс-бар загрузки при ответе

## Этап 4. ИИ (Ollama)
- [x] `src/lib/ollama.ts`, `qwen2.5-coder:14b`
- [x] Резюме блока каждые 5 вопросов
- [x] Финальный JSON-отчёт (`src/lib/report.ts`)
- [x] Форма подтверждения сводки (`SummaryConfirmation` + `/feedback`)
- [x] Адаптивные уточняющие вопросы (максимум 1 уточнение на вопрос; LLM не вызывается на развёрнутые ответы)

## Этап 5. Инсайты и геймификация
- [x] Прогресс-карта 6 этапов
- [x] `src/lib/insights.ts` + карточка инсайта
- [x] Консервативная оценка часов (1–5 ч/нед, «ориентировочно»)

## Этап 6. Отчёт и экспорт
- [x] Генерация `Report.payload`
- [x] `/admin/reports` — все сессии
- [x] `/admin/companies/[code]` — сводка по компании + разбивка по отделам и ролям
- [x] Экспорт каждой анкеты в DOCX и PDF (через печать)
- [x] Сводный DOCX/PDF по компании
- [x] Basic Auth (`src/proxy.ts`) на `/admin/*` и `/api/report/export/*`

## Этап 7. Деплой и пилот
- [x] `Dockerfile`, `.dockerignore`, `docker-compose.yml`
- [ ] Прогон `docker compose up -d --build` на сервере/VPS
- [ ] Загрузка модели в контейнер Ollama
- [ ] HTTPS + домен (Nginx/Caddy)
- [ ] Пилот: 1 компания, 3–5 человек, замеры и правки
