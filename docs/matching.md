# Подбор кандидатов для работодателя

Из сессии работодателя вызывай существующий POST /api/employer. Например, в браузере на странице сайта с действующей сессией можно выполнить

```js
const response = await fetch("/api/employer", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "matchCandidates", jobId: "UUID вакансии из myJobs", top: 20 })
});
console.log(response.status, await response.json());
```

Сервер проверяет Origin, сессию, роль и владельца записи SQLite. Для совместимости команда доступна также в POST /api/platform. Затем Next.js отправляет только vacancy_id и top на внутренний POST /internal/matching/v1/matches. Шлюз вызывает Go POST /api/v1/matches. Значение top по умолчанию 100, допустимо от 1 до 1000.

Пример ответа

```json
{"jobId":"local-uuid","evaluated":50,"matches":[{"cvId":11,"score":88}]}
```

cvId относится к базе Go. Балл от 0 до 100 отражает эвристическое сходство. Операция не создаёт отклик.

## Настройка

1. На Next.js задай серверные API_GATEWAY_MATCHING_URL=http://127.0.0.1:8080/internal/matching/v1/matches и API_GATEWAY_TOKEN. Сгенерируй общий токен для Next.js и шлюза через `openssl rand -hex 32`. Не используй NEXT_PUBLIC_.
2. В Next.js укажи MATCHING_VACANCY_MAP как JSON-объект, например `{"local-uuid":42}`. Связывай только проверенные пары SQLite jobs.id и PostgreSQL vacancies.id одной и той же вакансии. Не используй ID локального черновика. Синхронизация БД не выполняется. Обновляй карту и данные Go при изменениях вакансии.
3. В [api-gateway/.env](../api-gateway/README.md) задай тот же API_GATEWAY_TOKEN, GO_MATCHING_URL=http://127.0.0.1:8081/api/v1/matches и GO_MATCHING_API_KEY из API_KEY сервиса Go. У Go укажи PORT=8081 и добавь IP шлюза в ALLOWED_IPS. Адреса выше предполагают запуск на одном хосте. Между хостами используй защищённое соединение.
4. Перезапусти процессы. Для проверки выбери существующую вакансию из GET /api/employer. Запрос от другого работодателя должен вернуть 404.

При отсутствии связи ID возвращается 409, при отсутствии настроек — 503, при неверном ответе — 502, при тайм-ауте — 504. Шлюз может ждать до 15 секунд, Next.js — до 17,5 секунд. Внешний прокси должен ждать дольше. Go может оценивать весь набор CV на каждый запрос. Запускай по явному действию пользователя.
