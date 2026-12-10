# Alcance del MVP — Michi Hogar Ibagué

Costo: cero. Sin servicios ni herramientas de pago.

## Qué es
Ruta educativa gratuita para personas que quieren adoptar un gato en Ibagué. No es una plataforma de adopción: complementa y enlaza al portal municipal "Mascotas Buscan Su Hogar" (mascotas.ibague.gov.co) y al CAPA. No compite con ellos.

## A. Funcionalidades incluidas

### Parte pública (sin login y sin datos personales)

| ID | Funcionalidad | Reglas principales |
|---|---|---|
| F1 | Inicio con avisos y enlaces oficiales | 5 avisos siempre visibles: (1) iniciativa personal, no oficial y sin vínculo con la Alcaldía; (2) no es asesoría veterinaria; (3) adoptar en el CAPA es gratis y nadie está autorizado a cobrar; (4) la decisión de adopción la toma cada entidad; (5) no se recogen datos personales. Enlaces al portal municipal y al CAPA. |
| F2 | Lecciones (3) | Lista y detalle, con contenido que llega desde la API. Cada lección tiene 1 pregunta de práctica con retroalimentación y fuente. La práctica se corrige en el navegador y no se guarda. |
| F3 | Quiz formativo | Usa las 5 primeras preguntas de tipo quiz publicadas, en orden. Si hay menos de 5, muestra "Quiz en preparación". Resumen antes de enviar para revisar y cambiar respuestas. El servidor calcula el puntaje: aprueba con 3 de 5 o más. Retroalimentación por pregunta con explicación y fuente. Reintentos ilimitados, sin cronómetro. La API pública nunca expone la respuesta correcta antes de enviar. |
| F4 | Registro anónimo de intentos | Se guarda el puntaje y las respuestas elegidas. Sin nombre, correo, IP ni user-agent, y sin registro de peticiones en el servidor. |

### Administración (solo la administradora)

| ID | Funcionalidad | Reglas principales |
|---|---|---|
| F5 | Login y logout | Una sola cuenta, creada desde .env con la contraseña cifrada. Mensaje de error genérico ("Usuario o contraseña incorrectos"), sin captcha. Sesión de 8 horas. Rutas de administración responden 401 sin token. |
| F6 | CRUD de preguntas | Reglas en historias-de-usuario.md (R1 a R9). Una pregunta con intentos no se elimina y solo permite cambiar estado y orden. |
| F7 | Lista de preguntas | Filtros por lección, estado y tipo, combinables. Mensaje cuando no hay resultados. |
| F8 | Métricas | Total de intentos, porcentaje de aprobados y porcentaje de acierto por pregunta, calculados con SQL. |

### API REST (Express + SQLite)
- Rutas: /api/auth/login, /api/lecciones, /api/lecciones/:slug, /api/quiz, /api/intentos, /api/preguntas (CRUD), /api/metricas.
- Tablas: admin, lecciones, fuentes_leccion, preguntas, opciones, intentos, respuestas_intento.
- Datos semilla: 3 lecciones, sus fuentes, 3 preguntas de práctica y 5 del quiz (docs/contenido.md).
- Scripts para cargar la semilla y reiniciar la base.

## B. Requisitos no funcionales

| Tema | Criterio |
|---|---|
| Móvil | Una columna, funcional desde 320 px de ancho y con zoom al 200 % |
| Accesibilidad (WCAG 2.2 AA, selección) | Etiquetas visibles, errores en texto junto al campo, foco visible, navegación completa por teclado, objetivos de al menos 24 × 24 px, contraste de 4,5:1 y mensajes de estado anunciados |
| Privacidad | Sin datos personales de quien adopta, sin registro de IP y sin analítica de terceros |
| Seguridad básica | Secretos en .env (fuera del repositorio), con .env.example documentado |
| Repositorio | .gitattributes, .nvmrc y data-testid en todos los elementos que se prueban |
| Idioma | Español |
| Costo | Cero |

## C. Pruebas incluidas
- E2E con Playwright y Page Object Model: de 5 a 8 casos.
- API con el request de Playwright: validaciones, 401, puntaje y que el quiz no exponga la respuesta correcta.
- SQL: consultas directas a SQLite para comprobar intentos y métricas.
- Accesibilidad automatizada con @axe-core/playwright (complementada con revisión manual de teclado y zoom).
- CI en GitHub Actions en cada push a la rama main y en cada pull request, con el reporte HTML como artefacto.

## D. Fuera del MVP

| Fase | Funcionalidad |
|---|---|
| Fase 2 | "Mi plan de adopción" con calculadora de costos, demo pública (solo opciones gratuitas), michis embajadores, resumen de la ruta, contenido veterinario revisado por un médico veterinario, CRUD de lecciones |
| Fase 3 | MichiQA Lab: modo con bugs sembrados y retos de práctica de QA |
| Descartado | Solicitud de adopción, datos personales, directorio de fundaciones privadas, teléfonos, cifras de Ibagué, quiz como filtro, multas o barreras |
