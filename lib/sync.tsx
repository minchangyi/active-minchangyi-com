'use client';

/**
 * ==========================================================
 *  SYNC — one hook that saves everywhere at once
 * ==========================================================
 *
 * Tools call useSyncedState() instead of useState(). That's the whole API.
 *
 *   const [notes, setNotes, sync] = useSyncedState('daily-notes', []);
 *
 * What it does, in order:
 *   1. Saves to this browser immediately, always. So the tool is instant and
 *      works offline, on a plane, and before you ever set up Firebase.
 *   2. If Firebase is configured AND you're signed in, it also mirrors the
 *      value to your private Firestore document and listens for changes from
 *      your other devices.
 *
 * If two devices change the same thing while offline, the most recent edit
 * wins and the older one is lost. For one person's notes that is the right
 * trade — anything smarter means merge conflicts you'd have to resolve by hand.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getDb, getFirebaseAuth } from './firebase';
import { ALLOWED_UID, isFirebaseConfigured } from './firebaseConfig';

// ---------------------------------------------------------------------------
// Sign-in state, shared across the whole site
// ---------------------------------------------------------------------------

type SyncContextValue = {
  /** Has lib/firebaseConfig.ts been filled in? */
  configured: boolean;
  /** Have we finished checking whether you're already signed in? */
  ready: boolean;
  user: User | null;
  error: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SyncContext = createContext<SyncContextValue>({
  configured: false,
  ready: true,
  user: null,
  error: null,
  signIn: async () => {},
  signOut: async () => {},
});

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setReady(true);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      // The optional extra lock from firebaseConfig.ts.
      if (u && ALLOWED_UID && u.uid !== ALLOWED_UID) {
        setError('That account is not allowed to sync here.');
        setUser(null);
        void fbSignOut(auth);
      } else {
        setError(null);
        setUser(u);
      }
      setReady(true);
    });
  }, []);

  const signIn = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      setError(null);
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      // A closed popup is the user changing their mind, not a failure.
      if (!code.includes('popup-closed') && !code.includes('cancelled-popup')) {
        setError('Sign-in failed. Check SETUP-SYNC.md.');
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (auth) await fbSignOut(auth);
  }, []);

  const value = useMemo(
    () => ({ configured: isFirebaseConfigured, ready, user, error, signIn, signOut }),
    [ready, user, error, signIn, signOut]
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  return useContext(SyncContext);
}

// ---------------------------------------------------------------------------
// The hook the tools actually use
// ---------------------------------------------------------------------------

export type SyncStatus = 'local-only' | 'connecting' | 'synced' | 'error';

type Envelope<T> = { value: T; updatedAt: number };

function readLocal<T>(key: string): Envelope<T> | null {
  try {
    const raw = window.localStorage.getItem(`sync:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Envelope<T>;
    if (typeof parsed?.updatedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocal<T>(key: string, env: Envelope<T>) {
  try {
    window.localStorage.setItem(`sync:${key}`, JSON.stringify(env));
  } catch {
    // Storage full or blocked — not worth breaking the tool over.
  }
}

export function useSyncedState<T>(key: string, initial: T) {
  const { user, configured } = useSync();

  const [value, setValueState] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('local-only');

  // updatedAt of whatever is currently in `value`.
  const stampRef = useRef(0);
  // The last stamp we pushed up, so our own echo doesn't bounce back.
  const lastPushedRef = useRef(0);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- 1. Load from this browser, immediately on mount. -------------------
  useEffect(() => {
    const local = readLocal<T>(key);
    if (local) {
      stampRef.current = local.updatedAt;
      setValueState(local.value);
    }
    setLoaded(true);
  }, [key]);

  // --- 2. Listen to Firestore while signed in. ----------------------------
  useEffect(() => {
    const db = getDb();
    if (!db || !user) {
      setStatus('local-only');
      return;
    }
    setStatus('connecting');
    const ref = doc(db, 'users', user.uid, 'state', key);

    const unsub = onSnapshot(
      ref,
      (snap) => {
        setStatus('synced');
        const data = snap.data() as { json?: string; updatedAt?: number } | undefined;

        if (!data || typeof data.updatedAt !== 'number') {
          // Nothing up there yet. If we have something local, seed it.
          if (stampRef.current > 0) void push(ref, value, stampRef.current);
          return;
        }
        if (data.updatedAt === lastPushedRef.current) return; // our own echo
        if (data.updatedAt <= stampRef.current) return; // ours is newer

        try {
          const remote = JSON.parse(data.json ?? 'null') as T;
          stampRef.current = data.updatedAt;
          writeLocal(key, { value: remote, updatedAt: data.updatedAt });
          setValueState(remote);
        } catch {
          setStatus('error');
        }
      },
      () => setStatus('error')
    );

    return () => {
      unsub();
    };
    // `value` is deliberately not a dependency — including it would tear down
    // and rebuild the listener on every keystroke. We only read it in the
    // seed-if-empty branch, where a slightly stale read is harmless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, user]);

  async function push(ref: ReturnType<typeof doc>, next: unknown, stamp: number) {
    try {
      lastPushedRef.current = stamp;
      await setDoc(ref, { json: JSON.stringify(next), updatedAt: stamp });
    } catch {
      setStatus('error');
    }
  }

  // --- 3. Setting a value: browser now, cloud a moment later. -------------
  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValueState((prev) => {
        const resolved =
          typeof next === 'function' ? (next as (p: T) => T)(prev) : next;

        const stamp = Date.now();
        stampRef.current = stamp;
        writeLocal(key, { value: resolved, updatedAt: stamp });

        const db = getDb();
        if (db && user) {
          // Wait for a pause in typing so we're not writing on every keystroke.
          if (pushTimer.current) clearTimeout(pushTimer.current);
          pushTimer.current = setTimeout(() => {
            void push(doc(db, 'users', user.uid, 'state', key), resolved, stamp);
          }, 600);
        }
        return resolved;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, user]
  );

  useEffect(() => () => {
    if (pushTimer.current) clearTimeout(pushTimer.current);
  }, []);

  return [value, setValue, { loaded, status, configured }] as const;
}
