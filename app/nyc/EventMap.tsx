'use client';

/**
 * ==========================================================
 *  MAP VIEW — Leaflet + OpenStreetMap. No API key, no billing.
 * ==========================================================
 *
 * Leaflet is loaded from a CDN at runtime rather than installed with npm.
 * That's deliberate: it means package.json and package-lock.json never change,
 * so the GitHub deploy keeps working and you can add or edit this from a phone
 * without running npm install anywhere.
 *
 * Tiles come from OpenStreetMap, which is free and needs no account. Their
 * attribution line is required — don't remove it. In dark mode the tiles are
 * inverted with a CSS filter rather than swapping to a third-party dark
 * basemap, which keeps this dependent on nothing but OSM.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_LABELS, type EventCategory, type NycEvent } from './events';
import { locate } from './venues';

const LEAFLET_VERSION = '1.9.4';
const LEAFLET_CSS = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
const LEAFLET_JS = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;

/** Distinct enough to tell apart at a glance, and readable on a pale map. */
const CATEGORY_COLORS: Record<EventCategory, string> = {
  music: '#7c3aed',
  festival: '#ea580c',
  museum: '#0891b2',
  stage: '#c026d3',
  film: '#4f46e5',
  sport: '#16a34a',
};

type Pin = { event: NycEvent; lat: number; lng: number; placeLabel: string };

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

    if (!document.querySelector(`link[data-leaflet]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS;
      link.setAttribute('data-leaflet', '');
      document.head.appendChild(link);
    }

    const existing = document.querySelector(`script[data-leaflet]`) as HTMLScriptElement | null;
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

export function EventMap({ events }: { events: NycEvent[] }) {
  const { leaflet: L, failed } = useLeaflet();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any>(null);
  const meRef = useRef<any>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  // Which events we can actually place. Anything citywide or unrecognised is
  // counted and reported rather than silently dropped.
  const { pins, unplaced } = useMemo(() => {
    const found: Pin[] = [];
    let missed = 0;
    for (const event of events) {
      const place = locate(event.where);
      if (!place) {
        missed++;
        continue;
      }
      found.push({ event, lat: place.lat, lng: place.lng, placeLabel: place.label });
    }
    return { pins: found, unplaced: missed };
  }, [events]);

  // --- Create the map once Leaflet is here -------------------------------
  useEffect(() => {
    if (!L || !containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [40.735, -73.99],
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

  // --- Redraw pins whenever the filters change ---------------------------
  useEffect(() => {
    if (!L || !mapRef.current || !markersRef.current) return;
    const group = markersRef.current;
    group.clearLayers();

    // Several events share a venue, so nudge overlapping pins apart a little
    // — otherwise MSG looks like one event when it's hosting thirty.
    const seen = new Map<string, number>();

    for (const pin of pins) {
      const key = `${pin.lat},${pin.lng}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      const spread = n === 0 ? 0 : 0.0012 * Math.sqrt(n);
      const angle = n * 2.4;
      const lat = pin.lat + spread * Math.cos(angle);
      const lng = pin.lng + spread * Math.sin(angle);

      const color = CATEGORY_COLORS[pin.event.category];
      const marker = L.circleMarker([lat, lng], {
        radius: pin.event.pick ? 8 : 6,
        color: '#ffffff',
        weight: pin.event.pick ? 2 : 1,
        fillColor: color,
        fillOpacity: 0.95,
      });

      const e = pin.event;
      const title = e.url
        ? `<a href="${e.url}" target="_blank" rel="noreferrer" style="color:${color};font-weight:600">${escapeHtml(e.name)}</a>`
        : `<strong>${escapeHtml(e.name)}</strong>`;

      marker.bindPopup(
        `<div style="min-width:190px;max-width:260px;line-height:1.45">
           ${e.pick ? '◆ ' : ''}${title}
           <div style="margin-top:4px;font-size:12px;opacity:.75">${escapeHtml(pin.placeLabel)}</div>
           <div style="margin-top:6px;font-size:12px">${escapeHtml(e.note)}</div>
           <div style="margin-top:6px;font-size:11px;text-transform:uppercase;letter-spacing:.03em;opacity:.7">
             ${CATEGORY_LABELS[e.category]}${e.cost ? ' · ' + escapeHtml(e.cost) : ''}
           </div>
         </div>`
      );
      group.addLayer(marker);
    }

    // Frame the bulk of the pins, not the extremes. One day-trip event an hour
    // up the Hudson would otherwise zoom the whole city out to a smudge, so fit
    // to the 5th–95th percentile and let the outliers sit off-screen until you
    // pan to them.
    if (pins.length > 0) {
      const lats = pins.map((p) => p.lat).sort((a, b) => a - b);
      const lngs = pins.map((p) => p.lng).sort((a, b) => a - b);
      const at = (arr: number[], q: number) =>
        arr[Math.min(arr.length - 1, Math.max(0, Math.round((arr.length - 1) * q)))];
      const bounds = L.latLngBounds(
        [at(lats, 0.05), at(lngs, 0.05)],
        [at(lats, 0.95), at(lngs, 0.95)]
      );
      mapRef.current.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    }
  }, [L, pins]);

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
      { timeout: 10000 }
    );
  }

  if (failed) {
    return (
      <div className="card">
        <p className="text-sm">
          The map library didn&apos;t load — usually a blocked CDN or no connection. The list
          view works offline, so use that for now.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {pins.length} pinned
          {unplaced > 0 && ` · ${unplaced} without a fixed address`}
        </p>
        <button type="button" onClick={showMe} className="btn btn-ghost" disabled={!L}>
          {locating ? 'Finding you…' : 'Where am I'}
        </button>
      </div>

      {locateError && <p className="mt-2 text-sm text-muted">{locateError}</p>}

      <div
        ref={containerRef}
        className="mt-3 h-[70vh] min-h-[380px] w-full overflow-hidden rounded-xl border border-line map-canvas"
        aria-label="Map of upcoming events"
      >
        {!L && (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            Loading map…
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {(Object.keys(CATEGORY_COLORS) as EventCategory[]).map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: CATEGORY_COLORS[c] }}
            />
            {CATEGORY_LABELS[c]}
          </span>
        ))}
      </div>

      <p className="mt-3 text-xs text-muted">
        Pins are hand-placed and good to about a block — fine for judging distance, not for
        navigating. Use the event&apos;s own link for the exact address.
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
