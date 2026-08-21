/**
 * ============================================================
 *  THE BIB GOURMAND LIST — New York, Seoul and Busan
 * ============================================================
 *
 * A Bib Gourmand is the MICHELIN Guide's value award: good cooking at a
 * moderate price. The Inspectors' own bar is about $40 a head in New York and
 * 45,000 won in Korea.
 *
 * Three cities, because they are the three the Guide covers that I care about.
 * They come from two separate selections that are announced months apart, so
 * each city carries its own totals rather than one meaningless grand sum.
 *
 * HOW HONEST THIS FILE IS, EXACTLY
 *
 * `name` and `isNew` come from reported coverage of each selection. What
 * Michelin says each selection holds is in CLAIMED_TOTAL below; what this file
 * actually has is counted from the array. The page prints both, per city,
 * rather than quietly implying it is complete. New York is close. Seoul and
 * Busan are not — the Korean roster is barely reported outside the Guide's own
 * site, and inventing plausible-looking Korean restaurant names would be the
 * worst possible way to fill that gap.
 *
 * `cuisine` and `area` are annotations, not Michelin's own words, and a few
 * are surely off. That is why every card links out to a map search: the
 * authoritative answer to "where is it" is one click away and always current.
 *
 * `carried: true` means I could confirm it in the previous selection but not
 * the current one. It may since have dropped off.
 *
 * New Jersey is not here because it does not exist to Michelin — the Guide
 * has no New Jersey selection, so the state has no Bib Gourmands.
 */

export type City = 'New York' | 'Seoul' | 'Busan';

export type Bib = {
  /** Romanized or English name, as the Guide lists it. */
  name: string;
  /** The Korean name, where I have it. Shown next to the romanization. */
  hangul?: string;
  /** My annotation, not Michelin's classification. Omit rather than guess. */
  cuisine?: string;
  /** Neighborhood or town. Omit rather than guess — the map link covers it. */
  area?: string;
  city: City;
  /** Borough in New York, district in Korea. Drives the filter row. */
  region: string;
  /** Newly awarded in the selection this file tracks. */
  isNew?: boolean;
  /** Confirmed in the previous selection only — may have dropped off since. */
  carried?: boolean;
};

export const CITIES: City[] = ['New York', 'Seoul', 'Busan'];

/** Which selection each city's entries come from, and what Michelin says it holds. */
export const SELECTIONS: Record<City, { selection: string; claimed: number }> = {
  'New York': { selection: 'the 2025 MICHELIN Guide New York selection', claimed: 90 },
  Seoul: { selection: 'the MICHELIN Guide Seoul & Busan 2026 selection', claimed: 51 },
  Busan: { selection: 'the MICHELIN Guide Seoul & Busan 2026 selection', claimed: 20 },
};

/** Kept for the page copy — the region name that means "I could not place it". */
export const UNCONFIRMED = 'Unconfirmed';

export const BIBS: Bib[] = [
  // ---------- New York ----------
  { name: 'Bánh Anh Em', cuisine: 'Vietnamese', city: 'New York', region: 'Unconfirmed', isNew: true },
  { name: 'Bayon', cuisine: 'Cambodian', city: 'New York', region: 'Unconfirmed' },
  { name: 'Bohemian Spirit', cuisine: 'Czech', area: 'Astoria', city: 'New York', region: 'Queens' },
  { name: "Bonnie's", cuisine: 'Cantonese-American', area: 'Williamsburg', city: 'New York', region: 'Brooklyn' },
  { name: 'Boro6 Wine Bar', cuisine: 'Wine bar', area: 'Hastings-on-Hudson', city: 'New York', region: 'Westchester' },
  { name: 'Bungalow', cuisine: 'Indian', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Burrata', cuisine: 'Italian-American', city: 'New York', region: 'Unconfirmed' },
  { name: 'C as in Charlie', city: 'New York', region: 'Unconfirmed' },
  { name: 'Café Mars', cuisine: 'Italian', area: 'Gowanus', city: 'New York', region: 'Brooklyn' },
  { name: 'Caleta 111 Cevicheria', cuisine: 'Peruvian', city: 'New York', region: 'Unconfirmed' },
  { name: 'Cardamom', cuisine: 'Indian', city: 'New York', region: 'Unconfirmed' },
  { name: "Cervo's", cuisine: 'Spanish seafood', area: 'Lower East Side', city: 'New York', region: 'Manhattan', isNew: true },
  { name: 'Chalong', cuisine: 'Thai', city: 'New York', region: 'Unconfirmed', isNew: true },
  { name: "Chavela's", cuisine: 'Mexican', area: 'Crown Heights', city: 'New York', region: 'Brooklyn' },
  { name: 'CheLi', cuisine: 'Shanghainese', city: 'New York', region: 'Unconfirmed' },
  { name: 'Cho Dang Gol', cuisine: 'Korean', area: 'Koreatown', city: 'New York', region: 'Manhattan' },
  { name: 'Chuan Tian Xia', cuisine: 'Sichuan', city: 'New York', region: 'Unconfirmed' },
  { name: 'Chutney Masala', cuisine: 'Indian', area: 'Irvington', city: 'New York', region: 'Westchester' },
  { name: 'The Cookery', cuisine: 'Italian', area: 'Dobbs Ferry', city: 'New York', region: 'Westchester' },
  { name: 'Coqodaq', cuisine: 'Korean fried chicken', area: 'Flatiron', city: 'New York', region: 'Manhattan' },
  { name: 'Covacha', cuisine: 'Mexican', city: 'New York', region: 'Unconfirmed' },
  { name: 'Dhamaka', cuisine: 'Indian', area: 'Essex Market', city: 'New York', region: 'Manhattan' },
  { name: 'Dim Sum Go Go', cuisine: 'Chinese', area: 'Chinatown', city: 'New York', region: 'Manhattan' },
  { name: 'Enoteca Maria', cuisine: 'Italian', area: 'St. George', city: 'New York', region: 'Staten Island' },
  { name: 'Falansai', cuisine: 'Vietnamese', area: 'Bushwick', city: 'New York', region: 'Brooklyn' },
  { name: "Gordo's Cantina", cuisine: 'Mexican', area: 'Astoria', city: 'New York', region: 'Queens' },
  { name: 'Haenyeo', cuisine: 'Korean', area: 'Park Slope', city: 'New York', region: 'Brooklyn' },
  { name: 'HanGawi', cuisine: 'Korean vegetarian', area: 'Koreatown', city: 'New York', region: 'Manhattan' },
  { name: 'Hometown Bar-B-Que', cuisine: 'Barbecue', area: 'Red Hook', city: 'New York', region: 'Brooklyn' },
  { name: 'Hupo', city: 'New York', region: 'Unconfirmed' },
  { name: 'Ishq', cuisine: 'Indian', city: 'New York', region: 'Unconfirmed' },
  { name: 'Jiang Nan', cuisine: 'Chinese', city: 'New York', region: 'Unconfirmed' },
  { name: "Katz's Delicatessen", cuisine: 'Jewish deli', area: 'Lower East Side', city: 'New York', region: 'Manhattan' },
  { name: 'Kung Fu Little Steamed Buns Ramen', cuisine: 'Chinese', area: 'Midtown West', city: 'New York', region: 'Manhattan' },
  { name: 'Laliko', city: 'New York', region: 'Unconfirmed', isNew: true },
  { name: 'Legend of Taste', cuisine: 'Chinese', city: 'New York', region: 'Queens' },
  { name: 'Little Alley', cuisine: 'Shanghainese', city: 'New York', region: 'Unconfirmed' },
  { name: 'Little Myanmar', cuisine: 'Burmese', area: 'Elmhurst', city: 'New York', region: 'Queens' },
  { name: 'LORE', city: 'New York', region: 'Unconfirmed' },
  { name: 'Lungi', cuisine: 'Indian', city: 'New York', region: 'Unconfirmed' },
  { name: 'MáLà Project', cuisine: 'Sichuan dry pot', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Miss Ada', cuisine: 'Israeli', area: 'Fort Greene', city: 'New York', region: 'Brooklyn' },
  { name: 'Momofuku Noodle Bar', cuisine: 'Noodles', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Nami Nori', cuisine: 'Hand rolls', area: 'West Village', city: 'New York', region: 'Manhattan' },
  { name: 'Noreetuh', cuisine: 'Hawaiian', area: 'East Village', city: 'New York', region: 'Manhattan', isNew: true },
  { name: 'Olmo', city: 'New York', region: 'Unconfirmed', isNew: true },
  { name: 'Oso', cuisine: 'Mexican', city: 'New York', region: 'Unconfirmed' },
  { name: 'Peppercorn Station', cuisine: 'Sichuan', city: 'New York', region: 'Westchester' },
  { name: 'Phayul', cuisine: 'Tibetan', area: 'Jackson Heights', city: 'New York', region: 'Queens' },
  { name: 'Pierozek', cuisine: 'Polish', area: 'Greenpoint', city: 'New York', region: 'Brooklyn' },
  { name: 'Pinch Chinese', cuisine: 'Chinese', area: 'SoHo', city: 'New York', region: 'Manhattan' },
  { name: 'Potluck Club', cuisine: 'Chinese-American', area: 'Chinatown', city: 'New York', region: 'Manhattan' },
  { name: 'Pranakhon', cuisine: 'Thai', city: 'New York', region: 'Unconfirmed' },
  { name: "Roberta's", cuisine: 'Pizza', area: 'Bushwick', city: 'New York', region: 'Brooklyn' },
  { name: "Rolo's", cuisine: 'American', area: 'Ridgewood', city: 'New York', region: 'Queens' },
  { name: 'Ruffian', cuisine: 'Wine bar', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Runner Up', city: 'New York', region: 'Unconfirmed' },
  { name: "Russ & Daughters Cafe", cuisine: 'Jewish appetizing', area: 'Lower East Side', city: 'New York', region: 'Manhattan' },
  { name: 'Sagara', cuisine: 'Sri Lankan', city: 'New York', region: 'Unconfirmed' },
  { name: "Sal Tang's", cuisine: 'Chinese-American', area: 'Carroll Gardens', city: 'New York', region: 'Brooklyn', isNew: true },
  { name: 'Sobre Masa', cuisine: 'Mexican', area: 'Bushwick', city: 'New York', region: 'Brooklyn' },
  { name: 'Soda Club', cuisine: 'Vegan', city: 'New York', region: 'Unconfirmed' },
  { name: 'Speedy Romeo', cuisine: 'Pizza', area: 'Clinton Hill', city: 'New York', region: 'Brooklyn' },
  { name: 'Superiority Burger', cuisine: 'Vegetarian', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Tanoreen', cuisine: 'Palestinian', area: 'Bay Ridge', city: 'New York', region: 'Brooklyn' },
  { name: 'Taqueria El Chato', cuisine: 'Mexican', city: 'New York', region: 'Unconfirmed' },
  { name: 'Tha Phraya', cuisine: 'Thai', city: 'New York', region: 'Unconfirmed' },
  { name: 'Thai Diner', cuisine: 'Thai', area: 'Nolita', city: 'New York', region: 'Manhattan' },
  { name: 'Tolo', cuisine: 'Chinese', area: 'Lower East Side', city: 'New York', region: 'Manhattan' },
  { name: 'Tonchin', cuisine: 'Ramen', area: 'Midtown', city: 'New York', region: 'Manhattan' },
  { name: 'Tong Sam Gyup Goo Yi', cuisine: 'Korean barbecue', area: 'Koreatown', city: 'New York', region: 'Manhattan' },
  { name: 'Una Pizza Napoletana', cuisine: 'Pizza', area: 'Lower East Side', city: 'New York', region: 'Manhattan' },
  { name: 'Untable', cuisine: 'Thai', city: 'New York', region: 'Unconfirmed' },
  { name: 'Win Son', cuisine: 'Taiwanese', area: 'East Williamsburg', city: 'New York', region: 'Brooklyn', isNew: true },
  { name: 'Yellow Rose', cuisine: 'Tex-Mex', area: 'East Village', city: 'New York', region: 'Manhattan' },
  { name: 'Yemenat', cuisine: 'Yemeni', area: 'Bay Ridge', city: 'New York', region: 'Brooklyn', isNew: true },
  { name: 'Zaab Zaab', cuisine: 'Isaan Thai', area: 'Elmhurst', city: 'New York', region: 'Queens', isNew: true },

  // ---------- Seoul ----------
  // All five are the 2026 additions. The other 46 in the Seoul selection are
  // not here — see the note at the top of this file.
  { name: '3rd Generation Samgyetang', hangul: '3대 삼계장인', cuisine: 'Samgyetang', area: 'Seocho-gu', city: 'Seoul', region: 'Seocho-gu', isNew: true },
  { name: 'Andeok', hangul: '안덕', cuisine: 'Cold beef noodles, mandu-guk', area: 'Seochon', city: 'Seoul', region: 'Jongno-gu', isNew: true },
  { name: 'Gosari Express', hangul: '고사리 익스프레스', cuisine: 'Vegan noodles', area: 'Sindang', city: 'Seoul', region: 'Jung-gu', isNew: true },
  { name: 'Oilje', hangul: '오일제', cuisine: 'Perilla miyeokguk', area: 'Yongsan-gu', city: 'Seoul', region: 'Yongsan-gu', isNew: true },
  { name: 'Sobakiri Suzu', hangul: '소바키리 스즈', cuisine: 'Soba', area: 'Jung-gu', city: 'Seoul', region: 'Jung-gu', isNew: true },

  // ---------- Busan ----------
  { name: '100.1.Pyeongnaeng', cuisine: 'Pyongyang naengmyeon', city: 'Busan', region: 'Unconfirmed', carried: true },
  { name: 'Bibijae', hangul: '비비재', cuisine: 'Bibimbap', city: 'Busan', region: 'Unconfirmed' },
  { name: 'Hanwolgwan', cuisine: 'Gomtang', city: 'Busan', region: 'Unconfirmed', carried: true },
  { name: 'Hapcheon Gukbapjip', hangul: '합천국밥집', cuisine: 'Dwaeji gukbap', city: 'Busan', region: 'Unconfirmed' },
  { name: 'Jeongjitgan', cuisine: 'Dwaeji gukbap', city: 'Busan', region: 'Unconfirmed', carried: true },
  { name: 'Moemiljip', hangul: '뫼밀집', cuisine: 'Buckwheat noodles', city: 'Busan', region: 'Unconfirmed', isNew: true },
  { name: 'Pyongyangjip', hangul: '평양집', cuisine: 'Pyongyang mandu, nokdujeon', city: 'Busan', region: 'Unconfirmed', isNew: true },
  { name: 'Shunsai Kubo', hangul: '슌사이쿠보', cuisine: 'Japanese', city: 'Busan', region: 'Unconfirmed' },
  { name: 'Songheonjip', hangul: '송헌집', cuisine: 'Tteokgalbi', city: 'Busan', region: 'Unconfirmed', isNew: true },
];

/** How many this file actually lists in a city. */
export function listedIn(city: City): number {
  return BIBS.filter((b) => b.city === city).length;
}

/** The regions present in a city, most-populated first, with Unconfirmed last. */
export function regionsIn(city: City): string[] {
  const counts = new Map<string, number>();
  for (const bib of BIBS) {
    if (bib.city !== city) continue;
    counts.set(bib.region, (counts.get(bib.region) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => {
      if (a[0] === UNCONFIRMED) return 1;
      if (b[0] === UNCONFIRMED) return -1;
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    })
    .map(([region]) => region);
}

/**
 * Sorts the way a list of names should sort: ignoring a leading "The", and
 * ignoring accents so MáLà lands under M rather than after Z.
 */
export function sortKey(name: string): string {
  return name
    .replace(/^the\s+/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase();
}

/** Where to look it up. Maps resolves the real address, which this file does not hold. */
export function mapUrl(bib: Bib): string {
  const where = bib.area ?? (bib.region === UNCONFIRMED ? bib.city : `${bib.region} ${bib.city}`);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${bib.hangul ?? bib.name} ${where}`,
  )}`;
}

/**
 * Folds text for searching: accents dropped so "mala" finds MáLà.
 *
 * Both sides have to go through this. NFD decomposes Hangul syllables into
 * jamo as well as splitting accents off Latin letters, so normalising only the
 * haystack meant a typed 안덕 could never match the stored 안덕.
 */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase();
}

/** Matches a search box query against everything worth typing. */
export function matches(bib: Bib, query: string): boolean {
  const q = fold(query.trim());
  if (q === '') return true;
  const haystack = fold(
    [bib.name, bib.hangul, bib.cuisine, bib.area, bib.region, bib.city].filter(Boolean).join(' '),
  );
  return q.split(/\s+/).every((word) => haystack.includes(word));
}
