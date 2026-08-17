/**
 * ============================================================
 *  THE BIB GOURMAND LIST — New York, 2025 selection
 * ============================================================
 *
 * A Bib Gourmand is the MICHELIN Guide's value award: good cooking at a
 * moderate price. In New York the Inspectors' own bar is two courses and a
 * drink or dessert for around $40 or less.
 *
 * HOW HONEST THIS FILE IS, EXACTLY
 *
 * The `name` and `new2025` fields come from reported coverage of the 2025
 * MICHELIN Guide New York selection. Michelin puts the NYC total at about 90
 * (about 102 across New York State, which also takes in Westchester, the
 * Hudson Valley and Long Island). This file has fewer than that — see
 * LISTED_TOTAL and CLAIMED_TOTAL below, which the page prints rather than
 * quietly implying it is complete.
 *
 * `cuisine` and `area` are annotations, not Michelin's own words, and a few
 * are surely off. That is why every card links out to a map search: the
 * authoritative answer to "where is it" is one click away and always current.
 *
 * New Jersey is not here because it does not exist to Michelin — the Guide
 * has no New Jersey selection at all, so the state has no Bib Gourmands.
 *
 * TO ADD OR CORRECT ONE:
 *   Add a row, keep the array roughly alphabetical, bump LISTED_TOTAL's
 *   source of truth (it counts the array, so it takes care of itself).
 */

export type Bib = {
  name: string;
  /** My annotation, not Michelin's classification. Omit rather than guess. */
  cuisine?: string;
  /** Neighborhood or town. Omit rather than guess — the map link covers it. */
  area?: string;
  /** Borough or county, used by the filter row. */
  region: Region;
  /** Reported as newly awarded in the 2025 selection. */
  new2025?: boolean;
};

export type Region = 'Manhattan' | 'Brooklyn' | 'Queens' | 'Staten Island' | 'Westchester' | 'Unconfirmed';

/** What Michelin says the NYC selection holds, for the honesty line. */
export const CLAIMED_TOTAL = 90;

export const BIBS: Bib[] = [
  { name: 'Bánh Anh Em', cuisine: 'Vietnamese', region: 'Unconfirmed', new2025: true },
  { name: 'Bayon', cuisine: 'Cambodian', region: 'Unconfirmed' },
  { name: 'Bohemian Spirit', cuisine: 'Czech', area: 'Astoria', region: 'Queens' },
  { name: "Bonnie's", cuisine: 'Cantonese-American', area: 'Williamsburg', region: 'Brooklyn' },
  { name: 'Boro6 Wine Bar', cuisine: 'Wine bar', area: 'Hastings-on-Hudson', region: 'Westchester' },
  { name: 'Bungalow', cuisine: 'Indian', area: 'East Village', region: 'Manhattan' },
  { name: 'Burrata', cuisine: 'Italian-American', region: 'Unconfirmed' },
  { name: 'C as in Charlie', region: 'Unconfirmed' },
  { name: 'Café Mars', cuisine: 'Italian', area: 'Gowanus', region: 'Brooklyn' },
  { name: 'Caleta 111 Cevicheria', cuisine: 'Peruvian', region: 'Unconfirmed' },
  { name: 'Cardamom', cuisine: 'Indian', region: 'Unconfirmed' },
  { name: "Cervo's", cuisine: 'Spanish seafood', area: 'Lower East Side', region: 'Manhattan', new2025: true },
  { name: 'Chalong', cuisine: 'Thai', region: 'Unconfirmed', new2025: true },
  { name: "Chavela's", cuisine: 'Mexican', area: 'Crown Heights', region: 'Brooklyn' },
  { name: 'CheLi', cuisine: 'Shanghainese', region: 'Unconfirmed' },
  { name: 'Cho Dang Gol', cuisine: 'Korean', area: 'Koreatown', region: 'Manhattan' },
  { name: 'Chuan Tian Xia', cuisine: 'Sichuan', region: 'Unconfirmed' },
  { name: 'Chutney Masala', cuisine: 'Indian', area: 'Irvington', region: 'Westchester' },
  { name: 'The Cookery', cuisine: 'Italian', area: 'Dobbs Ferry', region: 'Westchester' },
  { name: 'Coqodaq', cuisine: 'Korean fried chicken', area: 'Flatiron', region: 'Manhattan' },
  { name: 'Covacha', cuisine: 'Mexican', region: 'Unconfirmed' },
  { name: 'Dhamaka', cuisine: 'Indian', area: 'Essex Market', region: 'Manhattan' },
  { name: 'Dim Sum Go Go', cuisine: 'Chinese', area: 'Chinatown', region: 'Manhattan' },
  { name: 'Enoteca Maria', cuisine: 'Italian', area: 'St. George', region: 'Staten Island' },
  { name: 'Falansai', cuisine: 'Vietnamese', area: 'Bushwick', region: 'Brooklyn' },
  { name: "Gordo's Cantina", cuisine: 'Mexican', area: 'Astoria', region: 'Queens' },
  { name: 'Haenyeo', cuisine: 'Korean', area: 'Park Slope', region: 'Brooklyn' },
  { name: 'HanGawi', cuisine: 'Korean vegetarian', area: 'Koreatown', region: 'Manhattan' },
  { name: 'Hometown Bar-B-Que', cuisine: 'Barbecue', area: 'Red Hook', region: 'Brooklyn' },
  { name: 'Hupo', region: 'Unconfirmed' },
  { name: 'Ishq', cuisine: 'Indian', region: 'Unconfirmed' },
  { name: 'Jiang Nan', cuisine: 'Chinese', region: 'Unconfirmed' },
  { name: "Katz's Delicatessen", cuisine: 'Jewish deli', area: 'Lower East Side', region: 'Manhattan' },
  { name: 'Kung Fu Little Steamed Buns Ramen', cuisine: 'Chinese', area: 'Midtown West', region: 'Manhattan' },
  { name: 'Laliko', region: 'Unconfirmed', new2025: true },
  { name: 'Legend of Taste', cuisine: 'Chinese', region: 'Queens' },
  { name: 'Little Alley', cuisine: 'Shanghainese', region: 'Unconfirmed' },
  { name: 'Little Myanmar', cuisine: 'Burmese', area: 'Elmhurst', region: 'Queens' },
  { name: 'LORE', region: 'Unconfirmed' },
  { name: 'Lungi', cuisine: 'Indian', region: 'Unconfirmed' },
  { name: 'MáLà Project', cuisine: 'Sichuan dry pot', area: 'East Village', region: 'Manhattan' },
  { name: 'Miss Ada', cuisine: 'Israeli', area: 'Fort Greene', region: 'Brooklyn' },
  { name: 'Momofuku Noodle Bar', cuisine: 'Noodles', area: 'East Village', region: 'Manhattan' },
  { name: 'Nami Nori', cuisine: 'Hand rolls', area: 'West Village', region: 'Manhattan' },
  { name: 'Noreetuh', cuisine: 'Hawaiian', area: 'East Village', region: 'Manhattan', new2025: true },
  { name: 'Olmo', region: 'Unconfirmed', new2025: true },
  { name: 'Oso', cuisine: 'Mexican', region: 'Unconfirmed' },
  { name: 'Peppercorn Station', cuisine: 'Sichuan', region: 'Westchester' },
  { name: 'Phayul', cuisine: 'Tibetan', area: 'Jackson Heights', region: 'Queens' },
  { name: 'Pierozek', cuisine: 'Polish', area: 'Greenpoint', region: 'Brooklyn' },
  { name: 'Pinch Chinese', cuisine: 'Chinese', area: 'SoHo', region: 'Manhattan' },
  { name: 'Potluck Club', cuisine: 'Chinese-American', area: 'Chinatown', region: 'Manhattan' },
  { name: 'Pranakhon', cuisine: 'Thai', region: 'Unconfirmed' },
  { name: "Roberta's", cuisine: 'Pizza', area: 'Bushwick', region: 'Brooklyn' },
  { name: "Rolo's", cuisine: 'American', area: 'Ridgewood', region: 'Queens' },
  { name: 'Ruffian', cuisine: 'Wine bar', area: 'East Village', region: 'Manhattan' },
  { name: 'Runner Up', region: 'Unconfirmed' },
  { name: "Russ & Daughters Cafe", cuisine: 'Jewish appetizing', area: 'Lower East Side', region: 'Manhattan' },
  { name: 'Sagara', cuisine: 'Sri Lankan', region: 'Unconfirmed' },
  { name: "Sal Tang's", cuisine: 'Chinese-American', area: 'Carroll Gardens', region: 'Brooklyn', new2025: true },
  { name: 'Sobre Masa', cuisine: 'Mexican', area: 'Bushwick', region: 'Brooklyn' },
  { name: 'Soda Club', cuisine: 'Vegan', region: 'Unconfirmed' },
  { name: 'Speedy Romeo', cuisine: 'Pizza', area: 'Clinton Hill', region: 'Brooklyn' },
  { name: 'Superiority Burger', cuisine: 'Vegetarian', area: 'East Village', region: 'Manhattan' },
  { name: 'Tanoreen', cuisine: 'Palestinian', area: 'Bay Ridge', region: 'Brooklyn' },
  { name: 'Taqueria El Chato', cuisine: 'Mexican', region: 'Unconfirmed' },
  { name: 'Tha Phraya', cuisine: 'Thai', region: 'Unconfirmed' },
  { name: 'Thai Diner', cuisine: 'Thai', area: 'Nolita', region: 'Manhattan' },
  { name: 'Tolo', cuisine: 'Chinese', area: 'Lower East Side', region: 'Manhattan' },
  { name: 'Tonchin', cuisine: 'Ramen', area: 'Midtown', region: 'Manhattan' },
  { name: 'Tong Sam Gyup Goo Yi', cuisine: 'Korean barbecue', area: 'Koreatown', region: 'Manhattan' },
  { name: 'Una Pizza Napoletana', cuisine: 'Pizza', area: 'Lower East Side', region: 'Manhattan' },
  { name: 'Untable', cuisine: 'Thai', region: 'Unconfirmed' },
  { name: 'Win Son', cuisine: 'Taiwanese', area: 'East Williamsburg', region: 'Brooklyn', new2025: true },
  { name: 'Yellow Rose', cuisine: 'Tex-Mex', area: 'East Village', region: 'Manhattan' },
  { name: 'Yemenat', cuisine: 'Yemeni', area: 'Bay Ridge', region: 'Brooklyn', new2025: true },
  { name: 'Zaab Zaab', cuisine: 'Isaan Thai', area: 'Elmhurst', region: 'Queens', new2025: true },
];

export const LISTED_TOTAL = BIBS.length;

/** Filter row order. 'Unconfirmed' is last because it is an admission, not a place. */
export const REGIONS: Region[] = [
  'Manhattan',
  'Brooklyn',
  'Queens',
  'Staten Island',
  'Westchester',
  'Unconfirmed',
];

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
  const where = bib.area ?? (bib.region === 'Unconfirmed' ? 'New York' : bib.region);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${bib.name} ${where}`)}`;
}

/** Matches a search box query against everything worth typing. */
export function matches(bib: Bib, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  const haystack = [bib.name, bib.cuisine, bib.area, bib.region]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}
