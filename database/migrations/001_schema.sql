-- =====================================================================
-- 001_schema.sql · Colección Micológica UNED (CITTED)
-- Todas las tablas del sistema en MariaDB (compatible con 10.3, la
-- versión del hosting). Es la traducción de supabase/01_schema.sql.
--
-- Cómo se corre (UNA sola vez, en una base vacía):
--   phpMyAdmin → base coleccion_micologica → pestaña SQL → pegar todo
--   el archivo → Continuar.
-- Si falla a la mitad: MariaDB no deshace los CREATE TABLE. Se borra la
-- base, se crea otra vez vacía y se corre de nuevo.
--
-- Una migración que ya se corrió NO se edita: las bases que ya la tienen
-- quedarían distintas. Un cambio va en un archivo nuevo (002_...sql).
--
-- Aquí no hay triggers ni funciones: el código del espécimen, la clave
-- del QR, el historial, las notificaciones y los permisos los hace la
-- API en PHP (docs/decisiones/0001-hosting-propio-php-mariadb.md).
-- La base solo guarda los datos y sus restricciones.
--
-- Reglas comunes:
--   · utf8mb4_unicode_ci compara sin tildes ni mayúsculas: "A. Pérez" y
--     "a. perez" son el mismo crédito (people.credit_name es único).
--   · Los códigos, claves y rutas usan ascii_bin: ahí "K7f" y "k7f" SÍ
--     son distintos, como en la base anterior.
--   · Fechas con hora: DATETIME en UTC. La API abre cada conexión con
--     time_zone = '+00:00'; phpMyAdmin usa la hora de la computadora.
--   · jsonb pasa a LONGTEXT con JSON_VALID.
-- =====================================================================

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET time_zone = '+00:00';


-- ---------------------------------------------------------------------
-- 1. Cuentas (antes: auth.users de Supabase + profiles)
-- password_hash: solo el resultado de password_hash() de PHP, nunca la
-- contraseña. VARCHAR(255) porque el largo cambia según el algoritmo.
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email                VARCHAR(254) NOT NULL,
  password_hash        VARCHAR(255) NOT NULL,
  full_name            VARCHAR(150) NULL,
  role                 ENUM('admin', 'professor') NOT NULL DEFAULT 'professor',
  is_active            TINYINT(1) NOT NULL DEFAULT 1,
  must_change_password TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at        DATETIME NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_key (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ingresos fallidos, para frenar a quien prueba contraseñas. No apunta a
-- users: también se cuentan los correos que no tienen cuenta.
CREATE TABLE login_attempts (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email      VARCHAR(254) NOT NULL,
  ip         VARCHAR(45) NOT NULL,   -- 45: el largo máximo de una IPv6
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY login_attempts_lookup_idx (email, ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 2. Contadores
-- Reemplaza la secuencia specimen_code_seq. La API lee y aumenta la fila
-- con SELECT ... FOR UPDATE dentro de la transacción que guarda la
-- recolecta: dos personas a la vez nunca reciben el mismo código.
-- No se usa AUTO_INCREMENT porque los códigos importados traen el suyo.
-- ---------------------------------------------------------------------
CREATE TABLE counters (
  name       VARCHAR(50) NOT NULL,
  next_value INT UNSIGNED NOT NULL,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO counters (name, next_value) VALUES ('specimen_code', 1);


-- ---------------------------------------------------------------------
-- 3. Personas (crédito científico)
-- credit_name se guarda EXACTAMENTE como lo escribe el equipo
-- ("A. Pérez", "B. Rojas"): es el crédito de quien encontró el hongo.
-- Una persona no necesita cuenta en el sistema.
-- ---------------------------------------------------------------------
CREATE TABLE people (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  credit_name VARCHAR(150) NOT NULL,
  full_name   VARCHAR(150) NULL,
  notes       TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY people_credit_name_key (credit_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 4. Sitios y propietarios
-- Los propietarios van en una tabla aparte: son datos personales (Ley
-- 8968) y así una consulta de sitios no los puede traer por descuido.
-- ---------------------------------------------------------------------
CREATE TABLE sites (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                 VARCHAR(200) NOT NULL,
  province             VARCHAR(100) NULL,
  canton               VARCHAR(100) NULL,
  district             VARCHAR(100) NULL,
  latitude             DECIMAL(10,7) NULL,
  longitude            DECIMAL(10,7) NULL,
  allows_public_credit TINYINT(1) NOT NULL DEFAULT 0,  -- ¿la finca acepta aparecer en la ficha pública?
  notes                TEXT NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY sites_name_key (name),
  CONSTRAINT sites_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT sites_longitude_check CHECK (longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE site_owners (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_id       INT UNSIGNED NOT NULL,
  owner_name    VARCHAR(200) NOT NULL,
  owner_contact VARCHAR(255) NULL,
  consent_notes TEXT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT site_owners_site_fk FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 5. Giras
-- Una gira puede visitar varios sitios: el sitio va en cada recolecta.
-- ---------------------------------------------------------------------
CREATE TABLE trips (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name         VARCHAR(200) NULL,
  started_on   DATE NOT NULL,
  ended_on     DATE NULL,
  sinac_permit VARCHAR(100) NULL,
  notes        TEXT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT trips_dates_check CHECK (ended_on IS NULL OR ended_on >= started_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Equipo de campo de la gira, en su orden.
CREATE TABLE person_trip (
  person_id INT UNSIGNED NOT NULL,
  trip_id   INT UNSIGNED NOT NULL,
  position  SMALLINT NOT NULL DEFAULT 1,
  PRIMARY KEY (person_id, trip_id),
  CONSTRAINT person_trip_person_fk FOREIGN KEY (person_id) REFERENCES people (id) ON DELETE CASCADE,
  CONSTRAINT person_trip_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 6. Taxones
-- Un taxón tiene muchas recolectas. species guarda solo el epíteto
-- ("ostreatus"); el nombre completo se arma solo.
-- reviewed = 0 hasta que la especialista lo revise.
--
-- species_key existe solo para el índice único: en un UNIQUE dos NULL
-- cuentan como distintos, y habría dos "Xylaria sp.". MariaDB no permite
-- índices sobre expresiones como coalesce(), por eso va en una columna.
-- Que no distinga mayúsculas lo da el utf8mb4_unicode_ci de la tabla.
-- ---------------------------------------------------------------------
CREATE TABLE taxa (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  taxon_order     VARCHAR(100) NULL,
  family          VARCHAR(100) NULL,
  genus           VARCHAR(100) NOT NULL,
  species         VARCHAR(150) NULL,
  authority       VARCHAR(255) NULL,
  scientific_name VARCHAR(255) GENERATED ALWAYS AS (CONCAT(genus, COALESCE(CONCAT(' ', species), ' sp.'))) STORED,
  species_key     VARCHAR(150) GENERATED ALWAYS AS (COALESCE(species, '')) STORED,
  reviewed        TINYINT(1) NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY taxa_genus_species_key (genus, species_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 7. Importaciones de Excel (para saber de dónde salió cada registro)
-- ---------------------------------------------------------------------
CREATE TABLE imports (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  file_name   VARCHAR(255) NOT NULL,
  row_count   INT NULL,
  notes       TEXT NULL,
  imported_by INT UNSIGNED NULL,
  imported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT imports_imported_by_fk FOREIGN KEY (imported_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 8. Recolectas: el registro central
-- Una fila = un hallazgo en una gira (no una especie). Dos recolectas
-- pueden tener el mismo taxón; lo único irrepetible es el código.
--
-- code y qr_token no tienen valor por defecto: los genera la API. Tampoco
-- cambian nunca (forman la URL impresa en la etiqueta); eso también lo
-- cuida la API, porque antes lo hacía un trigger.
-- ---------------------------------------------------------------------
CREATE TABLE specimens (
  id                       INT UNSIGNED NOT NULL AUTO_INCREMENT,

  -- Identidad y QR
  code                     VARCHAR(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  field_code               VARCHAR(50) NULL,            -- código de campo "M##", si existe
  qr_token                 VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,

  -- Contexto de la colecta
  trip_id                  INT UNSIGNED NULL,           -- vacío = colecta fuera de gira
  site_id                  INT UNSIGNED NULL,
  locality                 TEXT NULL,                   -- sendero, sector ("perezosos", "recintos")
  collected_on             DATE NULL,
  time_start               TIME NULL,
  time_end                 TIME NULL,
  environmental_conditions TEXT NULL,
  latitude                 DECIMAL(10,7) NULL,
  longitude                DECIMAL(10,7) NULL,
  coordinate_precision     ENUM('point', 'site') NULL,
  altitude_min             INT NULL,
  altitude_max             INT NULL,
  substrate                TEXT NULL,
  uses                     TEXT NULL,

  -- Identificación: el texto original del equipo se guarda siempre tal cual
  identification_text      TEXT NULL,                   -- "?", "¿Xylaria?", "Mycena sp."...
  taxon_id                 INT UNSIGNED NULL,
  identification_status    ENUM('unidentified', 'to_verify', 'genus', 'species') NOT NULL DEFAULT 'unidentified',
  identified_on            DATE NULL,

  -- Ubicación física en la colección del CITTED
  cabinet                  VARCHAR(100) NULL,
  shelf                    VARCHAR(100) NULL,
  box                      VARCHAR(100) NULL,

  observations             TEXT NULL,
  transcriber              VARCHAR(255) NULL,           -- "Tabulador" del Excel, tal cual
  import_id                INT UNSIGNED NULL,

  publication_status       ENUM('in_research', 'published') NOT NULL DEFAULT 'in_research',
  published_at             DATETIME NULL,

  created_by               INT UNSIGNED NULL,
  updated_by               INT UNSIGNED NULL,
  created_at               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY specimens_code_key (code),
  UNIQUE KEY specimens_field_code_key (field_code),
  UNIQUE KEY specimens_qr_token_key (qr_token),
  KEY specimens_taxon_idx (taxon_id),
  KEY specimens_trip_idx (trip_id),
  KEY specimens_site_idx (site_id),
  KEY specimens_collected_idx (collected_on),

  CONSTRAINT specimens_code_check CHECK (code REGEXP '^CITTED-[0-9]{4}$'),
  CONSTRAINT specimens_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT specimens_longitude_check CHECK (longitude BETWEEN -180 AND 180),
  CONSTRAINT specimens_altitude_check CHECK (altitude_max IS NULL OR altitude_min IS NULL OR altitude_max >= altitude_min),
  CONSTRAINT specimens_time_check CHECK (time_end IS NULL OR time_start IS NULL OR time_end >= time_start),

  CONSTRAINT specimens_trip_fk FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE SET NULL,
  CONSTRAINT specimens_site_fk FOREIGN KEY (site_id) REFERENCES sites (id) ON DELETE RESTRICT,
  CONSTRAINT specimens_taxon_fk FOREIGN KEY (taxon_id) REFERENCES taxa (id) ON DELETE SET NULL,
  CONSTRAINT specimens_import_fk FOREIGN KEY (import_id) REFERENCES imports (id) ON DELETE SET NULL,
  CONSTRAINT specimens_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT specimens_updated_by_fk FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Registro de campo (una fila por recolecta, campos de la ficha oficial)
CREATE TABLE field_descriptions (
  specimen_id         INT UNSIGNED NOT NULL,
  body_shape          TEXT NULL,   -- forma general del cuerpo fructífero
  color_fresh         TEXT NULL,
  color_handled       TEXT NULL,
  odor_fresh          TEXT NULL,
  odor_collected      TEXT NULL,
  forest_location     TEXT NULL,   -- ubicación en el bosque o sitio
  fruiting_body_count TEXT NULL,   -- texto: el equipo escribe "+100"
  growth_habit        TEXT NULL,
  spore_print         TEXT NULL,   -- mapa espórico
  humidity            TEXT NULL,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (specimen_id),
  CONSTRAINT field_descriptions_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Observación en laboratorio (TEXT: el píleo llega a 500+ caracteres)
CREATE TABLE lab_descriptions (
  specimen_id           INT UNSIGNED NOT NULL,
  pileus                TEXT NULL,
  hymenophore           TEXT NULL,
  stipe                 TEXT NULL,
  associated_structures TEXT NULL,
  organoleptic          TEXT NULL,
  described_on          DATE NULL,
  updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (specimen_id),
  CONSTRAINT lab_descriptions_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Créditos: quién colectó, coinvestigó, identificó, describió, fotografió.
-- ON DELETE RESTRICT en la persona: no se borra a quien tiene créditos.
CREATE TABLE person_specimen (
  person_id   INT UNSIGNED NOT NULL,
  specimen_id INT UNSIGNED NOT NULL,
  role        ENUM('collector', 'co_investigator', 'identifier', 'describer', 'photographer') NOT NULL,
  position    SMALLINT NOT NULL DEFAULT 1,   -- conserva el orden en que el equipo escribe los nombres
  PRIMARY KEY (person_id, specimen_id, role),
  KEY person_specimen_specimen_idx (specimen_id),
  CONSTRAINT person_specimen_person_fk FOREIGN KEY (person_id) REFERENCES people (id) ON DELETE RESTRICT,
  CONSTRAINT person_specimen_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Fotos: el archivo vive en la carpeta de fotos; aquí solo la ruta y sus datos.
-- Ruta: CITTED-0001-k7f3q9/CITTED-0001_field_01.webp
CREATE TABLE photos (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  specimen_id      INT UNSIGNED NOT NULL,
  kind             ENUM('field', 'lab', 'detail') NOT NULL,
  position         SMALLINT NOT NULL DEFAULT 1,
  storage_path     VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  author_person_id INT UNSIGNED NULL,
  caption          TEXT NULL,
  created_by       INT UNSIGNED NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY photos_storage_path_key (storage_path),
  UNIQUE KEY photos_specimen_kind_position_key (specimen_id, kind, position),
  CONSTRAINT photos_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE CASCADE,
  CONSTRAINT photos_author_fk FOREIGN KEY (author_person_id) REFERENCES people (id) ON DELETE SET NULL,
  CONSTRAINT photos_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 9. Selecciones para estudiantes (grupo de recolectas con su propio QR)
-- access_key la genera la API, igual que qr_token.
-- ---------------------------------------------------------------------
CREATE TABLE selections (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(200) NOT NULL,
  description TEXT NULL,
  access_key  VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_on  DATE NULL,
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY selections_access_key_key (access_key),
  CONSTRAINT selections_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE selection_specimen (
  selection_id INT UNSIGNED NOT NULL,
  specimen_id  INT UNSIGNED NOT NULL,
  position     SMALLINT NOT NULL DEFAULT 1,
  PRIMARY KEY (selection_id, specimen_id),
  CONSTRAINT selection_specimen_selection_fk FOREIGN KEY (selection_id) REFERENCES selections (id) ON DELETE CASCADE,
  CONSTRAINT selection_specimen_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 10. Historial y notificaciones (los llena la API al guardar)
-- specimen_id no lleva llave foránea a propósito: el historial tiene
-- que sobrevivir aunque la recolecta se borre.
-- ---------------------------------------------------------------------
CREATE TABLE change_logs (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  table_name    VARCHAR(64) NOT NULL,
  specimen_id   INT UNSIGNED NULL,
  specimen_code VARCHAR(11) CHARACTER SET ascii COLLATE ascii_bin NULL,
  action        ENUM('created', 'updated', 'deleted', 'imported') NOT NULL,
  changed_by    INT UNSIGNED NULL,
  changed_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  old_data      LONGTEXT NULL,
  new_data      LONGTEXT NULL,
  PRIMARY KEY (id),
  KEY change_logs_specimen_idx (specimen_id, changed_at),
  CONSTRAINT change_logs_old_data_check CHECK (JSON_VALID(old_data)),
  CONSTRAINT change_logs_new_data_check CHECK (JSON_VALID(new_data)),
  CONSTRAINT change_logs_changed_by_fk FOREIGN KEY (changed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  recipient_id  INT UNSIGNED NOT NULL,
  specimen_id   INT UNSIGNED NULL,
  change_log_id INT UNSIGNED NULL,
  message       TEXT NOT NULL,
  is_read       TINYINT(1) NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY notifications_recipient_idx (recipient_id, is_read),
  CONSTRAINT notifications_recipient_fk FOREIGN KEY (recipient_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT notifications_specimen_fk FOREIGN KEY (specimen_id) REFERENCES specimens (id) ON DELETE SET NULL,
  CONSTRAINT notifications_change_log_fk FOREIGN KEY (change_log_id) REFERENCES change_logs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
