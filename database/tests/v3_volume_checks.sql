
BEGIN;

CREATE TEMP TABLE v3_volume_test_results (
    operation TEXT NOT NULL,
    test_name TEXT NOT NULL,
    initial_volume NUMERIC,
    remaining_volume NUMERIC,
    volume_unit TEXT,
    expected_result TEXT NOT NULL,
    actual_result TEXT NOT NULL,
    violated_constraint TEXT,
    result TEXT NOT NULL
) ON COMMIT DROP;

DO $$
DECLARE
    test_case RECORD;
    test_operation TEXT;
    test_user_id INTEGER;
    test_category_id INTEGER;
    test_item_id INTEGER;
    actual_result TEXT;
    violated_constraint TEXT;
BEGIN
    SELECT MIN(user_id)
    INTO test_user_id
    FROM app_user;

    SELECT MIN(category_id)
    INTO test_category_id
    FROM category;

    IF test_user_id IS NULL
       OR test_category_id IS NULL THEN
        RAISE EXCEPTION
            'Tests require an existing user and category';
    END IF;

    SELECT LEAST(COALESCE(MIN(item_id), 0), 0) - 1
    INTO test_item_id
    FROM cosmetic_item;

    INSERT INTO cosmetic_item (
        item_id,
        user_id,
        category_id,
        name,
        expiration_date,
        initial_volume,
        remaining_volume,
        volume_unit
    )
    VALUES (
        test_item_id,
        test_user_id,
        test_category_id,
        'R3 volume test item',
        DATE '2030-12-31',
        NULL,
        NULL,
        NULL
    );

    FOREACH test_operation IN ARRAY ARRAY['INSERT', 'UPDATE']
    LOOP
        FOR test_case IN
            SELECT *
            FROM (VALUES
                (1, 'Full volume',
                    50::NUMERIC, 50::NUMERIC, 'ml', 'OK'),

                (2, 'Partial volume',
                    50, 25, 'ml', 'OK'),

                (3, 'Zero remaining volume',
                    50, 0, 'ml', 'OK'),

                (4, 'Fractional milliliters',
                    50.125, 12.375, 'ml', 'OK'),

                (5, 'Fractional grams',
                    30.500, 10.250, 'g', 'OK'),

                (6, 'Integer pieces',
                    10, 3, 'pcs', 'OK'),

                (7, 'Zero remaining pieces',
                    10, 0, 'pcs', 'OK'),

                (8, 'Minimum positive volume',
                    0.001, 0.001, 'ml', 'OK'),

                (9, 'Maximum supported volume',
                    999999999.999, 999999999.999,
                    'ml', 'OK'),

                (10, 'Unknown volume',
                    NULL, NULL, NULL, 'OK'),

                (11, 'Negative remaining volume',
                    50, -1, 'ml', '23514'),

                (12, 'Remaining exceeds initial',
                    50, 51, 'ml', '23514'),

                (13, 'Negative initial volume',
                    -50, 0, 'ml', '23514'),

                (14, 'Zero initial volume',
                    0, 0, 'ml', '23514'),

                (15, 'Unsupported unit',
                    50, 25, 'kg', '23514'),

                (16, 'Empty unit',
                    50, 25, '', '23514'),

                (17, 'Uppercase unit',
                    50, 25, 'ML', '23514'),

                (18, 'Fractional initial pieces',
                    10.5, 3, 'pcs', '23514'),

                (19, 'Fractional remaining pieces',
                    10, 3.5, 'pcs', '23514'),

                (20, 'Missing initial volume',
                    NULL, 25, 'ml', '23514'),

                (21, 'Missing remaining volume',
                    50, NULL, 'ml', '23514'),

                (22, 'Missing unit',
                    50, 25, NULL, '23514'),

                (23, 'Only initial volume',
                    50, NULL, NULL, '23514'),

                (24, 'Only remaining volume',
                    NULL, 25, NULL, '23514'),

                (25, 'Only unit',
                    NULL, NULL, 'ml', '23514'),

                (26, 'Numeric overflow',
                    1000000000, 0, 'ml', '22003')

            ) AS cases (
                test_id,
                test_name,
                initial_volume,
                remaining_volume,
                volume_unit,
                expected_result
            )
            ORDER BY test_id
        LOOP
            actual_result := 'OK';
            violated_constraint := NULL;

            BEGIN
                IF test_operation = 'INSERT' THEN
                    INSERT INTO cosmetic_item (
                        item_id,
                        user_id,
                        category_id,
                        name,
                        expiration_date,
                        initial_volume,
                        remaining_volume,
                        volume_unit
                    )
                    VALUES (
                        test_item_id - 1,
                        test_user_id,
                        test_category_id,
                        'R3 volume insert test',
                        DATE '2030-12-31',
                        test_case.initial_volume,
                        test_case.remaining_volume,
                        test_case.volume_unit
                    );

                    DELETE FROM cosmetic_item
                    WHERE item_id = test_item_id - 1;

                ELSE
                    UPDATE cosmetic_item
                    SET
                        initial_volume =
                            test_case.initial_volume,
                        remaining_volume =
                            test_case.remaining_volume,
                        volume_unit =
                            test_case.volume_unit
                    WHERE item_id = test_item_id;
                END IF;

            EXCEPTION
                WHEN check_violation THEN
                    actual_result := SQLSTATE;

                    GET STACKED DIAGNOSTICS
                        violated_constraint = CONSTRAINT_NAME;

                WHEN numeric_value_out_of_range THEN
                    actual_result := SQLSTATE;
            END;

            INSERT INTO v3_volume_test_results
            VALUES (
                test_operation,
                test_case.test_name,
                test_case.initial_volume,
                test_case.remaining_volume,
                test_case.volume_unit,
                test_case.expected_result,
                actual_result,
                violated_constraint,
                CASE
                    WHEN actual_result =
                         test_case.expected_result
                         AND (
                             actual_result <> '23514'
                             OR violated_constraint =
                                'cosmetic_item_volume_check'
                         )
                    THEN 'PASS'
                    ELSE 'FAIL'
                END
            );
        END LOOP;
    END LOOP;
END $$;

SELECT *
FROM v3_volume_test_results;

SELECT
    operation,
    COUNT(*) AS total_tests,
    COUNT(*) FILTER (
        WHERE result = 'PASS'
    ) AS passed,
    COUNT(*) FILTER (
        WHERE result = 'FAIL'
    ) AS failed
FROM v3_volume_test_results
GROUP BY operation
ORDER BY operation;

ROLLBACK;
