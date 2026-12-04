-- 1. Фильтрация косметических средств пользователя по категории 
SELECT
  ci.item_id AS id,
  ci.user_id,
  ci.category_id,
  c.name AS category_name,
  ci.name,
  ci.brand,
  ci.expiration_date,
  CASE
    WHEN ci.expiration_date < CURRENT_DATE THEN 'expired'
    WHEN ci.expiration_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'expiring_soon'
    ELSE 'valid'
  END AS expiry_status
FROM cosmetic_item ci
JOIN category c ON c.category_id = ci.category_id
WHERE ci.user_id = :user_id
  AND (:category_id IS NULL OR ci.category_id = :category_id)
ORDER BY ci.item_id DESC;
-- 2. Подсчёт количества средств по каждой из 8 категорий для пользователя
SELECT
  c.category_id AS id,
  c.name,
  COUNT(ci.item_id)::INT AS items_count
FROM category c
LEFT JOIN cosmetic_item ci
  ON ci.category_id = c.category_id
 AND ci.user_id = :user_id
GROUP BY c.category_id, c.name
ORDER BY c.name ASC;
