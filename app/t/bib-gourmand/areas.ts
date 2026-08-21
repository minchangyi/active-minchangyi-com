/**
 * ==========================================================
 *  WHERE THE NEIGHBORHOODS ARE — coordinates for the map
 * ==========================================================
 *
 * This file deliberately holds neighborhoods, not restaurants.
 *
 * bibs.ts has no street addresses in it — I could not verify them — so pinning
 * each restaurant at its own door would be inventing precision that isn't
 * there. Instead the map puts one pin on each neighborhood and the pin says
 * which Bib Gourmands are in it. That is exactly as accurate as the data
 * underneath, and it answers the question a map is actually for: where are
 * these clustered, and which one is near me.
 *
 * Seoul is here at district level for the same reason. Busan has no entries with
 * a confirmed district yet, so nothing from Busan pins — the map says so.
 *
 * These centroids are hand-entered and good to a few blocks. Anything without
 * a confirmed neighborhood gets no pin at all, and the map reports how many it
 * left off rather than quietly dropping them.
 *
 * TO ADD ONE: right-click the middle of the neighborhood in Google Maps — the
 * first line of the menu is the lat/lng.
 */

export type AreaPoint = { lat: number; lng: number };

export const AREA_POINTS: Record<string, AreaPoint> = {
  // ---------- Manhattan ----------
  'Chinatown': { lat: 40.7158, lng: -73.9970 },
  'East Village': { lat: 40.7265, lng: -73.9815 },
  'Essex Market': { lat: 40.7188, lng: -73.9877 },
  'Flatiron': { lat: 40.7401, lng: -73.9903 },
  'Koreatown': { lat: 40.7476, lng: -73.9866 },
  'Lower East Side': { lat: 40.7180, lng: -73.9880 },
  'Midtown': { lat: 40.7549, lng: -73.9840 },
  'Midtown West': { lat: 40.7600, lng: -73.9900 },
  'Nolita': { lat: 40.7226, lng: -73.9954 },
  'SoHo': { lat: 40.7233, lng: -74.0030 },
  'West Village': { lat: 40.7358, lng: -74.0036 },

  // ---------- Brooklyn ----------
  'Bay Ridge': { lat: 40.6260, lng: -74.0300 },
  'Bushwick': { lat: 40.6944, lng: -73.9213 },
  'Carroll Gardens': { lat: 40.6795, lng: -73.9990 },
  'Clinton Hill': { lat: 40.6896, lng: -73.9650 },
  'Crown Heights': { lat: 40.6694, lng: -73.9440 },
  'East Williamsburg': { lat: 40.7120, lng: -73.9330 },
  'Fort Greene': { lat: 40.6900, lng: -73.9740 },
  'Gowanus': { lat: 40.6740, lng: -73.9890 },
  'Greenpoint': { lat: 40.7304, lng: -73.9540 },
  'Park Slope': { lat: 40.6710, lng: -73.9814 },
  'Red Hook': { lat: 40.6768, lng: -74.0100 },
  'Williamsburg': { lat: 40.7143, lng: -73.9570 },

  // ---------- Queens ----------
  'Astoria': { lat: 40.7644, lng: -73.9235 },
  'Elmhurst': { lat: 40.7370, lng: -73.8800 },
  'Jackson Heights': { lat: 40.7557, lng: -73.8830 },
  'Ridgewood': { lat: 40.7000, lng: -73.9060 },

  // ---------- Staten Island ----------
  'St. George': { lat: 40.6437, lng: -74.0757 },

  // ---------- Seoul ----------
  'Jung-gu': { lat: 37.5636, lng: 126.9976 },
  'Jongno-gu': { lat: 37.5735, lng: 126.9790 },
  'Seochon': { lat: 37.5790, lng: 126.9700 },
  'Seocho-gu': { lat: 37.4837, lng: 127.0324 },
  'Sindang': { lat: 37.5657, lng: 127.0175 },
  'Yongsan-gu': { lat: 37.5326, lng: 126.9905 },

  // ---------- Westchester ----------
  'Dobbs Ferry': { lat: 41.0140, lng: -73.8720 },
  'Hastings-on-Hudson': { lat: 40.9940, lng: -73.8790 },
  'Irvington': { lat: 41.0390, lng: -73.8680 },
};

export function pointFor(area: string | undefined): AreaPoint | undefined {
  return area ? AREA_POINTS[area] : undefined;
}
