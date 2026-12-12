import { Link } from 'react-router-dom';
import { TituloPagina } from './TituloPagina.tsx';

const avisos = [
  ['aviso-no-oficial', 'Michi Hogar Ibagué es una iniciativa personal y no oficial. No tiene vínculo con la Alcaldía de Ibagué ni con el CAPA.'],
  ['aviso-no-veterinario', 'Este contenido es educativo y no reemplaza la asesoría de un médico veterinario.'],
  ['aviso-gratis', 'Adoptar en el CAPA de Ibagué es gratis. Nadie está autorizado a cobrar por una adopción.'],
  ['aviso-decision-entidad', 'La decisión de entregar un animal en adopción la toma cada entidad.'],
  ['aviso-sin-datos', 'Este sitio no pide ni guarda tus datos personales.'],
];

export function Inicio() {
  return (
    <>
      <TituloPagina>Michi Hogar Ibagué</TituloPagina>
      <p className="entradilla">Ruta educativa gratuita para quienes quieren adoptar un gato en Ibagué.</p>
      <nav className="acciones" aria-label="Ruta educativa">
        <Link className="boton" to="/lecciones" data-testid="ir-lecciones">Ver lecciones</Link>
        <Link className="boton secundario" to="/quiz" data-testid="ir-quiz">Ir al quiz</Link>
      </nav>

      <section className="panel avisos" aria-labelledby="titulo-avisos">
        <h2 id="titulo-avisos">Avisos importantes</h2>
        <ul>
          {avisos.map(([id, texto]) => <li key={id} data-testid={id}>{texto}</li>)}
        </ul>
      </section>

      <section className="panel" aria-labelledby="titulo-enlaces">
        <h2 id="titulo-enlaces">Enlaces oficiales</h2>
        <ul>
          <li>
            <a href="https://mascotas.ibague.gov.co" target="_blank" rel="noopener noreferrer" data-testid="enlace-portal-municipal">
              Portal Mascotas Buscan Su Hogar (Alcaldía de Ibagué) (abre en una pestaña nueva)
            </a>
          </li>
          <li>
            <a href="https://www.instagram.com/capaibague" target="_blank" rel="noopener noreferrer" data-testid="enlace-capa">
              CAPA Ibagué en Instagram (abre en una pestaña nueva)
            </a>
          </li>
        </ul>
      </section>
    </>
  );
}
