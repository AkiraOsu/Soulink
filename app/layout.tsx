import type { Metadata, Viewport } from 'next';
import './globals.css';
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f5f8fc',
};
export const metadata: Metadata = {
  title: 'Soulink · Cada forma de aprender cuenta',
  description:
    'Actividades educativas que se adaptan a cada niño. Ideas sencillas para aprender juntos.',
  manifest: '/manifest.json',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
