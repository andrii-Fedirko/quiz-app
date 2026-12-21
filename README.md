# Quiz App / Quizly

**v1.0-mvp · VII семестр · Тема 23**

Quizly — платформа для створення та проходження онлайн-квізів. У MVP є каталог опублікованих квізів, реєстрація й вхід, конструктор, проходження з таймером та автосабмітом, серверний підрахунок балів, розбір результатів, лідерборд і профіль користувача `/me`.

## Технологічний стек

- Монорепозиторій на **npm workspaces**.
- Frontend: **React 19**, **Vite**, **TypeScript**, React Router.
- Backend: **Node.js**, **Express**, **TypeScript**, Helmet, CORS.
- Спільні контракти: **Zod** та TypeScript-пакет `@quiz/shared`.
- Backend і frontend використовують **Supabase**: PostgreSQL та Auth із Bearer JWT. Перевірка токена виконується через Supabase Auth і підтримує актуальні алгоритми підпису, зокрема ES256.

## Структура репозиторію

```text
.
├── apps/
│   ├── api/
│   │   └── src/
│   │       ├── config/       # Конфігурація середовища
│   │       ├── lib/          # Supabase Admin client
│   │       ├── middleware/   # Auth, валідація, помилки
│   │       └── routes/       # quizzes, attempts, users, leaderboard
│   └── web/
│       └── src/
│           ├── auth/         # Auth context
│           ├── components/   # Layout, захист маршрутів, стани UI
│           ├── lib/          # Supabase та API-клієнти
│           └── pages/        # Каталог, редактор, проходження та інші сторінки
├── packages/
│   └── shared/
│       └── src/index.ts      # Спільні Zod-схеми та типи
├── package.json
├── tsconfig.base.json
└── README.md
```

Файлів SQL-міграцій або каталогу `supabase/` у репозиторії немає. База даних і її політики налаштовані в Supabase окремо.

## База даних

MVP використовує наявні таблиці Supabase:

| Таблиця | Призначення |
|---|---|
| `profiles` | Профіль користувача, ім’я для відображення та роль (`user`, `author`, `admin`). |
| `quizzes` | Квізи, власник-автор, опис, часовий ліміт і статус публікації. |
| `questions` | Питання квізу, тип (`single`, `multiple`, `boolean`), бали й порядок. |
| `question_options` | Варіанти відповідей і позначки правильності. |
| `attempts` | Спроба користувача, її статус, час і підсумкові бали. |
| `attempt_answers` | Вибір користувача та серверно обчислена правильність кожної відповіді. |

Supabase Auth видає JWT для автентифікації. API перевіряє Bearer-токен через `supabaseAdmin.auth.getUser(token)`, а маршрути мутацій і спроб перевіряють власника ресурсу. Правильні варіанти не повертаються у звичайній відповіді квізу чи при старті спроби; бали обчислює API. Після завершення авторизований власник спроби може отримати розбір відповідей.

> **RLS:** ключ `service_role` / `sb_secret_...` обходить RLS. Тому авторизація та перевірка власника на API є обов’язковими; не використовуйте цей ключ у браузері. Увімкнення RLS і політики таблиць слід перевіряти в налаштуваннях Supabase — визначень цих політик у репозиторії немає.

## API

Усі маршрути мають префікс `/api`. Захищені маршрути вимагають `Authorization: Bearer <access_token>`.

| Метод і маршрут | Доступ | Призначення |
|---|---|---|
| `GET /api/health` | Публічний | Перевірка доступності API. |
| `GET /api/quizzes` | Публічний; Bearer optional | Опубліковані квізи; авторизований користувач також бачить власні. |
| `GET /api/quizzes/:id` | Публічний для опублікованих; Bearer optional | Квіз, питання й варіанти без `is_correct`; автор бачить власну чернетку. |
| `GET /api/quizzes/:id/leaderboard` | Публічний | Топ-20 завершених спроб. |
| `GET /api/users/me/attempts` | Bearer | Історія спроб поточного користувача. |
| `GET /api/attempts/:attemptId/result` | Bearer, власник спроби | Підсумок і розбір завершеної спроби. |
| `POST /api/quizzes` | Bearer | Створення квізу від імені поточного користувача. |
| `PATCH /api/quizzes/:id` | Bearer, власник квізу | Оновлення квізу. |
| `DELETE /api/quizzes/:id` | Bearer, власник квізу | Видалення квізу. |
| `POST /api/quizzes/:id/questions` | Bearer, власник квізу | Додавання питання та варіантів. |
| `POST /api/quizzes/:id/attempts/start` | Bearer | Створення спроби та повернення питань без правильних відповідей. |
| `POST /api/attempts/:attemptId/submit` | Bearer, власник спроби | Перевірка відповідей і серверний підрахунок балів. |

## Локальний запуск

Потрібні Node.js та npm.

1. Встановіть залежності з кореня монорепозиторію:

   ```sh
   npm install
   ```

2. Створіть локальні env-файли з прикладів:

   ```sh
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

   У PowerShell замість `cp` можна виконати `Copy-Item`.

3. Заповніть значення:

   - `apps/api/.env`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, за потреби `PORT` і `CORS_ORIGIN`.
   - `apps/web/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, за потреби `VITE_API_URL`.

   `VITE_SUPABASE_ANON_KEY` — публічний publishable/anon ключ для браузера. `SUPABASE_SERVICE_ROLE_KEY` — приватний серверний ключ `sb_secret_...` або legacy JWT `service_role`; він використовується лише в API. Не копіюйте його у `apps/web/.env`.

4. Запустіть frontend та API з кореня:

   ```sh
   npm run dev
   ```

   За типовими налаштуваннями Vite доступний на `http://localhost:5173`, API — на `http://localhost:3001`, health check — `http://localhost:3001/api/health`.

Перевірка типів і production-збірка:

```sh
npm run typecheck
npm run build
```

Окремі workspace-команди, якщо потрібно запускати пакети незалежно:

```sh
npm run dev -w @quiz/api
npm run build -w @quiz/api
npm run typecheck -w @quiz/api

npm run dev -w @quiz/web
npm run build -w @quiz/web
npm run typecheck -w @quiz/web

npm run build -w @quiz/shared
npm run typecheck -w @quiz/shared
npm run typecheck:shared
```

## Безпека

- `service_role` / `sb_secret_...` має залишатися тільки в `apps/api/.env`: він надає серверу привілейований доступ і не повинен потрапляти до клієнтського bundle.
- Кореневий `.gitignore` ігнорує `.env` та `.env.*`, але зберігає шаблони правилом `!.env.example`. Не додавайте локальні env-файли до Git.
- API перевіряє користувача через Supabase Auth (`auth.getUser(token)`), а не довіряє даним користувача з тіла запиту. Правильність відповідей і бали обчислюються на сервері.
- RLS не замінює перевірки власника в API, особливо коли backend використовує привілейований ключ.

## Дорожня карта: `v2.0-enterprise` (VIII семестр)

- WebSockets для real-time кімнат і оновлень лідерборду.
- PWA та офлайн-режим із IndexedDB.
- AI-генерація питань і пошук за темами.
- CI/CD через GitHub Actions та автоматизовані тести.
