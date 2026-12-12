import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

type Aviso = 'Pregunta creada' | 'Cambios guardados' | 'sesion-vencida';

export function usarAvisoNavegacion() {
  const ubicacion = useLocation();
  const tipo = useNavigationType();
  const navegar = useNavigate();
  const [aviso, mostrarAviso] = useState<Aviso | null>(null);

  useEffect(() => {
    const { pathname, search, hash, state } = ubicacion;
    const recibido = state?.aviso;
    if (recibido === 'Pregunta creada' || recibido === 'Cambios guardados' || recibido === 'sesion-vencida') {
      mostrarAviso(tipo === 'POP' ? null : recibido);
      navegar({ pathname, search, hash }, { replace: true, state: null });
    } else if (tipo !== 'REPLACE') {
      mostrarAviso(null);
    }
  }, [ubicacion, navegar, tipo]);

  return [tipo === 'POP' ? null : aviso, mostrarAviso] as const;
}
