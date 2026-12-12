import { useEffect } from 'react';

const nombreSitio = 'Michi Hogar Ibagué';

export function TituloPagina({ children, testId, sinNombreSitio = false }: {
  children: string;
  testId?: string;
  sinNombreSitio?: boolean;
}) {
  useEffect(() => {
    document.title = sinNombreSitio || children === nombreSitio ? children : `${children} | ${nombreSitio}`;
  }, [children, sinNombreSitio]);

  return <h1 id="titulo-pagina" data-testid={testId}>{children}</h1>;
}
