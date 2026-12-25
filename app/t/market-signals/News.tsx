'use client';

import { useBrief } from './data';
import { day } from './format';
import { Card } from './ui';

const KEEP_DAYS = 4; // after that it's no longer news

/** The day's market news in a few sentences, written by Claude each morning. */
export function NewsCard({ generated }: { generated: string }) {
  const brief = useBrief(generated);
  if (!brief?.points?.length || Date.parse(generated) - Date.parse(brief.day) > (KEEP_DAYS + 1) * 864e5) return null;
  return (
    <Card title="News" aside={`Written ${day(brief.day)}`} className="lg:col-span-2">
      <p className="max-w-prose font-medium leading-snug">{brief.lead}</p>
      <dl className="mt-4 text-sm lg:grid lg:grid-cols-2 lg:gap-x-8">
        {brief.points.map((x) => (
          <div key={x.theme} className="border-t border-line py-3">
            <dt className="font-medium">{x.theme}</dt>
            <dd className="mt-0.5 text-muted">{x.text}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line pt-3 text-xs text-muted">
        Written by Claude once a day from reports by {brief.sources.join(', ')}. It can get things wrong. The calls don&rsquo;t use the news.
      </p>
    </Card>
  );
}
