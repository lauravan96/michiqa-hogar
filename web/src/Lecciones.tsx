import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Practica, type PreguntaPractica } from './Practica.tsx';
import { TituloPagina } from './TituloPagina.tsx';

type ResumenLeccion = { slug: string; titulo: string; resumen: string };

type Fuente = {
  entidad: string;
  titulo: string;
  url: string;
  fechaPublicacion: string | null;
  fechaConsulta: string;
};

type Leccion = {
  titulo: string;
  contenido: string;
  fuentes: Fuente[];
  practica: PreguntaPractica | null;
};

type Consulta<T> =
  | { estado: 'cargando' | 'error' | 'no-encontrada' }
  | { estado: 'lista'; datos: T };

function usarLecciones<T>(ruta: string): Consulta<T> {
  const [consulta, actualizar] = useState<Consulta<T>>({ estado: 'cargando' });

  useEffect(() => {
    const controlador = new AbortController();
    const { signal } = controlador;

    async function cargar() {
      try {
        const respuesta = await fetch(ruta, { signal });
        if (respuesta.status === 404) {
          if (!signal.aborted) actualizar({ estado: 'no-encontrada' });
          return;
        }
        if (!respuesta.ok) throw new Error();
        const datos: T = await respuesta.json();
        if (!signal.aborted) actualizar({ estado: 'lista', datos });
      } catch {
        if (!signal.aborted) actualizar({ estado: 'error' });
      }
    }

    void cargar();
    return () => controlador.abort();
  }, [ruta]);

  return consulta;
}

export function ListaLecciones() {
  const consulta = usarLecciones<ResumenLeccion[]>('/api/lecciones');

  return (
    <>
      <TituloPagina>Lecciones</TituloPagina>
      <div role="status">
        {consulta.estado === 'cargando' && <p>Cargando lecciones…</p>}
        {(consulta.estado === 'error' || consulta.estado === 'no-encontrada') && (
          <p className="error">No pudimos cargar las lecciones. Vuelve a cargar la página para intentarlo de nuevo.</p>
        )}
      </div>
      {consulta.estado === 'lista' && (
        <ol className="lista-lecciones">
          {consulta.datos.map(({ slug, titulo, resumen }) => (
            <li key={slug} className="panel">
              <h2><Link to={`/lecciones/${encodeURIComponent(slug)}`} data-testid={`leccion-item-${slug}`}>{titulo}</Link></h2>
              <p>{resumen}</p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function DetalleLeccion() {
  const { slug = '' } = useParams();
  return <LeccionPorSlug key={slug} slug={slug} />;
}

function LeccionPorSlug({ slug }: { slug: string }) {
  const consulta = usarLecciones<Leccion>(`/api/lecciones/${encodeURIComponent(slug)}`);
  const leccion = consulta.estado === 'lista' ? consulta.datos : null;
  const titulosDeError = {
    'no-encontrada': 'Lección no encontrada',
    error: 'Error al cargar la lección',
  };
  const { estado } = consulta;
  const tituloDeError = estado === 'no-encontrada' || estado === 'error' ? titulosDeError[estado] : undefined;

  return (
    <>
      <Link className="volver" to="/lecciones">Volver a las lecciones</Link>
      <TituloPagina testId={leccion ? 'leccion-titulo' : undefined} sinNombreSitio={Boolean(tituloDeError)}>
        {tituloDeError ?? leccion?.titulo ?? 'Lección'}
      </TituloPagina>
      <div role="status">
        {consulta.estado === 'cargando' && <p>Cargando lección…</p>}
        {consulta.estado === 'no-encontrada' && <p data-testid="leccion-no-encontrada">Lección no encontrada</p>}
        {consulta.estado === 'error' && (
          <p className="error">No pudimos cargar la lección. Vuelve a cargar la página para intentarlo de nuevo.</p>
        )}
      </div>
      {leccion && (
        <>
          <div className="contenido-leccion" data-testid="leccion-contenido">
            {leccion.contenido.trim().split(/\r?\n[^\S\r\n]*\r?\n\s*/).map((parrafo, indice) => (
              <p key={indice}>{parrafo}</p>
            ))}
          </div>
          <section className="panel" aria-labelledby="titulo-fuentes">
            <h2 id="titulo-fuentes">Fuentes</h2>
            <ul>
              {leccion.fuentes.map((fuente, indice) => (
                <li key={indice}>
                  <FuenteLeccion fuente={fuente} numero={indice + 1} />
                </li>
              ))}
            </ul>
          </section>
          {leccion.practica && <Practica pregunta={leccion.practica} />}
        </>
      )}
    </>
  );
}

function FuenteLeccion({ fuente, numero }: { fuente: Fuente; numero: number }) {
  const { entidad, titulo, url, fechaPublicacion, fechaConsulta } = fuente;
  const referencia = `${entidad} · ${titulo} · ${fechaPublicacion ?? `s. f. (consulta ${fechaConsulta})`}`;
  const testId = `leccion-fuente-${numero}`;

  if (url.startsWith('https://') && URL.canParse(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" data-testid={testId}>
        {referencia} (abre en una pestaña nueva)
      </a>
    );
  }

  return <span data-testid={testId}>{referencia}</span>;
}
