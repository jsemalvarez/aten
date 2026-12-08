# ATEN · Asistente Técnico Naval

El legajo técnico de cada barco: estructura, sistemas y componentes, con sus planos y su historial de fallas. Proyecto de Tecvol · Ingeniería electromecánica (Mar del Plata).

Hoy el repo tiene la landing. La aplicación se suma en este mismo proyecto.

## Uso

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build de producción
npm start       # sirve el build
```

## Estructura

```
src/app/
  layout.tsx      raíz: <html lang="es">
  page.tsx        "/" lleva a la versión de la landing que se está mostrando
  v1/             landing v1: el barco en despiece
    page.tsx      marcado de las cinco láminas y el pie
    despiece.css  estilos de la v1
    Despiece.tsx  arranca el barco 3D al montar y lo desarma al salir
    barco.js      el barco 3D (three.js) y lo que se dibuja con el scroll
    Logo.tsx      logo de Tecvol, con el nombre en texto si no carga
```

## Versiones de la landing

Cada versión es una ruta: `/v1`, `/v2`… Para una versión nueva se copia la carpeta `src/app/v1` a `src/app/v2`, se trabaja ahí y, cuando se quiere mostrar, se cambia el destino en `src/app/page.tsx`. Las versiones anteriores siguen en línea para comparar.

## Deploy

Vercel, con la configuración por defecto: importar el repo, sin Root Directory, sin `vercel.json` ni comandos propios. Vercel detecta Next.js solo.
