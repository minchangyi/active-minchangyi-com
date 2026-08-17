import Link from 'next/link';
import { SITE } from '@/lib/site';
import { SyncBadge } from './SyncBadge';

export function Nav() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-page items-center justify-between px-5 py-4">
        <Link href="/" className="font-semibold tracking-tight">
          {SITE.domain}
        </Link>
        <nav className="flex items-center gap-5 text-sm text-muted">
          <Link href="/" className="hover:text-ink">
            Tools
          </Link>
          <Link href="/about/" className="hover:text-ink">
            About
          </Link>
          <SyncBadge />
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto max-w-page px-5 py-8 text-sm text-muted">
        <p>Everything here runs in your browser.</p>
        <p className="mt-1">
          © {new Date().getFullYear()} {SITE.name}
        </p>
      </div>
    </footer>
  );
}
