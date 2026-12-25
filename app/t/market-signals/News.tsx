'use client';

import { useNews } from './data';
import { day } from './format';
import { Card } from './ui';

/** A few market-wide headlines, chosen once a day. */
export function NewsCard({ generated }: { generated: string }) {
  const news = useNews(generated);
  if (!news?.items.length) return null;
  return (
    <Card title="News" aside={`Chosen ${day(news.day)}`} className="lg:col-span-2">
      <ul className="lg:grid lg:grid-cols-2 lg:gap-x-8">
        {news.items.filter((n) => n.link.startsWith('https://')).map((n) => (
          <li key={n.link} className="border-t border-line first:border-0 lg:[&:nth-child(2)]:border-0">
            <a href={n.link} target="_blank" rel="noopener noreferrer" className="group block py-3">
              <span className="block text-xs text-muted">{n.theme}</span>
              <span className="mt-0.5 block font-medium leading-snug underline-offset-4 group-hover:underline">{n.title}</span>
              <span className="mt-1 block text-xs text-muted">{n.source}, {new Date(n.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Picked automatically once a day. The calls don&rsquo;t use the news. Some articles need a subscription.</p>
    </Card>
  );
}
