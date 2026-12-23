const { Router } = require('express');

module.exports = function analyticsRouter(prisma, requireSession) {
  const router = Router();

  router.get('/analytics/routines', requireSession, async (req, res) => {
    const days = req.query.days ?? '30';
    if (!['7', '30', '90'].includes(days)) {
      return res.status(400).json({ message: 'Выбери период 7, 30 или 90 дней.' });
    }

    const [stats] = await prisma.$queryRaw`
      WITH today AS (
        SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS utc_date
      ), period AS (
        SELECT utc_date - (${Number(days)}::integer - 1) AS date_from,
               utc_date AS date_to
        FROM today
      )
      SELECT p.date_from::text AS "dateFrom",
             p.date_to::text AS "dateTo",
             (
               SELECT jsonb_agg(jsonb_build_object(
                 'routineType', c.routine_type, 'completedCount', c.completed_count,
                 'periodDays', c.period_days, 'regularityPercent', c.regularity_percent
               ) ORDER BY c.routine_type DESC)
               FROM public.routine_care_metrics(${req.user.id}::integer, p.date_from, p.date_to) AS c
             ) AS routines,
             COALESCE((
               SELECT jsonb_agg(jsonb_build_object(
                 'itemId', u.item_id, 'itemName', u.item_name, 'volumeUnit', u.volume_unit,
                 'usedAmount', u.used_amount, 'dailyUsage', u.daily_usage,
                 'remainingVolume', u.remaining_volume, 'remainingDays', u.remaining_days
               ) ORDER BY u.refill_rank NULLS LAST, u.item_name, u.item_id, u.volume_unit NULLS LAST)
               FROM public.routine_usage_metrics(${req.user.id}::integer, p.date_from, p.date_to) AS u
             ), '[]'::jsonb) AS usage
      FROM period AS p
    `;

    return res.json({
      ...stats,
      completedTotal: stats.routines.reduce((total, routine) => total + routine.completedCount, 0),
    });
  });

  return router;
};
