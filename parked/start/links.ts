/**
 * ==========================================================
 *  YOUR LINKS — edit this list, that's the whole settings UI
 * ==========================================================
 *
 * Deliberately a file and not an "add link" screen. You're the only person
 * who uses this, so editing a list takes ten seconds and saves building a
 * form you'd use twice a year.
 *
 * `keys` is what you type to jump there. Keep them short — two letters is
 * ideal, since the point is to reach anything without using the mouse.
 */

export type LinkGroup = {
  name: string;
  links: { label: string; url: string; keys?: string }[];
};

export const LINK_GROUPS: LinkGroup[] = [
  {
    name: 'Apps',
    links: [
      { label: 'App Store Connect', url: 'https://appstoreconnect.apple.com', keys: 'asc' },
      { label: 'Apple Developer', url: 'https://developer.apple.com/account', keys: 'dev' },
      { label: 'App Analytics', url: 'https://appstoreconnect.apple.com/analytics', keys: 'an' },
    ],
  },
  {
    name: 'Sites',
    links: [
      { label: 'Firebase Console', url: 'https://console.firebase.google.com', keys: 'fb' },
      { label: 'Search Console', url: 'https://search.google.com/search-console', keys: 'sc' },
      { label: 'AdSense', url: 'https://www.google.com/adsense', keys: 'ad' },
      { label: 'Analytics', url: 'https://analytics.google.com', keys: 'ga' },
      { label: 'SEZU', url: 'https://sezu.us', keys: 'se' },
    ],
  },
  {
    name: 'Social',
    links: [
      { label: 'Instagram', url: 'https://instagram.com', keys: 'ig' },
      { label: 'Threads', url: 'https://threads.net', keys: 'th' },
    ],
  },
  {
    name: 'Mine',
    links: [
      { label: 'What\'s On (NYC)', url: '/nyc/', keys: 'ny' },
      { label: 'Prompt Library', url: '/t/prompts/', keys: 'pl' },
      { label: 'Decision Log', url: '/t/decisions/', keys: 'dl' },
      { label: 'Unit Scratchpad', url: '/t/unit-scratchpad/', keys: 'un' },
    ],
  },
];

export const ALL_LINKS = LINK_GROUPS.flatMap((g) =>
  g.links.map((l) => ({ ...l, group: g.name }))
);
