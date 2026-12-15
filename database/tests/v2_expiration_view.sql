BEGIN;

CREATE TEMP TABLE v2_expiration_results (
    test_name TEXT,
    expected DATE,
    actual DATE,
    result TEXT
) ON COMMIT DROP;

DO $$
DECLARE
    test_item_id INTEGER;
    test_case RECORD;
    actual_date DATE;
BEGIN
    SELECT MIN(item_id)
    INTO test_item_id
    FROM cosmetic_item;

    IF test_item_id IS NULL THEN
        RAISE EXCEPTION 'No cosmetic items for testing';
    END IF;

    FOR test_case IN
        SELECT *
        FROM (VALUES
            (
                'Without PAO and opening date',
                DATE '2028-12-31',
                NULL::DATE,
                NULL::INTEGER,
                DATE '2028-12-31'
            ),
            (
                'Without opening date',
                DATE '2028-12-31',
                NULL,
                6,
                DATE '2028-12-31'
            ),
            (
                'Without PAO',
                DATE '2028-12-31',
                DATE '2028-01-01',
                NULL,
                DATE '2028-12-31'
            ),
            (
                'PAO expires earlier',
                DATE '2028-12-31',
                DATE '2028-01-01',
                6,
                DATE '2028-07-01'
            ),
            (
                'Package expires earlier',
                DATE '2028-03-15',
                DATE '2028-01-01',
                6,
                DATE '2028-03-15'
            ),
            (
                'Equal expiration dates',
                DATE '2028-07-01',
                DATE '2028-01-01',
                6,
                DATE '2028-07-01'
            ),
            (
                'End of month',
                DATE '2027-12-31',
                DATE '2027-01-31',
                1,
                DATE '2027-02-28'
            ),
            (
                'Leap year',
                DATE '2028-12-31',
                DATE '2028-01-31',
                1,
                DATE '2028-02-29'
            ),
            (
                'Maximum integer PAO',
                DATE '2028-12-31',
                DATE '2028-01-01',
                2147483647,
                DATE '2028-12-31'
            ),
            (
                'Same month boundary',
                DATE '2028-02-15',
                DATE '2028-01-31',
                1,
                DATE '2028-02-15'
            )
        ) AS cases (
            test_name,
            expiration_date,
            opened_at,
            pao_months,
            expected_date
        )
    LOOP
        UPDATE cosmetic_item
        SET
            expiration_date = test_case.expiration_date,
            opened_at = test_case.opened_at,
            pao_months = test_case.pao_months
        WHERE item_id = test_item_id;

        SELECT effective_expiration_date
        INTO actual_date
        FROM cosmetic_expiration
        WHERE item_id = test_item_id;

        INSERT INTO v2_expiration_results
        VALUES (
            test_case.test_name,
            test_case.expected_date,
            actual_date,
            CASE
                WHEN actual_date = test_case.expected_date
                    THEN 'PASS'
                ELSE 'FAIL'
            END
        );
    END LOOP;
END $$;

SELECT * FROM v2_expiration_results;

ROLLBACK;