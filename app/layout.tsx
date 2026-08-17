import type { Metadata } from 'next';
import './globals.css';
import { Nav, Footer } from '@/components/Nav';
import { SyncProvider } from '@/lib/sync';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s — ${SITE.domain}`,
  },
  description: SITE.description,
  openGraph: {
    type: 'website',
    siteName: SITE.domain,
    url: SITE.url,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <SyncProvider>
          <Nav />
          <div className="flex-1">{children}</div>
          <Footer />
        </SyncProvider>
      </body>
    </html>
  );
}
