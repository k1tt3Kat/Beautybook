BEGIN;

SELECT
    item_id,
    user_id,
    initial_volume,
    remaining_volume,
    volume_unit
FROM cosmetic_item
WHERE item_id = $1
  AND user_id = $2
FOR UPDATE;

UPDATE cosmetic_item
SET remaining_volume = $6::NUMERIC
WHERE item_id = $1
  AND user_id = $2
  AND initial_volume IS NOT NULL
  AND remaining_volume IS NOT NULL
  AND volume_unit IS NOT NULL
  AND initial_volume = $3::NUMERIC
  AND remaining_volume = $4::NUMERIC
  AND volume_unit = $5::VARCHAR
  AND $6::NUMERIC BETWEEN 0 AND initial_volume
  AND $6::NUMERIC = ROUND($6::NUMERIC, 3)
  AND (
      volume_unit <> 'pcs'
      OR $6::NUMERIC = TRUNC($6::NUMERIC)
  )
RETURNING
    item_id,
    initial_volume,
    remaining_volume,
    volume_unit;

COMMIT;
