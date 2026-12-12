import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TituloPagina } from '../TituloPagina.tsx';
import { ErrorApi, estados, rutaPreguntas, tipos, usarApiAdmin, usarConsultaAdmin,
  type CampoInvalido, type DetallePregunta, type Leccion } from './api.ts';
import { agruparErrores, asociarError, idError, type Errores } from './erroresFormulario.ts';
import { datosIniciales, opcionVacia, prepararPregunta, validarPregunta, type DatosFormulario } from './validarPregunta.ts';

export function NuevaPregunta() {
  return <PaginaFormulario />;
}

export function EditarPregunta() {
  const { id = '' } = useParams();
  const [revision, cambiarRevision] = useState(0);
  return <PaginaFormulario key={`${id}-${revision}`} id={id} recargar={() => cambiarRevision((valor) => valor + 1)} />;
}

function PaginaFormulario({ id, recargar }: { id?: string; recargar?: () => void }) {
  const lecciones = usarConsultaAdmin<Leccion[]>('/api/lecciones');
  const detalle = usarConsultaAdmin<DetallePregunta>(id === undefined ? null : `/api/preguntas/${encodeURIComponent(id)}`);
  const cargando = lecciones.estado === 'cargando' || (id !== undefined && detalle.estado === 'cargando');
  const error = detalle.estado === 'error' && detalle.noEncontrada
    ? 'Pregunta no encontrada'
    : lecciones.estado === 'error' || detalle.estado === 'error'
      ? 'No pudimos cargar el formulario. Vuelve a cargar la página para intentarlo de nuevo.' : '';
  const pregunta = detalle.estado === 'lista' ? detalle.datos : undefined;

  return (
    <>
      <Link className="volver" to={rutaPreguntas}>Volver a las preguntas</Link>
      <TituloPagina>{id === undefined ? 'Nueva pregunta' : 'Editar pregunta'}</TituloPagina>
      <div role="status">
        {error ? <p className="error" data-testid="error-formulario">{error}</p> : cargando && <p>Cargando formulario…</p>}
      </div>
      {lecciones.estado === 'lista' && (id === undefined || pregunta) && (
        <Formulario lecciones={lecciones.datos} pregunta={pregunta} recargar={recargar} />
      )}
    </>
  );
}

function ErrorCampo({ campo, errores }: { campo: string; errores: Errores }) {
  const mensajes = errores[campo];
  if (!mensajes) return null;
  const id = idError(campo);
  return <p id={id} className="error" data-testid={id}>{mensajes.join(' · ')}</p>;
}

function Campo({ campo, testId, etiqueta, errores, children }: {
  campo: string;
  testId: string;
  etiqueta: string;
  errores: Errores;
  children: ReactNode;
}) {
  return (
    <div className="admin-campo">
      <label htmlFor={testId}>{etiqueta}</label>
      {children}
      <ErrorCampo campo={campo} errores={errores} />
    </div>
  );
}

function Formulario({ lecciones, pregunta, recargar }: {
  lecciones: Leccion[];
  pregunta?: DetallePregunta;
  recargar?: () => void;
}) {
  const navegar = useNavigate();
  const pedir = usarApiAdmin();
  const bloqueada = pregunta?.tieneIntentos === true;
  const [datos, actualizar] = useState(() => datosIniciales(pregunta));
  const [errores, mostrarErrores] = useState<Errores>({});
  const [mensaje, mostrarMensaje] = useState('');
  const [sinCambios, avisarSinCambios] = useState(false);
  const [conflicto, mostrarConflicto] = useState(false);
  const [enviando, indicarEnvio] = useState(false);
  const [foco, solicitarFoco] = useState<{ destino: string }>();
  const formulario = useRef<HTMLFormElement>(null);
  const solicitud = useRef<AbortController>(null);

  useLayoutEffect(() => () => solicitud.current?.abort(), []);
  useEffect(() => {
    if (foco) formulario.current?.querySelector<HTMLElement>(foco.destino)?.focus();
  }, [foco]);

  function actualizarDatos(nuevos: DatosFormulario, revalidar: (campo: string) => boolean, anteriores = errores) {
    if (solicitud.current) return;
    actualizar(nuevos);
    avisarSinCambios(false);
    const campos = Object.keys(anteriores).filter(revalidar);
    if (campos.length === 0) {
      mostrarErrores(anteriores);
      return;
    }
    const actuales = agruparErrores(validarPregunta(nuevos, lecciones, bloqueada));
    const restantes = { ...anteriores };
    for (const campo of campos) {
      const motivos = actuales[campo];
      if (motivos) restantes[campo] = motivos;
      else delete restantes[campo];
    }
    mostrarErrores(restantes);
  }

  function cambiar(campo: keyof Omit<DatosFormulario, 'opciones'>, valor: string) {
    actualizarDatos({ ...datos, [campo]: valor }, (anterior) => anterior === campo);
  }

  function cambiarOpciones(opciones: DatosFormulario['opciones'], destino: string, eliminada?: number) {
    if (solicitud.current) return;
    const anteriores = eliminada === undefined ? errores : Object.fromEntries(Object.entries(errores).flatMap(([campo, motivos]) => {
      const opcion = /^opciones\.(\d+)\.(texto|esCorrecta)$/.exec(campo);
      if (!opcion) return [[campo, motivos]];
      const indice = Number(opcion[1]);
      if (indice === eliminada) return [];
      return [[`opciones.${indice > eliminada ? indice - 1 : indice}.${opcion[2]}`, motivos]];
    }));
    actualizarDatos({ ...datos, opciones }, (campo) => campo === 'opciones' || campo.startsWith('opciones.'), anteriores);
    solicitarFoco({ destino });
  }

  function presentarErrores(campos: CampoInvalido[], mensajeGeneral = '') {
    const controles = Array.from(formulario.current?.querySelectorAll('[data-campo]') ?? []);
    const visibles = new Set(controles.map((control) => control.getAttribute('data-campo')));
    if (!bloqueada) visibles.add('opciones');
    const asociados = campos.filter(({ campo }) => visibles.has(campo));
    mostrarErrores(agruparErrores(asociados));
    mostrarMensaje(asociados.length === campos.length && asociados.length ? '' : mensajeGeneral);
    solicitarFoco({ destino: asociados.length ? '[aria-invalid="true"]:enabled' : '#error-formulario' });
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (solicitud.current || conflicto) return;
    avisarSinCambios(false);
    const invalidos = validarPregunta(datos, lecciones, bloqueada);
    if (invalidos.length) {
      presentarErrores(invalidos);
      return;
    }

    const cuerpo = JSON.stringify(prepararPregunta(datos, bloqueada));
    if (pregunta && cuerpo === JSON.stringify(prepararPregunta(datosIniciales(pregunta), bloqueada))) {
      mostrarErrores({});
      mostrarMensaje('');
      avisarSinCambios(true);
      return;
    }

    const controlador = new AbortController();
    const { signal } = controlador;
    solicitud.current = controlador;
    indicarEnvio(true);
    mostrarErrores({});
    mostrarMensaje('');
    try {
      await pedir<DetallePregunta>(pregunta ? `/api/preguntas/${pregunta.id}` : '/api/preguntas', {
        method: pregunta ? 'PUT' : 'POST',
        signal,
        body: cuerpo,
      });
      if (!signal.aborted) {
        navegar(rutaPreguntas, { replace: true, state: { aviso: pregunta ? 'Cambios guardados' : 'Pregunta creada' } });
      }
    } catch (error) {
      if (signal.aborted || (error instanceof ErrorApi && error.estado === 401)) return;
      if (error instanceof ErrorApi && error.estado === 400) {
        presentarErrores(error.campos, error.message);
      } else {
        const esConflicto = error instanceof ErrorApi && error.estado === 409;
        mostrarConflicto(esConflicto);
        mostrarMensaje(error instanceof ErrorApi && (esConflicto || error.estado === 404)
          ? error.message : 'No pudimos guardar la pregunta. Inténtalo de nuevo.');
        solicitarFoco({ destino: '#error-formulario' });
      }
    } finally {
      solicitud.current = null;
      if (!signal.aborted) indicarEnvio(false);
    }
  }

  function atributos(campo: string, testId: string, ...erroresAdicionales: string[]) {
    return {
      id: testId,
      'data-testid': testId,
      'data-campo': campo,
      ...asociarError(errores, campo, ...erroresAdicionales),
    };
  }

  const bloquearContenido = bloqueada || conflicto;

  return (
    <form className="panel admin-formulario" ref={formulario} onSubmit={guardar} noValidate>
      {bloqueada && (
        <p className="avisos admin-aviso" data-testid="aviso-contenido-bloqueado">
          Esta pregunta tiene respuestas registradas. Solo puedes cambiar el estado y el orden.
        </p>
      )}
      <fieldset disabled={bloquearContenido}>
        <legend>Contenido</legend>
        <Campo campo="leccionId" testId="campo-leccion" etiqueta="Lección" errores={errores}>
          <select {...atributos('leccionId', 'campo-leccion')} value={datos.leccionId} onChange={(e) => cambiar('leccionId', e.target.value)} aria-disabled={enviando || undefined} required>
            <option value="">Selecciona una lección</option>
            {lecciones.map(({ id, titulo }) => <option key={id} value={id}>{titulo}</option>)}
          </select>
        </Campo>
        <Campo campo="tipo" testId="campo-tipo" etiqueta="Tipo" errores={errores}>
          <select {...atributos('tipo', 'campo-tipo')} value={datos.tipo} onChange={(e) => cambiar('tipo', e.target.value)} aria-disabled={enviando || undefined} required>
            <option value="">Selecciona un tipo</option>
            {Object.entries(tipos).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
        </Campo>
        <Campo campo="enunciado" testId="campo-enunciado" etiqueta="Enunciado" errores={errores}>
          <textarea {...atributos('enunciado', 'campo-enunciado')} value={datos.enunciado} onChange={(e) => cambiar('enunciado', e.target.value)} readOnly={enviando} rows={3} required />
        </Campo>

        <fieldset className="admin-opciones">
          <legend>Opciones y respuesta correcta</legend>
          <p>Escribe de 3 a 4 opciones y marca una como correcta.</p>
          <ErrorCampo campo="opciones" errores={errores} />
          {datos.opciones.map(({ texto, esCorrecta }, indice) => {
            const numero = indice + 1;
            const campoTexto = `opciones.${indice}.texto`;
            const campoCorrecta = `opciones.${indice}.esCorrecta`;
            const testId = `campo-opcion-${numero}`;
            return (
              <div className="admin-opcion" key={numero}>
                <Campo campo={campoTexto} testId={testId} etiqueta={`Opción ${numero}`} errores={errores}>
                  <input
                    {...atributos(campoTexto, testId)}
                    value={texto}
                    onChange={(evento) => {
                      const texto = evento.target.value;
                      const opciones = datos.opciones.map((opcion, i) => i === indice ? { ...opcion, texto } : opcion);
                      actualizarDatos({ ...datos, opciones }, (campo) => /^opciones\.\d+\.texto$/.test(campo));
                    }}
                    readOnly={enviando}
                    required
                  />
                </Campo>
                <label className="opcion">
                  <input
                    {...atributos(campoCorrecta, `campo-correcta-${numero}`, 'opciones')}
                    type="radio"
                    name="correcta"
                    checked={esCorrecta}
                    onChange={() => {
                      const opciones = datos.opciones.map((opcion, i) => ({ ...opcion, esCorrecta: i === indice }));
                      actualizarDatos({ ...datos, opciones }, (campo) => campo === 'opciones' || /^opciones\.\d+\.esCorrecta$/.test(campo));
                    }}
                    aria-disabled={enviando || undefined}
                    required
                  />
                  Marcar opción {numero} como correcta
                </label>
                <ErrorCampo campo={campoCorrecta} errores={errores} />
                {datos.opciones.length === 4 && (
                  <button
                    type="button"
                    className="boton secundario"
                    aria-disabled={enviando || undefined}
                    onClick={() => cambiarOpciones(datos.opciones.filter((_, i) => indice !== i), `#campo-opcion-${Math.min(numero, 3)}`, indice)}
                    data-testid={`quitar-opcion-${numero}`}
                  >Quitar opción {numero}</button>
                )}
              </div>
            );
          })}
          {datos.opciones.length < 4 && (
            <button
              type="button"
              className="boton secundario"
              aria-disabled={enviando || undefined}
              onClick={() => cambiarOpciones([...datos.opciones, opcionVacia()], `#campo-opcion-${datos.opciones.length + 1}`)}
              data-testid="agregar-opcion"
            >Agregar opción</button>
          )}
        </fieldset>

        <Campo campo="explicacion" testId="campo-explicacion" etiqueta="Explicación" errores={errores}>
          <textarea {...atributos('explicacion', 'campo-explicacion')} value={datos.explicacion} onChange={(e) => cambiar('explicacion', e.target.value)} readOnly={enviando} rows={4} required />
        </Campo>
        <Campo campo="fuente" testId="campo-fuente" etiqueta="Fuente" errores={errores}>
          <input {...atributos('fuente', 'campo-fuente')} value={datos.fuente} onChange={(e) => cambiar('fuente', e.target.value)} readOnly={enviando} required />
        </Campo>
      </fieldset>

      <Campo campo="estado" testId="campo-estado" etiqueta="Estado" errores={errores}>
        <select {...atributos('estado', 'campo-estado')} value={datos.estado} onChange={(e) => cambiar('estado', e.target.value)} disabled={conflicto} aria-disabled={enviando || undefined} required>
          {Object.entries(estados).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
        </select>
      </Campo>
      <Campo campo="orden" testId="campo-orden" etiqueta="Orden" errores={errores}>
        <input {...atributos('orden', 'campo-orden')} inputMode="numeric" value={datos.orden} onChange={(e) => cambiar('orden', e.target.value)} readOnly={enviando || conflicto} required />
      </Campo>

      <div role="status">
        {enviando && <p>Guardando pregunta…</p>}
        {sinCambios && <p>No hay cambios para guardar</p>}
        {mensaje && <p id="error-formulario" className="error" tabIndex={-1} data-testid="error-formulario">{mensaje}</p>}
      </div>
      <div className="acciones">
        <button type="submit" className="boton" aria-disabled={enviando || conflicto} data-testid="guardar-pregunta">
          Guardar pregunta
        </button>
        <button
          type="button"
          className="boton secundario"
          aria-disabled={enviando || undefined}
          onClick={() => { if (!solicitud.current) navegar(rutaPreguntas); }}
          data-testid="cancelar-pregunta"
        >
          Cancelar
        </button>
        {conflicto && recargar && (
          <button
            className="boton secundario"
            type="button"
            onClick={() => {
              formulario.current?.closest('main')?.focus();
              recargar();
            }}
          >Volver a cargar la pregunta</button>
        )}
      </div>
    </form>
  );
}
