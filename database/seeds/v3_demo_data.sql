-- Запускать в тестовой базе. Повторный запуск оставляет историю первого запуска.
DO $$
DECLARE
    demo_user integer;
    category integer;
    cream integer;
    mask integer;
    patch integer;
    morning integer;
    evening integer;
    day_utc date := (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;
BEGIN
    INSERT INTO public.app_user (username, email, password_hash)
    VALUES ('Демо аналитики R3', 'analytics-r3@example.invalid', 'disabled:' || repeat('0', 128))
    ON CONFLICT (email) DO NOTHING
    RETURNING user_id INTO demo_user;

    IF demo_user IS NULL THEN
        RAISE NOTICE 'Данные демо R3 уже загружены';
        RETURN;
    END IF;

    INSERT INTO public.category (name)
    VALUES ('Уход за лицом')
    ON CONFLICT (name) DO NOTHING;

    SELECT category_id INTO STRICT category
    FROM public.category WHERE name = 'Уход за лицом';

    INSERT INTO public.cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (demo_user, category, 'Крем R3', day_utc + 365, 26, 16, 'ml')
    RETURNING item_id INTO cream;

    INSERT INTO public.cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (demo_user, category, 'Маска R3', day_utc + 365, 24, 18, 'g')
    RETURNING item_id INTO mask;

    INSERT INTO public.cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES (demo_user, category, 'Патчи R3', day_utc + 365, 5, 4, 'pcs')
    RETURNING item_id INTO patch;

    INSERT INTO public.cosmetic_item
        (user_id, category_id, name, expiration_date, initial_volume, remaining_volume, volume_unit)
    VALUES
        (demo_user, category, 'Гель без истории R3', day_utc + 365, 20, 20, 'ml'),
        (demo_user, category, 'Средство без объёма R2', day_utc + 365, NULL, NULL, NULL);

    INSERT INTO public.routine (user_id, routine_type)
    VALUES (demo_user, 'morning') RETURNING routine_id INTO morning;

    INSERT INTO public.routine (user_id, routine_type)
    VALUES (demo_user, 'evening') RETURNING routine_id INTO evening;

    INSERT INTO public.routine_item (routine_id, item_id, user_id, position, usage_amount)
    VALUES (morning, cream, demo_user, 1, 2),
           (morning, patch, demo_user, 2, 1),
           (evening, mask, demo_user, 1, 3);
    WITH schedule AS (
        SELECT *
        FROM (VALUES
            (morning, -8, TIME '07:00'), (morning, -6, TIME '07:00'),
            (evening, -6, TIME '21:00'), (morning, -4, TIME '07:00'),
            (morning, -2, TIME '07:00'), (evening, 0, TIME '00:15')
        ) AS s(routine_id, offset_days, execution_time)
    ), inserted AS (
        INSERT INTO public.routine_execution (routine_id, user_id, execution_date, executed_at)
        SELECT s.routine_id, demo_user, day_utc + s.offset_days,
               ((day_utc + s.offset_days) + s.execution_time) AT TIME ZONE 'UTC'
        FROM schedule AS s
        RETURNING execution_id, routine_id, execution_date
    )
    INSERT INTO public.usage_log (execution_id, item_id, user_id, used_amount, volume_unit)
    SELECT e.execution_id, v.item_id, demo_user, v.used_amount, v.volume_unit
    FROM inserted AS e
    JOIN (VALUES
        (morning, -8, cream, 2, 'ml'), (morning, -6, cream, 2, 'ml'),
        (evening, -6, cream, 2, 'ml'), (evening, -6, mask, 3, 'g'),
        (morning, -4, cream, 2, 'ml'), (morning, -4, patch, 1, 'pcs'),
        (morning, -2, cream, 2, 'ml'), (evening, 0, mask, 3, 'g')
    ) AS v(routine_id, offset_days, item_id, used_amount, volume_unit)
      ON (v.routine_id, day_utc + v.offset_days) = (e.routine_id, e.execution_date);
END;
$$;
