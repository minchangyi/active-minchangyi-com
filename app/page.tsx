import { ToolGrid } from '@/components/ToolGrid';
import { TOOLS } from '@/lib/tools';
import { SITE } from '@/lib/site';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-page px-5 py-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {SITE.tagline}
      </h1>
      <p className="mt-3 max-w-xl text-muted">
        No sign-up, no uploads, no tracking. Open a tool and it just works.
      </p>

      <div className="mt-10">
        <ToolGrid tools={TOOLS} />
      </div>
    </main>
  );
}
