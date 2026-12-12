# Historias de usuario — Michi Hogar Ibagué

Estado: aprobadas el 9 y 10 de diciembre de 2026.

## Reglas de negocio transversales

| # | Regla |
|---|---|
| R1 | Los textos se validan después de quitar espacios al inicio y al final. Un campo con solo espacios cuenta como vacío. |
| R2 | Las opciones de una misma pregunta no pueden repetirse (se comparan sin tener en cuenta mayúsculas ni espacios). |
| R3 | Fuente obligatoria, de 3 a 200 caracteres. |
| R4 | Orden: número entero de 1 a 999. Si dos preguntas empatan, se ordena por ID. |
| R5 | Si al enviar un intento el conjunto de preguntas no coincide con el quiz publicado vigente (porque una pregunta se despublicó, se eliminó o se agregó, o porque se envía un ID que no pertenece a ese quiz), la API responde 409 y pide recargar el quiz. Esta comprobación se hace después de validar la forma del envío (5 respuestas sin preguntas repetidas) y antes de validar las opciones. También responde 409 si un opcionId no existe (por ejemplo, porque la pregunta se editó y sus opciones se recrearon). Si la opción existe pero pertenece a otra pregunta, responde 400. |
| R6 | Logout con JWT: el token se borra en el navegador, pero en el servidor sigue siendo válido hasta que vence. Limitación conocida y documentada. |
| R7 | Las preguntas de práctica y las del quiz van en la misma tabla, con un campo tipo (practica o quiz). El quiz solo toma las de tipo quiz. |
| R8 | Cada opción tiene como máximo 150 caracteres. |
| R9 | Una pregunta con intentos solo permite cambiar su estado y su orden. Para cambiar contenido se crea una pregunta nueva y la anterior pasa a borrador. Si el envío cambia el contenido, el 409 tiene prioridad sobre la validación de límites de ese contenido. |
| R10 | Si una lección tiene varias preguntas de práctica publicadas, se muestra la primera según su orden y, si empatan, según su ID. |

Umbral de aprobación del quiz: 3 de 5.
Métricas: porcentajes redondeados a entero.

---

## Obligatorias

### HU-01 (F5) Iniciar sesión como administradora
```gherkin
Como administradora
quiero iniciar sesión
para gestionar las preguntas del quiz

Escenario: login exitoso
  Dado que estoy en /admin/login
  Cuando ingreso el usuario y la contraseña válidos y presiono "Ingresar"
  Entonces veo la lista de preguntas
  Y la API devuelve 200 con un token que vence en 8 horas

Escenario: contraseña incorrecta
  Cuando ingreso un usuario válido y una contraseña incorrecta
  Entonces veo "Usuario o contraseña incorrectos"
  Y la API devuelve 401

Escenario: usuario inexistente (no revela qué dato falló)
  Cuando ingreso un usuario que no existe
  Entonces veo exactamente el mismo mensaje que con la contraseña incorrecta

Escenario: campos vacíos o solo con espacios (R1)
  Cuando dejo vacíos el usuario, la contraseña o ambos y presiono "Ingresar"
  Entonces veo junto a cada campo el error en texto "Este campo es obligatorio"
  Y el foco pasa al primer campo con error
  Y no se envía ninguna petición a la API

Escenario: accesibilidad
  Entonces los campos tienen etiqueta visible y autocomplete "username" / "current-password"
  Y el formulario se puede completar y enviar solo con el teclado
  Y no hay captcha
```

### HU-02 (F5) Proteger la administración y cerrar sesión
```gherkin
Escenario: acceso sin sesión
  Dado que no inicié sesión
  Cuando abro /admin/preguntas
  Entonces me redirige a /admin/login

Escenario: API sin token o con token inválido
  Cuando llamo GET, POST, PUT o DELETE en /api/preguntas o GET /api/metricas sin token,
    con un token alterado o con un token vencido
  Entonces la API devuelve 401

Escenario: sesión vencida durante el uso
  Dado que mi token venció
  Cuando intento guardar una pregunta
  Entonces me redirige al login con el mensaje "Tu sesión venció, inicia sesión de nuevo"

Escenario: logout
  Cuando presiono "Cerrar sesión"
  Entonces el token se borra del navegador y vuelvo al login
  Y al usar "Atrás" en el navegador no veo datos de administración
  # Limitación R6 documentada: el token copiado sigue siendo válido en la API hasta que vence
```

### HU-03 (F6) Crear una pregunta
```gherkin
Escenario: creación válida
  Dado que inicié sesión
  Cuando creo una pregunta con lección, tipo, enunciado válido, 3 opciones con 1 correcta,
    explicación, fuente, orden y estado "borrador"
  Entonces veo "Pregunta creada" anunciado como mensaje de estado
  Y la API devuelve 201
  Y la pregunta queda en la base de datos con sus opciones (se verifica con SQL)

Escenario: límites del enunciado (R1)
  Entonces 9 caracteres es inválido, 10 es válido, 300 es válido y 301 es inválido
  Y "          " (solo espacios) es inválido

Escenario: cantidad de opciones
  Entonces 2 opciones es inválido, 3 y 4 son válidos y 5 es inválido

Escenario: opción correcta
  Entonces 0 opciones correctas es inválido, 1 es válido y 2 es inválido

Escenario: opciones vacías, repetidas o largas (R1, R2, R8)
  Cuando una opción está vacía, dos opciones son "Sí" y " sí ", o una opción tiene 151 caracteres
  Entonces veo el error en texto junto a la opción

Escenario: límites de explicación y fuente (R3)
  Entonces explicación: 9 inválido, 10 válido, 500 válido, 501 inválido
  Y fuente: 2 inválido, 3 válido, 200 válido, 201 inválido

Escenario: orden (R4)
  Entonces 0, -1, 1000, 1,5 y "abc" son inválidos; 1 y 999 son válidos

Escenario: tipo y lección (R7)
  Entonces un tipo distinto de "practica" o "quiz" es inválido
  Y una lección que no existe es inválida

Escenario: la API valida aunque se salte el formulario
  Cuando envío directamente a la API cualquiera de los datos inválidos anteriores
  Entonces devuelve 400 con el campo y el motivo del error
  Y no se guarda nada en la base de datos (se verifica con SQL)
```

### HU-04 (F6) Editar, publicar y despublicar una pregunta
```gherkin
Escenario: edición válida
  Cuando cambio el enunciado de una pregunta sin intentos y guardo
  Entonces veo "Cambios guardados" y la API devuelve 200

Escenario: edición inválida
  Cuando dejo la pregunta sin opción correcta y guardo
  Entonces veo el error y los datos guardados antes no cambian

Escenario: publicar o despublicar
  Cuando cambio el estado a "publicada"
  Entonces la pregunta entra al quiz público según su orden (R4)
  Cuando la cambio a "borrador"
  Entonces deja de aparecer en el quiz público

Escenario: pregunta con intentos (R9)
  Dado que la pregunta tiene intentos registrados
  Cuando abro su edición
  Entonces los campos de contenido están bloqueados y veo un aviso que lo explica
  Y solo puedo cambiar el estado y el orden
  Cuando intento cambiar el contenido directamente en la API
  Entonces la API devuelve 409 y la pregunta no cambia
  Y también devuelve 409, no 400, aunque el contenido nuevo no cumpla los límites

Escenario: pregunta inexistente
  Cuando hago PUT a /api/preguntas/99999
  Entonces la API devuelve 404

Escenario: guardar sin cambios
  Cuando abro la edición y presiono "Guardar pregunta" sin cambiar nada
  Entonces veo "No hay cambios para guardar"
  Y no se envía ninguna petición a la API
  # Evita recrear opciones sin motivo, lo que invalidaría un quiz en curso (R5)

Escenario: cancelar
  Cuando presiono "Cancelar" en el formulario
  Entonces vuelvo a la lista sin guardar nada
```

### HU-05 (F6) Eliminar una pregunta
```gherkin
Escenario: eliminar una pregunta sin intentos
  Cuando presiono "Eliminar" y confirmo
  Entonces la pregunta y sus opciones desaparecen de la base de datos (se verifica con SQL)

Escenario: cancelar
  Cuando presiono "Eliminar" y luego "Cancelar"
  Entonces la pregunta sigue existiendo

Escenario: pregunta con intentos
  Dado que la pregunta tiene intentos registrados
  Cuando intento eliminarla
  Entonces veo "Esta pregunta tiene respuestas registradas; puedes pasarla a borrador"
  Y la API devuelve 409 y la pregunta no se elimina
```

### HU-06 (F3) Responder el quiz
```gherkin
Como persona interesada en adoptar
quiero responder el quiz
para comprobar qué tan preparada estoy

Escenario: carga del quiz
  Dado que hay 5 o más preguntas de tipo quiz publicadas
  Cuando abro /quiz
  Entonces veo las 5 primeras según el orden (R4), sin cronómetro

Escenario: la API no expone la respuesta (seguridad)
  Cuando llamo GET /api/quiz
  Entonces la respuesta no contiene la opción correcta, ni explicaciones, ni fuentes

Escenario: resumen antes de enviar
  Cuando respondo y presiono "Revisar respuestas"
  Entonces veo un resumen de mis respuestas
  Y puedo volver a cambiar cualquiera antes de enviar

Escenario: respuestas incompletas
  Dado que respondí 4 de 5
  Cuando abro el resumen
  Entonces la pregunta sin responder aparece marcada en texto "Sin responder"
  Y al presionar "Enviar" veo un error en texto, el foco va a la primera pendiente
    y no se envía ninguna petición

Escenario: teclado
  Entonces puedo elegir opciones, revisar y enviar solo con el teclado, con el foco siempre visible
```

### HU-07 (F3, F4) Ver el resultado, reintentar y registrar el intento
```gherkin
Escenario: puntaje calculado por el servidor
  Cuando envío las respuestas
  Entonces la API calcula el puntaje y lo devuelve

Escenario: límites de aprobación (umbral 3 de 5)
  Entonces 0, 1 y 2 aciertos son "Aún no apruebas", con el texto "Necesitas al menos 3 respuestas correctas de 5. Revisa la retroalimentación e intenta de nuevo."
  Y 3, 4 y 5 aciertos son "Aprobado", con el texto "Respondiste bien al menos 3 de 5 preguntas."
  Y el resultado se anuncia como mensaje de estado

Escenario: retroalimentación
  Entonces por cada pregunta veo si acerté, la opción correcta, la explicación y la fuente

Escenario: reintento ilimitado
  Cuando presiono "Intentar de nuevo"
  Entonces el quiz se reinicia sin respuestas marcadas
  Y puedo repetirlo las veces que quiera, sin bloqueo ni espera

Escenario: registro anónimo
  Entonces se crea 1 registro en intentos y 5 en respuestas_intento (se verifica con SQL)
  Y ninguna tabla tiene columnas de nombre, correo, IP ni user-agent

Escenario: envío inválido directo a la API
  Cuando envío menos de 5 respuestas, una pregunta repetida
    o una opción que pertenece a otra pregunta
  Entonces la API devuelve 400 y no guarda ningún intento

Escenario: el quiz cambió mientras respondía (R5)
  Dado que una pregunta se despublicó o se eliminó después de que cargué el quiz
  Cuando envío las respuestas
  Entonces la API devuelve 409 y veo "El quiz se actualizó; vuelve a cargarlo"
  Y no se guarda ningún intento

Escenario: pregunta que no pertenece al quiz vigente (R5)
  Cuando envío 5 respuestas sin repetir y una de ellas tiene un preguntaId que no existe
  Entonces la API devuelve 409

Escenario: opción que ya no existe (R5)
  Dado que una pregunta se editó después de que cargué el quiz y sus opciones cambiaron
  Cuando envío una respuesta con un opcionId que ya no existe
  Entonces la API devuelve 409 y veo "El quiz se actualizó; vuelve a cargarlo"
  Y no se guarda ningún intento
```

### HU-08 (F3) Quiz no disponible
```gherkin
Escenario: menos de 5 preguntas publicadas
  Dado que hay 4 preguntas de tipo quiz publicadas
  Cuando abro /quiz
  Entonces veo "Quiz en preparación" y no puedo responder

Escenario: más de 5 preguntas publicadas
  Dado que hay 7 preguntas de tipo quiz publicadas
  Entonces el quiz muestra solo las 5 primeras según el orden (R4)

Escenario: las preguntas de práctica no cuentan (R7)
  Dado que hay 4 preguntas de quiz publicadas y 3 de práctica publicadas
  Entonces veo "Quiz en preparación"
```

---

## Importantes

### HU-09 (F1) Inicio con avisos y enlaces oficiales
```gherkin
Escenario: avisos visibles
  Cuando abro la página de inicio en un celular de 320 px
  Entonces veo los 5 avisos del alcance sin desplazamiento horizontal

Escenario: enlaces oficiales
  Entonces los enlaces al portal municipal y al CAPA abren en una pestaña nueva
  Y anuncian que abren en una pestaña nueva
  Y responden sin error (se verifica en las pruebas)

Escenario: accesibilidad
  Entonces axe no reporta violaciones críticas ni serias en la página de inicio
```

### HU-10 (F2) Lecciones con pregunta de práctica
```gherkin
Escenario: lista y detalle
  Cuando abro /lecciones
  Entonces veo las 3 lecciones en orden
  Y al abrir una veo su contenido y sus fuentes

Escenario: práctica con retroalimentación
  Cuando respondo la pregunta de práctica
  Entonces veo si acerté, la explicación y la fuente
  Y puedo volver a intentarlo
  Y no se guarda nada en la base de datos

Escenario: práctica sin selección
  Cuando presiono "Comprobar" sin elegir una opción
  Entonces veo un error en texto

Escenario: fuente sin URL verificada
  Dado que una fuente tiene url "pendiente" (o cualquier valor que no empiece por https://)
  Cuando abro la lección
  Entonces veo la fuente como texto, sin enlace

Escenario: lección inexistente
  Cuando abro /lecciones/no-existe
  Entonces veo "Lección no encontrada" con un enlace a la lista
```

## Si alcanza

### HU-11 (F7) Filtrar preguntas
```gherkin
Escenario: filtros que se combinan
  Cuando filtro por lección 2 y estado "publicada"
  Entonces veo solo las preguntas que cumplen las dos condiciones

Escenario: orden de la lista
  Entonces primero aparecen las preguntas de tipo quiz, por orden y luego por ID (R4), como las ve el público
  Y después las de práctica, por lección, luego por orden y luego por ID (R10)

Escenario: sin resultados
  Cuando ningún registro cumple el filtro
  Entonces veo "No hay preguntas con estos filtros" y un botón para limpiarlos

Escenario: parámetros inválidos en la API
  Cuando llamo GET /api/preguntas?estado=xyz
  Entonces la API devuelve 400
```

### HU-12 (F8) Ver métricas
```gherkin
Escenario: sin intentos
  Entonces veo 0 intentos y "Sin datos aún", sin errores ni divisiones por cero

Escenario: con intentos
  Dado que hay 4 intentos y 2 aprobados
  Entonces veo 4 intentos y 50 % de aprobados
  Y el porcentaje de acierto de cada pregunta coincide con una consulta SQL directa

Escenario: redondeo
  Dado que hay 3 intentos y 1 acierto en una pregunta
  Entonces veo 33 % (redondeado a entero)
  Y con 2 intentos y 1 acierto veo 50 %
```
