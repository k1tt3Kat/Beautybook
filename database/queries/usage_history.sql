-- История берётся из фактов выполнения, а не текущего состава.
-- Функция временная: предназначена для SQL-проверок, а не второго API.
CREATE TEMP TABLE IF NOT EXISTS bb_routine_sql_session (marker BOOLEAN);

CREATE OR REPLACE FUNCTION pg_temp.bb_rm_history(
    p_user_id INTEGER,
    p_item_id INTEGER DEFAULT NULL
)
RETURNS TABLE (
    execution_id INTEGER,
    routine_id INTEGER,
    routine_type VARCHAR,
    execution_date DATE,
    executed_at TIMESTAMPTZ,
    item_id INTEGER,
    item_name VARCHAR,
    used_amount NUMERIC,
    volume_unit VARCHAR
)
LANGUAGE sql STABLE AS $$
    SELECT re.execution_id, r.routine_id, r.routine_type,
           re.execution_date, re.executed_at,
           ul.item_id, c.name, ul.used_amount, ul.volume_unit
    FROM routine_execution AS re
    JOIN routine AS r ON r.routine_id = re.routine_id
                     AND r.user_id = re.user_id
    JOIN usage_log AS ul ON ul.execution_id = re.execution_id
                        AND ul.user_id = re.user_id
    JOIN cosmetic_item AS c ON c.item_id = ul.item_id
                           AND c.user_id = ul.user_id
    WHERE re.user_id = p_user_id
      AND (p_item_id IS NULL OR ul.item_id = p_item_id)
    ORDER BY re.executed_at DESC, re.execution_id DESC, ul.item_id;
$$;

-- История обеих рутин:
-- SELECT * FROM pg_temp.bb_rm_history(1);
-- История отдельного средства:
-- SELECT * FROM pg_temp.bb_rm_history(1, 12);
