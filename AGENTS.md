# AGENTS.md — michiqa-hogar (Michi Hogar Ibagué)

## Qué es
Ruta educativa gratuita para personas que quieren adoptar un gato en Ibagué. Proyecto de portafolio de QA.
Especificaciones en docs/: alcance.md, historias-de-usuario.md, modelo-de-datos.md, contenido.md.
Si algo de un prompt contradice docs/, detente y pregunta.
La carpeta privado/ (ignorada por Git) tiene notas internas de planeación y verificación: puedes leerla como contexto, pero nunca la saques de .gitignore ni copies su contenido a archivos públicos.

## Stack (no agregar dependencias fuera de esta lista sin justificarlo y preguntar)
- Node 26 LTS (.nvmrc), npm workspaces: api/, web/, tests/
- TypeScript estricto en todo
- api: Express, better-sqlite3 (SQL directo, sin ORM), zod, bcryptjs, jsonwebtoken, dotenv
- TypeScript se ejecuta con el soporte nativo de Node 26 (sin tsx)
- web: React + Vite + React Router, CSS simple (sin Tailwind ni librerías de UI)
- tests: @playwright/test, @axe-core/playwright
- Puertos: API 3001, web 5173 (proxy de Vite /api → 3001)
- Desarrollo: npm run dev ejecuta web/dev.ts, que levanta la API y Vite en un solo proceso. Las pruebas de Playwright usan tests/servidor.ts (globalSetup): nunca reutilizan un servidor activo, ni en local ni en CI; si 3001 o 5173 están ocupados, fallan indicando cuál liberar. Cada ejecución crea una base SQLite temporal con la semilla y genera credenciales y secreto JWT aleatorios; al terminar comprueba que el quiz público conserva sus 5 preguntas originales y elimina la base. Nunca usan data/dev.db ni leen .env. Lanzan web/dev.ts como proceso hijo con canal IPC y lo cierran desconectando ese canal, con SIGKILL de respaldo si el cierre excede el plazo; funciona igual en Windows y Linux.
- Scripts pendientes de implementar deben terminar con código de salida 1, nunca simular éxito.

## Reglas obligatorias
1. Compatibilidad Windows/Mac: nada de rm -rf, cp ni VAR=valor comando en scripts. Usa scripts de Node, dotenv y path.join. La ruta del proyecto puede tener espacios: entrecomilla siempre las rutas.
2. Base de datos: abre siempre con PRAGMA foreign_keys = ON. Ruta definida por DB_PATH en .env. Ningún archivo .db se sube a Git.
3. Privacidad: NO registrar peticiones (sin morgan ni logs de IP o user-agent), sin analítica, sin cookies de terceros. Nunca guardar datos personales de visitantes.
4. Secretos: JWT_SECRET, ADMIN_USUARIO y ADMIN_CONTRASENA solo en .env. Mantener .env.example actualizado. Si falta una variable obligatoria, la app no arranca y muestra qué falta.
5. API: JSON en camelCase, SQL en snake_case. Formato de error único:
   { "error": { "codigo": "VALIDACION|NO_AUTORIZADO|NO_ENCONTRADO|CONFLICTO|ERROR_INTERNO", "mensaje": "...", "campos": [{ "campo": "...", "motivo": "..." }] } }
   Validar con zod quitando espacios al inicio y al final (trim) antes de medir la longitud. Los mensajes de validación van en español.
   Los errores inesperados responden 500 con codigo ERROR_INTERNO y un mensaje genérico, sin trazas, rutas internas ni detalles de la base de datos.
6. Seguridad del contenido: no renderizar HTML que venga de datos (prohibido dangerouslySetInnerHTML). Los párrafos se separan por línea en blanco.
7. Accesibilidad (WCAG 2.2 AA): etiqueta visible en cada campo; errores en texto junto al campo, enlazados con aria-describedby y aria-invalid; al fallar un envío, el foco va al primer error; el error de un campo desaparece en cuanto ese campo queda válido, sin esperar a un nuevo envío; mensajes de estado en una región aria-live="polite"; foco visible; todo operable con teclado; objetivos táctiles de al menos 24×24 px; contraste de al menos 4,5:1; una columna funcional desde 320 px; grupos de opciones con fieldset y legend; enlaces externos con target="_blank", rel="noopener" y el texto "(abre en una pestaña nueva)".
8. Idioma según la capa: commits, Issues, pull requests y comentarios en GitHub en inglés; docs/, README y textos de la interfaz en español. No mezclar idiomas dentro de una misma capa.
9. data-testid: en kebab-case, según el catálogo de abajo. No cambiar los existentes sin avisar.
10. Cambios pequeños y enfocados en la tarea pedida. No modificar carpetas que la tarea no menciona.
11. Al terminar cada tarea: lista los archivos creados o modificados, los comandos para verificarla y explica en lenguaje simple las decisiones que tomaste (la dueña del proyecto es QA, no desarrolladora).
12. Costo cero: no agregar servicios, APIs, dependencias ni herramientas de pago o que pidan tarjeta de crédito. Si algo lo requiere, detente y pregunta.
13. Mensajes de commit en inglés con el formato Conventional Commits (feat:, fix:, docs:, test:, chore:, ci:, refactor:). Cuando sugieras un mensaje de commit, que sea en inglés, en imperativo y de máximo 72 caracteres en la primera línea.
14. Nunca leas, muestres ni copies el contenido de .env. Para conocer las variables usa .env.example.
15. Fuente única del contenido: docs/contenido.md es la fuente de verdad y api/src/db/contenido.ts debe coincidir exactamente con él. Si cambias uno, actualiza el otro en el mismo cambio y dilo en tu resumen.
16. Revisiones de código: no ejecutes comandos que generen o modifiquen archivos (por ejemplo, tsc sin --noEmit). Si necesitas reproducir algo, descríbelo o usa comandos de solo lectura.

## Catálogo de data-testid
Inicio: aviso-no-oficial, aviso-no-veterinario, aviso-gratis, aviso-decision-entidad, aviso-sin-datos, enlace-portal-municipal, enlace-capa, ir-lecciones, ir-quiz
Lecciones: leccion-item-{slug}, leccion-titulo, leccion-contenido, leccion-fuente-{n}, leccion-no-encontrada, practica-enunciado, practica-opcion-{opcionId}, practica-comprobar, practica-error, practica-retro, practica-reintentar
Quiz: quiz-no-disponible, quiz-pregunta-{preguntaId}, quiz-opcion-{opcionId}, quiz-revisar, resumen-item-{preguntaId}, resumen-sin-responder-{preguntaId}, resumen-cambiar-{preguntaId}, quiz-enviar, quiz-error, quiz-conflicto, resultado-puntaje, resultado-estado, retro-{preguntaId}, quiz-reintentar
Admin sesión: login-usuario, login-contrasena, login-enviar, login-error, login-error-usuario, login-error-contrasena, sesion-vencida, cerrar-sesion
Admin lista: preguntas-tabla, pregunta-fila-{id}, filtro-leccion, filtro-estado, filtro-tipo, filtros-limpiar, preguntas-vacio, pregunta-nueva, pregunta-editar-{id}, pregunta-eliminar-{id}, confirmar-eliminar, cancelar-eliminar, mensaje-estado
Admin formulario: campo-leccion, campo-tipo, campo-enunciado, campo-opcion-{1-4}, campo-correcta-{1-4}, agregar-opcion, quitar-opcion-{n}, campo-explicacion, campo-fuente, campo-estado, campo-orden, guardar-pregunta, cancelar-pregunta, aviso-contenido-bloqueado, error-formulario (mensaje general: 409, 404 o red), error-leccion, error-tipo, error-enunciado, error-opciones (error del grupo de opciones), error-opcion-{1-4}, error-correcta-{1-4}, error-explicacion, error-fuente, error-estado, error-orden. Los números de error-opcion y error-correcta empiezan en 1, igual que campo-opcion y campo-correcta
Admin métricas: metricas-total, metricas-aprobados, metricas-sin-datos, metrica-fila-{preguntaId}
