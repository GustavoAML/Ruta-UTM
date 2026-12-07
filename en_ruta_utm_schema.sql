-- =====================================================================
-- En Ruta UTM · Esquema MVP para Supabase (PostgreSQL)
-- Pegar completo en: Supabase > SQL Editor > New query > Run
-- Alcance: sin pagos, sin chat, sin GPS en vivo, sin documentos sensibles.
-- =====================================================================

-- ---------- 1. Tipos ----------
create type public.rol_usuario as enum ('pasajero', 'conductor');
create type public.estado_reserva as enum ('activa', 'cancelada');

-- ---------- 2. Tablas ----------
create table public.usuarios (
  id        uuid primary key references auth.users (id) on delete cascade,
  nombre    text not null check (char_length(nombre) between 2 and 80),
  matricula text not null unique check (matricula ~ '^[A-Za-z0-9]{5,12}$'),
  correo    text not null unique check (correo ~* '^[^@\s]+@ut-morelia\.edu\.mx$'),
  rol       public.rol_usuario not null default 'pasajero',
  telefono  text check (telefono ~ '^[0-9]{10}$'),  -- solo para el botón de WhatsApp
  creado_en timestamptz not null default now()
);

create table public.vehiculos (
  id           uuid primary key default gen_random_uuid(),
  conductor_id uuid not null unique default auth.uid()
               references public.usuarios (id) on delete cascade,
  marca_modelo text not null check (char_length(marca_modelo) between 2 and 60),
  asientos     smallint not null check (asientos between 1 and 6)
);

create table public.puntos_abordaje (
  id     serial primary key,
  nombre text not null,
  lat    double precision,  -- coordenada fija (no es GPS en vivo)
  lng    double precision,
  activo boolean not null default true
);

create table public.rutas (
  id                   uuid primary key default gen_random_uuid(),
  conductor_id         uuid not null default auth.uid()
                       references public.usuarios (id) on delete cascade,
  origen               text not null check (char_length(origen) between 2 and 100),
  destino              text not null default 'UTM Campus Morelia',
  salida               timestamptz not null,
  lugares_totales      smallint not null check (lugares_totales between 1 and 6),
  lugares_disponibles  smallint not null check (lugares_disponibles >= 0),
  cooperacion_sugerida numeric(5,2) not null default 12
                       check (cooperacion_sugerida between 0 and 50),
  estado               text not null default 'abierta'
                       check (estado in ('abierta', 'cerrada', 'cancelada')),
  creado_en            timestamptz not null default now(),
  check (lugares_disponibles <= lugares_totales)
);
create index rutas_abiertas_idx on public.rutas (salida) where estado = 'abierta';

create table public.reservas (
  id          uuid primary key default gen_random_uuid(),
  ruta_id     uuid not null references public.rutas (id) on delete cascade,
  pasajero_id uuid not null default auth.uid()
              references public.usuarios (id) on delete cascade,
  punto_id    integer not null references public.puntos_abordaje (id),
  estado      public.estado_reserva not null default 'activa',
  creado_en   timestamptz not null default now()
);
-- Un pasajero solo puede tener una reserva activa por ruta
create unique index reservas_unica_activa
  on public.reservas (ruta_id, pasajero_id) where estado = 'activa';

-- ---------- 3. Funciones y triggers ----------
-- 3.1 Solo correos institucionales pueden registrarse (validación en servidor)
create function public.validar_correo_utm() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or new.email !~* '^[^@\s]+@ut-morelia\.edu\.mx$' then
    raise exception 'Solo se permiten correos @ut-morelia.edu.mx';
  end if;
  return new;
end $$;

create trigger validar_correo_utm before insert on auth.users
  for each row execute function public.validar_correo_utm();

-- 3.2 Crea el perfil con los datos enviados en el registro (options.data)
create function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.usuarios (id, nombre, matricula, correo, rol, telefono)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', ''),
    new.raw_user_meta_data ->> 'matricula',
    new.email,
    coalesce((new.raw_user_meta_data ->> 'rol')::public.rol_usuario, 'pasajero'),
    nullif(new.raw_user_meta_data ->> 'telefono', '')
  );
  -- Conductor: el vehículo viaja en el registro (aún no hay sesión hasta confirmar el correo)
  if new.raw_user_meta_data ->> 'rol' = 'conductor'
     and new.raw_user_meta_data ->> 'marca_modelo' is not null then
    insert into public.vehiculos (conductor_id, marca_modelo, asientos)
    values (new.id,
            new.raw_user_meta_data ->> 'marca_modelo',
            (new.raw_user_meta_data ->> 'asientos')::smallint);
  end if;
  return new;
end $$;

create trigger crear_perfil after insert on auth.users
  for each row execute function public.crear_perfil();

-- 3.3 Al publicar una ruta, todos los lugares inician disponibles
create function public.iniciar_lugares() returns trigger
language plpgsql as $$
begin
  new.lugares_disponibles := new.lugares_totales;
  return new;
end $$;

create trigger iniciar_lugares before insert on public.rutas
  for each row execute function public.iniciar_lugares();

-- 3.4 Auxiliar: ¿el usuario actual es conductor?
create function public.es_conductor() returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.usuarios
                 where id = auth.uid() and rol = 'conductor');
$$;

-- 3.5 Apartar lugar (atómico: evita que dos personas tomen el último asiento)
create function public.apartar_lugar(p_ruta uuid, p_punto integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_ruta public.rutas%rowtype;
  v_id   uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into v_ruta from public.rutas where id = p_ruta for update;
  if not found or v_ruta.estado <> 'abierta' or v_ruta.salida <= now() then
    raise exception 'Ruta no disponible';
  end if;
  if v_ruta.conductor_id = auth.uid() then
    raise exception 'No puedes apartar lugar en tu propia ruta';
  end if;
  if v_ruta.lugares_disponibles <= 0 then raise exception 'Sin lugares disponibles'; end if;
  if not exists (select 1 from public.puntos_abordaje where id = p_punto and activo) then
    raise exception 'Punto de abordaje inválido';
  end if;
  insert into public.reservas (ruta_id, pasajero_id, punto_id)
    values (p_ruta, auth.uid(), p_punto) returning id into v_id;
  update public.rutas set lugares_disponibles = lugares_disponibles - 1 where id = p_ruta;
  return v_id;
end $$;

-- 3.6 Cancelar reserva (devuelve el lugar)
create function public.cancelar_reserva(p_reserva uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.reservas%rowtype;
begin
  select * into v from public.reservas
    where id = p_reserva and pasajero_id = auth.uid() and estado = 'activa' for update;
  if not found then raise exception 'Reserva no encontrada'; end if;
  update public.reservas set estado = 'cancelada' where id = p_reserva;
  update public.rutas set lugares_disponibles = lugares_disponibles + 1 where id = v.ruta_id;
end $$;

-- 3.7 Teléfono del conductor: solo lo recibe quien tiene reserva activa en esa ruta
create function public.contacto_whatsapp(p_ruta uuid) returns text
language sql security definer stable set search_path = '' as $$
  select u.telefono
  from public.rutas r
  join public.usuarios u on u.id = r.conductor_id
  where r.id = p_ruta
    and exists (select 1 from public.reservas b
                where b.ruta_id = r.id and b.pasajero_id = auth.uid() and b.estado = 'activa');
$$;

-- ---------- 4. Catálogo público (sin correo, matrícula ni teléfono) ----------
create view public.rutas_catalogo as
select r.id, r.origen, r.destino, r.salida, r.lugares_disponibles,
       r.cooperacion_sugerida, u.nombre as conductor, v.marca_modelo as vehiculo
from public.rutas r
join public.usuarios u on u.id = r.conductor_id
left join public.vehiculos v on v.conductor_id = r.conductor_id
where r.estado = 'abierta' and r.salida > now() and r.lugares_disponibles > 0;

-- ---------- 5. Row Level Security ----------
alter table public.usuarios        enable row level security;
alter table public.vehiculos       enable row level security;
alter table public.puntos_abordaje enable row level security;
alter table public.rutas           enable row level security;
alter table public.reservas        enable row level security;

create policy usuarios_ver_propio on public.usuarios
  for select to authenticated using (id = auth.uid());
create policy usuarios_editar_propio on public.usuarios
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy vehiculos_ver_propio on public.vehiculos
  for select to authenticated using (conductor_id = auth.uid());
create policy vehiculos_crear on public.vehiculos
  for insert to authenticated with check (conductor_id = auth.uid() and public.es_conductor());
create policy vehiculos_editar on public.vehiculos
  for update to authenticated using (conductor_id = auth.uid()) with check (conductor_id = auth.uid());
create policy vehiculos_borrar on public.vehiculos
  for delete to authenticated using (conductor_id = auth.uid());

create policy puntos_ver on public.puntos_abordaje
  for select to authenticated using (activo);

create policy rutas_ver on public.rutas
  for select to authenticated using (estado = 'abierta' or conductor_id = auth.uid());
create policy rutas_crear on public.rutas
  for insert to authenticated
  with check (conductor_id = auth.uid() and public.es_conductor() and salida > now());
create policy rutas_editar on public.rutas
  for update to authenticated using (conductor_id = auth.uid()) with check (conductor_id = auth.uid());
create policy rutas_borrar on public.rutas
  for delete to authenticated using (conductor_id = auth.uid());

-- Reservas: solo lectura; se crean y cancelan únicamente con las funciones RPC
create policy reservas_ver on public.reservas
  for select to authenticated
  using (pasajero_id = auth.uid()
         or exists (select 1 from public.rutas r
                    where r.id = ruta_id and r.conductor_id = auth.uid()));

-- ---------- 6. Permisos mínimos (principio de mínimo privilegio) ----------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.usuarios, public.vehiculos, public.puntos_abordaje,
                public.rutas, public.reservas, public.rutas_catalogo to authenticated;
grant update (nombre, telefono) on public.usuarios to authenticated;

grant insert (marca_modelo, asientos) on public.vehiculos to authenticated;
grant update (marca_modelo, asientos) on public.vehiculos to authenticated;
grant delete on public.vehiculos to authenticated;

grant insert (origen, destino, salida, lugares_totales, cooperacion_sugerida)
  on public.rutas to authenticated;
grant update (origen, destino, salida, cooperacion_sugerida, estado)
  on public.rutas to authenticated;
grant delete on public.rutas to authenticated;

revoke execute on function public.apartar_lugar(uuid, integer),
                           public.cancelar_reserva(uuid),
                           public.contacto_whatsapp(uuid),
                           public.es_conductor() from public, anon;
grant execute on function public.apartar_lugar(uuid, integer),
                          public.cancelar_reserva(uuid),
                          public.contacto_whatsapp(uuid),
                          public.es_conductor() to authenticated;

-- ---------- 7. Datos iniciales ----------
-- Reemplaza lat/lng con las coordenadas reales de cada punto de abordaje.
insert into public.puntos_abordaje (nombre) values
  ('Punto 1 · Av. Madero Poniente'),
  ('Punto 2 · Parque Cuauhtémoc'),
  ('Punto 3 · Av. Acueducto');
