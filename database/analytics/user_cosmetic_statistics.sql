CREATE OR REPLACE VIEW public.user_cosmetic_statistics AS
WITH counts AS (
    SELECT
        u.user_id,
        COUNT(i.item_id) AS total,
        COUNT(i.item_id) FILTER (
            WHERE i.effective_expiration_date > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + 30
        ) AS active,
        COUNT(i.item_id) FILTER (
            WHERE i.effective_expiration_date BETWEEN (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AND (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + 30
        ) AS expiring_soon,
        COUNT(i.item_id) FILTER (
            WHERE i.effective_expiration_date < (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
        ) AS expired
    FROM public.app_user AS u
    LEFT JOIN public.cosmetic_expiration AS i ON i.user_id = u.user_id
    GROUP BY u.user_id
)
SELECT
    user_id,
    total,
    active,
    expiring_soon,
    expired,
    COALESCE(ROUND(100.0 * expired / NULLIF(total, 0), 2), 0) AS expired_percent
FROM counts;

-- Пример для тестового пользователя 1. В приложении используйте ID аутентифицированного пользователя
SELECT user_id, total, active, expiring_soon, expired, expired_percent
FROM public.user_cosmetic_statistics
WHERE user_id = 1;

-- Распределение по категориям для того же тестового пользователя с учётом нулевого количества.
SELECT
    c.category_id,
    c.name,
    COUNT(i.item_id) AS item_count
FROM public.category AS c
LEFT JOIN public.cosmetic_item AS i
    ON i.category_id = c.category_id
   AND i.user_id = 1
GROUP BY c.category_id, c.name
ORDER BY c.category_id;
