/* Kerf leaderboard: a small Cloudflare Worker with a D1 database.
   It never trusts a score sent by the game. The game sends the shape it made, and the score is worked out here. */
const D = globalThis.KerfDaily;
const PLAYER = /^[a-z0-9-]{8,40}$/;
const PER_NETWORK = 60; // most entries one network can post in a day
const SETUP = [
  'CREATE TABLE IF NOT EXISTS scores (day TEXT, player TEXT, name TEXT, score INTEGER, secs INTEGER, at INTEGER, PRIMARY KEY (day, player)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS by_score ON scores (day, score DESC, at)',
  'CREATE TABLE IF NOT EXISTS hits (day TEXT, who TEXT, n INTEGER, PRIMARY KEY (day, who)) WITHOUT ROWID',
];
const RUDE = /fuck|shit|cunt|nigg|fagg|(?<!g|d|sc)rape|nazi|hitler|bitch|whore|slut|penis|vagina|porn/i;

const today = () => Math.floor(Date.now() / 864e5);
function cleanName(v) { const n = String(v || '').normalize('NFKC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); const flat = n.replace(/[\s._-]/g, '').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's'); return n.length < 2 || RUDE.test(flat) ? null : n; }
async function hash(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); }

// Everyone looking at the board within a few seconds shares one database read, so a crowd (or a flood) stays cheap.
const KEEP = 8000, seen = new Map();
async function shared(db, day) {
  const c = seen.get(day); if (c && Date.now() - c.at < KEEP) return c;
  const [top, total] = await db.batch([
    db.prepare('SELECT name, score, secs, player FROM scores WHERE day = ? ORDER BY score DESC, at LIMIT 20').bind(day),
    db.prepare('SELECT COUNT(*) AS n FROM scores WHERE day = ?').bind(day),
  ]);
  const v = { at: Date.now(), top: top.results, total: total.results[0].n }; if (seen.size > 6) seen.clear(); seen.set(day, v); return v;
}
async function board(db, day, player) {
  const all = await shared(db, day);
  const you = PLAYER.test(player || '') ? await db.prepare('SELECT s.score, s.secs, s.name, (SELECT COUNT(*) FROM scores o WHERE o.day = s.day AND (o.score > s.score OR (o.score = s.score AND o.at < s.at))) + 1 AS rank FROM scores s WHERE s.day = ? AND s.player = ?').bind(day, player).first() : null;
  return { day, total: all.total, top: all.top.map((r) => ({ name: r.name, score: r.score, secs: r.secs, you: !!player && r.player === player })), you };
}

async function post(req, db, env) {
  if (Number(req.headers.get('content-length')) > 9000) return [413, { error: 'That entry is too large.' }];
  const text = await req.text(); if (text.length > 9000) return [413, { error: 'That entry is too large.' }];
  let b; try { b = JSON.parse(text); } catch { return [400, { error: 'That entry could not be read.' }]; }
  if (!b || typeof b !== 'object') return [400, { error: 'That entry could not be read.' }];
  const n = D.dayNumber(b.date); if (!(Math.abs(n - today()) <= 1)) return [400, { error: 'That day is closed.' }];
  if (!PLAYER.test(b.player || '')) return [400, { error: 'That entry could not be read.' }];
  const name = cleanName(b.name); if (!name) return [400, { error: 'Please pick another name, 2 to 16 letters or numbers.' }];
  const ch = D.challenge(b.date); if (!D.valid(ch.item, b.shape)) return [400, { error: 'That piece does not match today\u2019s challenge.' }];
  // the saw and lathe can only go so fast, so impossible times are raised to the quickest possible one
  let least = 6; if (ch.item.kind === 'shape') { const o = D.outline(ch.item, 160); let len = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length]; len += Math.hypot(p[0] - q[0], p[1] - q[1]); }); least = len / 0.07; }
  const given = Number(b.secs), secs = Math.round(Math.min(3600, Math.max(least, Number.isFinite(given) ? given : 3600))), peeks = Math.min(99, Math.max(0, Math.round(Number(b.peeks) || 0)));
  const score = D.score(ch, b.shape, secs, peeks);
  const who = await hash([req.headers.get('cf-connecting-ip') || 'local', b.date, env.SALT || 'kerf'].join('|'));
  const hit = await db.prepare('INSERT INTO hits (day, who, n) VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET n = n + 1 RETURNING n').bind(b.date, who).first(); if (hit.n > PER_NETWORK) return [429, { error: 'Too many entries from your network today.' }];
  if (hit.n === 1) await db.prepare('DELETE FROM hits WHERE day < ?').bind(new Date((today() - 2) * 864e5).toISOString().slice(0, 10)).run();
  await db.prepare('INSERT INTO scores (day, player, name, score, secs, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (day, player) DO UPDATE SET name = excluded.name, secs = CASE WHEN excluded.score > score THEN excluded.secs ELSE secs END, at = CASE WHEN excluded.score > score THEN excluded.at ELSE at END, score = MAX(score, excluded.score)').bind(b.date, b.player, name, score, secs, Date.now()).run();
  seen.delete(b.date); return [200, { score, ...(await board(db, b.date, b.player)) }];
}

async function route(req, env) {
  const u = new URL(req.url), db = env.DB; if (!db) return [500, { error: 'The database is not connected. Check the DB binding.' }];
  if (req.method === 'POST' && u.pathname === '/score') return post(req, db, env);
  const m = /^\/day\/(\d{4}-\d\d-\d\d)$/.exec(u.pathname); if (req.method === 'GET' && m && !Number.isNaN(D.dayNumber(m[1]))) return [200, await board(db, m[1], u.searchParams.get('player'))];
  if (req.method === 'GET' && u.pathname === '/') return [200, { ok: true, game: 'Kerf', today: D.challenge(new Date().toISOString().slice(0, 10)).item.name }];
  return [404, { error: 'Not found.' }];
}

export default {
  async fetch(req, env) {
    const head = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': env.SITE || '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    // no more than 100 requests a minute from one network
    if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success) return new Response(JSON.stringify({ error: 'Too many requests. Try again in a minute.' }), { status: 429, headers: head });
    let out; try { out = await route(req.clone(), env); } catch (e) {
      // first run: make the tables, then try again
      if (/no such table/i.test(String(e))) { try { await env.DB.batch(SETUP.map((s) => env.DB.prepare(s))); out = await route(req, env); } catch (e2) { console.error(e2); out = [500, { error: 'The leaderboard had a problem. Try again.' }]; } }
      else { console.error(e); out = [500, { error: 'The leaderboard had a problem. Try again.' }]; }
    }
    return new Response(JSON.stringify(out[1]), { status: out[0], headers: head });
  },
};
