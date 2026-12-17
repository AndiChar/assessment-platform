# Чек-лист по мелким шагам

## Этап 0. Репозиторий и каркас
- [x] Создать GitHub-репозиторий `assessment-platform`
- [x] Добавить `.gitignore`
- [x] `README.md`
- [x] `docs/SPEC.md` (v2.1)
- [x] `docs/DECISIONS.md`
- [x] `docs/CHECKLIST.md`
- [x] Каркас Next.js + React + TypeScript
- [ ] Docker Compose + Ollama (отложено до этапа 4 — ИИ)

## Этап 1. Данные и пул вопросов
- [x] `questions/pool.universal.json`
- [x] `questions/pool.roles.json`
- [x] `questions/pool.topics.json`
- [x] `questions/README.md`
- [x] `prisma/schema.prisma` — Company, Session, Question, Answer, BlockSummary, Report
- [x] Первая миграция SQLite (`npx prisma migrate dev --name init`)
- [x] Сид тестовой компании DEMO (`prisma/seed.mjs`)
- [x] `src/lib/db.ts` — Prisma Client 7 + better-sqlite3 adapter
- [ ] Расширить пул до 30–40 вопросов (перед пилотом)

## Этап 2. Вход и сессия
- [x] Страница `/start`: компания, отдел, должность (ручной ввод тоже)
- [x] `POST /api/session`: создание Session + httpOnly-cookie
- [x] Заглушка `/session/[id]`
- [ ] Восстановление сессии по cookie при повторном заходе

## Этап 3. Движок интервью (без ИИ, на пуле)
- [ ] `src/lib/questions.ts` — загрузка пулов
- [ ] `POST /api/session/[id]/answer` — сохранение ответа, сдвиг шага
- [ ] `QuestionForm` — рендер open/choice/scale
- [ ] Обновить `/session/[id]` под текущий вопрос
- [ ] Прогресс-карта: 6 этапов
- [ ] Проверка: сессия проходит от начала до конца без ИИ

## Этап 4. Подключение ИИ (Ollama)
- [ ] Docker Compose: Ollama
- [ ] `src/lib/ollama.ts`
- [ ] Резюме блока после 5 ответов
- [ ] Уточняющие вопросы
- [ ] Пропуск закрытых тем

## Этап 5. Инсайты и геймификация
- [ ] `insights.ts`
- [ ] Карточки инсайтов
- [ ] Счётчик сэкономленных часов
- [ ] «Паспорт отдела»

## Этап 6. Отчёт и экспорт
- [ ] Генерация `Report.payload`
- [ ] `/admin/reports`
- [ ] Экспорт PDF/DOCX

## Этап 7. Пилот
- [ ] 1 компания, 3–5 человек
- [ ] Замеры и правки
