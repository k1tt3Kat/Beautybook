-- Запускать только на тестовой БД R3 после двух файлов database/queries
-- в той же сессии. Миграция 4_v3_routines уже содержит execute_routine.
BEGIN;

CREATE TEMP TABLE bb_routine_test_results (
    test_name TEXT, result TEXT
) ON COMMIT DROP;

DO $$
DECLARE
    u INTEGER;
    other_u INTEGER;
    cat INTEGER;
    cream INTEGER;
    serum INTEGER;
    foreign_item INTEGER;
    no_volume INTEGER;
    pieces INTEGER;
    morning_id INTEGER;
    evening_id INTEGER;
    execution INTEGER;
    v_result RECORD;
    today DATE := (clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
    INSERT INTO app_user (username, email, password_hash)
    VALUES ('Routine test', 'rm-' || txid_current() || '@example.com', 'test-only')
    RETURNING user_id INTO u;

    INSERT INTO app_user (username, email, password_hash)
    VALUES ('Other test', 'rm-other-' || txid_current() || '@example.com', 'test-only')
    RETURNING user_id INTO other_u;

    INSERT INTO category(name) VALUES ('RM test ' || txid_current())
    RETURNING category_id INTO cat;

    INSERT INTO cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (u, cat, 'Крем', today + 365, 100, 100, 'ml')
    RETURNING item_id INTO cream;

    INSERT INTO cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (u, cat, 'Сыворотка', today + 365, 50, 50, 'ml')
    RETURNING item_id INTO serum;

    INSERT INTO cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (other_u, cat, 'Чужое средство', today + 365, 100, 100, 'ml')
    RETURNING item_id INTO foreign_item;

    INSERT INTO cosmetic_item (user_id, category_id, name, expiration_date)
    VALUES (u, cat, 'Без объёма', today + 365)
    RETURNING item_id INTO no_volume;

    INSERT INTO cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (u, cat, 'Маски', today + 365, 10, 10, 'pcs')
    RETURNING item_id INTO pieces;

    morning_id := pg_temp.bb_rm_create(u, 'morning');
    evening_id := pg_temp.bb_rm_create(u, 'evening');

    IF (SELECT count(*) FROM pg_temp.bb_rm_list(u)) <> 2 THEN
        RAISE EXCEPTION 'TEST 1 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('01. Создание двух рутин', 'PASS');

    BEGIN
        PERFORM pg_temp.bb_rm_create(u, 'morning');
        RAISE EXCEPTION 'TEST 2 FAILED';
    EXCEPTION WHEN unique_violation THEN
        INSERT INTO bb_routine_test_results VALUES ('02. Запрет второй утренней рутины', 'PASS');
    END;

    PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[cream, serum], ARRAY[1, 2], ARRAY[5, 2]::NUMERIC[]);
    PERFORM pg_temp.bb_rm_replace(u, evening_id, ARRAY[cream], ARRAY[1], ARRAY[3]::NUMERIC[]);
    IF (SELECT count(*) FROM routine_item WHERE item_id = cream AND user_id = u) <> 2 THEN
        RAISE EXCEPTION 'TEST 3 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('03. Одно средство в обеих рутинах', 'PASS');

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[cream, cream], ARRAY[1, 2], ARRAY[5, 5]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 4 FAILED';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        INSERT INTO bb_routine_test_results VALUES ('04. Дубликат в составе отклонён', 'PASS');
    END;

    BEGIN
        INSERT INTO routine_item(routine_id, item_id, user_id, position, usage_amount)
        VALUES (morning_id, cream, u, 3, 5);
        RAISE EXCEPTION 'TEST 5 FAILED';
    EXCEPTION WHEN unique_violation THEN
        INSERT INTO bb_routine_test_results VALUES ('05. PK запрещает дубликаты', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[foreign_item], ARRAY[1], ARRAY[1]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 6 FAILED';
    EXCEPTION WHEN SQLSTATE 'P0002' THEN
        INSERT INTO bb_routine_test_results VALUES ('06. Чужое средство отклонено', 'PASS');
    END;

    BEGIN
        INSERT INTO routine_item(routine_id, item_id, user_id, position, usage_amount)
        VALUES (morning_id, foreign_item, u, 3, 1);
        RAISE EXCEPTION 'TEST 7 FAILED';
    EXCEPTION WHEN foreign_key_violation THEN
        INSERT INTO bb_routine_test_results VALUES ('07. FK запрещает чужое средство', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(other_u, morning_id, ARRAY[]::INTEGER[], ARRAY[]::INTEGER[], ARRAY[]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 8 FAILED';
    EXCEPTION WHEN SQLSTATE 'P0002' THEN
        INSERT INTO bb_routine_test_results VALUES ('08. Чужая рутина недоступна', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[no_volume], ARRAY[1], ARRAY[1]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 9 FAILED';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        INSERT INTO bb_routine_test_results VALUES ('09. Средство без объёма отклонено', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[pieces], ARRAY[1], ARRAY[0.5]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 10 FAILED';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        INSERT INTO bb_routine_test_results VALUES ('10. Дробный штучный расход отклонён', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[cream, serum], ARRAY[1, 1], ARRAY[1, 2]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 11 FAILED';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        INSERT INTO bb_routine_test_results VALUES ('11. Повтор позиции отклонён', 'PASS');
    END;

    BEGIN
        PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[cream], ARRAY[1], ARRAY[0]::NUMERIC[]);
        RAISE EXCEPTION 'TEST 12 FAILED';
    EXCEPTION WHEN SQLSTATE '22023' THEN
        INSERT INTO bb_routine_test_results VALUES ('12. Нулевой расход отклонён', 'PASS');
    END;

    -- Все ошибочные операции должны оставить исходный состав без изменения.
    IF (SELECT array_agg(item_id ORDER BY position) FROM pg_temp.bb_rm_items(u, morning_id))
       IS DISTINCT FROM ARRAY[cream, serum] THEN
        RAISE EXCEPTION 'TEST 13 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('13. Состав сохранён после отказов', 'PASS');

    PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[serum, cream], ARRAY[1, 2], ARRAY[2, 4]::NUMERIC[]);
    IF (SELECT array_agg(item_id ORDER BY position) FROM pg_temp.bb_rm_items(u, morning_id))
       IS DISTINCT FROM ARRAY[serum, cream]
       OR (SELECT usage_amount FROM pg_temp.bb_rm_items(u, morning_id) WHERE item_id = cream)
          IS DISTINCT FROM 4::NUMERIC THEN
        RAISE EXCEPTION 'TEST 14 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('14. Порядок и расход изменены', 'PASS');

    execution := execute_routine(u, morning_id);
    IF (SELECT remaining_volume FROM cosmetic_item WHERE item_id = cream) IS DISTINCT FROM 96::NUMERIC
       OR (SELECT remaining_volume FROM cosmetic_item WHERE item_id = serum) IS DISTINCT FROM 48::NUMERIC THEN
        RAISE EXCEPTION 'TEST 15 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('15. Выполнение через функцию Кати', 'PASS');

    PERFORM pg_temp.bb_rm_replace(u, morning_id, ARRAY[serum], ARRAY[1], ARRAY[3]::NUMERIC[]);
    IF NOT EXISTS (SELECT 1 FROM cosmetic_item WHERE item_id = cream)
       OR EXISTS (SELECT 1 FROM routine_item WHERE routine_id = morning_id AND item_id = cream)
       OR NOT EXISTS (SELECT 1 FROM routine_item WHERE routine_id = evening_id AND item_id = cream) THEN
        RAISE EXCEPTION 'TEST 16 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('16. Удалена связь, а не средство', 'PASS');

    IF (SELECT count(*) FROM pg_temp.bb_rm_history(u) WHERE execution_id = execution) <> 2
       OR NOT EXISTS (
           SELECT 1 FROM pg_temp.bb_rm_history(u, cream)
           WHERE execution_id = execution AND used_amount = 4 AND volume_unit = 'ml'
       )
       OR NOT EXISTS (
           SELECT 1 FROM pg_temp.bb_rm_history(u, serum)
           WHERE execution_id = execution AND used_amount = 2 AND volume_unit = 'ml'
       ) THEN
        RAISE EXCEPTION 'TEST 17 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('17. История сохранена после изменения состава', 'PASS');

    IF EXISTS (SELECT 1 FROM pg_temp.bb_rm_history(other_u) WHERE execution_id = execution)
       OR EXISTS (SELECT 1 FROM pg_temp.bb_rm_items(other_u, morning_id)) THEN
        RAISE EXCEPTION 'TEST 18 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('18. История и состав недоступны чужому пользователю', 'PASS');

    PERFORM pg_temp.bb_rm_replace(u, evening_id, ARRAY[]::INTEGER[], ARRAY[]::INTEGER[], ARRAY[]::NUMERIC[]);
    IF EXISTS (SELECT 1 FROM pg_temp.bb_rm_items(u, evening_id)) THEN
        RAISE EXCEPTION 'TEST 19 FAILED';
    END IF;
    INSERT INTO bb_routine_test_results VALUES ('19. Очистка состава', 'PASS');

    FOR v_result IN SELECT * FROM bb_routine_test_results ORDER BY test_name LOOP
        RAISE NOTICE '%: %', v_result.test_name, v_result.result;
    END LOOP;
END;
$$;

SELECT * FROM bb_routine_test_results ORDER BY test_name;

ROLLBACK;
