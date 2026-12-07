-- =====================================================================
-- En Ruta UTM · Migración 002: alineación con el Product Backlog (HU02–HU06)
-- Ejecutar DESPUÉS de en_ruta_utm_schema.sql (SQL Editor > New query > Run).
-- Agrega: sentido (Hacia/Desde UTM), punto de salida (zona), estado "Llena"
-- y datos de demostración con botón de reinicio (HU06).
-- =====================================================================

-- ---------- 1. Columnas nuevas ----------
create type public.sentido_ruta as enum ('hacia_utm', 'desde_utm');

alter table public.rutas
  add column sentido        public.sentido_ruta not null default 'hacia_utm',
  add column zona           text,           -- punto de salida / zona (el extremo que no es la UTM)
  add column es_demo        boolean not null default false,
  add column conductor_demo text,
  add column vehiculo_demo  text;

update public.rutas set zona = origen where zona is null;
alter table public.rutas alter column zona set not null;
alter table public.rutas add constraint rutas_zona_largo check (char_length(zona) between 2 and 100);

-- Las rutas de demostración no tienen conductor real
alter table public.rutas alter column conductor_id drop not null;
alter table public.rutas add constraint rutas_con_dueno check (es_demo or conductor_id is not null);

-- Las rutas demo pueden nacer con lugares ya ocupados (ruta "Llena")
create or replace function public.iniciar_lugares() returns trigger
language plpgsql as $$
begin
  if not new.es_demo then new.lugares_disponibles := new.lugares_totales; end if;
  return new;
end $$;

-- Los usuarios pueden indicar sentido y zona al publicar (es_demo NO se concede)
grant insert (sentido, zona) on public.rutas to authenticated;

-- ---------- 2. Catálogo con sentido, zona y estado "Llena" ----------
drop view public.rutas_catalogo;
create view public.rutas_catalogo as
select r.id, r.origen, r.destino, r.sentido, r.zona, r.salida,
       r.lugares_disponibles, r.cooperacion_sugerida,
       coalesce(u.nombre, r.conductor_demo)          as conductor,
       coalesce(v.marca_modelo, r.vehiculo_demo)     as vehiculo,
       (r.lugares_disponibles = 0)                   as llena
from public.rutas r
left join public.usuarios u on u.id = r.conductor_id
left join public.vehiculos v on v.conductor_id = r.conductor_id
where r.estado = 'abierta' and r.salida > now();
grant select on public.rutas_catalogo to authenticated;

-- ---------- 3. HU06: datos de demostración ----------
create function public.sembrar_demo() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rutas where es_demo;  -- las reservas demo se eliminan en cascada
  insert into public.rutas
    (conductor_id, origen, destino, sentido, zona, salida,
     lugares_totales, lugares_disponibles, cooperacion_sugerida,
     es_demo, conductor_demo, vehiculo_demo)
  select null,
         case when s = 'hacia_utm' then z else 'UTM Campus Morelia' end,
         case when s = 'hacia_utm' then 'UTM Campus Morelia' else z end,
         s::public.sentido_ruta, z, now() + h, tot, disp, 12, true, c, v
  from (values
    ('hacia_utm', 'Col. Centro',          interval '1 hour',   3, 2, 'Demo · Ana López',      'Nissan Versa gris'),
    ('hacia_utm', 'Félix Ireta',          interval '20 hours', 4, 3, 'Demo · Jorge Pérez',    'Chevy rojo'),
    ('desde_utm', 'Chapultepec Norte',    interval '27 hours', 3, 3, 'Demo · María Rodríguez','Kia Rio blanco'),
    ('hacia_utm', 'Vasco de Quiroga',     interval '28 hours', 2, 0, 'Demo · Luis Torres',    'VW Gol azul'),
    ('desde_utm', 'Santa María de Guido', interval '30 hours', 3, 1, 'Demo · Sofía Núñez',    'Honda Fit negro')
  ) as d(s, z, h, tot, disp, c, v);
end $$;
revoke execute on function public.sembrar_demo() from public, anon, authenticated;

-- Botón "Reiniciar datos de demostración" de la app (solo toca filas es_demo)
create function public.reiniciar_demo() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  perform public.sembrar_demo();
end $$;
revoke execute on function public.reiniciar_demo() from public, anon;
grant execute on function public.reiniciar_demo() to authenticated;

select public.sembrar_demo();  -- precarga inicial de las 5 rutas de ejemplo
