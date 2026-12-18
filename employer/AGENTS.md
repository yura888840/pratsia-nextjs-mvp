# Employer — работодатель

См. [корневую карту](../AGENTS.md). Роль — `employer`. Проверь `employer/access.js` и `employer/components/protected-workspace.jsx`, в том числе при прямом переходе на страницу редактирования.

| Задача | Где искать |
|---|---|
| Вход в кабинет и список вакансий | `app/(employer)/employers/`, `employer/pages/employers.jsx`, `employer/components/workspace.jsx` |
| Создание, просмотр и редактирование черновиков | `app/(employer)/employers/vacancies/`, `employer/vacancies/model.js`, `employer/repositories/drafts.js` |
| Профиль компании | `app/(employer)/api/company/route.js`, `employer/server/company.js`. Существующий редактор `employer/components/company-editor.jsx` используется старым интерфейсом |
| Серверная публикация | `app/(employer)/api/employer/route.js`, `employer/server/actions.js`, `employer/server/job-schema.js`, `employer/server/vacancy-repository.js` |
| Входящие отклики | `employer/server/platform-state.js`, `employer/server/actions.js`. Старая карточка находится в `employer/dashboard/incoming-application-card.jsx` |

- Сохранение черновика в браузере и публикация в SQLite — отдельные операции. Проверяй изоляцию локальных черновиков по пользователю.
- Для компании используй `GET /api/company` и `POST /api/company` с полями компании без `action`. Для вакансий и откликов используй `GET /api/employer` и команды POST — `publish`, `editJob`, `jobStatus`, `applicationStatus`, `matchCandidates`.
- Проверяй владельца вакансии и для изменения статуса отклика. У `applicationStatus` поле `id` относится к отклику. Проверь, что второй работодатель не может изменить чужую запись.
- Статус вакансии и статус модерации независимы. Создание, правка и повторная активация отправляют вакансию на проверку. Сверь правила с [Admin](../admin/AGENTS.md), публичную видимость и создание отклика — с [Applicant](../applicant/AGENTS.md).

Тесты — `node --test tests/employer-workspace.test.mjs tests/platform-domains.test.mjs`. Для публикации проверь видимость до и после одобрения, а также после закрытия.

Подбор кандидатов — [контракт](../docs/matching.md), `employer/server/matching.js`, `tests/employer-matching.test.mjs`. Сначала проверяй владельца в SQLite. ID вакансии Go определяет сервер. Ключ Go хранится только на шлюзе.
