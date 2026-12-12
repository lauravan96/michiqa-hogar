import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { TituloPagina } from '../TituloPagina.tsx';
import { claveSesion, ErrorApi, leerRespuesta, rutaLogin, rutaPreguntas, sesionVencida, type CampoInvalido } from './api.ts';
import { agruparErrores, type Errores } from './erroresFormulario.ts';
import { usarAvisoNavegacion } from './avisoNavegacion.ts';

const camposLogin = [
  { nombre: 'usuario', etiqueta: 'Usuario', tipo: 'text', autocompletar: 'username' },
  { nombre: 'contrasena', etiqueta: 'Contraseña', tipo: 'password', autocompletar: 'current-password' },
] as const;

export function AdminLogin() {
  const navegar = useNavigate();
  const [aviso, mostrarAviso] = usarAvisoNavegacion();
  const vencida = aviso === 'sesion-vencida';
  const [errores, mostrarErrores] = useState<Errores>({});
  const [solicitudesFoco, solicitarFoco] = useState(0);
  const [mensaje, mostrarMensaje] = useState('');
  const [enviando, indicarEnvio] = useState(false);
  const solicitud = useRef<AbortController>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const mensajeConFoco = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => () => solicitud.current?.abort(), []);
  useEffect(() => {
    if (solicitudesFoco) {
      formulario.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
    }
  }, [solicitudesFoco]);
  useEffect(() => {
    if (mensaje || vencida) mensajeConFoco.current?.focus();
  }, [mensaje, vencida]);

  function presentarErrores(campos: CampoInvalido[]) {
    mostrarErrores(agruparErrores(campos));
    if (campos.length) solicitarFoco((total) => total + 1);
  }

  function corregirCampo(campo: string, valor: string) {
    if (!errores[campo] || !valor.trim()) return;
    const restantes = { ...errores };
    delete restantes[campo];
    mostrarErrores(restantes);
  }

  async function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (solicitud.current) return;
    const datos = new FormData(evento.currentTarget);
    const usuario = String(datos.get('usuario') ?? '').trim();
    const contrasena = String(datos.get('contrasena') ?? '').trim();
    mostrarAviso(null);
    mostrarMensaje('');
    const obligatorios = Object.entries({ usuario, contrasena })
      .filter(([, valor]) => !valor)
      .map(([campo]) => ({ campo, motivo: 'Este campo es obligatorio' }));
    presentarErrores(obligatorios);
    if (obligatorios.length) return;

    const controlador = new AbortController();
    const { signal } = controlador;
    solicitud.current = controlador;
    indicarEnvio(true);
    try {
      const respuesta = await fetch('/api/auth/login', {
        method: 'POST',
        signal,
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, contrasena }),
      });
      if (signal.aborted) return;
      if (respuesta.status === 401) {
        mostrarMensaje('Usuario o contraseña incorrectos');
        return;
      }
      const { token } = await leerRespuesta<{ token: string }>(respuesta);
      if (signal.aborted) return;
      sessionStorage.setItem(claveSesion, token);
      navegar(rutaPreguntas, { replace: true });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof ErrorApi && error.estado === 400 && error.campos.length) {
        presentarErrores(error.campos);
      } else {
        mostrarMensaje('No pudimos iniciar sesión. Inténtalo de nuevo.');
      }
    } finally {
      solicitud.current = null;
      if (!signal.aborted) indicarEnvio(false);
    }
  }

  if (sessionStorage.getItem(claveSesion)) return <Navigate to={rutaPreguntas} replace />;

  return (
    <div className="admin">
      <TituloPagina>Iniciar sesión</TituloPagina>
      <div role="status">
        {mensaje ? (
          <p ref={mensajeConFoco} tabIndex={-1} className="error" data-testid="login-error">{mensaje}</p>
        ) : vencida ? (
          <p ref={mensajeConFoco} tabIndex={-1} data-testid="sesion-vencida">{sesionVencida}</p>
        ) : enviando && <p>Iniciando sesión…</p>}
      </div>
      <form className="panel admin-formulario" ref={formulario} onSubmit={ingresar} noValidate>
        {camposLogin.map(({ nombre, etiqueta, tipo, autocompletar }) => {
          const id = `login-${nombre}`;
          const idError = `login-error-${nombre}`;
          return (
            <div className="admin-campo" key={nombre}>
              <label htmlFor={id}>{etiqueta}</label>
              <input
                id={id}
                name={nombre}
                type={tipo}
                autoComplete={autocompletar}
                required
                readOnly={enviando}
                onChange={(evento) => corregirCampo(nombre, evento.target.value)}
                aria-invalid={errores[nombre] ? true : undefined}
                aria-describedby={errores[nombre] ? idError : undefined}
                data-testid={id}
              />
              {errores[nombre] && <p className="error" id={idError} data-testid={idError}>{errores[nombre].join(' · ')}</p>}
            </div>
          );
        })}
        <button type="submit" className="boton" aria-disabled={enviando} data-testid="login-enviar">Ingresar</button>
      </form>
    </div>
  );
}

export function AdminProtegida() {
  const navegar = useNavigate();
  if (!sessionStorage.getItem(claveSesion)) return <Navigate to={rutaLogin} replace />;

  function cerrarSesion() {
    sessionStorage.removeItem(claveSesion);
    navegar(rutaLogin, { replace: true });
  }

  return (
    <div className="admin">
      <div className="acciones admin-sesion">
        <button type="button" className="boton secundario" onClick={cerrarSesion} data-testid="cerrar-sesion">
          Cerrar sesión
        </button>
      </div>
      <Outlet />
    </div>
  );
}
