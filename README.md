# Michi Hogar Ibagué

Michi Hogar Ibagué es una ruta educativa gratuita para quienes quieren adoptar un gato en Ibagué de forma responsable. Reúne avisos y enlaces oficiales, tres lecciones con preguntas de práctica y un quiz formativo de cinco preguntas, además de un área de administración para gestionar las preguntas.

Es un **proyecto de portafolio de QA**. Especifiqué los requisitos, construí la app con apoyo de IA y la validé con pruebas automatizadas de API, base de datos, interfaz y accesibilidad en Playwright y TypeScript, complementadas con revisión manual.

> **Antes de empezar**, ten en cuenta que Michi Hogar Ibagué es una iniciativa personal y no oficial. No tiene ningún vínculo con la Alcaldía de Ibagué ni con el CAPA, no reemplaza la orientación de un médico veterinario y no recoge tus datos personales. Si quieres adoptar, acércate a los canales oficiales, como el portal [Mascotas Buscan Su Hogar](https://mascotas.ibague.gov.co/) o el CAPA de Ibagué.

---

## Contenido

1. [Qué hace la app](#1-qué-hace-la-app)
2. [Cómo ejecutarla](#2-cómo-ejecutarla)
3. [Estrategia de pruebas](#3-estrategia-de-pruebas)
4. [Hallazgos de QA](#4-hallazgos-de-qa)
5. [Cómo trabajé con IA](#5-cómo-trabajé-con-ia)
6. [Limitaciones conocidas](#6-limitaciones-conocidas)
7. [Stack, documentación y licencia](#7-stack-documentación-y-licencia)

---

## 1. Qué hace la app

| Parte | Qué incluye |
|---|---|
| **Inicio** | Cinco avisos siempre visibles (es una iniciativa no oficial, no es asesoría veterinaria, adoptar en el CAPA es gratis, la decisión la toma cada entidad y no se recogen datos personales) y enlaces a los canales oficiales. |
| **Lecciones** | Tres lecciones con sus fuentes citadas y una pregunta de práctica en cada una, con retroalimentación inmediata. |
| **Quiz** | Cinco preguntas con un resumen para revisar antes de enviar. El servidor calcula el puntaje, se aprueba con 3 de 5 y cada pregunta trae su explicación y su fuente. Los reintentos son ilimitados y no hay cronómetro. La respuesta correcta nunca llega al navegador antes de enviar. |
| **Administración** | Inicio de sesión, lista de preguntas y un formulario para crearlas, editarlas y eliminarlas. Si una pregunta ya tiene respuestas registradas, solo se puede cambiar su estado y su orden, para no alterar los resultados anteriores. |

![Página de inicio con los cinco avisos importantes y los enlaces oficiales](docs/capturas/inicio.png)

![Pregunta de práctica de la lección Tu hogar y los costos, respondida correctamente, con la explicación y la fuente](docs/capturas/leccion-practica.png)

<p align="center">
  <img src="docs/capturas/quiz-resultado-movil.png" width="320" alt="Resultado del quiz en un celular, aprobado con 3 de 5, con la retroalimentación de una respuesta incorrecta">
</p>

![Lista de preguntas en el área de administración, con su lección, tipo, estado, orden y si tienen respuestas registradas](docs/capturas/admin-preguntas.png)

La app está pensada para usarse en una sola columna desde 320 px de ancho y por completo con el teclado. Los errores aparecen en texto junto a cada campo, el foco siempre es visible y no se guarda ningún dato de quien la visita, ni su IP, ni analítica, ni cookies de terceros.

---

## 2. Cómo ejecutarla

Necesitas Node 26 (está fijado en `.nvmrc`) y Git. La probé en Windows con Git Bash y en Linux a través de la integración continua. Todo es gratuito y no depende de ningún servicio de pago.

```bash
# 1. Instala las dependencias
npm ci

# 2. Crea tu archivo de entorno a partir del ejemplo y complétalo
cp .env.example .env
#    Para JWT_SECRET puedes generar un valor con
#    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
#    En ADMIN_USUARIO y ADMIN_CONTRASENA escribe los que quieras usar

# 3. Crea la base SQLite con los datos de ejemplo
npm run db:reset

# 4. Levanta la API (puerto 3001) y la web (puerto 5173)
npm run dev
```

Después abre http://localhost:5173. El área de administración está en http://localhost:5173/admin/login.

### Cómo ejecutar las pruebas

```bash
# Instala el navegador de Playwright (solo la primera vez)
npm exec --workspace tests -- playwright install chromium

npm test            # la suite completa con API, SQL, E2E y accesibilidad
npm run test:api    # solo API y SQL
npm run test:e2e    # solo los flujos E2E en escritorio
npm run test:a11y   # solo los escaneos de accesibilidad en escritorio y móvil
npm run report      # abre el informe HTML de la última ejecución
```

Antes de correr `npm test`, detén `npm run dev`. La suite levanta su propio servidor y, si los puertos 3001 o 5173 están ocupados, se detiene con un mensaje que te dice cuál liberar. Las pruebas nunca usan tu `.env` ni tu base de desarrollo.

---

## 3. Estrategia de pruebas

La idea es probar cada regla de negocio **en el nivel más bajo posible**, que normalmente es la API o la base de datos, y reservar la interfaz para unos pocos flujos completos. Así las pruebas son rápidas, estables y fáciles de diagnosticar cuando algo falla.

### Niveles y cobertura

| Nivel | Herramienta | Qué cubre | Pruebas |
|---|---|---|---:|
| **API** | Playwright `request` | Contratos, validaciones con su campo y su motivo, autorización con token ausente, alterado o vencido, cálculo del puntaje en el servidor, conflictos 409 y su prioridad frente a los errores 400 | 59, junto con SQL |
| **Datos (SQL)** | better-sqlite3 | Que lo que responde la API quede guardado tal cual. Revisa las respuestas de cada intento, que no se escriba nada tras un rechazo, que los conteos no cambien tras una creación inválida y que las tablas no tengan columnas de datos personales | incluidas en las de API |
| **E2E** | Playwright con Page Object Model | Un quiz aprobado con revisión previa, un quiz incompleto que no se envía (comprobado en la red y en la base de datos) y la creación de una pregunta desde la administración | 4 en escritorio |
| **Accesibilidad** | @axe-core/playwright | El inicio y el quiz en tres estados (con preguntas, con un error visible y con el resultado), con las reglas WCAG 2.0, 2.1 y 2.2 de nivel A y AA | 8 en escritorio y móvil |
| **Manual** | Revisión exploratoria | Teclado, foco, 320 px, contraste, textos y flujos de administración | — |
| **Colección de API** | Postman, en `tests/postman/` | Evidencia de las pruebas de API con una herramienta estándar, que también se puede correr con Newman | — |

En total son **71 pruebas automatizadas**, que corren en GitHub Actions en cada pull request y en cada push a `main`. La rama `main` está protegida, así que solo se fusiona por pull request y con el check en verde.

![Informe de Playwright con las 71 pruebas aprobadas, agrupadas por archivo y con el ID de cada caso](docs/capturas/informe-pruebas.png)

Cada prueba lleva en su nombre el ID de su caso en [`docs/plan-de-pruebas.md`](docs/plan-de-pruebas.md), por ejemplo `API-07 / SQL-07 · R1 · 9 caracteres tras trim`. En ese mismo documento, la sección de trazabilidad relaciona cada historia de usuario con sus pruebas.

### Cómo se aíslan los datos

- **Cada ejecución usa su propia base.** La suite crea una base SQLite en la carpeta temporal del sistema, le carga los datos de ejemplo y la elimina al terminar, sin tocar nunca `data/dev.db`.
- **Los secretos cambian en cada ejecución.** Las credenciales de administración y el secreto JWT se generan al azar y viajan solo por variables de entorno, así que la suite nunca lee `.env`.
- **Cada prueba limpia lo que crea.** Una fixture compartida borra los intentos y preguntas que genera cada prueba, incluso si falla a mitad de camino.
- **Al final se confirma que nada quedó alterado.** La suite verifica que el quiz público conserve sus cinco preguntas originales en el mismo orden.
- **El servidor de pruebas se cierra bien en Windows y en Linux.** Se apaga por un canal IPC y, si tarda más de la cuenta, se fuerza el cierre.

### Decisiones de diseño de las pruebas

- Los resultados esperados salen de **los datos que prepara cada prueba** y no de repetir la lógica de la app. Por ejemplo, la posición esperada de una pregunta en el quiz se deduce de los datos creados, no del mismo `ORDER BY` que usa la API.
- Los Page Objects solo tienen localizadores y acciones, y las verificaciones quedan en cada prueba. Los localizadores usan roles, etiquetas visibles y un catálogo documentado de `data-testid`.
- axe hace fallar la prueba si encuentra violaciones serias o críticas, o alguna sin impacto definido. Las moderadas, las menores y las que necesitan revisión manual siempre quedan reportadas en el informe, para que nada pase en silencio.

---

## 4. Hallazgos de QA

Buena parte del valor de este proyecto está en lo que encontraron la revisión manual y la revisión de código, y no solo en las pruebas automatizadas.

### Defectos encontrados y corregidos

| Hallazgo | Cómo se encontró | Corrección |
|---|---|---|
| **Reutilización de IDs.** Al eliminar preguntas o recrear sus opciones, SQLite podía volver a usar los mismos IDs. Un quiz cargado antes calificaba como incorrecta una respuesta correcta y aun así la guardaba con 201. | En la revisión manual de la interfaz, y luego se reprodujo por API | Se agregó `AUTOINCREMENT` en preguntas y opciones (decisión D7 del modelo de datos). Ahora ese mismo envío responde 409 y no guarda nada. |
| **El servidor de pruebas no se cerraba en Windows.** Playwright no envía SIGTERM en Windows, así que el servidor quedaba ocupando los puertos. | Al ejecutar la suite en Windows | Ahora se cierra por un canal IPC, y quedó comprobado en Windows y en Linux. |
| **Guardar sin cambios afectaba a quien estaba respondiendo el quiz.** Cada guardado recreaba las opciones aunque nada hubiera cambiado, y quien estaba en medio del quiz recibía un conflicto al enviar. | En la revisión manual de la administración | Si no hay cambios, no se envía nada y se muestra el mensaje "No hay cambios para guardar". |
| **La retroalimentación usaba el mismo color** para las respuestas correctas y las incorrectas. | En la revisión manual | Ahora cada una tiene su color y su ícono (✓ y ✗), con el contraste verificado. |
| **Algunos mensajes no se entendían**, como "Aún no" y "Tiene intentos". | En la revisión manual | Pasaron a "Aún no apruebas", con el umbral explicado, y a "Respuestas registradas". |
| **Los errores no desaparecían al corregir un campo**, faltaba un botón para cancelar y el orden de la lista no estaba definido. | En la revisión manual | Los errores se limpian al corregir, se agregó el botón Cancelar y el orden quedó definido en las historias de usuario. |
| **Los párrafos y las cajas tenían anchos distintos** en las páginas públicas. | En la revisión visual a 320 px, 768 px y en escritorio | Toda la columna pública comparte ahora un mismo ancho de lectura. |

### Lo que encontró la revisión de código

- La primera versión del cierre del servidor de pruebas había perdido su respaldo para forzar el apagado, así que si el cierre se demoraba, el proceso podía quedar vivo y bloquear la siguiente ejecución.
- Las pruebas de la regla R9, sobre la edición de preguntas con respuestas, solo enviaban cuerpos parciales, mientras que el formulario real envía la pregunta completa. Se agregaron los casos con la pregunta completa.
- La validación de axe descartaba en silencio las violaciones moderadas. Ahora siempre quedan reportadas.

### Verificación del contenido

Revisé el contenido a mano contra sus fuentes, y varias de esas revisiones cambiaron el texto.

- **Las tarifas del Hospital Veterinario de la Universidad del Tolima** se fijan como un porcentaje del salario mínimo y la resolución pide redondearlas a la centena, así que el valor correcto es COP 48.100 y no 48.150.
- **Las condiciones de entrega del CAPA** las confirmé con su línea oficial de atención y con una ficha del portal municipal. Los animales se entregan esterilizados y con la vacuna contra la rabia, y el texto se ajustó a eso.
- **Una cita atribuida a la Alcaldía** solo aparecía en la prensa. La reemplacé por la fuente que sí se puede verificar y corregí el texto que la atribuía.

### Lo que la automatización no ve sola

- axe dejó el contraste de los íconos de retroalimentación como "pendiente de revisión". Lo resolví calculando la relación con los colores reales, que da 6,99:1 y 5,35:1, por encima del 4,5:1 que pide WCAG AA.
- En una prueba manual, una simulación de consola que pegué dos veces provocó peticiones en bucle y parecía un bug. Al diagnosticarlo confirmé que la app funcionaba bien y que el problema venía de la simulación. Desde entonces hago cada simulación sobre una página recién cargada.

---

## 5. Cómo trabajé con IA

| Rol | Quién | Qué hace |
|---|---|---|
| Implementación | **Codex** (ChatGPT) | Escribe el código y las pruebas a partir de instrucciones con un alcance cerrado. |
| Revisión de código | **Claude Code**, en modo solo lectura | Revisa cada cambio contra las especificaciones y entrega un reporte con severidad, archivo y línea. |
| Coordinación y documentación | **Claude** | Ayuda con las especificaciones, las instrucciones para los agentes, la revisión de sus resúmenes y los textos de commits y pull requests. |
| Decisión y verificación | **Yo** | Defino el alcance, apruebo o rechazo cada cambio, hago la revisión manual y la exploratoria, y verifico el contenido. |

Con los agentes seguí unas reglas fijas, que están documentadas en [`AGENTS.md`](AGENTS.md).

- Ningún agente lee, muestra ni copia el archivo `.env`.
- Ningún agente hace commits. Yo reviso el `git status` antes de cada `git add`.
- Toda dependencia nueva necesita mi aprobación, y solo acepto las gratuitas y de código abierto.
- Los permisos se aprueban de uno en uno y nunca de forma permanente.
- Los hallazgos de cada revisión se clasifican y yo decido cuáles se corrigen. Los que no se corrigen quedan justificados.

La IA aceleró mucho la implementación, pero varios de los defectos más importantes de la tabla anterior salieron de la revisión humana, como la reutilización de IDs, el ancho de lectura, los textos poco claros y la corrección de las tarifas.

---

## 6. Limitaciones conocidas

- **El cierre de sesión no invalida el token en el servidor (regla R6).** Al cerrar sesión, el token JWT se borra del navegador, pero la API lo sigue aceptando hasta que vence a las 8 horas. Es una limitación conocida de usar JWT sin una lista de revocación.
- **No hay un límite de intentos para iniciar sesión.** Es un riesgo aceptado para un MVP que corre en local, y está documentado en el Issue #5.
- **Los filtros (F7) y las métricas (F8) existen en la API**, pero su interfaz de administración queda para una siguiente fase.
- **La verificación del contenido sigue en curso.** Algunas fuentes todavía no tienen una URL pública, y el contenido es educativo, así que no reemplaza la orientación de un médico veterinario.
- **La accesibilidad está revisada con axe**, que cubre las reglas automáticas, pero todavía falta la revisión con un lector de pantalla como NVDA o VoiceOver.
- **La suite corre en Chromium**, en escritorio y con emulación móvil. WebKit queda como una verificación opcional.

---

## 7. Stack, documentación y licencia

La app usa Node 26 con TypeScript estricto. La API está hecha con Express y SQLite (better-sqlite3 con SQL directo), zod, bcryptjs y jsonwebtoken. La web usa React, Vite y React Router con CSS simple. Las pruebas usan Playwright y @axe-core/playwright, y la integración continua corre en GitHub Actions.

| Documento | Contenido |
|---|---|
| [`docs/alcance.md`](docs/alcance.md) | Alcance del MVP, requisitos no funcionales y lo que queda por fuera |
| [`docs/historias-de-usuario.md`](docs/historias-de-usuario.md) | Historias HU-01 a HU-12 con sus criterios de aceptación y las reglas de negocio R1 a R10 |
| [`docs/modelo-de-datos.md`](docs/modelo-de-datos.md) | Tablas, relaciones y decisiones de diseño |
| [`docs/plan-de-pruebas.md`](docs/plan-de-pruebas.md) | Estrategia, casos manuales y automatizados, y trazabilidad |
| [`docs/contenido.md`](docs/contenido.md) | Contenido de las lecciones y del quiz, con sus fuentes |
| [`AGENTS.md`](AGENTS.md) | Reglas para los agentes de IA y catálogo de `data-testid` |

El proyecto tiene licencia [MIT](LICENSE). Los enlaces a sitios oficiales están solo como referencia y no se usan logos ni marcas de ninguna entidad.
