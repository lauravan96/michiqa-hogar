import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { TituloPagina } from './TituloPagina.tsx';

type Opcion = { id: number; texto: string };
type Pregunta = { id: number; enunciado: string; opciones: Opcion[] };
type Respuesta = { preguntaId: number; opcionId: number };
type Retroalimentacion = {
  preguntaId: number;
  opcionElegidaId: number;
  opcionCorrectaId: number;
  acerto: boolean;
  explicacion: string;
  fuente: string;
};
type Resultado = {
  intentoId: number;
  puntaje: number;
  total: number;
  aprobado: boolean;
  retroalimentacion: Retroalimentacion[];
};
type QuizPublico =
  | { disponible: true; preguntas: Pregunta[] }
  | { disponible: false; mensaje: string; preguntas: [] };
type Consulta =
  | { estado: 'cargando' | 'error' }
  | { estado: 'lista'; datos: QuizPublico };

const mensajesErrorEnvio = {
  error: 'No pudimos enviar tus respuestas. Tus selecciones siguen aquí. Puedes intentar enviarlas de nuevo.',
  invalido: 'El quiz no pudo aceptar tus respuestas. Vuelve a cargar el quiz para continuar.',
  conflicto: 'El quiz se actualizó; vuelve a cargarlo',
};

export function Quiz() {
  const [consulta, actualizarConsulta] = useState<Consulta>({ estado: 'cargando' });
  const [carga, actualizarCarga] = useState(0);
  const estadoCarga = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controlador = new AbortController();
    const { signal } = controlador;

    async function cargar() {
      try {
        const respuesta = await fetch('/api/quiz', { signal, cache: 'no-store' });
        if (!respuesta.ok) throw new Error();
        const datos: QuizPublico = await respuesta.json();
        if (!signal.aborted) actualizarConsulta({ estado: 'lista', datos });
      } catch {
        if (!signal.aborted) actualizarConsulta({ estado: 'error' });
      }
    }

    void cargar();
    return () => controlador.abort();
  }, [carga]);

  useEffect(() => {
    if (consulta.estado === 'lista' && consulta.datos.disponible && document.activeElement === estadoCarga.current) {
      document.getElementById('titulo-preguntas')?.focus();
    }
  }, [consulta]);

  function recargar() {
    actualizarConsulta({ estado: 'cargando' });
    actualizarCarga((anterior) => anterior + 1);
    estadoCarga.current?.focus();
  }

  return (
    <div className="quiz">
      <TituloPagina>Quiz</TituloPagina>
      <div role="status" tabIndex={-1} ref={estadoCarga}>
        {consulta.estado === 'cargando' && <p>Cargando el quiz…</p>}
        {consulta.estado === 'error' && <p className="error">No pudimos cargar el quiz.</p>}
        {consulta.estado === 'lista' && !consulta.datos.disponible && (
          <p data-testid="quiz-no-disponible">{consulta.datos.mensaje}</p>
        )}
      </div>
      {consulta.estado === 'error' && (
        <button className="boton" type="button" onClick={recargar}>Volver a cargar el quiz</button>
      )}
      {consulta.estado === 'lista' && consulta.datos.disponible && (
        <IntentoQuiz preguntas={consulta.datos.preguntas} recargar={recargar} />
      )}
    </div>
  );
}

function IntentoQuiz({ preguntas, recargar }: { preguntas: Pregunta[]; recargar: () => void }) {
  const [vista, mostrarVista] = useState<'preguntas' | 'resumen' | 'resultado'>('preguntas');
  const [selecciones, seleccionar] = useState<Partial<Record<number, number>>>({});
  const [incompleto, mostrarIncompleto] = useState(false);
  const [envio, actualizarEnvio] = useState<'listo' | 'enviando' | keyof typeof mensajesErrorEnvio>('listo');
  const [resultado, guardarResultado] = useState<Resultado | null>(null);
  const [destinoFoco, solicitarFoco] = useState<{ id: string }>();
  const solicitudEnvio = useRef<AbortController>(null);
  const faltanRespuestas = incompleto && preguntas.some(({ id }) => selecciones[id] === undefined);
  const requiereRecarga = envio === 'invalido' || envio === 'conflicto';
  const mensajeError = envio === 'error' || requiereRecarga ? mensajesErrorEnvio[envio] : null;

  useLayoutEffect(() => () => solicitudEnvio.current?.abort(), []);

  useEffect(() => {
    if (destinoFoco) document.getElementById(destinoFoco.id)?.focus();
  }, [destinoFoco]);

  function abrirPregunta(pregunta: Pregunta) {
    const opcionId = selecciones[pregunta.id] ?? pregunta.opciones[0]?.id;
    actualizarEnvio('listo');
    mostrarVista('preguntas');
    solicitarFoco({ id: opcionId === undefined ? 'titulo-preguntas' : `quiz-opcion-${opcionId}` });
  }

  function revisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    actualizarEnvio('listo');
    mostrarIncompleto(false);
    mostrarVista('resumen');
    solicitarFoco({ id: 'titulo-resumen' });
  }

  function fallarEnvio(error: keyof typeof mensajesErrorEnvio) {
    actualizarEnvio(error);
    solicitarFoco({ id: error === 'error' ? 'error-envio-quiz' : 'recargar-quiz' });
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (solicitudEnvio.current || requiereRecarga) return;
    const respuestas: Respuesta[] = [];
    for (const pregunta of preguntas) {
      const opcionId = selecciones[pregunta.id];
      if (opcionId === undefined) {
        mostrarIncompleto(true);
        abrirPregunta(pregunta);
        return;
      }
      respuestas.push({ preguntaId: pregunta.id, opcionId });
    }

    const controlador = new AbortController();
    const { signal } = controlador;
    solicitudEnvio.current = controlador;
    actualizarEnvio('enviando');
    try {
      const respuesta = await fetch('/api/intentos', {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ respuestas }),
      });
      if (signal.aborted) return;
      if (!respuesta.ok) {
        if (respuesta.status === 409) fallarEnvio('conflicto');
        else fallarEnvio(respuesta.status === 500 ? 'error' : 'invalido');
        return;
      }
      const datos: Resultado = await respuesta.json();
      if (signal.aborted) return;
      guardarResultado(datos);
      actualizarEnvio('listo');
      mostrarVista('resultado');
      solicitarFoco({ id: 'titulo-resultado' });
    } catch {
      if (!signal.aborted) fallarEnvio('error');
    } finally {
      solicitudEnvio.current = null;
    }
  }

  return (
    <>
      {resultado && <h2 id="titulo-resultado" tabIndex={-1}>Resultado del quiz</h2>}
      <div role="status" aria-atomic="true">
        {faltanRespuestas && (
          <p className="error" data-testid="quiz-error">Responde todas las preguntas antes de enviar.</p>
        )}
        {envio === 'enviando' && <p>Enviando respuestas…</p>}
        {mensajeError && (
          <p
            className="error"
            id="error-envio-quiz"
            tabIndex={requiereRecarga ? undefined : -1}
            data-testid={envio === 'conflicto' ? 'quiz-conflicto' : 'quiz-error'}
          >
            {mensajeError}
          </p>
        )}
        {resultado && (
          <>
            <p>
              <span data-testid="resultado-puntaje">{resultado.puntaje} de {resultado.total}</span>
              {' · '}
              <strong data-testid="resultado-estado">{resultado.aprobado ? 'Aprobado' : 'Aún no apruebas'}</strong>
            </p>
            <p>{resultado.aprobado
              ? 'Respondiste bien al menos 3 de 5 preguntas.'
              : 'Necesitas al menos 3 respuestas correctas de 5. Revisa la retroalimentación e intenta de nuevo.'}</p>
          </>
        )}
      </div>

      {requiereRecarga && (
        <div className="panel">
          <p id="aviso-recarga-quiz">Al volver a cargar el quiz, se borrarán tus selecciones de este intento.</p>
          <button
            className="boton secundario"
            id="recargar-quiz"
            type="button"
            onClick={recargar}
            aria-describedby="error-envio-quiz aviso-recarga-quiz"
          >
            Volver a cargar el quiz
          </button>
        </div>
      )}

      {vista === 'preguntas' && (
        <form onSubmit={revisar} aria-labelledby="titulo-preguntas">
          <h2 id="titulo-preguntas" tabIndex={-1}>Preguntas</h2>
          {preguntas.map((pregunta, indice) => {
            const pendiente = incompleto && selecciones[pregunta.id] === undefined;
            const idError = `quiz-error-${pregunta.id}`;
            return (
              <div key={pregunta.id} className="panel">
                <fieldset data-testid={`quiz-pregunta-${pregunta.id}`}>
                  <legend>Pregunta {indice + 1} de {preguntas.length}. {pregunta.enunciado}</legend>
                  {pregunta.opciones.map((opcion) => (
                    <label className="opcion" key={opcion.id}>
                      <input
                        type="radio"
                        name={`quiz-pregunta-${pregunta.id}`}
                        id={`quiz-opcion-${opcion.id}`}
                        value={opcion.id}
                        checked={selecciones[pregunta.id] === opcion.id}
                        onChange={() => seleccionar((anteriores) => ({ ...anteriores, [pregunta.id]: opcion.id }))}
                        aria-invalid={pendiente || undefined}
                        aria-describedby={pendiente ? idError : undefined}
                        data-testid={`quiz-opcion-${opcion.id}`}
                      />
                      <span>{opcion.texto}</span>
                    </label>
                  ))}
                  {pendiente && (
                    <p className="error" id={idError}><strong>Sin responder</strong>. Elige una opción.</p>
                  )}
                </fieldset>
              </div>
            );
          })}
          <button className="boton" type="submit" data-testid="quiz-revisar">Revisar respuestas</button>
        </form>
      )}

      {vista === 'resumen' && (
        <form onSubmit={enviar} aria-labelledby="titulo-resumen">
          <h2 id="titulo-resumen" tabIndex={-1}>Resumen de respuestas</h2>
          <ol className="resumen-quiz" role="list">
            {preguntas.map((pregunta, indice) => {
              const opcion = pregunta.opciones.find(({ id }) => id === selecciones[pregunta.id]);
              return (
                <li className="panel" key={pregunta.id} data-testid={`resumen-item-${pregunta.id}`}>
                  <h3>Pregunta {indice + 1} de {preguntas.length}. {pregunta.enunciado}</h3>
                  {opcion ? <p>{opcion.texto}</p> : (
                    <p data-testid={`resumen-sin-responder-${pregunta.id}`}>Sin responder</p>
                  )}
                  <button
                    className="boton secundario"
                    type="button"
                    onClick={() => abrirPregunta(pregunta)}
                    disabled={envio === 'enviando' || requiereRecarga}
                    aria-label={`Cambiar respuesta de la pregunta ${indice + 1}`}
                    data-testid={`resumen-cambiar-${pregunta.id}`}
                  >
                    Cambiar respuesta
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            className="boton"
            type="submit"
            aria-disabled={envio === 'enviando' || requiereRecarga}
            data-testid="quiz-enviar"
          >
            Enviar
          </button>
        </form>
      )}

      {resultado && (
        <>
          <ol className="lista-numerada">
            {resultado.retroalimentacion.map((retro) => {
              const pregunta = preguntas.find(({ id }) => id === retro.preguntaId);
              const correcta = pregunta?.opciones.find(({ id }) => id === retro.opcionCorrectaId);
              return (
                <li
                  className={`retro ${retro.acerto ? 'retro-correcta' : 'retro-incorrecta'}`}
                  key={retro.preguntaId}
                  data-testid={`retro-${retro.preguntaId}`}
                >
                  <h3>{pregunta?.enunciado}</h3>
                  <p>
                    <span className="retro-icono" aria-hidden="true">{retro.acerto ? '✓' : '✗'}</span>
                    <strong>{retro.acerto ? 'Respuesta correcta.' : 'Respuesta incorrecta.'}</strong>
                  </p>
                  <p><strong>Opción correcta</strong> · {correcta?.texto}</p>
                  {retro.explicacion.trim().split(/\r?\n[^\S\r\n]*\r?\n\s*/).map((parrafo, indice) => (
                    <p key={indice}>{parrafo}</p>
                  ))}
                  <p><strong>Fuente</strong> · {retro.fuente}</p>
                </li>
              );
            })}
          </ol>
          <button className="boton secundario" type="button" onClick={recargar} data-testid="quiz-reintentar">
            Intentar de nuevo
          </button>
        </>
      )}
    </>
  );
}
