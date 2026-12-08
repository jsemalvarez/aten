import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ATEN · Asistente Técnico Naval',
  description: 'El legajo técnico de cada barco, a bordo y en tierra. Tecvol · Ingeniería electromecánica.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
