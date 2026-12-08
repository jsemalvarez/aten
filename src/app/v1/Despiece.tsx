'use client';

import { useEffect } from 'react';

// Arranca el barco 3D (barco.js) sobre el marcado de la página y lo desarma al salir.
// No dibuja nada propio: usa el canvas, el svg y las láminas que ya están en page.tsx.
export default function Despiece() {
  useEffect(() => {
    let vivo = true;
    let desarmar: (() => void) | undefined;
    import('./barco.js').then((m) => {
      if (vivo) desarmar = m.iniciar();
    });
    return () => {
      vivo = false;
      desarmar?.();
    };
  }, []);
  return null;
}
