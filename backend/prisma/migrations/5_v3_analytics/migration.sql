CREATE OR REPLACE VIEW public.routine_usage_mart AS
WITH executions AS NOT MATERIALIZED (
    SELECT e.user_id,
           e.execution_id,
           e.routine_id,
           r.routine_type,
           e.execution_date,
           e.executed_at
    FROM public.routine_execution AS e
    JOIN public.routine AS r
      ON (r.routine_id, r.user_id) = (e.routine_id, e.user_id)
)
SELECT e.*,
       'execution'::text AS fact_type,
       NULL::integer AS item_id,
       NULL::varchar(3) AS volume_unit,
       NULL::numeric AS used_amount
FROM executions AS e
UNION ALL
SELECT e.*,
       'usage'::text AS fact_type,
       u.item_id,
       u.volume_unit,
       u.used_amount
FROM executions AS e
JOIN public.usage_log AS u
  ON (u.execution_id, u.user_id) = (e.execution_id, e.user_id);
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

-- Запрос 2. Сколько потрачено каждого средства и что закончится раньше?
CREATE OR REPLACE FUNCTION public.routine_usage_metrics(
    p_user_id integer, p_date_from date, p_date_to date
)
RETURNS TABLE (
    item_id integer,
    item_name text,
    volume_unit text,
    used_amount numeric,
    usage_days bigint,
    daily_usage numeric,
    remaining_volume numeric,
    remaining_days numeric,
    refill_rank bigint
)
LANGUAGE sql STABLE
AS $$
    WITH period AS (
        SELECT p_date_to - p_date_from + 1 AS days
        WHERE p_date_from <= p_date_to
    ), history AS (
        SELECT m.item_id,
               m.volume_unit,
               SUM(m.used_amount) AS used_amount,
               COUNT(DISTINCT m.execution_date) AS usage_days
        FROM public.routine_usage_mart AS m
        WHERE m.user_id = p_user_id
          AND m.fact_type = 'usage'
          AND m.execution_date BETWEEN p_date_from AND p_date_to
        GROUP BY m.item_id, m.volume_unit
    ), item_units AS (
        SELECT i.item_id, i.volume_unit
        FROM public.cosmetic_item AS i
        WHERE i.user_id = p_user_id
        UNION
        SELECT h.item_id, h.volume_unit
        FROM history AS h
    ), rates AS (
        SELECT i.item_id,
               i.name::text AS item_name,
               k.volume_unit::text AS volume_unit,
               COALESCE(h.used_amount, 0) AS used_amount,
               COALESCE(h.usage_days, 0) AS usage_days,
               h.used_amount / NULLIF(p.days, 0) AS daily_usage,
               CASE WHEN i.volume_unit = k.volume_unit THEN i.remaining_volume END AS remaining_volume,
               p.days
        FROM item_units AS k
        JOIN public.cosmetic_item AS i ON i.item_id = k.item_id AND i.user_id = p_user_id
        LEFT JOIN history AS h ON (h.item_id, h.volume_unit) = (k.item_id, k.volume_unit)
        CROSS JOIN period AS p
    ), forecast AS (
        SELECT r.*,
               CASE WHEN r.usage_days >= 3
                    THEN r.remaining_volume * r.days / NULLIF(r.used_amount, 0)
               END AS remaining_days
        FROM rates AS r
    )
    SELECT f.item_id,
           f.item_name,
           f.volume_unit,
           f.used_amount,
           f.usage_days,
           ROUND(f.daily_usage, 6),
           f.remaining_volume,
           ROUND(f.remaining_days, 2),
           CASE WHEN f.remaining_days IS NOT NULL
                THEN DENSE_RANK() OVER (ORDER BY f.remaining_days NULLS LAST)
           END
    FROM forecast AS f
    ORDER BY f.remaining_days NULLS LAST, f.item_id, f.volume_unit NULLS LAST;
$$;
