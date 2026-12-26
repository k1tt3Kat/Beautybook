CREATE OR REPLACE FUNCTION execute_routine(
    p_user_id INTEGER,
    p_routine_id INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_execution_id INTEGER;
    v_executed_at TIMESTAMPTZ;
    v_today DATE;
    v_item RECORD;
BEGIN
    PERFORM 1
    FROM routine
    WHERE routine_id = p_routine_id
      AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Рутина не найдена';
    END IF;

    -- 2. Проверяем, что рутина не пустая
    IF NOT EXISTS (
        SELECT 1
        FROM routine_item
        WHERE routine_id = p_routine_id
    ) THEN
        RAISE EXCEPTION 'Рутина не содержит средств';
    END IF;

    PERFORM c.item_id
    FROM cosmetic_item AS c
    JOIN routine_item AS ri
        ON ri.item_id = c.item_id
       AND ri.user_id = c.user_id
    WHERE ri.routine_id = p_routine_id
      AND ri.user_id = p_user_id
    ORDER BY c.item_id
    FOR UPDATE OF c;

    v_executed_at := clock_timestamp();
    v_today := (v_executed_at AT TIME ZONE 'UTC')::DATE;

    IF EXISTS (
        SELECT 1
        FROM routine_execution
        WHERE routine_id = p_routine_id
          AND execution_date = v_today
    ) THEN
        RAISE EXCEPTION 'Рутина уже выполнена сегодня';
    END IF;

    FOR v_item IN
        SELECT
            c.item_id,
            c.name,
            c.initial_volume,
            c.remaining_volume,
            c.volume_unit,
            ri.usage_amount,
            ce.effective_expiration_date
        FROM routine_item AS ri
        JOIN cosmetic_item AS c
            ON c.item_id = ri.item_id
           AND c.user_id = ri.user_id
        JOIN cosmetic_expiration AS ce
            ON ce.item_id = c.item_id
           AND ce.user_id = c.user_id
        WHERE ri.routine_id = p_routine_id
          AND ri.user_id = p_user_id
        ORDER BY c.item_id
    LOOP
        IF v_item.initial_volume IS NULL
           OR v_item.remaining_volume IS NULL
           OR v_item.volume_unit IS NULL THEN
            RAISE EXCEPTION
                'Не указан объём средства: %',
                v_item.name;
        END IF;

        IF v_item.effective_expiration_date < v_today THEN
            RAISE EXCEPTION
                'Средство просрочено: %',
                v_item.name;
        END IF;

        IF v_item.usage_amount <= 0 THEN
            RAISE EXCEPTION
                'Некорректное количество расхода';
        END IF;

        IF v_item.volume_unit = 'pcs'
           AND v_item.usage_amount <>
               TRUNC(v_item.usage_amount) THEN
            RAISE EXCEPTION
                'Штучный расход должен быть целым';
        END IF;

        IF v_item.remaining_volume < v_item.usage_amount THEN
            RAISE EXCEPTION
                'Недостаточный остаток средства: %',
                v_item.name;
        END IF;
    END LOOP;
    INSERT INTO routine_execution (
        routine_id,
        user_id,
        execution_date,
        executed_at
    )
    VALUES (
        p_routine_id,
        p_user_id,
        v_today,
        v_executed_at
    )
    RETURNING execution_id INTO v_execution_id;

    UPDATE cosmetic_item AS c
    SET remaining_volume =
        c.remaining_volume - ri.usage_amount
    FROM routine_item AS ri
    WHERE ri.routine_id = p_routine_id
      AND ri.user_id = p_user_id
      AND c.item_id = ri.item_id
      AND c.user_id = ri.user_id;

    INSERT INTO usage_log (
        execution_id,
        item_id,
        user_id,
        used_amount,
        volume_unit
    )
    SELECT
        v_execution_id,
        c.item_id,
        c.user_id,
        ri.usage_amount,
        c.volume_unit
    FROM routine_item AS ri
    JOIN cosmetic_item AS c
        ON c.item_id = ri.item_id
       AND c.user_id = ri.user_id
    WHERE ri.routine_id = p_routine_id
      AND ri.user_id = p_user_id;

    RETURN v_execution_id;
END;
$$;