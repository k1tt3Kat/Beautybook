# Проверка конкурентного доступа R3

## 1. Цель проверки

Проверить корректность выполнения рутин при конкурентном доступе к базе данных PostgreSQL.

Необходимо подтвердить:

- Отсутствие двойного списания.
- Отсутствие отрицательных остатков.
- Атомарность выполнения рутины.
- Корректность блокировок строк.
- Корректность отката транзакций.
- Согласованность остатков и истории использования.

## 2. Подготовка данных

Проверки выполняются на отдельной тестовой базе после применения миграции R3 и создания функции execute_routine.

Перед каждым сценарием создаются новые тестовые данные.

```sql
WITH u AS (
    INSERT INTO app_user (username, email, password_hash)
    VALUES (
        'Concurrency Test',
        'concurrency-' || txid_current() || '@example.com',
        'test-only'
    )
    RETURNING user_id
),
c AS (
    INSERT INTO category (name)
    VALUES ('Concurrency ' || txid_current())
    RETURNING category_id
),
i AS (
    INSERT INTO cosmetic_item (
        user_id, category_id, name,
        expiration_date, initial_volume,
        remaining_volume, volume_unit
    )
    SELECT u.user_id, c.category_id, 'Крем',
        (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + 365,
        10, 10, 'ml'
    FROM u CROSS JOIN c
    RETURNING item_id, user_id
),
r AS (
    INSERT INTO routine (user_id, routine_type)
    SELECT u.user_id, t.routine_type
    FROM u
    CROSS JOIN (
        VALUES ('morning'), ('evening')
    ) AS t(routine_type)
    RETURNING routine_id, user_id, routine_type
),
ri AS (
    INSERT INTO routine_item (
        routine_id, item_id, user_id,
        position, usage_amount
    )
    SELECT r.routine_id, i.item_id, r.user_id, 1, 7
    FROM r JOIN i ON r.user_id = i.user_id
    RETURNING routine_id, item_id, user_id
)
SELECT ri.*, r.routine_type
FROM ri
JOIN r ON r.routine_id = ri.routine_id;
```

Исходное состояние:

| Показатель | Значение |
|---|---|
| Первоначальный объём | 10 мл |
| Остаток | 10 мл |
| Расход утренней рутины | 7 мл |
| Расход вечерней рутины | 7 мл |
| Количество выполнений | 0 |

Полученные идентификаторы необходимо использовать
вместо обозначений :user_id, :morning_id,
:evening_id и :item_id.

Для проверки используются два независимых
подключения PostgreSQL с сохранением открытых
транзакций.

## 3. Сценарий 1. Конкурентное списание

### Подключение A

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :morning_id);
```

Транзакция остаётся открытой.

### Подключение B

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :evening_id);
```

Ожидается блокировка второй операции.

### Подключение A

```sql
COMMIT;
```

После освобождения блокировки подключение B
должно получить ошибку недостаточного остатка.

### Подключение B

```sql
ROLLBACK;
```

### Ожидаемый результат

- Остаток составляет 3 мл.
- Утренняя рутина выполнена.
- Вечерняя рутина не выполнена.
- Создана одна запись истории расхода.
- Отрицательный остаток отсутствует.

## 4. Сценарий 2. Повторное выполнение рутины

Создаются новые тестовые данные.

### Подключение A

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :morning_id);
```

### Подключение B

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :morning_id);
```

### Подключение A

```sql
COMMIT;
```

Подключение B должно получить ошибку
повторного выполнения рутины.

### Подключение B

```sql
ROLLBACK;
```

### Ожидаемый результат

- Рутина выполнена только один раз.
- Остаток составляет 3 мл.
- Создана одна запись выполнения.
- Двойное списание отсутствует.

## 5. Сценарий 3. Откат транзакции

Создаются новые тестовые данные.

### Подключение A

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :morning_id);

SELECT remaining_volume
FROM cosmetic_item
WHERE item_id = :item_id;
```

Внутри транзакции остаток должен составлять 3 мл.

### Подключение B

```sql
BEGIN ISOLATION LEVEL READ COMMITTED;

SELECT execute_routine(:user_id, :evening_id);
```

### Подключение A

```sql
ROLLBACK;
```

После отката первой транзакции вторая
операция должна успешно завершиться.

### Подключение B

```sql
COMMIT;
```

### Ожидаемый результат

- Остаток составляет 3 мл.
- Утренняя рутина не выполнена.
- Вечерняя рутина выполнена.
- История первой транзакции отсутствует.
- Списание выполнено только один раз.

## 6. Проверочные запросы

После каждого сценария выполняются запросы:

```sql
SELECT
    item_id,
    initial_volume,
    remaining_volume
FROM cosmetic_item
WHERE item_id = :item_id;

SELECT *
FROM routine_execution
WHERE user_id = :user_id;

SELECT *
FROM usage_log
WHERE user_id = :user_id;
```

## 7. Обоснование решения

SELECT FOR UPDATE блокирует записи до завершения
транзакции.

Блокировка косметических средств в порядке
возрастания item_id снижает риск возникновения
взаимных блокировок.

Проверка остатка после получения блокировки
предотвращает конкурентное списание сверх
доступного объёма.

Ограничение UNIQUE по routine_id и execution_date
предотвращает повторное выполнение рутины
за один календарный день UTC.

ROLLBACK отменяет изменения остатков и записи
истории, созданные в рамках транзакции.

## 8. Протокол проверки

| Сценарий | Ожидаемый результат | Фактический результат |
|---|---|---|
| Конкурентное списание | Одно списание, остаток 3 мл | Не проверено |
| Повторное выполнение | Одно выполнение, остаток 3 мл | Не проверено |
| Откат транзакции | Выполнена только вечерняя рутина | Не проверено |

Фактические результаты заполняются после
запуска сценариев на тестовой базе PostgreSQL.