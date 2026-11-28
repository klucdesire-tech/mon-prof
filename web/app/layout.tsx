import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'MON PROF — Ton professeur particulier intelligent',
  description: 'Apprends à ton rythme avec ton professeur particulier intelligent.',
  applicationName: 'MON PROF',
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { themeColor: '#132b52', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}
