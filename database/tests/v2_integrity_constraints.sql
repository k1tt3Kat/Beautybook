BEGIN;

CREATE TEMP TABLE v2_test_results (
    test_name TEXT,
    expected TEXT,
    actual TEXT,
    result TEXT
) ON COMMIT DROP;

DO $$
DECLARE
    test_item_id INTEGER;
    test_pao INTEGER;
    actual_result TEXT;
    expected_result TEXT;
    violated_constraint TEXT;
BEGIN
    SELECT MIN(item_id)
    INTO test_item_id
    FROM cosmetic_item;

    IF test_item_id IS NULL THEN
        RAISE EXCEPTION 'No cosmetic items for testing';
    END IF;

    FOREACH test_pao IN ARRAY
        ARRAY[6, 1, 12, 121, 2147483647, 0, -1, NULL]::INTEGER[]
    LOOP
        expected_result := CASE
            WHEN test_pao <= 0 THEN '23514'
            ELSE 'Accepted'
        END;

        BEGIN
            UPDATE cosmetic_item
            SET pao_months = test_pao
            WHERE item_id = test_item_id;

            actual_result := 'Accepted';

        EXCEPTION WHEN check_violation THEN
            GET STACKED DIAGNOSTICS
                violated_constraint = CONSTRAINT_NAME;

            IF violated_constraint =
                'chk_pao_months_positive' THEN
                actual_result := SQLSTATE;
            ELSE
                RAISE;
            END IF;
        END;

        INSERT INTO v2_test_results
        VALUES (
            'UPDATE PAO = ' ||
                COALESCE(test_pao::TEXT, 'NULL'),
            expected_result,
            actual_result,
            CASE
                WHEN actual_result = expected_result
                    THEN 'PASS'
                ELSE 'FAIL'
            END
        );
    END LOOP;
END $$;

SELECT * FROM v2_test_results;

ROLLBACK;


BEGIN;

CREATE TEMP TABLE v2_insert_results (
    test_name TEXT,
    expected TEXT,
    actual TEXT,
    result TEXT
) ON COMMIT DROP;

DO $$
DECLARE
    test_item_id INTEGER;
    test_user_id INTEGER;
    test_category_id INTEGER;
    test_pao INTEGER;
    expected_result TEXT;
    actual_result TEXT;
    violated_constraint TEXT;
BEGIN
    SELECT LEAST(COALESCE(MIN(item_id), 0), 0) - 1
    INTO test_item_id
    FROM cosmetic_item;

    SELECT MIN(user_id)
    INTO test_user_id
    FROM app_user;

    SELECT MIN(category_id)
    INTO test_category_id
    FROM category;

    FOREACH test_pao IN ARRAY
        ARRAY[6, 1, 12, 121, 2147483647, 0, -1, NULL]::INTEGER[]
    LOOP
        expected_result := CASE
            WHEN test_pao <= 0 THEN '23514'
            ELSE 'Accepted'
        END;

        BEGIN
            INSERT INTO cosmetic_item (
                item_id,
                user_id,
                category_id,
                name,
                expiration_date,
                opened_at,
                pao_months
            )
            VALUES (
                test_item_id,
                test_user_id,
                test_category_id,
                'V2 test item',
                DATE '2028-12-31',
                DATE '2027-01-01',
                test_pao
            );

            actual_result := 'Accepted';

        EXCEPTION WHEN check_violation THEN
            GET STACKED DIAGNOSTICS
                violated_constraint = CONSTRAINT_NAME;

            IF violated_constraint =
                'chk_pao_months_positive' THEN
                actual_result := SQLSTATE;
            ELSE
                RAISE;
            END IF;
        END;

        INSERT INTO v2_insert_results
        VALUES (
            'INSERT PAO = ' ||
                COALESCE(test_pao::TEXT, 'NULL'),
            expected_result,
            actual_result,
            CASE
                WHEN actual_result = expected_result
                    THEN 'PASS'
                ELSE 'FAIL'
            END
        );

        test_item_id := test_item_id - 1;
    END LOOP;
END $$;

SELECT * FROM v2_insert_results;

ROLLBACK;