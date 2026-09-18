import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'Soulink · Cada forma de aprender cuenta',description:'Actividades educativas que se adaptan a cada niño. Demo de Soulink Adapt y Soulink Cards.',manifest:'/manifest.json'};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="es"><body>{children}</body></html>}