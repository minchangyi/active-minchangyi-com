/**
 * 그루브 경쟁 요금 — outside timer for the rate collection.
 *
 * GitHub's own schedule is unreliable (runs start hours late or not at all),
 * so this Google Apps Script starts the collection every 2 hours by calling
 * GitHub's "run workflow" API, and emails you if the page goes stale.
 *
 * Setup (once):
 *  1. Go to https://script.google.com → New project, paste this whole file in.
 *  2. Project Settings (gear) → Script Properties → Add property:
 *       GITHUB_TOKEN = your fine-grained GitHub token
 *     (only repository minchangyi/active-minchangyi-com;
 *      permissions: Actions = Read and write, Contents = Read-only).
 *  3. Back in the editor, choose the function `setup` and press Run.
 *     Approve the permissions Google asks for (fetch URLs, send you email).
 *  4. Choose `kick` and press Run once to test. The Execution log should say
 *     "started (204)", and a run appears under GitHub > Actions > Groove rates.
 *
 * If a collection already ran in the last 90 minutes, GitHub's run does nothing,
 * so a test run or a doubled trigger is harmless.
 */

const REPO = 'minchangyi/active-minchangyi-com';
const WORKFLOW = 'groove-rates.yml';
const PAGE = 'https://minchangyi.com/groove-rates/';
const STALE_HOURS = 6;          // email if the page's data is older than this
const ALERT_EVERY_HOURS = 12;   // at most one email per this many hours

function setup() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'kick')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('kick').timeBased().everyHours(2).create();
  Logger.log('Timer set: kick() every 2 hours.');
}

function kick() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Add GITHUB_TOKEN under Project Settings → Script Properties.');

  const res = UrlFetchApp.fetch(
    `https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
      method: 'post',
      contentType: 'application/json',
      headers: {Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json'},
      payload: JSON.stringify({ref: 'main'}),
      muteHttpExceptions: true,
    });
  const code = res.getResponseCode();
  Logger.log(code === 204 ? 'started (204)' : `GitHub refused (${code}): ${res.getContentText()}`);
  if (code !== 204) {
    alert_(`GitHub refused to start the collection (HTTP ${code}). ` +
           (code === 401 || code === 403 ? 'The token may have expired or lack "Actions: Read and write". ' : '') +
           res.getContentText().slice(0, 300));
  }
  checkStale_();
}

// Reads the "generated" time (Korea time) from the live page.
function checkStale_() {
  try {
    const html = UrlFetchApp.fetch(PAGE + '?t=' + Date.now(), {muteHttpExceptions: true}).getContentText();
    const m = html.match(/"generated":"(\d{4}-\d\d-\d\d \d\d:\d\d)"/);
    if (!m) return alert_('Could not read the collection time from ' + PAGE);
    const last = new Date(m[1].replace(' ', 'T') + ':00+09:00');
    const hours = (Date.now() - last.getTime()) / 36e5;
    Logger.log(`Page data is ${hours.toFixed(1)} hours old (${m[1]} KST).`);
    if (hours > STALE_HOURS) {
      alert_(`The rate page hasn't had a successful collection for ${Math.round(hours)} hours ` +
             `(last: ${m[1]} Korea time). Check GitHub > Actions > Groove rates for failed runs; ` +
             `여기어때 may be blocking the collector.`);
    }
  } catch (e) {
    Logger.log('Stale check failed: ' + e);
  }
}

function alert_(text) {
  const props = PropertiesService.getScriptProperties();
  const lastSent = Number(props.getProperty('LAST_ALERT') || 0);
  if (Date.now() - lastSent < ALERT_EVERY_HOURS * 36e5) return;
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '그루브 경쟁 요금: collection problem', text + '\n\n' + PAGE);
  props.setProperty('LAST_ALERT', String(Date.now()));
}
