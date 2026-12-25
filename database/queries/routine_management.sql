-- R3: SQL-операции управления рутинами для воспроизводимых проверок.
-- Функции находятся в pg_temp и существуют только в текущем сеансе.
-- Рабочее приложение использует REST API (backend/routine-router.js).
CREATE TEMP TABLE IF NOT EXISTS bb_routine_sql_session (marker BOOLEAN);

CREATE OR REPLACE FUNCTION pg_temp.bb_rm_create(
    p_user_id INTEGER, p_type VARCHAR
)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
    v_id INTEGER;
BEGIN
    INSERT INTO routine (user_id, routine_type)
    VALUES (p_user_id, p_type)
    RETURNING routine_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION pg_temp.bb_rm_list(p_user_id INTEGER)
RETURNS TABLE (routine_id INTEGER, routine_type VARCHAR)
LANGUAGE sql STABLE AS $$
    SELECT r.routine_id, r.routine_type
    FROM routine AS r
    WHERE r.user_id = p_user_id
    ORDER BY r.routine_type DESC;
$$;

CREATE OR REPLACE FUNCTION pg_temp.bb_rm_items(
    p_user_id INTEGER, p_routine_id INTEGER
)
RETURNS TABLE (
    item_id INTEGER,
    name VARCHAR,
    brand VARCHAR,
    "position" INTEGER,
    usage_amount NUMERIC,
    remaining_volume NUMERIC,
    volume_unit VARCHAR
)
LANGUAGE sql STABLE AS $$
    SELECT c.item_id, c.name, c.brand, ri.position,
           ri.usage_amount, c.remaining_volume, c.volume_unit
    FROM routine_item AS ri
    JOIN cosmetic_item AS c
      ON c.item_id = ri.item_id AND c.user_id = ri.user_id
    WHERE ri.routine_id = p_routine_id AND ri.user_id = p_user_id
    ORDER BY ri.position;
$$;

-- Полная замена состава соответствует PUT /api/routines/:routineId/items.
-- Добавление, удаление, перестановка и изменение расхода выражаются
-- новым составом. Пустые массивы очищают рутину, не удаляя косметику.
CREATE OR REPLACE FUNCTION pg_temp.bb_rm_replace(
    p_user_id INTEGER,
    p_routine_id INTEGER,
    p_item_ids INTEGER[],
    p_positions INTEGER[],
    p_amounts NUMERIC[]
)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    v_count INTEGER;
    v_locked INTEGER;
BEGIN
    IF p_item_ids IS NULL OR p_positions IS NULL OR p_amounts IS NULL
       OR cardinality(p_item_ids) <> cardinality(p_positions)
       OR cardinality(p_item_ids) <> cardinality(p_amounts) THEN
        RAISE EXCEPTION 'Некорректный состав' USING ERRCODE = '22023';
    END IF;

    v_count := cardinality(p_item_ids);

    IF EXISTS (
        SELECT 1
        FROM unnest(p_item_ids, p_positions, p_amounts)
            AS s(item_id, position, usage_amount)
        WHERE s.item_id IS NULL OR s.item_id <= 0
           OR s.position IS NULL OR s.position <= 0
           OR s.usage_amount IS NULL
           OR NOT (s.usage_amount > 0 AND s.usage_amount <= 999999999.999)
           OR s.usage_amount <> trunc(s.usage_amount, 3)
    ) OR (SELECT COUNT(DISTINCT id) FROM unnest(p_item_ids) AS t(id)) <> v_count
      OR (SELECT COUNT(DISTINCT pos) FROM unnest(p_positions) AS t(pos)) <> v_count THEN
        RAISE EXCEPTION 'Некорректные данные состава' USING ERRCODE = '22023';
    END IF;

    -- Тот же порядок блокировок, что в API Юли и execute_routine Кати.
    PERFORM 1
    FROM routine
    WHERE routine_id = p_routine_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Рутина не найдена' USING ERRCODE = 'P0002';
    END IF;

    PERFORM c.item_id
    FROM cosmetic_item AS c
    WHERE c.user_id = p_user_id AND c.item_id = ANY(p_item_ids)
    ORDER BY c.item_id
    FOR UPDATE OF c;
    GET DIAGNOSTICS v_locked = ROW_COUNT;

    IF v_locked <> v_count THEN
        RAISE EXCEPTION 'Средство не найдено' USING ERRCODE = 'P0002';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM unnest(p_item_ids, p_positions, p_amounts)
            AS s(item_id, position, usage_amount)
        JOIN cosmetic_item AS c ON c.item_id = s.item_id
                               AND c.user_id = p_user_id
        WHERE c.initial_volume IS NULL
           OR c.remaining_volume IS NULL
           OR c.volume_unit IS NULL
           OR (c.volume_unit = 'pcs'
               AND s.usage_amount <> trunc(s.usage_amount))
    ) THEN
        RAISE EXCEPTION 'Проверь объём или расход средства'
            USING ERRCODE = '22023';
    END IF;

    -- В одной транзакции удаляем только связи и записываем новый порядок.
    -- Это исключает промежуточный конфликт UNIQUE(routine_id, position).
    DELETE FROM routine_item
    WHERE routine_id = p_routine_id AND user_id = p_user_id;

    INSERT INTO routine_item (
        routine_id, item_id, user_id, position, usage_amount
    )
    SELECT p_routine_id, s.item_id, p_user_id, s.position, s.usage_amount
    FROM unnest(p_item_ids, p_positions, p_amounts)
        AS s(item_id, position, usage_amount);
END;
$$;

-- Примеры вызова с реальными идентификаторами тестовых данных:
-- SELECT pg_temp.bb_rm_create(1, 'morning');
-- SELECT * FROM pg_temp.bb_rm_list(1);
-- SELECT * FROM pg_temp.bb_rm_items(1, 10);
-- Добавление двух средств:
-- SELECT pg_temp.bb_rm_replace(1, 10, ARRAY[12, 13], ARRAY[1, 2], ARRAY[1.25, 2]::NUMERIC[]);
-- Перестановка, изменение расхода:
-- SELECT pg_temp.bb_rm_replace(1, 10, ARRAY[13, 12], ARRAY[1, 2], ARRAY[2, 1.5]::NUMERIC[]);
-- Удаление одного средства:
-- SELECT pg_temp.bb_rm_replace(1, 10, ARRAY[13], ARRAY[1], ARRAY[2]::NUMERIC[]);
