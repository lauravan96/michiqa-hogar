PRAGMA foreign_keys = ON;

CREATE TABLE admin (
  id              INTEGER PRIMARY KEY,
  usuario         TEXT    NOT NULL UNIQUE,
  hash_contrasena TEXT    NOT NULL,
  creado_en       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE lecciones (
  id        INTEGER PRIMARY KEY,
  slug      TEXT    NOT NULL UNIQUE,
  titulo    TEXT    NOT NULL,
  resumen   TEXT    NOT NULL,
  contenido TEXT    NOT NULL,
  orden     INTEGER NOT NULL UNIQUE CHECK (orden BETWEEN 1 AND 99)
);

CREATE TABLE fuentes_leccion (
  id                INTEGER PRIMARY KEY,
  leccion_id        INTEGER NOT NULL REFERENCES lecciones(id) ON DELETE CASCADE,
  entidad           TEXT    NOT NULL,
  titulo            TEXT    NOT NULL,
  url               TEXT    NOT NULL,
  fecha_publicacion TEXT,
  fecha_consulta    TEXT    NOT NULL
);

CREATE TABLE preguntas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  leccion_id     INTEGER NOT NULL REFERENCES lecciones(id),
  tipo           TEXT    NOT NULL CHECK (tipo IN ('practica','quiz')),
  enunciado      TEXT    NOT NULL CHECK (length(trim(enunciado)) BETWEEN 10 AND 300),
  explicacion    TEXT    NOT NULL CHECK (length(trim(explicacion)) BETWEEN 10 AND 500),
  fuente         TEXT    NOT NULL CHECK (length(trim(fuente)) BETWEEN 3 AND 200),
  estado         TEXT    NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','publicada')),
  orden          INTEGER NOT NULL CHECK (orden BETWEEN 1 AND 999),
  creado_en      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizado_en TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE opciones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  pregunta_id INTEGER NOT NULL REFERENCES preguntas(id) ON DELETE CASCADE,
  texto       TEXT    NOT NULL CHECK (length(trim(texto)) BETWEEN 1 AND 150),
  es_correcta INTEGER NOT NULL CHECK (es_correcta IN (0,1)),
  posicion    INTEGER NOT NULL CHECK (posicion BETWEEN 1 AND 4),
  UNIQUE (pregunta_id, posicion)
);

CREATE TABLE intentos (
  id              INTEGER PRIMARY KEY,
  puntaje         INTEGER NOT NULL CHECK (puntaje BETWEEN 0 AND 5),
  total_preguntas INTEGER NOT NULL CHECK (total_preguntas = 5),
  aprobado        INTEGER NOT NULL CHECK (aprobado IN (0,1)),
  creado_en       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  -- Sin nombre, correo, IP ni user-agent (F4)
);

CREATE TABLE respuestas_intento (
  id          INTEGER PRIMARY KEY,
  intento_id  INTEGER NOT NULL REFERENCES intentos(id) ON DELETE CASCADE,
  pregunta_id INTEGER NOT NULL REFERENCES preguntas(id) ON DELETE RESTRICT,
  opcion_id   INTEGER NOT NULL REFERENCES opciones(id)  ON DELETE RESTRICT,
  es_correcta INTEGER NOT NULL CHECK (es_correcta IN (0,1)),
  UNIQUE (intento_id, pregunta_id)
);
