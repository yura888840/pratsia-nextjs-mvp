# Admin — модератор и редактор статей

См. [корневую карту](../AGENTS.md). Входы — `/admin` и `/admin/articles`. Проверяй права на сервере для страницы и для каждого API. Используй `workflowRole` и `isVerifiedModerator` из `core/auth/permissions.js`. Сохраняй повторную проверку прав перед записью.

| Задача | Где искать |
|---|---|
| Очередь и решения модератора | `app/(admin)/admin/page.jsx`, `admin/moderation-panel.jsx`, `app/(admin)/api/moderation/route.js`, `admin/server/moderation.js` |
| Редактирование статей | `app/(admin)/admin/articles/page.jsx`, `admin/articles/editor.jsx`, `app/(admin)/api/articles/route.js`, `admin/server/articles.js` |
| Категории и публичный результат | `common/articles/categories.js`, `app/(shared)/articles/[[...parts]]/page.jsx` |

- В `GET /api/moderation` проверяй `scope` и `offset`. Первая вкладка UI — `pending`, значение по умолчанию в API — `reports`.
- В `POST /api/moderation` команда `restore` одобряет, `hide` блокирует, `dismiss` сохраняет статус модерации. Все решения закрывают открытые жалобы и оставляют запись в истории. Проверь, что одобрение не открывает закрытую вакансию.
- В `POST /api/articles` используй `save` или `delete`. Сохраняй серверную очистку HTML, проверку категории и разграничение черновика и публикации. Чтение идёт через серверные страницы.
- Отправка жалобы начинается в [Applicant](../applicant/AGENTS.md), публикация вакансии — в [Employer](../employer/AGENTS.md). Проверяй последствия решения в обоих модулях.

Тесты статей — `node --test tests/articles.test.mjs tests/article-guides.test.mjs`. Для очереди и прав запускай `npm run test:http`. Включи проверку отказа гостю и обычному пользователю.
