-- Запрос 1. Сколько раз пользователь выполнил утренний и вечерний уход?
CREATE OR REPLACE FUNCTION public.routine_care_metrics(
    p_user_id integer, p_date_from date, p_date_to date
)
RETURNS TABLE (
    routine_type text,
    completed_count bigint,
    period_days integer,
    regularity_percent numeric
)
LANGUAGE sql STABLE
AS $$
    WITH period AS (
        SELECT p_date_to - p_date_from + 1 AS days
        WHERE p_date_from <= p_date_to
    ), completed AS (
        SELECT m.routine_type, COUNT(*) AS completions
        FROM public.routine_usage_mart AS m
        WHERE m.user_id = p_user_id
          AND m.fact_type = 'execution'
          AND m.execution_date BETWEEN p_date_from AND p_date_to
        GROUP BY m.routine_type
    )
    SELECT t.routine_type,
           COALESCE(c.completions, 0),
           p.days,
           ROUND(100.0 * COALESCE(c.completions, 0) / NULLIF(p.days, 0), 2)
    FROM (VALUES ('morning'), ('evening')) AS t(routine_type)
    CROSS JOIN period AS p
    LEFT JOIN completed AS c ON c.routine_type = t.routine_type
    ORDER BY t.routine_type DESC;
$$;
