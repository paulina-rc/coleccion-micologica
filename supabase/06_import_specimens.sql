-- =====================================================================
-- 06_import_specimens.sql · Colección Micológica UNED (CITTED)
-- import_specimens(): importa las recolectas del Excel del equipo
-- (CITTED-0001 a CITTED-0076) en una sola transacción.
--
-- Se corre después de 05_save_specimen.sql (usa clean_text). Se puede
-- volver a correr.
-- =====================================================================
--
-- Por qué una sola transacción: la importación escribe en 10 tablas
-- (imports, sites, trips, person_trip, people, taxa, specimens,
-- field_descriptions, lab_descriptions y person_specimen). Si una fila
-- falla a la mitad, no se guarda nada: es más fácil corregir el Excel y
-- volver a importar que buscar qué quedó a medias.
--
-- Por qué validar otra vez aquí: el navegador lee y limpia el Excel y
-- ya avisa de los errores, pero alguien podría llamar a esta función
-- desde la consola sin pasar por esa revisión. La regla real vive aquí.
-- Se valida TODO antes de escribir la primera fila.
--
-- Solo el administrador puede importar. La función es "security
-- invoker", igual que save_specimen: corre con los permisos de quien la
-- llama, así que RLS y los triggers de 02 se siguen aplicando. log_change
-- ya registra cada recolecta como 'imported' porque trae import_id.
--
-- Errores de validación: código 22023 y un mensaje en español con el
-- código de la fila. La página los muestra tal cual, como los de
-- save_specimen.
--
-- Forma de p_rows (la arma el JavaScript de la página de importación;
-- un arreglo con un objeto por recolecta):
-- [{
--   "code": "CITTED-0001",
--   "is_trip": true,                     -- true: la fecha es una gira
--   "collected_on": "2026-04-28",        -- o null
--   "time_start": "09:30", "time_end": "12:00",   -- o null
--   "site_name": "Proyecto Asís",        -- o null
--   "locality": "Sector \"perezosos\"",  -- o null
--   "environmental_conditions": "...", "substrate": "...",
--   "identification_text": "¿Xylaria?", "observations": "...",
--   "transcriber": "...",                -- textos o null
--   "latitude": 10.2808871, "longitude": -84.3858433,   -- o null
--   "altitude_min": 1700, "altitude_max": 1800,         -- o null
--   "identification_status": "unidentified" | "to_verify" | "genus" | "species",
--   "taxon": { "genus": "Gymnopus", "species": "dryophilus", "order": null },  -- o null
--   "people": { "collector": ["S. Valerio", "M. Mata"],
--               "co_investigator": [...], "identifier": [...] },
--   "field_team": ["M. Mata", "S. Valerio"],
--   "field": { "body_shape": "...", "color_fresh": "...", "color_handled": "...",
--              "odor_fresh": "...", "odor_collected": "...", "forest_location": "...",
--              "fruiting_body_count": "...", "growth_habit": "...",
--              "spore_print": "...", "humidity": "..." },
--   "lab":   { "pileus": "...", "hymenophore": "...", "stipe": "...",
--              "associated_structures": "...", "organoleptic": "..." }
-- }]
--
-- Devuelve: { "import_id": 3, "imported": 74, "skipped": ["CITTED-0005", ...] }
-- import_id es null si no se importó ninguna (todas ya existían).
-- =====================================================================


create or replace function public.import_specimens(p_file_name text, p_rows jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_file       text := public.clean_text(p_file_name);
  v_row        jsonb;
  v_code       text;
  v_codes      text[] := '{}';
  v_skipped    text[];
  v_count      int;
  v_import_id  bigint;
  v_last       bigint;
  v_called     boolean;
  v_next       bigint;
  -- Datos de la fila (se leen igual en la validación y al guardar)
  v_is_trip    boolean;
  v_date       date;
  v_start      time;
  v_end        time;
  v_lat        numeric;
  v_lon        numeric;
  v_alt_min    int;
  v_alt_max    int;
  v_status     public.identification_status;
  -- Género con mayúscula inicial y epíteto en minúscula, como en save_specimen
  v_genus      text;
  v_species    text;
  v_site_name  text;
  v_site_id    bigint;
  v_trip_id    bigint;
  v_taxon_id   bigint;
  v_id         bigint;
  v_field      jsonb;
  v_lab        jsonb;
  v_role       text;
  v_names      jsonb;
  v_name       text;
  v_person_id  bigint;
  v_position   smallint;
  v_keep       bigint[];
begin
  -- RLS no alcanza: imports y specimens se pueden escribir con cualquier
  -- cuenta del personal. La importación es solo del administrador.
  if not public.is_admin() then
    raise exception 'Solo la cuenta administradora puede importar recolectas.' using errcode = '42501';
  end if;

  if v_file is null then
    raise exception 'Falta el nombre del archivo importado.' using errcode = '22023';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'El archivo no trae recolectas para importar.' using errcode = '22023';
  end if;

  -- Siguiente número que dará la secuencia (04_specimen_code.sql).
  -- Un código importado tiene que ser MENOR: así nunca choca con uno que
  -- la base asigne después a una recolecta nueva del formulario. Si
  -- alguien guarda una recolecta mientras corre la importación, recibe un
  -- número igual o mayor que este, así que tampoco hay choque.
  select s.last_value, s.is_called into v_last, v_called
  from public.specimen_code_seq s;
  v_next := case when v_called then v_last + 1 else v_last end;

  -- =================================================================
  -- 1. Validación de todas las filas, antes de escribir nada
  -- =================================================================
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_code := public.clean_text(v_row ->> 'code');

    if v_code is null or v_code !~ '^CITTED-[0-9]{4}$' then
      raise exception 'Hay una fila con un código inválido (%). El formato es CITTED-0001.',
        coalesce(v_code, 'vacío') using errcode = '22023';
    end if;
    if v_code = any (v_codes) then
      raise exception 'El código % está repetido en el archivo.', v_code using errcode = '22023';
    end if;
    v_codes := v_codes || v_code;

    if substr(v_code, 8)::int >= v_next then
      raise exception 'El código % no se puede importar: la base ya va a dar ese número a las recolectas nuevas (la siguiente es CITTED-%).',
        v_code, lpad(v_next::text, 4, '0') using errcode = '22023';
    end if;

    -- Formato de cada dato. Un error de conversión de Postgres llega en
    -- inglés y sin la fila; aquí se cambia por un mensaje que la página
    -- puede mostrar. Los tipos de las listas se revisan antes, porque
    -- jsonb_each() sobre algo que no es objeto da un error en inglés con
    -- el mismo código 22023 y se mostraría tal cual.
    if jsonb_typeof(coalesce(v_row -> 'people', '{}'::jsonb)) <> 'object'
       or jsonb_typeof(coalesce(v_row -> 'field', '{}'::jsonb)) <> 'object'
       or jsonb_typeof(coalesce(v_row -> 'lab', '{}'::jsonb)) <> 'object'
       or jsonb_typeof(coalesce(v_row -> 'field_team', '[]'::jsonb)) <> 'array'
       or jsonb_typeof(coalesce(nullif(v_row -> 'taxon', 'null'::jsonb), '{}'::jsonb)) <> 'object'
       or exists (select 1 from jsonb_each(coalesce(v_row -> 'people', '{}'::jsonb)) as e
                  where jsonb_typeof(e.value) <> 'array') then
      raise exception 'La recolecta % no tiene la forma esperada (personas, equipo de campo, taxón o descripciones).',
        v_code using errcode = '22023';
    end if;

    begin
      v_is_trip := coalesce((v_row ->> 'is_trip')::boolean, false);
      v_date    := (v_row ->> 'collected_on')::date;
      v_start   := (v_row ->> 'time_start')::time;
      v_end     := (v_row ->> 'time_end')::time;
      v_lat     := (v_row ->> 'latitude')::numeric;
      v_lon     := (v_row ->> 'longitude')::numeric;
      v_alt_min := (v_row ->> 'altitude_min')::int;
      v_alt_max := (v_row ->> 'altitude_max')::int;
      v_status  := coalesce((v_row ->> 'identification_status')::public.identification_status, 'unidentified');
      perform e.key::public.person_role from jsonb_each(coalesce(v_row -> 'people', '{}'::jsonb)) as e;
    exception
      when invalid_text_representation or invalid_datetime_format
           or datetime_field_overflow or numeric_value_out_of_range then
        raise exception 'La recolecta % tiene un dato con formato inválido (fecha, hora, número, estado de identificación o rol).',
          v_code using errcode = '22023';
    end;

    -- Las mismas reglas que save_specimen y los check de la tabla
    if v_date > current_date then
      raise exception 'La recolecta %: la fecha de colecta no puede ser posterior a hoy.', v_code using errcode = '22023';
    end if;
    -- La gira se busca o se crea por su fecha: sin fecha no hay gira.
    if v_is_trip and v_date is null then
      raise exception 'La recolecta % es de una gira pero no tiene fecha de colecta.', v_code using errcode = '22023';
    end if;
    if v_start is not null and v_end is not null and v_end < v_start then
      raise exception 'La recolecta %: la hora de fin no puede ser anterior a la de inicio.', v_code using errcode = '22023';
    end if;
    if v_alt_min is not null and v_alt_max is not null and v_alt_max < v_alt_min then
      raise exception 'La recolecta %: la altitud máxima no puede ser menor que la mínima.', v_code using errcode = '22023';
    end if;
    if (v_lat is null) <> (v_lon is null) then
      raise exception 'La recolecta % tiene solo la latitud o solo la longitud.', v_code using errcode = '22023';
    end if;
    if v_lat is not null and (v_lat not between -90 and 90 or v_lon not between -180 and 180) then
      raise exception 'La recolecta % tiene coordenadas inválidas (latitud entre -90 y 90, longitud entre -180 y 180).',
        v_code using errcode = '22023';
    end if;
    if v_status in ('genus', 'species') and public.clean_text(v_row #>> '{taxon,genus}') is null then
      raise exception 'La recolecta % está identificada hasta género o especie pero no trae el género.',
        v_code using errcode = '22023';
    end if;
    if v_status = 'species' and public.clean_text(v_row #>> '{taxon,species}') is null then
      raise exception 'La recolecta % está identificada hasta especie pero no trae la especie.',
        v_code using errcode = '22023';
    end if;
  end loop;

  -- =================================================================
  -- 2. Las que ya existen no se tocan
  -- Importar dos veces el mismo Excel no sobrescribe lo que el equipo
  -- ya corrigió en el sistema.
  -- =================================================================
  select coalesce(array_agg(s.code order by s.code), '{}') into v_skipped
  from public.specimens s
  where s.code = any (v_codes);

  v_count := cardinality(v_codes) - cardinality(v_skipped);
  if v_count = 0 then
    -- Sin registro en imports: no se importó nada.
    return jsonb_build_object('import_id', null, 'imported', 0, 'skipped', to_jsonb(v_skipped));
  end if;

  insert into public.imports (file_name, row_count)
  values (v_file, v_count)
  returning id into v_import_id;

  -- =================================================================
  -- 3. Guardar cada fila
  -- =================================================================
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_code := public.clean_text(v_row ->> 'code');
    continue when v_code = any (v_skipped);

    v_is_trip := coalesce((v_row ->> 'is_trip')::boolean, false);
    v_date    := (v_row ->> 'collected_on')::date;
    v_lat     := (v_row ->> 'latitude')::numeric;
    v_lon     := (v_row ->> 'longitude')::numeric;
    v_status  := coalesce((v_row ->> 'identification_status')::public.identification_status, 'unidentified');

    -- ---- Sitio ----
    -- Por nombre exacto. Uno nuevo se crea solo con el nombre: provincia,
    -- cantón y coordenadas los completa el equipo después.
    v_site_id := null;
    v_site_name := public.clean_text(v_row ->> 'site_name');
    if v_site_name is not null then
      insert into public.sites (name) values (v_site_name)
      on conflict (name) do nothing;
      select st.id into v_site_id from public.sites st where st.name = v_site_name;
    end if;

    -- ---- Gira ----
    -- En el Excel una gira es una fecha: una gira por fecha. Si ya hay
    -- una gira que empezó ese día, se usa esa (la más antigua si hubiera
    -- varias).
    v_trip_id := null;
    if v_is_trip then
      select t.id into v_trip_id
      from public.trips t
      where t.started_on = v_date
      order by t.id
      limit 1;

      if v_trip_id is null then
        insert into public.trips (name, started_on)
        values ('Gira ' || to_char(v_date, 'DD/MM/YYYY'), v_date)
        returning id into v_trip_id;
      end if;

      -- Equipo de campo en el orden recibido. Varias filas comparten la
      -- gira: quien ya está no se repite y quien llega después va al final.
      for v_name in select public.clean_text(n) from jsonb_array_elements_text(coalesce(v_row -> 'field_team', '[]'::jsonb)) as n loop
        continue when v_name is null;

        insert into public.people (credit_name) values (v_name)
        on conflict (credit_name) do nothing;
        select p.id into v_person_id from public.people p where p.credit_name = v_name;

        continue when exists (select 1 from public.person_trip pt
                              where pt.trip_id = v_trip_id and pt.person_id = v_person_id);

        insert into public.person_trip (person_id, trip_id, position)
        select v_person_id, v_trip_id, coalesce(max(pt.position), 0) + 1
        from public.person_trip pt
        where pt.trip_id = v_trip_id;
      end loop;
    end if;

    -- ---- Taxón ----
    -- Misma regla que save_specimen: por género + especie sin importar
    -- mayúsculas; si no existe se crea sin revisar (reviewed = false); si
    -- existe, solo se completa el orden vacío. "Por verificar" y "Sin
    -- identificar" no llevan taxón aunque el Excel traiga un nombre: ese
    -- nombre queda en identification_text.
    v_taxon_id := null;
    if v_status in ('genus', 'species') then
      v_genus   := initcap(public.clean_text(v_row #>> '{taxon,genus}'));
      v_species := lower(public.clean_text(v_row #>> '{taxon,species}'));

      select t.id into v_taxon_id
      from public.taxa t
      where lower(t.genus) = lower(v_genus)
        and lower(coalesce(t.species, '')) = lower(coalesce(v_species, ''));

      if v_taxon_id is null then
        insert into public.taxa (taxon_order, genus, species)
        values (public.clean_text(v_row #>> '{taxon,order}'), v_genus, v_species)
        returning id into v_taxon_id;
      else
        update public.taxa t
        set taxon_order = public.clean_text(v_row #>> '{taxon,order}')
        where t.id = v_taxon_id
          and t.taxon_order is null
          and public.clean_text(v_row #>> '{taxon,order}') is not null;
      end if;
    end if;

    -- ---- Recolecta ----
    -- Con su código del Excel: no usa la secuencia (ver el límite arriba).
    -- Las coordenadas del Excel son las del sitio, no del punto exacto.
    insert into public.specimens (
      code, trip_id, site_id, locality, collected_on, time_start, time_end,
      environmental_conditions, latitude, longitude, coordinate_precision,
      altitude_min, altitude_max, substrate,
      identification_text, taxon_id, identification_status,
      observations, transcriber, import_id, publication_status)
    values (
      v_code, v_trip_id, v_site_id,
      public.clean_text(v_row ->> 'locality'), v_date,
      (v_row ->> 'time_start')::time, (v_row ->> 'time_end')::time,
      public.clean_text(v_row ->> 'environmental_conditions'), v_lat, v_lon,
      case when v_lat is not null then 'site'::public.coordinate_precision end,
      (v_row ->> 'altitude_min')::int, (v_row ->> 'altitude_max')::int,
      public.clean_text(v_row ->> 'substrate'),
      public.clean_text(v_row ->> 'identification_text'), v_taxon_id, v_status,
      public.clean_text(v_row ->> 'observations'), public.clean_text(v_row ->> 'transcriber'),
      v_import_id, 'in_research')
    returning id into v_id;

    -- ---- Registro de campo y observación de laboratorio ----
    -- Solo si traen algún dato: una fila vacía no aporta nada y deja una
    -- entrada inútil en el historial.
    v_field := coalesce(v_row -> 'field', '{}'::jsonb);
    if exists (select 1 from jsonb_each_text(v_field) where public.clean_text(value) is not null) then
      insert into public.field_descriptions (
        specimen_id, body_shape, color_fresh, color_handled, odor_fresh, odor_collected,
        forest_location, fruiting_body_count, growth_habit, spore_print, humidity)
      values (
        v_id,
        public.clean_text(v_field ->> 'body_shape'),     public.clean_text(v_field ->> 'color_fresh'),
        public.clean_text(v_field ->> 'color_handled'),  public.clean_text(v_field ->> 'odor_fresh'),
        public.clean_text(v_field ->> 'odor_collected'), public.clean_text(v_field ->> 'forest_location'),
        public.clean_text(v_field ->> 'fruiting_body_count'), public.clean_text(v_field ->> 'growth_habit'),
        public.clean_text(v_field ->> 'spore_print'),    public.clean_text(v_field ->> 'humidity'));
    end if;

    v_lab := coalesce(v_row -> 'lab', '{}'::jsonb);
    if exists (select 1 from jsonb_each_text(v_lab) where public.clean_text(value) is not null) then
      insert into public.lab_descriptions (
        specimen_id, pileus, hymenophore, stipe, associated_structures, organoleptic)
      values (
        v_id,
        public.clean_text(v_lab ->> 'pileus'), public.clean_text(v_lab ->> 'hymenophore'),
        public.clean_text(v_lab ->> 'stipe'),  public.clean_text(v_lab ->> 'associated_structures'),
        public.clean_text(v_lab ->> 'organoleptic'));
    end if;

    -- ---- Créditos ----
    -- credit_name tal como lo escribe el equipo (decisión del 14 nov: es
    -- su crédito), solo sin espacios sobrantes, igual que save_specimen.
    -- El orden de cada lista es el orden del crédito.
    for v_role, v_names in select e.key, e.value from jsonb_each(coalesce(v_row -> 'people', '{}'::jsonb)) as e loop
      v_keep := '{}';
      v_position := 0;

      for v_name in select public.clean_text(n) from jsonb_array_elements_text(v_names) as n loop
        continue when v_name is null;

        insert into public.people (credit_name) values (v_name)
        on conflict (credit_name) do nothing;
        select p.id into v_person_id from public.people p where p.credit_name = v_name;

        continue when v_person_id = any (v_keep);  -- el mismo nombre dos veces en un rol
        v_position := v_position + 1;
        v_keep := v_keep || v_person_id;

        insert into public.person_specimen (person_id, specimen_id, role, position)
        values (v_person_id, v_id, v_role::public.person_role, v_position);
      end loop;
    end loop;
  end loop;

  return jsonb_build_object(
    'import_id', v_import_id,
    'imported',  v_count,
    'skipped',   to_jsonb(v_skipped));
end;
$$;


-- ---------------------------------------------------------------------
-- Quién puede ejecutarla
-- Una función nueva queda abierta a todos por defecto (PUBLIC): se
-- cierra y se abre solo a las cuentas con sesión. Que sea del
-- administrador lo revisa la función por dentro (is_admin).
-- ---------------------------------------------------------------------
revoke all     on function public.import_specimens(text, jsonb) from public, anon;
grant  execute on function public.import_specimens(text, jsonb) to authenticated;
