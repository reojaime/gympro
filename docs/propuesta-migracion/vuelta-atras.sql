-- BORRADOR PARA REVISIÓN. Devuelve el guardado a la función de antes, intacta.
-- No borra datos: los entrenamientos no se tocan y `workout_ops` se conserva.
-- Los disparadores de borrado siguen puestos a propósito: anotan lo borrado e
-- impiden que una petición atrasada lo vuelva a crear, también mientras tanto.
-- Ejecutar entero en una sola transacción.
drop function public.apply_workout_change(uuid, jsonb);
alter function private.apply_workout_change_core(uuid, jsonb) rename to apply_workout_change;
alter function private.apply_workout_change(uuid, jsonb) set schema public;
