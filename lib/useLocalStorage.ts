'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Saves a value in the visitor's own browser so it is still there next visit.
 *
 * Use this instead of a database. It costs nothing, needs no login, and the
 * data never leaves the person's machine — which is the whole promise of
 * this site.
 *
 * Usage:
 *   const [notes, setNotes] = useLocalStorage('scratchpad:notes', '');
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  // Always start with initialValue so the server-rendered HTML and the
  // first browser render match. We load the saved value right after.
  const [value, setValue] = useState<T>(initialValue);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key);
      if (stored !== null) setValue(JSON.parse(stored) as T);
    } catch {
      // Private browsing or a corrupted entry — fall back to initialValue.
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked. Not worth breaking the page over.
    }
  }, [key, value, loaded]);

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {}
    setValue(initialValue);
  }, [key, initialValue]);

  return [value, setValue, { loaded, clear }] as const;
}
