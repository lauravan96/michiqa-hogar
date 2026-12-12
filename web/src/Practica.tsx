import { useEffect, useRef, useState, type FormEvent } from 'react';

type Opcion = { id: number; texto: string; esCorrecta: boolean };

export type PreguntaPractica = {
  id: number;
  enunciado: string;
  explicacion: string;
  fuente: string;
  opciones: Opcion[];
};

export function Practica({ pregunta }: { pregunta: PreguntaPractica }) {
  const [seleccion, seleccionar] = useState<Opcion | null>(null);
  const [acierto, mostrarAcierto] = useState<boolean | null>(null);
  const [error, mostrarError] = useState(false);
  const primeraOpcion = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (error) primeraOpcion.current?.focus();
  }, [error]);

  function comprobar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!seleccion) {
      if (error) primeraOpcion.current?.focus();
      mostrarError(true);
      return;
    }
    mostrarAcierto(seleccion.esCorrecta);
  }

  function elegir(opcion: Opcion) {
    seleccionar(opcion);
    mostrarError(false);
    mostrarAcierto(null);
  }

  function reintentar() {
    seleccionar(null);
    mostrarError(false);
    mostrarAcierto(null);
    primeraOpcion.current?.focus();
  }

  return (
    <section className="panel practica" aria-labelledby="titulo-practica">
      <h2 id="titulo-practica">Pregunta de práctica</h2>
      <form onSubmit={comprobar}>
        <fieldset>
          <legend data-testid="practica-enunciado">{pregunta.enunciado}</legend>
          {pregunta.opciones.map((opcion, indice) => (
            <label key={opcion.id} className="opcion">
              <input
                type="radio"
                name={`practica-${pregunta.id}`}
                value={opcion.id}
                checked={seleccion?.id === opcion.id}
                onChange={() => elegir(opcion)}
                ref={indice === 0 ? primeraOpcion : undefined}
                aria-invalid={error || undefined}
                aria-describedby={error ? 'practica-error' : undefined}
                data-testid={`practica-opcion-${opcion.id}`}
              />
              {opcion.texto}
            </label>
          ))}
          {error && <p className="error" id="practica-error" data-testid="practica-error">Elige una opción antes de comprobar.</p>}
        </fieldset>
        <button className="boton" type="submit" data-testid="practica-comprobar">Comprobar</button>
      </form>

      <div aria-live="polite" aria-atomic="true">
        {acierto !== null && (
          <div className={`retro ${acierto ? 'retro-correcta' : 'retro-incorrecta'}`} data-testid="practica-retro">
            <p>
              <span className="retro-icono" aria-hidden="true">{acierto ? '✓' : '✗'}</span>
              <strong>{acierto ? 'Respuesta correcta.' : 'Respuesta incorrecta.'}</strong>
            </p>
            <p>{pregunta.explicacion}</p>
            <p><strong>Fuente:</strong> {pregunta.fuente}</p>
          </div>
        )}
      </div>
      {acierto !== null && (
        <button className="boton secundario" type="button" onClick={reintentar} data-testid="practica-reintentar">
          Reintentar
        </button>
      )}
    </section>
  );
}
