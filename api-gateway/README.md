# Pratsia API Gateway

Самостоятельный HTTP-сервис внутри репозитория фронтенда. Node.js от 22.16, без внешних пакетов. Запускается отдельным процессом. В браузере сохраняются относительные пути Next.js.

Next.js знает один адрес шлюза. [Настройка подключения](../core/http/gateway-config.js) читает API_GATEWAY_ORIGIN и API_GATEWAY_TOKEN один раз при создании клиента. [Клиент](../core/http/gateway.js) отправляет JSON по имени операции, например `await gateway.post("chat", payload)`. Адреса сервисов, их ключи, лимиты и тайм-ауты задаёт [таблица маршрутов шлюза](src/config.js).

| Вход Next.js | Операция | Вход шлюза | Цель в api-gateway/.env |
|---|---|---|---|
| POST /api/chat | chat | POST /chat | NESTJS_CHAT_URL=http://127.0.0.1:3001/chat |
| POST /api/employer, action=matchCandidates | matchCandidates | POST /matchCandidates | GO_MATCHING_URL=http://127.0.0.1:8081/api/v1/matches |

Чтобы изменить сервер или путь назначения, поменяй URL в api-gateway/.env и перезапусти только шлюз. Для миграции старых клиентов сохранён алиас POST /internal/matching/v1/matches. Публичный /api/* направляй в Next.js. Не публикуй внутренние маршруты шлюза.

## Запуск локально

1. Создай общий секрет командой `openssl rand -hex 32`. Используй его в обоих процессах в API_GATEWAY_TOKEN. Храни секрет на сервере.
2. В корневом .env Next.js установи параметры из первого блока. Удали устаревшие NESTJS_CHAT_URL, API_GATEWAY_CHAT_URL и API_GATEWAY_MATCHING_URL из окружения Next.js.
3. Скопируй api-gateway/.env.example в api-gateway/.env и заполни второй блок. Для одного чата оставь GO_MATCHING_URL и GO_MATCHING_API_KEY пустыми.
4. Из корня запусти `npm --prefix api-gateway run dev` и в другом терминале `npm run dev`. Запусти NestJS на порту 3001. Для каждого изменения окружения перезапускай соответствующий процесс.

### Корневой .env

```dotenv
API_GATEWAY_TOKEN=<общий секрет>
API_GATEWAY_ORIGIN=http://127.0.0.1:8080
MATCHING_VACANCY_MAP={}
```

### api-gateway/.env

```dotenv
HOST=127.0.0.1
PORT=8080
API_GATEWAY_TOKEN=<общий секрет>
NESTJS_CHAT_URL=http://127.0.0.1:3001/chat
GO_MATCHING_URL=
GO_MATCHING_API_KEY=
```

Для Go задай обе переменные и [сопоставление вакансий](../docs/matching.md). Если API_GATEWAY_ORIGIN пуст и старые URL удалены, чат работает в деморежиме, подбор кандидатов отключён. Если шлюз настроен, отключённый маршрут возвращает 503. Локальной подмены ответа при ошибке нет.

## Проверка

```sh
npm --prefix api-gateway test
node --test tests/chat.test.mjs tests/employer-matching.test.mjs
curl -i http://127.0.0.1:8080/healthz
curl -i http://localhost:3000/api/chat -H 'Content-Type: application/json' -d '{"action":"start"}'
```

Проверка /healthz подтверждает запуск процесса. Для проверки назначения отслеживай POST /chat в журнале шлюза и NestJS. На команду start NestJS должен вернуть sessionId формата UUID v4. На message с этим sessionId и строкой message ожидается JSON с непустой строкой reply.

## Развёртывание

Для запуска из каталога api-gateway с локальным файлом настроек используй `node --env-file=.env src/main.js`. Команда `npm start` ожидает переменные окружения процесса. Для контейнера собери из корня `docker build -t pratsia-gateway ./api-gateway`. В сети контейнеров используй HOST=0.0.0.0 и DNS-имена сервисов в URL. Не открывай порт шлюза в интернет. Для удалённых соединений используй HTTPS. Шлюз разворачивается отдельно от артефакта Next.js.

Запросы к шлюзу используют Bearer-токен. Шлюз не пересылает этот токен или cookies пользователя. Ключ X-API-Key отправляется только в Go. Лимиты ожидания NestJS и Go составляют 13 и 15 секунд соответственно. Ошибки назначения не раскрывают тело ответа внешнего сервиса.
