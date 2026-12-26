-- Предварительно применить миграции и загрузить v3_demo_data.sql в тестовую базу.
BEGIN;

DO $$
DECLARE
    demo_user integer;
    empty_user integer;
    category integer;
    anchor date;
    day_utc date := (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;
    cream integer;
    row_data record;
    expiry_actual date;
    expiry_expected date;
    expiry_item integer;
    zone text;
BEGIN
    SELECT user_id INTO STRICT demo_user
    FROM public.app_user WHERE email = 'analytics-r3@example.invalid';

    SELECT max(execution_date) INTO anchor
    FROM public.routine_usage_mart WHERE user_id = demo_user AND fact_type = 'execution';
    IF anchor IS NULL THEN
        RAISE EXCEPTION 'Загрузите демонстрационные данные R3';
    END IF;
  IF EXISTS (
        SELECT 1 FROM public.routine_usage_mart WHERE user_id = demo_user
        GROUP BY execution_id, fact_type, item_id HAVING COUNT(*) > 1
    ) OR (SELECT COUNT(*) FROM public.routine_usage_mart WHERE user_id = demo_user) <> 14 THEN
        RAISE EXCEPTION 'Нет единственности строки витрины или потеряны факты';
    END IF;

    SELECT * INTO STRICT row_data
    FROM public.routine_care_metrics(demo_user, anchor - 6, anchor)
    WHERE routine_type = 'morning';
    IF (row_data.completed_count, row_data.period_days, row_data.regularity_percent)
           IS DISTINCT FROM (3, 7, 42.86) THEN
        RAISE EXCEPTION 'Ожидался утренний уход 3 из 7 (42.86%%): %', row_data;
    END IF;

    SELECT * INTO STRICT row_data
    FROM public.routine_care_metrics(demo_user, anchor - 6, anchor)
    WHERE routine_type = 'evening';
    IF (row_data.completed_count, row_data.regularity_percent) IS DISTINCT FROM (2, 28.57) THEN
        RAISE EXCEPTION 'Ожидался вечерний уход 2 из 7 (28.57%%): %', row_data;
    END IF;

    SELECT * INTO STRICT row_data
    FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
    WHERE item_name = 'Крем R3' AND volume_unit = 'ml';
    cream := row_data.item_id;
    IF (row_data.used_amount, row_data.usage_days, row_data.daily_usage, row_data.remaining_volume,
        row_data.remaining_days, row_data.refill_rank)
           IS DISTINCT FROM (8, 3, 1.142857, 16, 14, 1) THEN
        RAISE EXCEPTION 'Неверный расход или прогноз крема: %', row_data;
    END IF;

    SELECT * INTO STRICT row_data
    FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
    WHERE item_name = 'Маска R3' AND volume_unit = 'g';
    IF (row_data.used_amount, row_data.usage_days, row_data.daily_usage) IS DISTINCT FROM (6, 2, 0.857143)
        OR row_data.remaining_days IS NOT NULL THEN
        RAISE EXCEPTION 'Маска: расход 6 г за два дня, данных для прогноза мало: %', row_data;
    END IF;

    SELECT * INTO STRICT row_data
    FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
    WHERE item_name = 'Патчи R3' AND volume_unit = 'pcs';
    IF row_data.used_amount <> 1 OR row_data.remaining_days IS NOT NULL THEN
        RAISE EXCEPTION 'Патчи: ожидалась одна использованная штука без прогноза';
    END IF;

    IF (SELECT COUNT(*) FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
        WHERE item_name IN ('Гель без истории R3', 'Средство без объёма R2')
          AND used_amount = 0 AND daily_usage IS NULL AND remaining_days IS NULL) <> 2 THEN
        RAISE EXCEPTION 'Отсутствие истории должно давать нулевой расход и NULL для среднего и прогноза';
    END IF;
  IF EXISTS (SELECT 1 FROM public.routine_care_metrics(demo_user, anchor, anchor - 1))
        OR EXISTS (SELECT 1 FROM public.routine_usage_metrics(demo_user, NULL, anchor))
        OR EXISTS (SELECT 1 FROM public.routine_care_metrics(demo_user, anchor - 7, anchor - 7)
                   WHERE completed_count <> 0 OR regularity_percent <> 0) THEN
        RAISE EXCEPTION 'Некорректная обработка пустого или недопустимого периода';
    END IF;

    -- Историческая запись в другой единице не добавляется к расходу в мл.
    INSERT INTO public.usage_log (execution_id, item_id, user_id, used_amount, volume_unit)
    SELECT execution_id, cream, demo_user, 5, 'g'
    FROM public.routine_execution WHERE user_id = demo_user AND execution_date = anchor;

    IF (SELECT array_agg(used_amount ORDER BY volume_unit)
        FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor) WHERE item_id = cream)
            IS DISTINCT FROM ARRAY[5, 8]::numeric[]
       OR EXISTS (SELECT 1 FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
                  WHERE item_id = cream AND volume_unit = 'g'
                    AND (remaining_volume IS NOT NULL OR remaining_days IS NOT NULL)) THEN
        RAISE EXCEPTION 'Исторические единицы смешались';
    END IF;

    UPDATE public.cosmetic_item SET remaining_volume = 0 WHERE item_id = cream;
    IF (SELECT remaining_days FROM public.routine_usage_metrics(demo_user, anchor - 6, anchor)
        WHERE item_id = cream AND volume_unit = 'ml') IS DISTINCT FROM 0::numeric THEN
        RAISE EXCEPTION 'При нулевом известном остатке и достаточной истории прогноз равен нулю';
    END IF;

    INSERT INTO public.app_user (username, email, password_hash)
    VALUES ('SQL проверка R3', gen_random_uuid()::text || '@example.invalid', 'disabled:' || repeat('0',128))
    RETURNING user_id INTO empty_user;
    IF EXISTS (SELECT 1 FROM public.routine_usage_metrics(empty_user, anchor - 6, anchor))
        OR (SELECT COUNT(*) FROM public.routine_care_metrics(empty_user, anchor - 6, anchor)
            WHERE completed_count = 0 AND regularity_percent = 0) <> 2
        OR (SELECT expired_percent FROM public.user_cosmetic_statistics WHERE user_id = empty_user)
           IS DISTINCT FROM 0::numeric THEN
        RAISE EXCEPTION 'Пустая коллекция получила историю или ненулевую долю';
    END IF;

    SELECT category_id INTO STRICT category FROM public.category WHERE name = 'Уход за лицом';
    INSERT INTO public.cosmetic_item (user_id, category_id, name, expiration_date)
    SELECT empty_user, category, 'Проверка границы R2', day_utc + days
    FROM (VALUES (-1), (0), (30), (31)) AS offsets(days);

    FOREACH zone IN ARRAY ARRAY['Pacific/Kiritimati', 'Pacific/Honolulu'] LOOP
        PERFORM set_config('TimeZone', zone, true);
        SELECT * INTO STRICT row_data FROM public.user_cosmetic_statistics WHERE user_id = empty_user;
        IF (row_data.total, row_data.active, row_data.expiring_soon, row_data.expired, row_data.expired_percent)
               IS DISTINCT FROM (4, 1, 2, 1, 25.00)
           OR (SELECT completed_count FROM public.routine_care_metrics(demo_user, anchor, anchor)
               WHERE routine_type = 'evening') IS DISTINCT FROM 1::bigint THEN
            RAISE EXCEPTION 'Смена часового пояса сеанса изменила расчёт UTC: %', zone;
        END IF;
    END LOOP;

    INSERT INTO public.cosmetic_item (user_id, category_id, name, expiration_date, opened_at, pao_months)
    VALUES (empty_user, category, 'Проверка PAO R2', DATE '2028-07-01', DATE '2028-01-31', 1)
    RETURNING item_id INTO expiry_item;
    SELECT effective_expiration_date INTO STRICT expiry_actual
    FROM public.cosmetic_expiration WHERE item_id = expiry_item;
    expiry_expected := DATE '2028-02-29';
    IF expiry_actual IS DISTINCT FROM expiry_expected THEN
        RAISE EXCEPTION 'Фактический срок с PAO ожидался % вместо %', expiry_expected, expiry_actual;
    END IF;

    RAISE NOTICE 'Проверки аналитики R3 и срока годности R2 пройдены';
END;
$$;

ROLLBACK;
