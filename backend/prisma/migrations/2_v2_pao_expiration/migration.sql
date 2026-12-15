BEGIN;

ALTER TABLE cosmetic_item
    ADD COLUMN opened_at DATE,
    ADD COLUMN pao_months INTEGER;

ALTER TABLE cosmetic_item
ADD CONSTRAINT chk_pao_months_positive
CHECK (pao_months > 0);

CREATE VIEW cosmetic_expiration AS
SELECT
    item_id,
    user_id,
    expiration_date,
    opened_at,
    pao_months,
    CASE
        WHEN opened_at IS NULL OR pao_months IS NULL
            THEN expiration_date

        WHEN pao_months >
            (EXTRACT(YEAR FROM expiration_date)
            - EXTRACT(YEAR FROM opened_at)) * 12
            + EXTRACT(MONTH FROM expiration_date)
            - EXTRACT(MONTH FROM opened_at)
            THEN expiration_date

        ELSE LEAST(
            expiration_date,
            (opened_at + pao_months * INTERVAL '1 month')::DATE
        )
    END AS effective_expiration_date
FROM cosmetic_item;

COMMIT;