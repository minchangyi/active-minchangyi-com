/**
 * ==========================================================
 *  WHERE THINGS ARE — coordinates for the map view
 * ==========================================================
 *
 * The map needs a latitude and longitude for each event. Rather than adding
 * two fields to all 183 entries in events.ts (and keeping them correct every
 * time the list is refreshed), this file matches an event's `where` text
 * against a table of known places.
 *
 * That means events.ts never has to change, and the weekly refresh can't break
 * the map — an event whose venue isn't in this table simply doesn't get a pin,
 * and the map says how many it skipped.
 *
 * TO ADD A PLACE:
 *   Add a row below. `match` is a list of lowercase words that must ALL appear
 *   in the event's `where` text. Put more specific rows ABOVE more general ones
 *   — the first match wins.
 *
 * HOW TO GET COORDINATES:
 *   Right-click the spot in Google Maps → the first line of the menu is the
 *   lat/lng. Click it to copy.
 *
 * ACCURACY, HONESTLY:
 *   These are hand-entered and good to roughly a block — enough to see which
 *   neighborhood something is in and how far it is from you. They are NOT
 *   survey-grade, and a few street-fair entries are pinned to the middle of a
 *   long stretch of avenue. Don't navigate by them; use the venue's own link.
 */

export type Place = {
  /** All of these words must appear in the event's `where` text, lowercased. */
  match: string[];
  /** Shown on the pin's popup. */
  label: string;
  lat: number;
  lng: number;
};

export const PLACES: Place[] = [
  // ---------- Arenas, stadiums, ballparks ----------
  { match: ['madison square garden'], label: 'Madison Square Garden', lat: 40.7505, lng: -73.9934 },
  { match: ['radio city'], label: 'Radio City Music Hall', lat: 40.7600, lng: -73.9799 },
  { match: ['barclays'], label: 'Barclays Center', lat: 40.6826, lng: -73.9754 },
  { match: ['yankee stadium'], label: 'Yankee Stadium', lat: 40.8296, lng: -73.9262 },
  { match: ['citi field'], label: 'Citi Field', lat: 40.7571, lng: -73.8458 },
  { match: ['billie jean king'], label: 'Billie Jean King Tennis Center', lat: 40.7500, lng: -73.8450 },
  { match: ['forest hills stadium'], label: 'Forest Hills Stadium', lat: 40.7185, lng: -73.8430 },
  { match: ['metlife'], label: 'MetLife Stadium', lat: 40.8135, lng: -74.0745 },
  { match: ['prudential center'], label: 'Prudential Center', lat: 40.7336, lng: -74.1710 },
  { match: ['sports illustrated stadium'], label: 'Sports Illustrated Stadium', lat: 40.7369, lng: -74.1503 },
  { match: ['ubs arena'], label: 'UBS Arena', lat: 40.7100, lng: -73.7230 },
  { match: ['belmont park'], label: 'Belmont Park', lat: 40.7145, lng: -73.7245 },

  // ---------- Museums and galleries ----------
  { match: ['moma ps1'], label: 'MoMA PS1', lat: 40.7455, lng: -73.9470 },
  { match: ['moma'], label: 'MoMA', lat: 40.7614, lng: -73.9776 },
  { match: ['the met', 'upper east'], label: 'The Met', lat: 40.7794, lng: -73.9632 },
  { match: ['whitney'], label: 'Whitney Museum', lat: 40.7396, lng: -74.0089 },
  { match: ['guggenheim'], label: 'Guggenheim', lat: 40.7830, lng: -73.9590 },
  { match: ['brooklyn museum'], label: 'Brooklyn Museum', lat: 40.6712, lng: -73.9636 },
  { match: ['frick'], label: 'The Frick Collection', lat: 40.7712, lng: -73.9673 },
  { match: ['morgan library'], label: 'Morgan Library', lat: 40.7492, lng: -73.9815 },
  { match: ['jewish museum'], label: 'Jewish Museum', lat: 40.7857, lng: -73.9573 },
  { match: ['new museum'], label: 'New Museum', lat: 40.7223, lng: -73.9926 },
  { match: ['cooper hewitt'], label: 'Cooper Hewitt', lat: 40.7845, lng: -73.9580 },
  { match: ['icp'], label: 'ICP', lat: 40.7185, lng: -73.9885 },
  { match: ['moving image'], label: 'Museum of the Moving Image', lat: 40.7565, lng: -73.9243 },
  { match: ['new york historical'], label: 'New York Historical', lat: 40.7793, lng: -73.9740 },
  { match: ['studio museum'], label: 'Studio Museum in Harlem', lat: 40.8085, lng: -73.9470 },
  { match: ['el museo'], label: 'El Museo del Barrio', lat: 40.7925, lng: -73.9515 },
  { match: ['museum of the city'], label: 'Museum of the City of New York', lat: 40.7920, lng: -73.9520 },
  { match: ['newark museum'], label: 'Newark Museum of Art', lat: 40.7460, lng: -74.1720 },
  { match: ['transit museum'], label: 'Transit Museum Gallery, Grand Central', lat: 40.7527, lng: -73.9772 },
  { match: ['intrepid'], label: 'Intrepid Museum, Pier 86', lat: 40.7645, lng: -74.0000 },
  { match: ['botanical garden'], label: 'New York Botanical Garden', lat: 40.8620, lng: -73.8800 },
  { match: ['haupt conservatory'], label: 'NYBG Haupt Conservatory', lat: 40.8615, lng: -73.8790 },

  // ---------- Concert halls, theaters, clubs ----------
  { match: ['carnegie hall'], label: 'Carnegie Hall', lat: 40.7651, lng: -73.9799 },
  { match: ['geffen hall'], label: 'David Geffen Hall', lat: 40.7726, lng: -73.9835 },
  { match: ['metropolitan opera'], label: 'Metropolitan Opera House', lat: 40.7725, lng: -73.9845 },
  { match: ['koch theater'], label: 'Koch Theater', lat: 40.7715, lng: -73.9840 },
  { match: ['newhouse'], label: 'Mitzi Newhouse, Lincoln Center', lat: 40.7730, lng: -73.9840 },
  { match: ['film at lincoln center'], label: 'Film at Lincoln Center', lat: 40.7735, lng: -73.9840 },
  { match: ['city center'], label: 'New York City Center', lat: 40.7644, lng: -73.9800 },
  { match: ['bam'], label: 'BAM, Fort Greene', lat: 40.6862, lng: -73.9776 },
  { match: ["st. ann's"], label: "St. Ann's Warehouse, DUMBO", lat: 40.7030, lng: -73.9930 },
  { match: ['kings theatre'], label: 'Kings Theatre, Flatbush', lat: 40.6510, lng: -73.9578 },
  { match: ['brooklyn paramount'], label: 'Brooklyn Paramount', lat: 40.6910, lng: -73.9860 },
  { match: ['music hall of williamsburg'], label: 'Music Hall of Williamsburg', lat: 40.7180, lng: -73.9620 },
  { match: ['brooklyn steel'], label: 'Brooklyn Steel', lat: 40.7185, lng: -73.9330 },
  { match: ['terminal 5'], label: 'Terminal 5', lat: 40.7690, lng: -73.9945 },
  { match: ['knockdown'], label: 'Knockdown Center, Maspeth', lat: 40.7130, lng: -73.9210 },
  { match: ['k bridge'], label: 'Under the K Bridge Park, Greenpoint', lat: 40.7290, lng: -73.9440 },
  { match: ['white eagle hall'], label: 'White Eagle Hall, Jersey City', lat: 40.7200, lng: -74.0450 },
  { match: ['njpac'], label: 'NJPAC, Newark', lat: 40.7395, lng: -74.1710 },
  { match: ['village vanguard'], label: 'Village Vanguard', lat: 40.7360, lng: -74.0015 },
  { match: ['blue note'], label: 'Blue Note', lat: 40.7300, lng: -74.0010 },
  { match: ['comedy cellar'], label: 'Comedy Cellar', lat: 40.7300, lng: -74.0002 },
  { match: ['film forum'], label: 'Film Forum', lat: 40.7280, lng: -74.0040 },
  { match: ['ifc center'], label: 'IFC Center', lat: 40.7310, lng: -74.0010 },
  { match: ['pier 17'], label: 'The Rooftop at Pier 17', lat: 40.7060, lng: -74.0010 },
  { match: ['delacorte'], label: 'Delacorte Theater, Central Park', lat: 40.7800, lng: -73.9690 },
  { match: ['winter garden'], label: 'Winter Garden Theatre', lat: 40.7595, lng: -73.9845 },
  { match: ['hirschfeld'], label: 'Hirschfeld Theatre', lat: 40.7595, lng: -73.9880 },
  { match: ['biergarten'], label: 'Hoboken Biergarten', lat: 40.7420, lng: -74.0300 },
  { match: ['902 brewing'], label: '902 Brewing, Jersey City', lat: 40.7050, lng: -74.0730 },

  // ---------- Parks and open spaces ----------
  { match: ['summerstage'], label: 'SummerStage, Central Park', lat: 40.7710, lng: -73.9720 },
  { match: ['rumsey'], label: 'Rumsey Playfield, Central Park', lat: 40.7710, lng: -73.9720 },
  { match: ['great lawn'], label: 'Great Lawn, Central Park', lat: 40.7810, lng: -73.9660 },
  { match: ['freedman'], label: 'Doris C. Freedman Plaza', lat: 40.7645, lng: -73.9730 },
  { match: ['marcus garvey'], label: 'Marcus Garvey Park', lat: 40.8045, lng: -73.9440 },
  { match: ['tompkins'], label: 'Tompkins Square Park', lat: 40.7265, lng: -73.9815 },
  { match: ['bryant park'], label: 'Bryant Park', lat: 40.7536, lng: -73.9832 },
  { match: ['union square'], label: 'Union Square', lat: 40.7359, lng: -73.9911 },
  { match: ['green-wood'], label: 'Green-Wood Cemetery', lat: 40.6520, lng: -73.9940 },
  { match: ['governors island'], label: 'Governors Island', lat: 40.6890, lng: -74.0170 },
  { match: ['liberty state park'], label: 'Liberty State Park', lat: 40.7050, lng: -74.0550 },
  { match: ['hamilton park'], label: 'Hamilton Park, Jersey City', lat: 40.7270, lng: -74.0470 },
  { match: ['brooklyn bridge park'], label: 'Brooklyn Bridge Park', lat: 40.7000, lng: -73.9960 },
  { match: ['flushing meadows'], label: 'Flushing Meadows Corona Park', lat: 40.7460, lng: -73.8460 },
  { match: ['sara d. roosevelt'], label: 'Sara D. Roosevelt Park, Chinatown', lat: 40.7195, lng: -73.9930 },
  { match: ['grand army plaza', 'brooklyn'], label: 'Grand Army Plaza, Brooklyn', lat: 40.6740, lng: -73.9700 },
  { match: ['grand army plaza'], label: 'Grand Army Plaza, Fifth Ave', lat: 40.7645, lng: -73.9740 },
  { match: ['prospect park'], label: 'Prospect Park', lat: 40.6600, lng: -73.9690 },
  { match: ['coney island'], label: 'Coney Island', lat: 40.5720, lng: -73.9790 },
  { match: ['van cortlandt manor'], label: 'Van Cortlandt Manor, Croton-on-Hudson', lat: 41.1930, lng: -73.8760 },

  // ---------- Streets, neighborhoods, districts ----------
  { match: ['arthur ave'], label: 'Arthur Ave, Belmont, Bronx', lat: 40.8545, lng: -73.8880 },
  { match: ['mulberry'], label: 'Mulberry St, Little Italy', lat: 40.7190, lng: -73.9970 },
  { match: ['eastern parkway'], label: 'Eastern Parkway, Crown Heights', lat: 40.6710, lng: -73.9540 },
  { match: ['atlantic ave'], label: 'Atlantic Ave, Boerum Hill', lat: 40.6880, lng: -73.9880 },
  { match: ['borough hall'], label: 'Brooklyn Borough Hall', lat: 40.6935, lng: -73.9900 },
  { match: ['downtown brooklyn'], label: 'Downtown Brooklyn', lat: 40.6920, lng: -73.9870 },
  { match: ['sinatra drive'], label: 'Sinatra Drive, Hoboken', lat: 40.7400, lng: -74.0270 },
  { match: ['pier a'], label: 'Pier A, Hoboken', lat: 40.7365, lng: -74.0290 },
  { match: ['jackson st'], label: 'Jackson St Plaza, Hoboken', lat: 40.7470, lng: -74.0350 },
  { match: ['hoboken'], label: 'Hoboken', lat: 40.7440, lng: -74.0324 },
  { match: ['newark ave'], label: 'Newark Ave, Jersey City', lat: 40.7205, lng: -74.0430 },
  { match: ['grand concourse'], label: '161st & Grand Concourse, Bronx', lat: 40.8290, lng: -73.9270 },
  { match: ['rockefeller'], label: 'Rockefeller Center', lat: 40.7587, lng: -73.9787 },
  { match: ['herald square'], label: 'Herald Square', lat: 40.7505, lng: -73.9880 },
  { match: ['times square'], label: 'Times Square', lat: 40.7580, lng: -73.9855 },
  { match: ['broadway'], label: 'Broadway', lat: 40.7590, lng: -73.9845 },
  { match: ['lexington ave'], label: 'Lexington Ave, Midtown', lat: 40.7550, lng: -73.9730 },
  { match: ['6th ave'], label: 'Sixth Ave, Midtown', lat: 40.7580, lng: -73.9820 },
  { match: ['sixth ave'], label: 'Sixth Ave', lat: 40.7370, lng: -73.9960 },
  { match: ['fifth ave'], label: 'Fifth Ave, Midtown', lat: 40.7600, lng: -73.9750 },
  { match: ['dyker'], label: 'Dyker Heights', lat: 40.6180, lng: -74.0130 },
  // The Christmas-lights entry names the streets rather than the neighborhood.
  { match: ['83rd'], label: 'Dyker Heights', lat: 40.6180, lng: -74.0130 },
  { match: ['w houston'], label: 'Film Forum, West Village', lat: 40.7280, lng: -74.0040 },
  { match: ['macdougal'], label: 'MacDougal St, Greenwich Village', lat: 40.7300, lng: -74.0002 },
  { match: ['central park west'], label: 'Central Park West', lat: 40.7800, lng: -73.9740 },
  { match: ['natural history'], label: 'American Museum of Natural History', lat: 40.7813, lng: -73.9740 },
  { match: ['harrison'], label: 'Harrison, NJ', lat: 40.7369, lng: -74.1503 },
  { match: ['east rutherford'], label: 'East Rutherford, NJ', lat: 40.8135, lng: -74.0745 },
  { match: ['newark'], label: 'Downtown Newark', lat: 40.7357, lng: -74.1724 },
  { match: ['jersey city'], label: 'Jersey City', lat: 40.7178, lng: -74.0431 },
  { match: ['elmont'], label: 'Elmont, NY', lat: 40.7100, lng: -73.7230 },
  { match: ['east village'], label: 'East Village', lat: 40.7265, lng: -73.9815 },
  { match: ['williamsburg'], label: 'Williamsburg', lat: 40.7220, lng: -73.9630 },
  { match: ['greenpoint'], label: 'Greenpoint', lat: 40.7290, lng: -73.9440 },
  { match: ['wtc'], label: 'World Trade Center', lat: 40.7115, lng: -74.0110 },
  { match: ['seaport'], label: 'Seaport', lat: 40.7060, lng: -74.0010 },
  { match: ['flushing'], label: 'Flushing', lat: 40.7580, lng: -73.8300 },
  { match: ['astoria'], label: 'Astoria', lat: 40.7644, lng: -73.9235 },
  { match: ['long island city'], label: 'Long Island City', lat: 40.7447, lng: -73.9485 },
  { match: ['chinatown'], label: 'Chinatown', lat: 40.7157, lng: -73.9970 },
  { match: ['harlem'], label: 'Harlem', lat: 40.8116, lng: -73.9465 },
  { match: ['bronx'], label: 'The Bronx', lat: 40.8448, lng: -73.8648 },
];

/** A pin, or null if we don't know where this is. */
export function locate(where: string): Place | null {
  const haystack = where.toLowerCase();
  for (const place of PLACES) {
    if (place.match.every((word) => haystack.includes(word))) return place;
  }
  return null;
}
