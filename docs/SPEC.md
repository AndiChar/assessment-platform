.1. Архитектура и стек — уточнения
Next.js (App Router) + Ollama + Prisma + Postgres/SQLite. Ollama поднимается отдельным контейнером, Next.js обращается к нему по внутреннему адресу http://ollama:11434; наружу порт Ollama не публикуется, чтобы не было доступа к локальной LLM без авторизации. Для продакшена имеет смысл добавить healthcheck и depends_on: condition: service_healthy, иначе первые запросы к ИИ могут упасть, пока модель ещё не загружена.

Модель под интервью: на роль ведущего достаточно 7–13B-модели в квантизованном формате (Mistral Nemo 12B, Qwen2.5, Llama 3.2 и т.п.), она тянет уточняющие вопросы и короткие резюме блоков. Для финальной аналитики по компании можно использовать модель побольше, но это не обязательно на старте.

1.2. Анонимность — техническая реализация
Ключевое требование: в БД нет имён, email, IP, user-agent. Идентификация сессии — только через подписанный httpOnly-cookie с session_id (или одноразовый код/ссылку). Никаких person-таблиц, никакого contactId — в отличие от классических survey-схем, где респондент привязывается к контакту. Cookie живёт, например, 7 дней; если человек вернулся по той же ссылке/коду — сессия восстанавливается по session_id из cookie, а не по логину.

Важно: не полагаться только на localStorage для восстановления прогресса. Если пользователь откроет ссылку в другом браузере или почистит хранилище, прогресс потеряется. Минимально надёжный вариант — server-side сохранение session_id → текущий блок, ответы, позиция в БД, а cookie только как ключ. localStorage можно использовать как быстрый кэш поверх этого, но не как единственный источник правды.

1.3. Модель данных (Prisma, стартовый набор)
prisma
model Company {
  id        String   @id @default(cuid())
  name      String
  code      String   @unique   // код/ссылка для входа
  industry  String?
  createdAt DateTime @default(now())
  sessions  Session[]
}

model Session {
  id          String   @id @default(cuid())
  companyId   String
  department  String
  role        String
  status      String   @default("in_progress") // in_progress | completed | abandoned
  currentStep Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  answers     Answer[]
  blocks      BlockSummary[]
  report      Report?
}

model Question {
  id        String   @id @default(cuid())
  companyId String?  // null = универсальный вопрос из пула
  topic     String   // real_day | time_sinks | errors | automation | documents | limits
  role      String?  // null = для всех ролей
  text      String
  type      String   // open | choice | scale
  followUp  Json?    // правила уточнений
  isActive  Boolean  @default(true)
}

model Answer {
  id         String   @id @default(cuid())
  sessionId  String
  questionId String
  raw        String   // ответ как ввёл человек
  aiProbe    String?  // уточняющий вопрос ИИ, если был
  createdAt  DateTime @default(now())
}

model BlockSummary {
  id        String   @id @default(cuid())
  sessionId String
  block     Int
  summary   String   // «вот что я понял»
  insight   Json?    // карточка инсайта, сэкономленные часы
}

model Report {
  id        String   @id @default(cuid())
  sessionId String   @unique
  payload   Json     // структура отчёта для руководителя
  createdAt DateTime @default(now())
}
department и role — строки, а не справочники на старте: человек может ввести вручную, если его нет в списке. Позже можно добавить нормализацию.

1.4. Адаптивность интервью — как не уйти в «болтовню»
Практика показывает: если просто отправлять историю чата в LLM и просить «дозадавать вопросы», появляется дрейф контекста, галлюцинированные поля и высокая задержка. Поэтому механика такая:

База — пул проверенных вопросов, сгруппированных по темам и ролям.

ИИ выбирает следующий вопрос из пула (или генерирует уточнение к уже заданному), а не сочиняет интервью с нуля.

После каждого блока (≈5 вопросов) ИИ формирует короткое резюме и решает: тема закрыта → идём дальше; ответ размытый → 1–2 уточняющих вопроса; тема уже покрыта в предыдущих ответах → пропускаем.

Если человек несколько раз уходит от вопроса, система мягко завершает ветку и не давит.

Это даёт управляемость и воспроизводимость, которых не будет при «чистом» чате с LLM.

1.5. Геймификация — что реально входит в MVP
Не всё сразу. В первый релиз имеет смысл включить:

Прогресс-карту из 6 этапов: «Знакомство → Мой день → Боли → Документы → Ограничения → Итог».

Карточку инсайта после блока: «Ты тратишь ~6 ч/нед на согласования — это 3-я по величине рутина в отделе».

Счётчик сэкономленных часов — накопительный, по мере ответов.

Финальный «паспорт отдела» — карточка с итогами, которую можно скачать.

Бейджи, анонимный рейтинг отделов и микро-анимации — во вторую очередь. Рейтинг отделов особенно осторожно: в небольших компаниях «отдел из 3 человек» может деанонимизироваться по должности, поэтому его лучше не включать по умолчанию.

1.6. Экспорт отчётов
PDF и DOCX генерируются на сервере, не в браузере. Для PDF можно использовать headless Chromium (puppeteer-core) с отдельным HTML-шаблоном отчёта, для DOCX — библиотеку вроде docx или конвертацию из Markdown/HTML. Важно: экспорт не должен тянуть в шаблон сырые ответы с потенциальными персональными данными, если они случайно туда попали; на этапе генерации отчёта — только агрегированные формулировки.

1.7. Что явно вне scope v1
Голосовой ввод.

Мультиязычность (только русский).

Сложная ролевая модель доступа (админ/менеджер/респондент) — на старте достаточно кода компании и админ-ключа для выгрузки.

Реальное «соревнование» отделов.

Интеграция с TaskFlow (пока только черновик задачника в отчёте).

2. Структура репозитория
text
assessment-platform/
├── README.md
├── docs/
│   ├── SPEC.md                  # это ТЗ, v2.1
│   ├── ARCHITECTURE.md          # схема потоков данных
│   └── DECISIONS.md             # ADR: почему Ollama, почему cookie, почему Prisma
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   ├── start/page.tsx           # выбор компании / отдела / должности
│   │   │   └── session/[sessionId]/page.tsx  # интервью
│   │   ├── admin/
│   │   │   └── reports/page.tsx         # выгрузка для Andi
│   │   └── api/
│   │       ├── session/route.ts
│   │       ├── answer/route.ts
│   │       ├── ai/next-question/route.ts
│   │       └── report/export/route.ts
│   ├── lib/
│   │   ├── db.ts
│   │   ├── ollama.ts
│   │   ├── interview-engine.ts          # выбор вопроса, адаптация, резюме блока
│   │   ├── insights.ts                  # расчёт часов, карточки инсайтов
│   │   └── export.ts                    # PDF/DOCX
│   └── components/
│       ├── ProgressMap.tsx
│       ├── InsightCard.tsx
│       └── HoursCounter.tsx
├── questions/
│   ├── pool.universal.json
│   ├── pool.roles.json
│   ├── pool.topics.json
│   └── README.md                        # как добавлять вопросы
├── docker-compose.yml
├── .env.example
└── package.json
Папка questions/ — отдельно от src/, чтобы пул можно было править без деплоя кода и позже вынести в БД/админку.
