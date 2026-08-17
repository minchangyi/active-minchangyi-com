import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-page px-5 py-24 text-center">
      <h1 className="text-2xl font-semibold">That page does not exist</h1>
      <p className="mt-2 text-muted">It may have been renamed or never built.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Back to the tools
      </Link>
    </main>
  );
}
