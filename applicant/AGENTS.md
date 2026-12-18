# Applicant — публичный поиск и соискатель

См. [корневую карту](../AGENTS.md). Имя серверной роли — `candidate`. Имя модуля и сегмента API — `applicant`. Проверка доступа находится в `applicant/access.js`.

| Задача | Где искать |
|---|---|
| Главная, поиск и фильтры | `applicant/pages/home.jsx`, `applicant/pages/search.jsx`, `applicant/components/workspace.jsx`, `applicant/vacancies/search-filters.js` |
| Публичная карточка вакансии или компании | `applicant/pages/jobs-detail.jsx`, `applicant/components/vacancies.jsx`, `app/(applicant)/companies/[id]/page.jsx` |
| Резюме и кабинет | `applicant/pages/account.jsx`, `applicant/components/resume-editor.jsx`, `applicant/components/context.jsx`, `applicant/state.js` |
| Рекомендации | `applicant/components/recommended.jsx`, `applicant/vacancies/model.js`, `applicant/vacancies/mocks.js` |
| Поиск в БД | `app/(applicant)/api/jobs/route.js`, `applicant/server/jobs.js`, `applicant/server/job-search.js` |
| Личные данные и команды | `app/(applicant)/api/applicant/route.js`, `applicant/server/platform-state.js`, `applicant/server/actions.js`, `applicant/server/profile-schema.js` |
| Отклик в БД | `applicant/server/applications.js` |

- Гостю доступен `GET /api/jobs`. Для `scope=saved` пользователь без роли Candidate получает пустой список. Не включай в публичный поиск закрытые, непринятые или истёкшие вакансии.
- Для кабинета используй `GET /api/applicant`. Команды POST на тот же путь — `profile`, `favorite`, `apply`, `saveSearch`, `deleteSearch`, `report`.
- В текущем UI поиск и рекомендации используют примеры, а резюме и отклики хранятся локально. При подключении API проверь, что форма и серверная схема совпадают и после перезагрузки виден серверный результат.
- Для `apply` сохрани снимок анкеты и обработку повторного отклика без дубликата. Проверь отсутствие профиля и недоступную вакансию. Для входящих см. [Employer](../employer/AGENTS.md), для жалоб — [Admin](../admin/AGENTS.md).

Тесты — `node --test tests/candidate-workspace.test.mjs tests/search-filters.test.mjs tests/platform-domains.test.mjs`. При изменении API проверь также запросы гостя и пользователя другой роли.
