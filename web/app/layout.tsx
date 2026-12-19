import type { Metadata, Viewport } from 'next';
import { DM_Sans, Manrope } from 'next/font/google';
import 'katex/dist/katex.min.css';
import './globals.css';

// Polices servies par l'appli elle-même (pas d'appel à Google au chargement de la page).
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-dm', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: 'MON PROF — Ton professeur particulier intelligent',
  description: 'Apprends à ton rythme avec ton professeur particulier intelligent.',
  applicationName: 'MON PROF',
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { themeColor: '#132b52', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr" className={`${dmSans.variable} ${manrope.variable}`}><body>{children}</body></html>;
}
