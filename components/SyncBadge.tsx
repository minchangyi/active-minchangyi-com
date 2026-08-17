'use client';

import { useState } from 'react';
import { useSync } from '@/lib/sync';

/**
 * The little sync control in the header. Tells you at a glance whether your
 * data is following you between devices or just sitting in this browser.
 */
export function SyncBadge() {
  const { configured, ready, user, error, signIn, signOut } = useSync();
  const [showId, setShowId] = useState(false);

  // Firebase not set up yet — say so quietly rather than pretending.
  if (!configured) {
    return (
      <span className="text-xs text-muted" title="Fill in lib/firebaseConfig.ts to turn on sync">
        this device only
      </span>
    );
  }

  if (!ready) return <span className="text-xs text-muted">…</span>;

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        {error && <span className="text-xs text-red-500">{error}</span>}
        <button onClick={signIn} className="btn btn-ghost !py-1 text-xs">
          Turn on sync
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
      <button
        onClick={() => setShowId((v) => !v)}
        title="Click to show the account ID for firestore.rules"
        className="hover:text-ink"
      >
        {showId ? user.uid : 'synced'}
      </button>
      <button onClick={signOut} className="hover:text-ink underline">
        sign out
      </button>
    </div>
  );
}
