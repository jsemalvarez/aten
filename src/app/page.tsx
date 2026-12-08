import { redirect } from 'next/navigation';

// Mientras no exista la aplicación, la raíz lleva a la versión de la landing que se está mostrando.
// Al sumar una versión nueva (/v2, /v3…) se cambia acá.
export default function Inicio() {
  redirect('/v1');
}
