/**
 * ==========================================================
 *  FIREBASE CONFIG — paste your values here to turn on sync
 * ==========================================================
 *
 * Until you fill this in, the site works fine — every tool just saves to the
 * browser you're using and nothing syncs. Fill it in and your notes, prompts,
 * and decisions follow you between your laptop and your phone.
 *
 * WHERE TO GET THESE VALUES
 *   Firebase console → your project → gear icon → Project settings →
 *   scroll to "Your apps" → Web app → Config. Copy the values across.
 *
 * IS IT SAFE TO HAVE THESE IN THE CODE?
 *   Yes. Google designs these to be public — every Firebase website has them
 *   visible in its page source. They identify your project; they do not grant
 *   access to it. Access is controlled by the rules in firestore.rules, which
 *   only let a signed-in person read and write their own data.
 *
 * See SETUP-SYNC.md for the full walkthrough.
 */

export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/**
 * Optional extra lock. Once you've signed in for the first time, the sync badge
 * in the header shows your account ID. Paste it here and the app will refuse to
 * sync for any other Google account, even if someone finds the page.
 *
 * Leave it empty and any Google account can sign in and use their own separate
 * data — which is harmless, just less tidy.
 */
export const ALLOWED_UID = '';

/** True once the config above has been filled in. */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);
