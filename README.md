# Music Bot — личная музыка в Telegram

Бот + Mini App для управления личной музыкальной библиотекой в Telegram.
Пересылайте боту mp3-файлы — они сохраняются (по `file_id` Telegram, без
внешнего хранилища) и появляются в библиотеке внутри Mini App. Можно создавать
плейлисты, добавлять треки, слушать через встроенный плеер и перемешивать
порядок треков в плейлисте.

## Что это

- **Бот** (grammY, webhook) — принимает пересланные mp3, достаёт метаданные
  через `music-metadata`, сохраняет `Track` в БД, предлагает добавить трек в
  плейлист инлайн-кнопками.
- **Mini App** (Next.js + React + Howler.js + Framer Motion) — библиотека,
  плейлисты, детальный экран плейлиста с перемешиванием, нижний плеер-sheet
  с перемоткой и управлением очередью.

## Архитектура

- **Next.js 16** (App Router) — один сервер обслуживает и API-маршруты
  (webhook бота + REST для Mini App), и React-фронтенд (сам Mini App).
- **Prisma + PostgreSQL** (рекомендуется Neon free tier) — схема в
  `prisma/schema.prisma`, провайдер `postgresql`.
- **Хранилище аудио** — Telegram `file_id`. Файлы не дублируются у нас: при
  воспроизведении маршрут `/api/tracks/:id/stream` проксирует поток байтов из
  Telegram (`getFile` → `/file/bot.../`) с поддержкой `Range` для перемотки.
- **grammY** — обработка обновлений бота через webhook
  (`POST /api/telegram/webhook`). Маршрут отвечает `200` мгновенно, обработка
  (скачивание, метаданные, БД) идёт в фоне.
- **Howler.js** — аудио в браузере. Экземпляр `Howl` живёт в zustand-сторе вне
  жизненного цикла React, поэтому воспроизведение продолжается при переходе
  между экранами и сворачивании плеера.
- **Аутентификация** — каждый API-маршрут Mini App проверяет Telegram WebApp
  `initData` (HMAC-SHA256 по спецификации Telegram) из заголовка
  `X-Telegram-Init-Data`. В режиме разработки (`NODE_ENV !== production`)
  проверка смягчается, чтобы UI можно было смотреть без Telegram.

## Локальный запуск

```bash
npm install
```

1. Зарегистрируйтесь на [Neon](https://neon.tech), создайте базу, скопируйте
   connection string (pooled). Должен быть вида
   `postgresql://user:pass@ep-xxx.neon.tech/dbname?sslmode=require`.
2. Создайте бота через [@BotFather](https://t.me/BotFather), получите токен.
3. Скопируйте `.env.example` в `.env` и заполните:
   ```
   DATABASE_URL=postgresql://...
   BOT_TOKEN=123456789:ABC...
   BOT_WEBHOOK_URL=https://<ваш-публичный-url>   # для локального запуска можно https://<ngrok-url>
   ALLOWED_USER_ID=<ваш telegram id>             # опционально, для личного использования
   ```
4. Примените миграции:
   ```bash
   npx prisma migrate dev
   ```
5. Запустите dev-сервер:
   ```bash
   npm run dev
   ```
6. Зарегистрируйте webhook боту:
   ```bash
   node scripts/set-webhook.js
   ```

> Для webhook боту нужен публичный URL. Локально удобно использовать ngrok:
> `ngrok http 3000` и указать полученный `https`-URL в `BOT_WEBHOOK_URL`.

## Деплой на Render

1. Создайте **Web Service** на Render, выберите GitHub-репозиторий.
2. Render автоматически подхватит `render.yaml`:
   - build: `npm install && npx prisma generate && npx prisma migrate deploy`
   - start: `npm run start`
   - health check: `GET /api/health`
3. В **Environment variables** впишите `DATABASE_URL`, `BOT_TOKEN`,
   `BOT_WEBHOOK_URL` (публичный URL сервиса Render), `ALLOWED_USER_ID`.
4. После первого деплоя задайте webhook боту — запустите локально
   `node scripts/set-webhook.js` с теми же env, либо через **Render Shell**:
   ```bash
   node scripts/set-webhook.js
   ```

## Настройка Mini App в @BotFather

1. Откройте @BotFather → `/setmenubutton` (или `/newapp` для Web App).
2. Задайте URL кнопки меню:
   ```
   https://<ваш-app>.onrender.com/app
   ```
   (это маршрут Mini App). Укажите название, например «Музыка».
3. После настройки у бота появится кнопка меню (снизу в чате) — она открывает
   Mini App.

## Как пользоваться

1. Откройте бота в Telegram, нажмите **Menu Button** → откроется Mini App.
2. Пересылайте боту mp3-файлы — они появляются в разделе «Библиотека».
   После добавления бот предложит добавить трек в плейлист инлайн-кнопками
   (существующие плейлисты + «Новый плейлист»).
3. В Mini App: создавайте плейлисты (кнопка «+»), открывайте плейлист,
   перемешивайте треки кнопкой shuffle, слушайте через плеер-sheet
   (тап по треку). Аудио продолжает играть при переходе между экранами и
   сворачивании плеера в Mini-player.

## Структура проекта

```
music-bot/
├── prisma/
│   ├── schema.prisma
│   └── migrations/            # начальная миграция (commit)
├── scripts/
│   └── set-webhook.js         # регистрация webhook у Telegram
├── src/
│   ├── app/
│   │   ├── layout.tsx         # подключает Telegram WebApp SDK
│   │   ├── page.tsx           # Mini App (роут /)
│   │   ├── app/page.tsx       # Mini App (роут /app — для Menu Button)
│   │   ├── globals.css        # тема, aurora-анимации, safe-area
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── telegram/webhook/route.ts
│   │       ├── tracks/...      # список + stream-прокси
│   │       └── playlists/...   # CRUD, добавление треков, shuffle
│   ├── components/            # экраны, плеер, Mini-плеер, Aurora, иконки
│   ├── lib/                   # db, telegram (grammY), auth, audio-meta, api
│   ├── store/player.ts        # zustand + Howler (вне lifecycle React)
│   └── types/index.ts
├── render.yaml
├── .env.example
└── package.json
```

## Переменные окружения

| Переменная         | Назначение                                                  |
| ------------------ | ----------------------------------------------------------- |
| `DATABASE_URL`     | Connection string PostgreSQL (Neon / Render Postgres)       |
| `BOT_TOKEN`        | Токен бота от @BotFather                                    |
| `BOT_WEBHOOK_URL`  | Публичный URL приложения (`https://...`) без trailing slash |
| `ALLOWED_USER_ID`  | (опц.) ваш Telegram user id — бот примет только вас         |

## Заметки / ограничения

- Воспроизведение в Mini App требует реального `BOT_TOKEN` и БД: маршрут
  `/api/tracks/:id/stream` проксирует байты из Telegram. Без токена/БД
  приложение показывается в demo-режиме (пустые/демо-данные, аудио не играет).
- Размер файла ограничен 20 МБ (Telegram `getFile`).
- Кнопка «Ещё» (три точки) в плеере — заглушка, без функционала.
