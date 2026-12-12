import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { Inicio } from './Inicio.tsx';
import { DetalleLeccion, ListaLecciones } from './Lecciones.tsx';
import { TituloPagina } from './TituloPagina.tsx';
import './estilos.css';

function Aplicacion() {
  const { pathname } = useLocation();
  const rutaAnterior = useRef(pathname);
  const contenido = useRef<HTMLElement>(null);

  useEffect(() => {
    if (rutaAnterior.current === pathname) return;
    rutaAnterior.current = pathname;
    window.scrollTo(0, 0);
    contenido.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <header className="cabecera">
        <div className="contenedor">
          <Link to="/">Michi Hogar Ibagué</Link>
        </div>
      </header>
      <main className="contenedor" tabIndex={-1} ref={contenido} aria-labelledby="titulo-pagina">
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/lecciones" element={<ListaLecciones />} />
          <Route path="/lecciones/:slug" element={<DetalleLeccion />} />
          <Route path="/quiz" element={<TituloPagina>Quiz en preparación</TituloPagina>} />
          <Route path="*" element={
            <>
              <TituloPagina sinNombreSitio>Página no encontrada</TituloPagina>
              <Link className="boton secundario" to="/">Volver al inicio</Link>
            </>
          } />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Aplicacion />
  </BrowserRouter>,
);
