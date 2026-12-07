-- =====================================================================
-- En Ruta UTM · Cambio de dominio institucional a @ut-morelia.edu.mx
-- Ejecutar UNA vez en Supabase > SQL Editor si ya habías corrido el esquema anterior.
-- (Si vas a empezar de cero, el esquema nuevo ya incluye el dominio correcto.)
-- =====================================================================

-- 1. Validación en el servidor al crear cuentas
create or replace function public.validar_correo_utm() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.email !~* '^[^@\s]+@ut-morelia\.edu\.mx$' then
    raise exception 'Solo se permiten correos @ut-morelia.edu.mx';
  end if;
  return new;
end $$;

-- 2. Restricción de la tabla usuarios (NOT VALID: no revisa cuentas de prueba ya creadas)
alter table public.usuarios drop constraint if exists usuarios_correo_check;
alter table public.usuarios
  add constraint usuarios_correo_check
  check (correo ~* '^[^@\s]+@ut-morelia\.edu\.mx$') not valid;
