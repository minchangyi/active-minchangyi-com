/**
 * Market Signals: outside timer for the price collection.
 *
 * GitHub's own schedule often skips runs for hours, so this Google Apps Script starts
 * the collection every 2 hours, the same way rates/trigger.gs does for 그루브 경쟁 요금.
 *
 * It lives in the SAME Apps Script project as the 그루브 timer ("그루브 경쟁 요금 타이머"),
 * in the file market.gs, and uses the GITHUB_TOKEN already saved there.
 * Set up on 2026-12-25. To change how often it runs, edit everyHours() there, then run
 * `setupMarket` once.
 */
const MARKET_URL =
  'https://api.github.com/repos/minchangyi/active-minchangyi-com/actions/workflows/market-signals.yml/dispatches';

function setupMarket() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'kickMarket')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('kickMarket').timeBased().everyHours(2).create();
  Logger.log('Timer set: kickMarket() every 2 hours.');
}

function kickMarket() {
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
  Logger.log(code === 204 ? 'started (204)' : 'GitHub refused (' + code + '): ' + res.getContentText());
}
