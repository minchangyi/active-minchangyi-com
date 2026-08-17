import Link from 'next/link';
import { SITE } from '@/lib/site';
import { SyncBadge } from './SyncBadge';

export function Nav() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-page items-center justify-between gap-3 px-5 py-4">
        <Link href="/" className="min-w-0 truncate font-semibold tracking-tight">
          {SITE.domain}
        </Link>
        {/* shrink-0 so the links are never crushed into the domain on a phone */}
        <nav className="flex shrink-0 items-center gap-3 text-sm text-muted sm:gap-5">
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
