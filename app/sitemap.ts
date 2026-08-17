import type { MetadataRoute } from 'next';
import { PUBLIC_TOOLS, toolHref } from '@/lib/tools';
import { SITE } from '@/lib/site';

// Generated from the registry. Tools marked `private` are left out on purpose.
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE.url}/`, priority: 1 },
    { url: `${SITE.url}/about/`, priority: 0.3 },
    ...PUBLIC_TOOLS.map((tool) => ({
      url: `${SITE.url}${toolHref(tool)}`,
      priority: 0.8,
    })),
  ];
}
