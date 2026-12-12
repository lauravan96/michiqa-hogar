import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { TituloPagina } from '../TituloPagina.tsx';
import { ErrorApi, estados, rutaPreguntas, tipos, usarApiAdmin, usarConsultaAdmin,
  type Leccion, type ResumenPregunta } from './api.ts';
import { usarAvisoNavegacion } from './avisoNavegacion.ts';

const columnas = ['Enunciado', 'Lección', 'Tipo', 'Estado', 'Orden', 'Respuestas registradas', 'Acciones'];

type ResultadoEliminacion =
  | { estado: 'cancelada' | 'eliminada' }
  | { estado: 'no-encontrada' | 'error'; mensaje: string };

export function ListaPreguntas() {
  const preguntas = usarConsultaAdmin<ResumenPregunta[]>('/api/preguntas');
  const lecciones = usarConsultaAdmin<Leccion[]>('/api/lecciones');
  const [aviso, mostrarAviso] = usarAvisoNavegacion();
  const [resultado, guardarResultado] = useState<ResultadoEliminacion | null>(null);
  const [eliminadas, marcarEliminadas] = useState<number[]>([]);
  const [pendiente, confirmarPregunta] = useState<ResumenPregunta | null>(null);
  const botonOrigen = useRef<HTMLButtonElement>(null);
  const enlaceNueva = useRef<HTMLAnchorElement>(null);

  function abrirConfirmacion(pregunta: ResumenPregunta, evento: MouseEvent<HTMLButtonElement>) {
    botonOrigen.current = evento.currentTarget;
    mostrarAviso(null);
    guardarResultado(null);
    confirmarPregunta(pregunta);
  }

  function terminarConfirmacion(resultado: ResultadoEliminacion) {
    const quitarFila = resultado.estado === 'eliminada' || resultado.estado === 'no-encontrada';
    if (quitarFila && pendiente) {
      const { id } = pendiente;
      marcarEliminadas((anteriores) => [...anteriores, id]);
    }
    guardarResultado(resultado);
    confirmarPregunta(null);
    if (quitarFila) enlaceNueva.current?.focus();
    else botonOrigen.current?.focus();
  }

  const errorCarga = preguntas.estado === 'error' || lecciones.estado === 'error'
    ? 'No pudimos cargar las preguntas. Vuelve a cargar la página para intentarlo de nuevo.' : '';
  const error = resultado && 'mensaje' in resultado ? resultado.mensaje : errorCarga;
  const mensaje = resultado?.estado === 'eliminada' ? 'Pregunta eliminada'
    : aviso === 'Pregunta creada' || aviso === 'Cambios guardados' ? aviso : '';
  const cargando = preguntas.estado === 'cargando' || lecciones.estado === 'cargando';
  const filas = preguntas.estado === 'lista' ? preguntas.datos.filter(({ id }) => !eliminadas.includes(id)) : [];
  const titulos = lecciones.estado === 'lista' ? new Map(lecciones.datos.map(({ id, titulo }) => [id, titulo])) : null;

  return (
    <>
      <TituloPagina>Preguntas</TituloPagina>
      <div className="acciones">
        <Link ref={enlaceNueva} className="boton" to={`${rutaPreguntas}/nueva`} data-testid="pregunta-nueva">
          Nueva pregunta
        </Link>
      </div>
      <div role="status" data-testid="mensaje-estado">
        {error ? <p className="error">{error}</p> : mensaje ? <p>{mensaje}</p> : cargando && <p>Cargando preguntas…</p>}
      </div>
      {preguntas.estado === 'lista' && titulos && (filas.length === 0 ? (
        <p data-testid="preguntas-vacio">No hay preguntas registradas.</p>
      ) : (
        <table className="admin-tabla" role="table" aria-labelledby="titulo-pagina" data-testid="preguntas-tabla">
          <thead role="rowgroup">
            <tr role="row">
              {columnas.map((columna) => <th key={columna} scope="col" role="columnheader">{columna}</th>)}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {filas.map((pregunta) => {
              const { id, enunciado, leccionId, tipo, estado, orden, tieneIntentos } = pregunta;
              const valores = [titulos.get(leccionId) ?? `Lección ${leccionId}`, tipos[tipo], estados[estado],
                orden, tieneIntentos ? 'Sí' : 'No'];
              return (
                <tr key={id} role="row" data-testid={`pregunta-fila-${id}`}>
                  <th scope="row" role="rowheader">{enunciado}</th>
                  {valores.map((valor, indice) => (
                    <td key={columnas[indice + 1]} role="cell">
                      <span className="admin-etiqueta-celda" aria-hidden="true">{columnas[indice + 1]}</span>
                      {valor}
                    </td>
                  ))}
                  <td role="cell">
                    <div className="admin-acciones-fila">
                      <Link
                        className="boton secundario"
                        aria-label={`Editar pregunta ${id}. ${enunciado}`}
                        to={`${rutaPreguntas}/${id}/editar`}
                        data-testid={`pregunta-editar-${id}`}
                      >Editar</Link>
                      <button
                        type="button"
                        className="boton secundario"
                        aria-label={`Eliminar pregunta ${id}. ${enunciado}`}
                        onClick={(evento) => abrirConfirmacion(pregunta, evento)}
                        data-testid={`pregunta-eliminar-${id}`}
                      >Eliminar</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
      {pendiente && <ConfirmarEliminacion pregunta={pendiente} terminar={terminarConfirmacion} />}
    </>
  );
}

function ConfirmarEliminacion({ pregunta, terminar }: {
  pregunta: ResumenPregunta;
  terminar: (resultado: ResultadoEliminacion) => void;
}) {
  const pedir = usarApiAdmin();
  const dialogo = useRef<HTMLDialogElement>(null);
  const cancelar = useRef<HTMLButtonElement>(null);
  const confirmar = useRef<HTMLButtonElement>(null);
  const solicitud = useRef<AbortController>(null);
  const resultado = useRef<ResultadoEliminacion>({ estado: 'cancelada' });
  const [enviando, indicarEnvio] = useState(false);

  useLayoutEffect(() => {
    dialogo.current?.showModal();
    cancelar.current?.focus();
    return () => solicitud.current?.abort();
  }, []);

  function cerrar(conResultado: ResultadoEliminacion) {
    resultado.current = conResultado;
    dialogo.current?.close();
  }

  async function eliminar() {
    if (solicitud.current) return;
    const controlador = new AbortController();
    const { signal } = controlador;
    solicitud.current = controlador;
    indicarEnvio(true);
    try {
      await pedir<void>(`/api/preguntas/${pregunta.id}`, { method: 'DELETE', signal });
      if (!signal.aborted) cerrar({ estado: 'eliminada' });
    } catch (error) {
      if (signal.aborted || (error instanceof ErrorApi && error.estado === 401)) return;
      if (error instanceof ErrorApi && error.estado === 404) {
        cerrar({ estado: 'no-encontrada', mensaje: error.message });
      } else {
        const mensaje = error instanceof ErrorApi && error.estado === 409
          ? error.message : 'No pudimos eliminar la pregunta. Inténtalo de nuevo.';
        cerrar({ estado: 'error', mensaje });
      }
    }
  }

  function circularFoco(evento: KeyboardEvent<HTMLDialogElement>) {
    if (evento.key !== 'Tab') return;
    if (evento.shiftKey && document.activeElement === cancelar.current) {
      evento.preventDefault();
      confirmar.current?.focus();
    } else if (!evento.shiftKey && document.activeElement === confirmar.current) {
      evento.preventDefault();
      cancelar.current?.focus();
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="panel admin-dialogo"
      aria-labelledby="titulo-eliminar-pregunta"
      aria-describedby="descripcion-eliminar-pregunta"
      onKeyDown={circularFoco}
      onCancel={(evento) => {
        if (solicitud.current) evento.preventDefault();
      }}
      onClose={() => terminar(resultado.current)}
    >
      <h2 id="titulo-eliminar-pregunta">¿Eliminar esta pregunta?</h2>
      <div id="descripcion-eliminar-pregunta">
        <p>{pregunta.enunciado}</p>
        <p>Esta acción es permanente.</p>
      </div>
      <div role="status">{enviando && <p>Eliminando pregunta…</p>}</div>
      <div className="acciones">
        <button
          ref={cancelar}
          type="button"
          className="boton secundario"
          aria-disabled={enviando}
          onClick={() => { if (!solicitud.current) cerrar({ estado: 'cancelada' }); }}
          data-testid="cancelar-eliminar"
        >Cancelar</button>
        <button
          ref={confirmar}
          type="button"
          className="boton"
          aria-disabled={enviando}
          onClick={eliminar}
          data-testid="confirmar-eliminar"
        >Eliminar pregunta</button>
      </div>
    </dialog>
  );
}
