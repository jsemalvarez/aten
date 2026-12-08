'use client';

import { useEffect, useRef, useState } from 'react';

// Logo de Tecvol desde su sitio. Si no carga, queda el nombre en texto.
export default function Logo() {
  const img = useRef<HTMLImageElement>(null);
  const [falla, setFalla] = useState(false);

  // Si la imagen falló antes de que React tomara la página, onError ya no llega: se revisa al montar
  useEffect(() => {
    const i = img.current;
    if (i && i.complete && i.naturalWidth === 0) setFalla(true);
  }, []);

  if (falla) {
    return <span className="logo-text">TEC<b>VOL</b></span>;
  }
  return (
    <img
      ref={img}
      src="https://tecvol.com.ar/images/logo-tecvol.png"
      alt="Tecvol · Ingeniería electromecánica"
      onError={() => setFalla(true)}
    />
  );
}
