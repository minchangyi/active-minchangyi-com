/**
 * Market Signals: outside timer for the price collection.
 *
 * GitHub's own schedule often skips runs for hours, so this Google Apps Script starts
 * the collection every 10 minutes, the same way rates/trigger.gs does for 그루브 경쟁 요금.
 *
 * Setup (once), in the SAME Apps Script project as the 그루브 timer, so it can use the
 * GITHUB_TOKEN already saved there:
 *  1. Open that project at https://script.google.com
 *  2. Files > + > Script, name it "market", and paste this whole file in.
 *  3. Choose the function `setupMarket` and press Run.
 *  4. Choose `kickMarket` and press Run once. The log should say "started (204)".
 */
const MARKET_URL =
  'https://api.github.com/repos/minchangyi/active-minchangyi-com/actions/workflows/market-signals.yml/dispatches';

function setupMarket() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'kickMarket')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('kickMarket').timeBased().everyMinutes(10).create();
  Logger.log('Timer set: kickMarket() every 10 minutes.');
}

function kickMarket() {
  // Weekends (UTC): only crypto trades, so once an hour is enough.
  const now = new Date();
  if ([0, 6].includes(now.getUTCDay()) && now.getUTCMinutes() >= 10) return;

  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Add GITHUB_TOKEN under Project Settings > Script Properties.');
  const res = UrlFetchApp.fetch(MARKET_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: {Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json'},
    payload: JSON.stringify({ref: 'main'}),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  Logger.log(code === 204 ? 'started (204)' : `GitHub refused (${code}): ${res.getContentText()}`);
}
