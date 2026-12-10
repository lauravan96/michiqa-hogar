import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';

function Inicio() {
  return (
    <main>
      <h1>Michi Hogar Ibagué</h1>
      <p>Ruta educativa gratuita para quienes quieren adoptar un gato en Ibagué.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Inicio />} />
    </Routes>
  </BrowserRouter>,
);
