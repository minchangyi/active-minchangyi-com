'use client';

/**
 * ==========================================================
 *  MAP VIEW — Leaflet + OpenStreetMap. No API key, no billing.
 * ==========================================================
 *
 * Same approach as the What's On map: Leaflet from a CDN at runtime rather
 * than an npm dependency, so package.json never changes and the deploy keeps
 * working. Tiles are OpenStreetMap's, which are free and need no account.
 * Their attribution line is required — don't remove it.
 *
 * One pin per neighborhood, not per restaurant, because neighborhoods are as
 * precise as the underlying data gets. See areas.ts for why.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { pointFor } from './areas';
import { mapUrl, type Bib, type City } from './bibs';

const LEAFLET_VERSION = '1.9.4';
const LEAFLET_CSS = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
const LEAFLET_JS = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;

const PIN_COLOR = '#c2410c';

type Cluster = { area: string; city: City; lat: number; lng: number; bibs: Bib[] };

/** Loads Leaflet once and hands back the global `L`. */
function useLeaflet() {
  const [leaflet, setLeaflet] = useState<any>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if ((window as any).L) {
      setLeaflet((window as any).L);
      return;
    }

    if (!document.querySelector('link[data-leaflet]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS;
      link.setAttribute('data-leaflet', '');
      document.head.appendChild(link);
    }

    const existing = document.querySelector('script[data-leaflet]') as HTMLScriptElement | null;
    const script = existing ?? document.createElement('script');
    if (!existing) {
      script.src = LEAFLET_JS;
      script.async = true;
      script.setAttribute('data-leaflet', '');
      document.body.appendChild(script);
    }
    const onLoad = () => !cancelled && setLeaflet((window as any).L);
    const onError = () => !cancelled && setFailed(true);
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);

    return () => {
      cancelled = true;
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };
  }, []);

  return { leaflet, failed };
}

export function BibMap({ bibs }: { bibs: Bib[] }) {
  const { leaflet: L, failed } = useLeaflet();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const meRef = useRef<any>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  // Group into one pin per neighborhood. Anything without a confirmed
  // neighborhood is counted and reported rather than silently dropped.
  const { clusters, unplaced } = useMemo(() => {
    const byArea = new Map<string, Cluster>();
    let missed = 0;
    for (const bib of bibs) {
      const point = pointFor(bib.area);
      if (!point || !bib.area) {
        missed++;
        continue;
      }
      const existing = byArea.get(bib.area);
      if (existing) existing.bibs.push(bib);
      else byArea.set(bib.area, { area: bib.area, city: bib.city, ...point, bibs: [bib] });
    }
    return { clusters: [...byArea.values()], unplaced: missed };
  }, [bibs]);

  const placed = clusters.reduce((sum, c) => sum + c.bibs.length, 0);

  /** The city the view frames: whichever has the most pins showing. */
  const framedCity = useMemo(() => {
    const counts = new Map<City, number>();
    for (const cluster of clusters) {
      counts.set(cluster.city, (counts.get(cluster.city) ?? 0) + cluster.bibs.length);
    }
    let best: City | null = null;
    for (const [city, n] of counts) {
      if (best === null || n > (counts.get(best) ?? 0)) best = city;
    }
    return best;
  }, [clusters]);

  const framed = useMemo(
    () => clusters.filter((c) => c.city === framedCity),
    [clusters, framedCity],
  );
  const offMap = placed - framed.reduce((sum, c) => sum + c.bibs.length, 0);

  // --- Create the map once Leaflet is here -------------------------------
  useEffect(() => {
    if (!L || !containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [40.72, -73.97],
      zoom: 11,
      scrollWheelZoom: false, // so the page still scrolls past the map
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [L]);

  // --- Redraw whenever the filters change --------------------------------
  useEffect(() => {
    if (!L || !mapRef.current || !markersRef.current) return;
    const group = markersRef.current;
    group.clearLayers();

    for (const cluster of clusters) {
      const marker = L.circleMarker([cluster.lat, cluster.lng], {
        radius: 7 + Math.min(9, Math.sqrt(cluster.bibs.length) * 3.5),
        color: '#ffffff',
        weight: 2,
        fillColor: PIN_COLOR,
        fillOpacity: 0.9,
      });

      const list = cluster.bibs
        .map(
          (bib) =>
            `<li style="margin-top:3px">
               <a href="${mapUrl(bib)}" target="_blank" rel="noreferrer"
                  style="color:${PIN_COLOR};font-weight:600">${escapeHtml(bib.name)}</a>
               ${bib.hangul ? `<span style="opacity:.6"> ${escapeHtml(bib.hangul)}</span>` : ''}
               ${bib.cuisine ? `<span style="opacity:.7"> · ${escapeHtml(bib.cuisine)}</span>` : ''}
               ${bib.isNew ? '<span style="opacity:.7"> · new</span>' : ''}
             </li>`,
        )
        .join('');

      marker.bindPopup(
        `<div style="min-width:190px;max-width:280px;line-height:1.45">
           <strong>${escapeHtml(cluster.area)}</strong>
           <div style="margin-top:2px;font-size:12px;opacity:.75">
             ${cluster.bibs.length} Bib Gourmand${cluster.bibs.length === 1 ? '' : 's'}
           </div>
           <ul style="margin:6px 0 0;padding:0;list-style:none;font-size:13px">${list}</ul>
         </div>`,
      );
      group.addLayer(marker);
    }

    // Frame ONE city. New York and Seoul are 7,000 miles apart, so a bounds that
    // holds both is a picture of the Pacific — fit to whichever city has the most
    // pins showing and let the others sit off-map until you pick them.
    //
    // Within that city, frame the bulk of the pins rather than the extremes: the
    // Westchester entries are 25 miles up the Hudson and would zoom the city out
    // to a smudge, so fit to the 10th-90th percentile. Filter to Westchester and
    // there is nothing left to trim, so those pins frame themselves.
    if (framed.length > 0) {
      const lats = framed.map((c) => c.lat).sort((a, b) => a - b);
      const lngs = framed.map((c) => c.lng).sort((a, b) => a - b);
      const at = (arr: number[], q: number) =>
        arr[Math.min(arr.length - 1, Math.max(0, Math.round((arr.length - 1) * q)))];
      const bounds = L.latLngBounds(
        [at(lats, 0.1), at(lngs, 0.1)],
        [at(lats, 0.9), at(lngs, 0.9)],
      );
      mapRef.current.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
    }
  }, [L, clusters, framed]);

  // --- "Where am I" — browser geolocation, no API involved ---------------
  function showMe() {
    if (!L || !mapRef.current || !navigator.geolocation) {
      setLocateError('This browser will not share a location.');
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        if (meRef.current) meRef.current.remove();
        meRef.current = L.circleMarker([latitude, longitude], {
          radius: 8,
          color: '#ffffff',
          weight: 3,
          fillColor: '#111111',
          fillOpacity: 1,
        })
          .addTo(mapRef.current)
          .bindPopup('You');
        mapRef.current.setView([latitude, longitude], 13);
      },
      () => {
        setLocating(false);
        setLocateError('Location denied. Allow it in your browser settings if you want this.');
      },
      { timeout: 10000 },
    );
  }

  if (failed) {
    return (
      <div className="card mt-4">
        <p className="text-sm">
          The map library didn&apos;t load — usually a blocked CDN or no connection. The
          list works without it.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {placed} pinned across {clusters.length}{' '}
          {clusters.length === 1 ? 'area' : 'areas'}
          {framedCity && offMap > 0 && ` · framed on ${framedCity}, ${offMap} elsewhere`}
          {unplaced > 0 && ` · ${unplaced} with no confirmed area`}
        </p>
        <button type="button" onClick={showMe} className="btn btn-ghost" disabled={!L}>
          {locating ? 'Finding you…' : 'Where am I'}
        </button>
      </div>

      {locateError && <p className="mt-2 text-sm text-muted">{locateError}</p>}

      <div
        ref={containerRef}
        className="map-canvas mt-3 h-[70vh] min-h-[380px] w-full overflow-hidden rounded-xl border border-line"
        aria-label="Map of Bib Gourmand neighborhoods"
      >
        {!L && (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            Loading map…
          </div>
        )}
        {L && clusters.length === 0 && (
          <div className="pointer-events-none flex h-full items-center justify-center px-6 text-center text-sm text-muted">
            Nothing here has a confirmed area, so there is nothing to pin. The list still
            has them.
          </div>
        )}
      </div>

      <p className="mt-3 text-xs text-muted">
        One pin per neighborhood or district, sized by how many are in it — not one pin
        per restaurant. This list has no street addresses in it, so pinning individual
        doors would be inventing precision. Tap a name in a pin for its exact spot.
      </p>
    </div>
  );
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
