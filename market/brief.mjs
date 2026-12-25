/**
 * Checks and publishes the day's news summary for the Market tab.
 *
 * Claude writes it each morning in a scheduled task ("Market news summary"), then runs:
 *
 *   node market/brief.mjs <file.json>           check it
 *   node market/brief.mjs <file.json> --publish  check it, then put it on the page
 *
 * It lives alone on the `market-brief` branch, so it can't collide with the price updates
 * on `market-data`, and publishing it doesn't redeploy the site.
 *
 *   { "day": "2026-12-25", "lead": "…", "points": [{ "theme": "Stocks", "text": "…" }], "sources": ["WSJ"] }
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Returns what's wrong with a summary. An empty list means it's fine. */
export function problems(b, today) {
  const bad = [];
  const text = (name, s, max) => {
    if (typeof s !== 'string' || !s.trim()) bad.push(`${name} is missing`);
    else if (s.length > max) bad.push(`${name} is ${s.length} characters, over ${max}`);
    else if (/https?:|www\.|[<>[\]]|\*\*/.test(s)) bad.push(`${name} has a link or markup in it`);
  };
  if (b?.day !== today) bad.push(`day should be ${today}, New York time`);
  text('lead', b?.lead, 240);
  if (!Array.isArray(b?.points) || b.points.length < 2 || b.points.length > 6) bad.push('it needs 2 to 6 points');
  else {
    b.points.forEach((p, i) => { text(`point ${i + 1} theme`, p?.theme, 30); text(`point ${i + 1} text`, p?.text, 320); });
    if (new Set(b.points.map((p) => p?.theme)).size < b.points.length) bad.push('two points share a theme');
  }
  if (!Array.isArray(b?.sources) || !b.sources.length || b.sources.length > 8) bad.push('it needs 1 to 8 sources');
  else b.sources.forEach((s, i) => text(`source ${i + 1}`, s, 40));
  return bad;
}

if (process.argv[2] && import.meta.filename === process.argv[1]) {
  const b = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date());
  const bad = problems(b, today);
  if (bad.length) {
    console.error(`Not published:\n- ${bad.join('\n- ')}`);
    process.exit(1);
  }
  console.log('The summary passes the checks.');
  if (process.argv.includes('--publish')) {
    const run = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
    const url = run(import.meta.dirname, 'remote', 'get-url', 'origin');
    const dir = mkdtempSync(join(tmpdir(), 'brief-'));
    run(dir, 'init', '-q', '-b', 'market-brief');
    const { day, lead, points, sources } = b;
    writeFileSync(join(dir, 'brief.json'), JSON.stringify({ day, lead, points: points.map(({ theme, text }) => ({ theme, text })), sources }, null, 1));
    run(dir, 'add', 'brief.json');
    run(dir, '-c', 'user.name=market-signals bot', '-c', 'user.email=actions@users.noreply.github.com', 'commit', '-qm', `News summary for ${day}`);
    run(dir, 'push', '--force', url, 'HEAD:market-brief');
    rmSync(dir, { recursive: true });
    console.log(`Published the summary for ${day}.`);
  }
}
