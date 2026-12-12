# Plan de pruebas — Michi Hogar Ibagué

Estado: aprobado. Prioridad: **Núcleo** = se ejecuta primero y es obligatorio para cerrar el MVP; **Después** = se ejecuta a continuación si el núcleo está en verde.
Base: docs/alcance.md, docs/historias-de-usuario.md (HU-01 a HU-12, R1 a R10), docs/modelo-de-datos.md.

---

## 1. Estrategia

### 1.1 Niveles y herramientas

| Nivel | Qué cubre | Herramienta | Dónde corre |
|---|---|---|---|
| API | Contratos, validaciones, autorización, reglas de negocio (puntaje, R5, R9) | Playwright `request` | Local y CI |
| Datos (SQL) | Que lo que dice la API quede bien en la base: intentos, opciones, métricas, privacidad | better-sqlite3 desde `tests/utils/db.ts` | Local y CI |
| E2E (interfaz) | Flujos de usuario de punta a punta | Playwright + Page Object Model | Local y CI (escritorio y móvil) |
| Accesibilidad automatizada | Violaciones detectables de WCAG 2.2 A/AA | @axe-core/playwright | Local y CI |
| Accesibilidad manual | Teclado, foco, zoom 200 %, reflow a 320 px | Manual | Local |
| Exploratorio | Comportamientos no previstos en las historias | Manual, por sesiones con objetivo (charters) | Local |
| Colección de API | Evidencia de pruebas de API con herramienta estándar | Postman (plan gratis) | Local |

Principio: cada regla de negocio se prueba **en el nivel más bajo posible** (API o SQL). La interfaz se prueba con pocos flujos completos. Así las pruebas son más rápidas, más estables y fáciles de diagnosticar.

### 1.2 Entornos y navegadores
- Chromium escritorio y Chromium con emulación de celular (proyectos "escritorio" y "movil"), en local y en CI.
- WebKit (equivalente a Safari): ejecución opcional en el Mac. Fuera del CI para no alargar los tiempos.
- Windows (PC) y macOS (MacBook) para la ejecución local.

### 1.3 Datos de prueba
- Base de pruebas separada (`DB_PATH` de prueba), reiniciada y cargada con la semilla **antes de cada ejecución** (global setup). Estado actual: en CI lo hace `npm run db:reset` antes de `npm test`; el reinicio dentro de `tests/servidor.ts` se agrega junto con la suite de pruebas.
- Casos límite (textos de 9, 10, 300 y 301 caracteres, opciones repetidas, etc.) en `tests/data/`, nunca en la semilla pública.
- Las pruebas que crean datos (preguntas, intentos) los generan con textos únicos para no depender del orden de ejecución.
- Credenciales de administración de prueba solo por variables de entorno. Nunca se leen de `.env` ni se escriben en el código.

### 1.4 Criterios de entrada
- La historia tiene criterios Dado/Cuando/Entonces aprobados.
- El código compila (`npm run typecheck`) y la app arranca (`npm run dev`).
- La base de pruebas se puede reiniciar (`npm run db:reset`).

### 1.5 Criterios de salida (MVP)
- 100 % de los casos automatizados en verde en CI, en escritorio y móvil.
- 0 bugs abiertos de severidad crítica o alta.
- Bugs de severidad media o baja: registrados como Issues, con decisión documentada (corregir o aceptar).
- axe sin violaciones críticas ni serias en las páginas cubiertas.
- Revisión manual de teclado y zoom completada en Inicio, Quiz y Login.
- `npm test` estable: dos ejecuciones seguidas sin fallos intermitentes.

### 1.6 Riesgos de las pruebas

| Riesgo | Mitigación |
|---|---|
| Pruebas intermitentes por datos compartidos | Base reiniciada por ejecución y datos únicos por prueba |
| Puertos ocupados en Windows | Resuelto en P4+P5 con `tests/servidor.ts`: el servidor de pruebas se cierra por el canal IPC y no depende de `taskkill` |
| `test.only` olvidado | `forbidOnly` en CI |
| axe da falsa sensación de cobertura | axe complementa, no reemplaza, la revisión manual de teclado y zoom |
| Diferencias de redondeo entre API y SQL | Casos explícitos de 1/2 (50 %) y 1/3 (33 %) |

---

## 2. Sesiones exploratorias (charters)

Cada sesión dura 30 a 45 minutos. Se registran notas, hallazgos y preguntas. Los bugs se reportan como Issues.

| ID | Objetivo (explorar… para descubrir…) | Ideas a probar | Prioridad |
|---|---|---|---|
| EXP-01 | Explorar el **quiz** con respuestas inusuales para descubrir fallas de estado | Cambiar respuestas desde el resumen; recargar la página a mitad del quiz; usar Atrás del navegador después de ver el resultado; enviar dos veces rápido (doble clic); reintentar muchas veces seguidas | Después |
| EXP-02 | Explorar el **CRUD de preguntas** con datos límite para descubrir validaciones incompletas | Emojis, tildes y ñ; espacios internos dobles; pegar texto con saltos de línea; HTML como `<b>hola</b>` (debe verse como texto); cambiar el orden a un número ya usado; publicar con 4 opciones y luego quitar una | Después |
| EXP-03 | Explorar la **accesibilidad** solo con teclado y zoom para descubrir barreras | Recorrer todo con Tab y Shift+Tab; zoom al 200 %; ancho de 320 px; lector de pantalla (NVDA en Windows o VoiceOver en Mac) en el resultado del quiz | Después |
| EXP-04 | Explorar la **API pública** como un usuario malicioso para descubrir fugas de datos | Buscar la respuesta correcta en GET /api/quiz y en la pestaña Red; enviar IDs de otra pregunta; enviar JSON mal formado; enviar campos extra; probar /api/preguntas sin token | Núcleo |

---

## 3. Casos de prueba manuales

Formato resumido. Los pasos detallados se derivan de los criterios de cada historia.

| ID | HU | Caso | Resultado esperado | Prioridad |
|---|---|---|---|---|
| CP-01 | HU-01 | Login con credenciales válidas | Entra a la lista de preguntas | Alta |
| CP-02 | HU-01 | Login con contraseña incorrecta y con usuario inexistente | Mismo mensaje en ambos casos | Alta |
| CP-03 | HU-01 | Login con campos vacíos o solo espacios | Error en texto por campo, foco en el primero, sin petición a la API | Media |
| CP-04 | HU-02 | Abrir /admin/preguntas sin sesión | Redirige al login | Alta |
| CP-05 | HU-02 | Cerrar sesión y usar Atrás del navegador | No se ven datos de administración | Media |
| CP-06 | HU-03 | Crear pregunta válida | "Pregunta creada" y aparece en la lista | Alta |
| CP-07 | HU-03 | Límites del enunciado (9, 10, 300, 301 y solo espacios) | 9 y 301 inválidos; 10 y 300 válidos; solo espacios inválido | Alta |
| CP-08 | HU-03 | Opciones: 2, 5, sin correcta, dos correctas, repetidas ("Sí" y " sí ") | Error en texto junto al campo correspondiente | Alta |
| CP-09 | HU-04 | Publicar y despublicar una pregunta | Entra y sale del quiz público según su orden | Alta |
| CP-10 | HU-04 | Editar el contenido de una pregunta con intentos (R9) | Campos bloqueados con aviso; solo estado y orden editables | Alta |
| CP-11 | HU-05 | Eliminar pregunta sin intentos, cancelar y confirmar | Cancelar la conserva; confirmar la elimina | Media |
| CP-12 | HU-05 | Eliminar pregunta con intentos | Mensaje que sugiere pasarla a borrador; no se elimina | Alta |
| CP-13 | HU-06 | Quiz incompleto (4 de 5) | "Sin responder" en el resumen; no envía; foco en la pendiente | Alta |
| CP-14 | HU-07 | Quiz con 2 y con 3 aciertos | "Aún no apruebas" con 2; "Aprobado" con 3 | Alta |
| CP-15 | HU-07 | Reintentar varias veces seguidas | Se reinicia sin respuestas y sin bloqueo | Media |
| CP-16 | HU-08 | Despublicar una pregunta del quiz (quedan 4) | "Quiz en preparación" | Media |
| CP-17 | HU-09 | Inicio en celular de 320 px | Los 5 avisos visibles, sin desplazamiento horizontal | Alta |
| CP-18 | HU-09 | Enlaces oficiales | Abren en pestaña nueva y anuncian que lo hacen | Media |
| CP-19 | HU-10 | Práctica: comprobar sin selección, acertar, fallar y reintentar | Error en texto; retroalimentación con fuente; reintento posible | Media |
| CP-20 | HU-10 | Abrir una lección inexistente | "Lección no encontrada" con enlace a la lista | Baja |

---

## 4. Pruebas automatizadas

### 4.1 E2E con Page Object Model (7 casos)

Page Objects: `InicioPage`, `LeccionPage`, `QuizPage`, `LoginPage`, `PreguntasPage`, `FormPreguntaPage`.

| ID | HU | Flujo | Verifica | Prioridad |
|---|---|---|---|---|
| E2E-01 | HU-09 | Abrir el inicio | Los 5 avisos visibles y los 2 enlaces con target="_blank" y rel="noopener" | Después |
| E2E-02 | HU-10 | Abrir una lección y responder la práctica mal y luego bien | Retroalimentación, explicación y fuente; reintento | Después |
| E2E-03 | HU-06, HU-07 | Responder el quiz con 3 aciertos, revisar y enviar | Resumen antes de enviar; "Aprobado"; retroalimentación por pregunta | Núcleo |
| E2E-04 | HU-06 | Responder 4 de 5 y presionar Enviar | "Sin responder" visible y **ninguna** petición POST a /api/intentos | Núcleo |
| E2E-05 | HU-07 | Enviar con 2 aciertos y reintentar | "Aún no apruebas"; al reintentar, ninguna opción marcada | Después |
| E2E-06 | HU-01, HU-03 | Login y creación de una pregunta válida | "Pregunta creada" y la pregunta en la lista | Núcleo |
| E2E-07 | HU-02 | Abrir /admin/preguntas sin sesión | Redirección al login | Después |

### 4.2 API (Playwright `request`)

| ID | HU / regla | Caso | Esperado | Prioridad |
|---|---|---|---|---|
| API-01 | HU-06 | GET /api/quiz | 5 preguntas; **sin** esCorrecta, explicacion ni fuente en toda la respuesta | Núcleo |
| API-02 | HU-07 | POST /api/intentos con 2 y con 3 aciertos | aprobado false con 2 y true con 3; puntaje calculado por el servidor | Núcleo |
| API-03 | HU-07 | POST /api/intentos inválidos: 4 respuestas, pregunta repetida, opción de otra pregunta | 400 en cada uno | Núcleo |
| API-04 | R5 | Despublicar o eliminar una pregunta y enviar un intento con el quiz anterior; enviar un preguntaId inexistente; enviar un opcionId inexistente | 409 en cada uno, sin guardar intento | Núcleo |
| API-05 | HU-01 | Login válido, contraseña incorrecta y usuario inexistente | 200; 401 y 401 con **cuerpo idéntico** | Núcleo |
| API-06 | HU-02 | /api/preguntas y /api/metricas sin token, con token alterado y vencido | 401 | Después |
| API-07 | HU-03 | Límites con datos de tests/data (enunciado, opciones, explicación, fuente, orden, tipo) | 400 con el campo y el motivo; 201 en los válidos | Después |
| API-08 | R9 | PUT con cambio de contenido en una pregunta con intentos (válido y fuera de límites); PUT solo con cambio de estado | 409 y 409; 200 | Después |
| API-09 | HU-05 | DELETE de pregunta con intentos y sin intentos | 409; 204 | Después |
| API-10 | HU-11 | GET /api/preguntas con filtros combinados y con estado inválido | Solo coincidencias; 400 | Después |
| API-11 | R10 | Lección con dos prácticas publicadas con el mismo orden | GET /api/lecciones/:slug devuelve la de menor ID | Después |

### 4.3 Verificaciones SQL (dentro de las pruebas de API)

| ID | Se usa en | Consulta | Esperado | Prioridad |
|---|---|---|---|---|
| SQL-01 | API-02 | Respuestas del intento creado | 5 filas en respuestas_intento | Núcleo |
| SQL-02 | API-03 | Total de intentos antes y después de un envío inválido | Sin cambios | Núcleo |
| SQL-03 | API-07 | Preguntas con un número de opciones correctas distinto de 1 | 0 filas | Después |
| SQL-04 | API-09 | Pregunta y opciones después de eliminar | 0 filas (borrado en cascada) | Después |
| SQL-05 | HU-12 | Porcentaje de acierto por pregunta calculado con SQL | Igual al de GET /api/metricas, incluidos 50 % y 33 % | Después (depende de F8) |
| SQL-06 | F4 | Columnas de la tabla intentos | Sin nombre, correo, IP ni user-agent | Núcleo |

### 4.4 Colección de Postman (evidencia manual de API)

| Elemento | Detalle |
|---|---|
| Colección | `michiqa-hogar-api`, exportada a `tests/postman/michiqa-hogar.postman_collection.json` |
| Entorno | `local` con `baseUrl` = http://localhost:3001 y `token` (variable que llena la petición de login). Sin credenciales reales en el archivo exportado |
| Carpetas | Público (lecciones, quiz, intentos), Autenticación, Administración |
| Pruebas por petición | Código de estado y campos clave de la respuesta (scripts de prueba de Postman) |
| Ejecución por línea de comandos | Newman, opcional y fuera del CI del MVP |
| Prioridad | Núcleo: login, GET /api/quiz y POST /api/intentos. Después: el resto |

### 4.5 Accesibilidad automatizada (axe)

| ID | Página | Esperado | Prioridad |
|---|---|---|---|
| A11Y-01 | Inicio | Sin violaciones críticas ni serias | Núcleo |
| A11Y-02 | Detalle de lección | Sin violaciones críticas ni serias | Después |
| A11Y-03 | Quiz (preguntas y resultado) | Sin violaciones críticas ni serias | Núcleo |
| A11Y-04 | Login | Sin violaciones críticas ni serias | Después |
| A11Y-05 | Formulario de pregunta con errores visibles | Sin violaciones críticas ni serias | Después |

Reglas WCAG verificadas: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`.

---

## 5. Trazabilidad

| HU | Manual | Automatizado |
|---|---|---|
| HU-01 | CP-01, CP-02, CP-03 | E2E-06, API-05 |
| HU-02 | CP-04, CP-05 | E2E-07, API-06 |
| HU-03 | CP-06, CP-07, CP-08 | E2E-06, API-07, SQL-03 |
| HU-04 | CP-09, CP-10 | API-08 |
| HU-05 | CP-11, CP-12 | API-09, SQL-04 |
| HU-06 | CP-13 | E2E-03, E2E-04, API-01 |
| HU-07 | CP-14, CP-15 | E2E-03, E2E-05, API-02, API-03, API-04, SQL-01, SQL-02, SQL-06 |
| HU-08 | CP-16 | (manual) |
| HU-09 | CP-17, CP-18 | E2E-01, A11Y-01 |
| HU-10 | CP-19, CP-20 | E2E-02, A11Y-02 |
| HU-11 | — | API-10 |
| HU-12 | — | SQL-05 |

---

## 6. Reporte de bugs

Se registran como Issues de GitHub, en inglés, con esta plantilla:

```text
**Found in:** <test case ID, exploratory session or code review>
**Severity:** Critical | High | Medium | Low
**Environment:** <Windows/macOS, browser, commit>

**Steps to reproduce**
1.
2.

**Expected**

**Actual**

**Evidence**
<screenshot, Playwright trace or SQL output>
```

Severidad:
- Crítica: expone datos o la respuesta correcta, o bloquea el quiz por completo.
- Alta: incumple una regla de negocio o un criterio de aceptación.
- Media: falla de validación, mensaje o accesibilidad con alternativa.
- Baja: texto, estilo o mejora.

---

## 7. Orden de ejecución
1. Núcleo de API y SQL (API-01 a API-05, SQL-01, SQL-02, SQL-06) al terminar P3 a P5, junto con el núcleo de la colección de Postman.
2. Sesión exploratoria EXP-04 (seguridad de la API).
3. Núcleo de E2E y axe (E2E-03, E2E-04, E2E-06, A11Y-01, A11Y-03) al terminar P6 a P8.
4. Casos manuales de prioridad alta.
5. Casos marcados como Después, en el mismo orden.
6. Cierre: dos ejecuciones completas en verde y revisión de criterios de salida.
