SELECT
    'app_user' AS table_name,
    COUNT(*) AS row_count,
    MD5(COALESCE(
        JSONB_AGG(TO_JSONB(u) ORDER BY user_id)::TEXT,
        '[]'
    )) AS data_hash
FROM app_user u

UNION ALL

SELECT
    'category',
    COUNT(*),
    MD5(COALESCE(
        JSONB_AGG(TO_JSONB(c) ORDER BY category_id)::TEXT,
        '[]'
    ))
FROM category c

UNION ALL

SELECT
    'cosmetic_item',
    COUNT(*),
    MD5(COALESCE(
        JSONB_AGG(
            JSONB_BUILD_ARRAY(
                item_id,
                user_id,
                category_id,
                name,
                brand,
                expiration_date,
                opened_at,
                pao_months,
                image_url
            ) ORDER BY item_id
        )::TEXT,
        '[]'
    ))
FROM cosmetic_item

UNION ALL

SELECT
    'app_session',
    COUNT(*),
    MD5(COALESCE(
        JSONB_AGG(TO_JSONB(s) ORDER BY token_hash)::TEXT,
        '[]'
    ))
FROM app_session s

ORDER BY table_name;
