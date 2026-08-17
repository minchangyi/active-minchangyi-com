import type { Metadata } from 'next';
import { SITE } from '@/lib/site';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-page px-5 py-14">
      <h1 className="text-2xl font-semibold tracking-tight">About</h1>
      <div className="mt-4 max-w-2xl space-y-4 text-muted">
        <p>
          {SITE.domain} is where I keep the small tools I built for myself. Each one
          started as something I needed once and got tired of re-doing by hand.
        </p>
        <p>
          Every tool runs entirely in your browser. Nothing you type or drop in is
          sent to a server, because there is no server — the whole site is a folder
          of static files. Anything a tool remembers is saved on your own machine
          and disappears when you clear your browser data.
        </p>
        <p>
          Free to use, no account required.
        </p>
      </div>
    </main>
  );
}
