# Modelo de datos — Michi Hogar Ibagué

Estado: aprobado el 9 de diciembre de 2026.
Convención: JSON en camelCase, SQL en snake_case.

## Decisiones de diseño

| # | Decisión | Por qué |
|---|---|---|
| D1 | Tabla fuentes_leccion separada | Práctica de JOIN y validación de cada fuente por separado |
| D2 | Preguntas de práctica y de quiz en la misma tabla con campo tipo (R7) | Se reutiliza el mismo CRUD |
| D3 | respuestas_intento guarda una copia de es_correcta | Las métricas históricas no cambian si se edita una pregunta |
| D4 | Contenido de lecciones en texto plano, párrafos separados por línea en blanco, sin HTML | Evita XSS y no requiere editor |
| D5 | PRAGMA foreign_keys = ON al abrir la base | SQLite trae las llaves foráneas desactivadas por defecto |
| D6 | "Exactamente 1 opción correcta" se valida en la API | SQLite no puede validarlo entre filas con CHECK; se comprueba con SQL en las pruebas |
| D7 | IDs de preguntas y opciones con AUTOINCREMENT | SQLite reutiliza el ID más alto si se borra; con AUTOINCREMENT un ID nunca se repite, así un quiz cargado antes de una edición no puede apuntar a contenido nuevo (R5) |

## Esquema SQLite
```sql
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
```

## Ejemplos de JSON por endpoint

### Login
```json
// POST /api/auth/login (petición)
{ "usuario": "admin", "contrasena": "********" }

// 200
{ "token": "eyJhbGciOi...", "expiraEn": "2026-12-11T06:00:00Z" }
```

### Lecciones (público)
```json
// GET /api/lecciones
[
  { "id": 1, "slug": "expectativas-y-primeros-dias", "titulo": "...", "resumen": "...", "orden": 1 }
]

// GET /api/lecciones/expectativas-y-primeros-dias
{
  "id": 1,
  "slug": "expectativas-y-primeros-dias",
  "titulo": "...",
  "contenido": "Párrafo 1\n\nPárrafo 2",
  "fuentes": [
    { "entidad": "International Cat Care", "titulo": "Helping your new cat or kitten settle in",
      "url": "...", "fechaPublicacion": "2025-09-26", "fechaConsulta": "2026-12-09" }
  ],
  "practica": {
    "id": 11,
    "enunciado": "...",
    "opciones": [
      { "id": 31, "texto": "...", "esCorrecta": false },
      { "id": 32, "texto": "...", "esCorrecta": true },
      { "id": 33, "texto": "...", "esCorrecta": false }
    ],
    "explicacion": "...",
    "fuente": "..."
  }
}
```
La práctica sí incluye la respuesta correcta (se corrige en el navegador y no se guarda). Si no hay práctica publicada, "practica" es null.

### Quiz (público, sin respuesta correcta)
```json
// GET /api/quiz
{
  "disponible": true,
  "preguntas": [
    { "id": 21, "enunciado": "...",
      "opciones": [ { "id": 51, "texto": "..." }, { "id": 52, "texto": "..." }, { "id": 53, "texto": "..." } ] }
  ]
}

// Menos de 5 preguntas de quiz publicadas
{ "disponible": false, "mensaje": "Quiz en preparación", "preguntas": [] }
```

### Intento (público)
```json
// POST /api/intentos (petición)
{ "respuestas": [
  { "preguntaId": 21, "opcionId": 52 },
  { "preguntaId": 22, "opcionId": 55 },
  { "preguntaId": 23, "opcionId": 59 },
  { "preguntaId": 24, "opcionId": 61 },
  { "preguntaId": 25, "opcionId": 66 }
] }

// 201
{
  "intentoId": 7,
  "puntaje": 3,
  "total": 5,
  "aprobado": true,
  "retroalimentacion": [
    { "preguntaId": 21, "opcionElegidaId": 52, "opcionCorrectaId": 52, "acerto": true,
      "explicacion": "...", "fuente": "..." }
  ]
}
```

### Preguntas (administración)
```json
// POST /api/preguntas (petición)
{
  "leccionId": 1,
  "tipo": "quiz",
  "enunciado": "...",
  "opciones": [
    { "texto": "...", "esCorrecta": false },
    { "texto": "...", "esCorrecta": true },
    { "texto": "...", "esCorrecta": false }
  ],
  "explicacion": "...",
  "fuente": "...",
  "estado": "borrador",
  "orden": 6
}

// GET /api/preguntas?leccionId=1&estado=publicada&tipo=quiz (ítem)
{ "id": 21, "leccionId": 1, "tipo": "quiz", "enunciado": "...", "estado": "publicada",
  "orden": 1, "tieneIntentos": true, "actualizadoEn": "2026-12-10T15:00:00Z" }
```

### Métricas (administración)
```json
// GET /api/metricas
{
  "totalIntentos": 4,
  "porcentajeAprobados": 50,
  "porPregunta": [
    { "preguntaId": 21, "enunciado": "...", "respuestas": 4, "aciertos": 3, "porcentajeAcierto": 75 }
  ]
}
// Sin intentos: totalIntentos 0, porcentajeAprobados null, porPregunta []
```

### Formato de error único
```json
// 400
{ "error": { "codigo": "VALIDACION", "mensaje": "Hay datos inválidos",
  "campos": [ { "campo": "enunciado", "motivo": "Debe tener entre 10 y 300 caracteres" } ] } }

// 401 { "error": { "codigo": "NO_AUTORIZADO", "mensaje": "Usuario o contraseña incorrectos" } }
// 404 { "error": { "codigo": "NO_ENCONTRADO", "mensaje": "Pregunta no encontrada" } }
// 409 { "error": { "codigo": "CONFLICTO", "mensaje": "El quiz se actualizó; vuelve a cargarlo" } }
```

## Consultas SQL de verificación
```sql
-- Integridad: ninguna pregunta sin exactamente 1 opción correcta (0 filas esperadas)
SELECT pregunta_id, SUM(es_correcta) AS correctas
FROM opciones GROUP BY pregunta_id HAVING SUM(es_correcta) <> 1;

-- Intento completo (5 esperadas)
SELECT COUNT(*) FROM respuestas_intento WHERE intento_id = ?;

-- Métricas por pregunta
SELECT pregunta_id,
       COUNT(*)                                   AS respuestas,
       SUM(es_correcta)                           AS aciertos,
       ROUND(100.0 * SUM(es_correcta) / COUNT(*)) AS porcentaje_acierto
FROM respuestas_intento GROUP BY pregunta_id;

-- Privacidad: columnas de intentos
SELECT name FROM pragma_table_info('intentos');
```

Casos de redondeo a probar: 1 de 2 (50 %) y 1 de 3 (33 %).
