-- R3: ручное воспроизведение конкурентных сценариев.
-- Только на изолированной тестовой базе с миграцией R3.
-- Не запускать файл целиком! Выполнять блоки по порядку в трех
-- независимых постоянных подключениях A, B и C (наблюдатель).
-- Требуются пользователь 1, категория 1, свободные ID -30001
-- и отсутствие утренней рутины пользователя 1.
-- При ошибке подготовки остановиться, выполнить ROLLBACK.

-- C: подготовка.
BEGIN;
INSERT INTO cosmetic_item (item_id, user_id, category_id, name,
    expiration_date, initial_volume, remaining_volume, volume_unit)
VALUES (-30001, 1, 1, 'R3 concurrency test', DATE '2030-12-31', 50, 20, 'ml');
INSERT INTO routine (routine_id, user_id, routine_type)
VALUES (-30001, 1, 'morning');
INSERT INTO routine_item (routine_id, item_id, user_id, position, usage_amount)
VALUES (-30001, -30001, 1, 1, 10);
COMMIT;

-- A и B: выполнить в каждом подключении отдельно.
SELECT pg_backend_pid();
PREPARE volume_lock AS
SELECT item_id, user_id, initial_volume, remaining_volume, volume_unit
FROM cosmetic_item WHERE item_id = -30001 AND user_id = 1 FOR UPDATE;
PREPARE volume_update(NUMERIC, NUMERIC) AS
UPDATE cosmetic_item SET remaining_volume = $2
WHERE item_id = -30001 AND user_id = 1
  AND initial_volume = 50 AND remaining_volume = $1 AND volume_unit = 'ml'
  AND $2 BETWEEN 0 AND initial_volume AND $2 = ROUND($2, 3)
  AND (volume_unit <> 'pcs' OR $2 = TRUNC($2))
RETURNING item_id, initial_volume, remaining_volume, volume_unit;

-- C: проверка блокировок (повторять во время ожидания A или B).
-- Сопоставить PID с результатами pg_backend_pid() подключений A и B.
SELECT pid, pg_blocking_pids(pid) AS blockers
FROM pg_stat_activity WHERE datname = current_database()
AND cardinality(pg_blocking_pids(pid)) > 0;

-- Сценарий 1. Конкурентные ручные изменения.
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock;
EXECUTE volume_update(20, 15); -- 1 строка
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock; -- ожидание A
-- C: проверить блокировку; остаток 20.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;
-- A:
COMMIT;
-- B: запрос блокировки вернул 15.
EXECUTE volume_update(20, 18); -- 0 строк
ROLLBACK;
-- C: ожидается 15.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;

-- Сценарий 2. Ручное изменение перед рутиной.
-- C:
UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = -30001;
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock;
EXECUTE volume_update(20, 5); -- 1 строка
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT execute_routine(1, -30001); -- ожидание A
-- C: проверить блокировку; остаток 20.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;
-- A:
COMMIT;
-- B: ожидается P0001, недостаточный остаток средства.
ROLLBACK;
-- C: ожидается 5, 0 выполнений, 0 списаний.
SELECT remaining_volume,
    (SELECT COUNT(*) FROM routine_execution WHERE routine_id = -30001) AS executions,
    (SELECT COUNT(*) FROM usage_log WHERE item_id = -30001) AS usage_logs
FROM cosmetic_item WHERE item_id = -30001;

-- Сценарий 3. Рутина перед ручным изменением.
-- C:
UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = -30001;
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT execute_routine(1, -30001) AS execution_id;
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock; -- ожидание A
-- C: проверить блокировку; остаток 20.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;
-- A:
COMMIT;
-- B: запрос блокировки вернул 10.
EXECUTE volume_update(20, 5); -- 0 строк
ROLLBACK;
-- C: ожидается 10, 1 выполнение, 1 списание, расход 10.
SELECT remaining_volume,
    (SELECT COUNT(*) FROM routine_execution WHERE routine_id = -30001) AS executions,
    (SELECT COUNT(*) FROM usage_log WHERE item_id = -30001) AS usage_logs,
    (SELECT SUM(used_amount) FROM usage_log WHERE item_id = -30001) AS total_used
FROM cosmetic_item WHERE item_id = -30001;

-- Сценарий 4. Обратный порядок транзакций.
-- C:
UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = -30001;
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock;
EXECUTE volume_update(20, 18); -- 1 строка
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock; -- ожидание B
-- C: проверить блокировку; остаток 20.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;
-- B:
COMMIT;
-- A: запрос блокировки вернул 18.
EXECUTE volume_update(20, 15); -- 0 строк
ROLLBACK;
-- C: ожидается 18.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;

-- Сценарий 5. Откат первой транзакции.
-- C:
UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = -30001;
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock;
EXECUTE volume_update(20, 15); -- 1 строка
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
EXECUTE volume_lock; -- ожидание A
-- C: проверить блокировку.
-- A:
ROLLBACK;
-- B: запрос блокировки вернул 20.
EXECUTE volume_update(20, 18); -- 1 строка
COMMIT;
-- C: ожидается 18.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;

-- Сценарий 6. Незащищенное обновление (контрольный эксперимент).
-- C:
UPDATE cosmetic_item SET remaining_volume = 20 WHERE item_id = -30001;
-- A:
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001 AND user_id = 1;
-- B:
BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001 AND user_id = 1;
-- Оба прочитали 20.
-- A:
UPDATE cosmetic_item SET remaining_volume = 15
WHERE item_id = -30001 AND user_id = 1 RETURNING remaining_volume;
-- B:
UPDATE cosmetic_item SET remaining_volume = 18
WHERE item_id = -30001 AND user_id = 1 RETURNING remaining_volume; -- ожидание A
-- C: проверить блокировку.
-- A:
COMMIT;
-- B: обновление затронуло 1 строку.
COMMIT;
-- C: ожидается 18; потерянное обновление воспроизведено.
SELECT remaining_volume FROM cosmetic_item WHERE item_id = -30001;

-- Очистка: только после успешной подготовки собственных тестовых записей.
-- A и B: завершить открытые транзакции.
ROLLBACK;
DEALLOCATE volume_lock;
DEALLOCATE volume_update;
-- C:
BEGIN;
DELETE FROM usage_log WHERE execution_id IN (
    SELECT execution_id FROM routine_execution WHERE routine_id = -30001
);
DELETE FROM routine_execution WHERE routine_id = -30001;
DELETE FROM routine_item WHERE routine_id = -30001;
DELETE FROM routine WHERE routine_id = -30001 AND user_id = 1;
DELETE FROM cosmetic_item WHERE item_id = -30001 AND user_id = 1;
COMMIT;
