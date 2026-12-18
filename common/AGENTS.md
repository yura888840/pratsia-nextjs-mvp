# Common — гость и общая функциональность

Правила дополняют [корневую карту](../AGENTS.md). Они также относятся к общим задачам в `core/` и `app/(shared)/`.

| Задача | Где искать |
|---|---|
| Регистрация и вход | `app/(shared)/login/page.jsx`, `app/(shared)/register/page.jsx`, `common/registration/registration-form.jsx`, `app/(shared)/api/auth/route.js` |
| Google OAuth и восстановление доступа | `app/(shared)/api/auth/google/`, `core/auth/google-auth.js`, `app/(shared)/api/auth/recovery/route.js` |
| Сессия, роль, Origin и обработка команд | `core/auth/session.js`, `core/auth/permissions.js`, `core/http/origin.js`, `core/http/workflow-http.js` |
| Чат на всех страницах | `app/layout.jsx`, `common/assistant/index.jsx`, `common/assistant/contract.js`, `app/api/chat/route.js` |
| Чтение статей и категории | `app/(shared)/articles/[[...parts]]/page.jsx`, `common/articles/categories.js` |
| Общая схема SQLite и миграции | `core/db/schema.js`, `core/db/connection.js`, `drizzle/` |

- Для входа, регистрации и выхода используй команды `login`, `register`, `logout` на `POST /api/auth`. Проверяй регистрацию обеих ролей. Восстановление пароля имеет отдельный API. Перед правкой формы проверь, подключена ли она к странице.
- При отказе 403 проверь Origin и роль отдельно. Не ослабляй серверные проверки ради клиентской формы.
- Для чата используй `POST /api/chat` с командами `start` и `message`. Сессия чата независима от аккаунта. Проверяй локальный автоответ и цепочку `API_GATEWAY` → [шлюз](../api-gateway/README.md) → `NESTJS_CHAT_URL`. Указывай URL NestJS только в окружении шлюза.
- Публичный поиск принадлежит [модулю соискателя](../applicant/AGENTS.md). Запись статей принадлежит [администратору](../admin/AGENTS.md).

Тесты по задаче — `node --test tests/auth.test.mjs tests/auth-redirect.test.mjs tests/google-auth.test.mjs`, `node --test tests/chat.test.mjs` или `node --test tests/i18n.test.mjs`.

Пути чата, AI и подбора задавай в `core/http/proxy.json` относительно `{API_GATEWAY}`. Обработчик POST /ai находится в `app/ai/route.js`. Адреса проектов задавай только в `api-gateway/.env`. Проверки — `node --test tests/ai-proxy.test.mjs tests/gateway-client.test.mjs`.
