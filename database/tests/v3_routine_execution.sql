BEGIN;

DO $$
DECLARE
    v_user_id INTEGER;
    v_category_id INTEGER;
    v_item_1 INTEGER;
    v_item_2 INTEGER;
    v_morning INTEGER;
    v_evening INTEGER;
    v_execution INTEGER;
    v_failed BOOLEAN;
    v_today DATE :=
        (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::DATE;
BEGIN

    INSERT INTO app_user (
        username, email, password_hash
    )
    VALUES (
        'R3 Test',
        'r3-test-' || txid_current() || '@example.com',
        'test-only'
    )
    RETURNING user_id INTO v_user_id;

    INSERT INTO category (name)
    VALUES ('R3 Test ' || txid_current())
    RETURNING category_id INTO v_category_id;

    INSERT INTO cosmetic_item (
        user_id, category_id, name,
        expiration_date, initial_volume,
        remaining_volume, volume_unit
    )
    VALUES (
        v_user_id, v_category_id, 'Крем',
        v_today + 365, 100, 100, 'ml'
    )
    RETURNING item_id INTO v_item_1;

    INSERT INTO cosmetic_item (
        user_id, category_id, name,
        expiration_date, initial_volume,
        remaining_volume, volume_unit
    )
    VALUES (
        v_user_id, v_category_id, 'Сыворотка',
        v_today + 365, 50, 50, 'ml'
    )
    RETURNING item_id INTO v_item_2;

    INSERT INTO routine (user_id, routine_type)
    VALUES (v_user_id, 'morning')
    RETURNING routine_id INTO v_morning;

    INSERT INTO routine (user_id, routine_type)
    VALUES (v_user_id, 'evening')
    RETURNING routine_id INTO v_evening;

    INSERT INTO routine_item (
        routine_id, item_id, user_id,
        position, usage_amount
    )
    VALUES
        (v_morning, v_item_1, v_user_id, 1, 5),
        (v_morning, v_item_2, v_user_id, 2, 2),
        (v_evening, v_item_1, v_user_id, 1, 5),
        (v_evening, v_item_2, v_user_id, 2, 49);


    v_execution :=
        execute_routine(v_user_id, v_morning);

    IF (SELECT remaining_volume
        FROM cosmetic_item
        WHERE item_id = v_item_1) <> 95
    OR (SELECT remaining_volume
        FROM cosmetic_item
        WHERE item_id = v_item_2) <> 48 THEN
        RAISE EXCEPTION 'TEST 1 FAILED';
    END IF;

    IF (SELECT COUNT(*)
        FROM usage_log
        WHERE execution_id = v_execution) <> 2 THEN
        RAISE EXCEPTION 'TEST 1 FAILED: history';
    END IF;

    RAISE NOTICE 'TEST 1 PASSED';


    v_failed := FALSE;

    BEGIN
        PERFORM execute_routine(
            v_user_id, v_morning
        );
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Рутина уже выполнена сегодня' THEN
            RAISE;
        END IF;
        v_failed := TRUE;
    END;

    IF NOT v_failed THEN
        RAISE EXCEPTION 'TEST 2 FAILED';
    END IF;

    RAISE NOTICE 'TEST 2 PASSED';


    v_failed := FALSE;

    BEGIN
        PERFORM execute_routine(
            v_user_id, v_evening
        );
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE
            'Недостаточный остаток средства:%' THEN
            RAISE;
        END IF;
        v_failed := TRUE;
    END;

    IF NOT v_failed THEN
        RAISE EXCEPTION 'TEST 3 FAILED';
    END IF;


    IF (SELECT remaining_volume
        FROM cosmetic_item
        WHERE item_id = v_item_1) <> 95
    OR (SELECT remaining_volume
        FROM cosmetic_item
        WHERE item_id = v_item_2) <> 48 THEN
        RAISE EXCEPTION 'TEST 3 FAILED: balances';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM routine_execution
        WHERE routine_id = v_evening
    ) THEN
        RAISE EXCEPTION 'TEST 3 FAILED: execution';
    END IF;

    RAISE NOTICE 'TEST 3 PASSED';

    UPDATE routine_item
    SET usage_amount = 2
    WHERE routine_id = v_evening
      AND item_id = v_item_2;

    UPDATE cosmetic_item
    SET expiration_date = v_today - 1
    WHERE item_id = v_item_2;

    v_failed := FALSE;

    BEGIN
        PERFORM execute_routine(
            v_user_id, v_evening
        );
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM NOT LIKE
            'Средство просрочено:%' THEN
            RAISE;
        END IF;
        v_failed := TRUE;
    END;

    IF NOT v_failed THEN
        RAISE EXCEPTION 'TEST 4 FAILED';
    END IF;

    RAISE NOTICE 'TEST 4 PASSED';


    v_failed := FALSE;

    BEGIN
        PERFORM execute_routine(
            v_user_id + 1, v_morning
        );
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Рутина не найдена' THEN
            RAISE;
        END IF;
        v_failed := TRUE;
    END;

    IF NOT v_failed THEN
        RAISE EXCEPTION 'TEST 5 FAILED';
    END IF;

    RAISE NOTICE 'TEST 5 PASSED';

END;
$$;

ROLLBACK;