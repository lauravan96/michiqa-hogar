import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Inicio } from './Inicio.tsx';
import { DetalleLeccion, ListaLecciones } from './Lecciones.tsx';
import { Quiz } from './Quiz.tsx';
import { TituloPagina } from './TituloPagina.tsx';
import { AdminLogin, AdminProtegida } from './admin/Sesion.tsx';
import { ListaPreguntas } from './admin/ListaPreguntas.tsx';
import { EditarPregunta, NuevaPregunta } from './admin/FormularioPregunta.tsx';
import { rutaPreguntas } from './admin/api.ts';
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
          <Route element={<div className="columna-publica"><Outlet /></div>}>
            <Route path="/" element={<Inicio />} />
            <Route path="/lecciones" element={<ListaLecciones />} />
            <Route path="/lecciones/:slug" element={<DetalleLeccion />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="*" element={
              <>
                <TituloPagina sinNombreSitio>Página no encontrada</TituloPagina>
                <Link className="boton secundario" to="/">Volver al inicio</Link>
              </>
            } />
          </Route>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminProtegida />}>
            <Route path="preguntas" element={<ListaPreguntas />} />
            <Route path="preguntas/nueva" element={<NuevaPregunta />} />
            <Route path="preguntas/:id/editar" element={<EditarPregunta />} />
            <Route path="*" element={<Navigate to={rutaPreguntas} replace />} />
          </Route>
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
