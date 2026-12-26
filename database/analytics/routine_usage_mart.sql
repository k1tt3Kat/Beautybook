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
