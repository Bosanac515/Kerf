// Made by build.mjs from ../js/daily-core.js and src/handler.js. Edit those, then run: node build.mjs
/* Kerf: the daily challenge. Drawings, rules and scoring.
   This file has no 3D code in it, because the leaderboard server runs exactly the same file to check scores.
   If you change it, rebuild the server too (see server/README.md). */
(function (root) {
  const IN = 0.0254, N = 176; // metres in an inch, rings along a turned piece
  const up = (pts) => pts.map(([x, y]) => [x, -y]); // drawn with y up, stored with z down
  const both = (h) => h.concat(h.slice(1, -1).reverse().map(([x, y]) => [x, -y])); // mirror a half outline
  const star = () => { const p = []; for (let i = 0; i < 10; i++) { const a = ((18 - i * 36) * Math.PI) / 180, r = i % 2 ? 1.95 : 4.35; p.push([Math.cos(a) * r, Math.sin(a) * r - 0.2]); } return p; };

  /* ---------- a month of drawings. Sizes in inches. prof = [distance along, radius]; pts = outline ---------- */
  const T = (id, name, len, prof) => ({ id: 'd-' + id, kind: 'turn', name, len, prof });
  const S = (id, name, pts) => ({ id: 'd-' + id, kind: 'shape', name, pts });
  const ITEMS = [
    T('dipper', 'Honey dipper', 12, [[0, 0.45], [0.2, 0.85], [0.5, 0.85], [0.65, 0.45], [0.95, 0.45], [1.1, 1.05], [1.4, 1.05], [1.55, 0.45], [1.85, 0.45], [2, 1.15], [2.3, 1.15], [2.45, 0.45], [2.75, 0.45], [2.9, 1.05], [3.2, 1.05], [3.35, 0.45], [3.65, 0.45], [3.8, 0.85], [4.1, 0.85], [4.3, 0.4], [5, 0.33], [10.4, 0.36], [11.3, 0.58], [11.8, 0.45], [12, 0.25]]),
    S('whale', 'Whale', up([[7, 0.2], [6.2, 2.3], [3.4, 3.2], [0, 2.5], [-3, 1.2], [-4.9, 1.1], [-5.8, 2.6], [-7.2, 3.7], [-7.0, 1.8], [-6.2, -0.3], [-4.5, -1.7], [-1, -2.7], [3, -2.8], [6, -1.7]])),
    T('queen', 'Chess queen', 10, [[0, 1.5], [0.3, 1.58], [0.8, 1.5], [1.15, 1.05], [1.5, 1.22], [1.9, 0.95], [3, 0.66], [5.4, 0.48], [6, 0.56], [6.2, 1.02], [6.5, 1.02], [6.75, 0.6], [7.6, 0.8], [8.6, 1.2], [8.85, 1.1], [9.1, 0.55], [9.4, 0.45], [9.7, 0.45], [10, 0.25]]),
    S('heart', 'Heart', up([[4.4, 1.5], [3.9, 3.1], [2.3, 3.8], [0.8, 3.1], [0, 1.9], [-0.8, 3.1], [-2.3, 3.8], [-3.9, 3.1], [-4.4, 1.5], [-3.5, -0.8], [-1.6, -2.8], [0, -4.1], [1.6, -2.8], [3.5, -0.8]])),
    T('top', 'Spinning top', 6, [[0, 0.25], [0.35, 0.3], [0.9, 0.62], [1.9, 1.4], [2.4, 1.6], [2.9, 1.5], [3.4, 0.9], [3.7, 0.4], [4.2, 0.3], [5.2, 0.32], [5.7, 0.45], [6, 0.3]]),
    S('duck', 'Duck', up([[5.7, 2.2], [4.5, 2.7], [3.9, 3.7], [2.6, 4.1], [1.4, 3.5], [1.1, 2.1], [0.4, 1.1], [-1.6, 1.0], [-4.2, 1.8], [-6.0, 2.9], [-6.2, 1.2], [-5.3, -1.2], [-3, -2.9], [0, -3.4], [2.4, -2.7], [3.6, -1.0], [3.5, 0.7], [3.8, 1.4], [4.8, 1.6]])),
    T('goblet', 'Goblet', 9, [[0, 1.45], [0.3, 1.5], [0.7, 1.0], [1.2, 0.45], [2.4, 0.34], [3.2, 0.55], [3.5, 0.55], [4, 0.38], [4.6, 0.75], [5.4, 1.32], [6.8, 1.5], [8.4, 1.34], [9, 1.28]]),
    S('cat', 'Sitting cat', up([[3.8, 1.9], [3.4, 2.9], [3.3, 4.3], [2.5, 3.6], [1.6, 3.6], [0.9, 4.35], [0.6, 3.0], [0.1, 1.7], [-1.6, 0.2], [-2.8, -2.0], [-4.2, -2.5], [-5.2, -1.2], [-6.1, -1.5], [-5.6, -3.4], [-3.4, -4.2], [1.4, -4.2], [3.0, -4.1], [3.1, -3.5], [2.2, -3.0], [2.1, -1], [2.7, 0.8]])),
    T('acorn', 'Acorn finial', 8, [[0, 0.6], [1.3, 0.6], [1.45, 1.1], [1.85, 1.1], [2.1, 0.55], [2.6, 0.5], [3.0, 1.25], [3.7, 1.5], [4.1, 1.42], [4.3, 1.2], [5.4, 1.22], [6.6, 0.95], [7.4, 0.5], [7.7, 0.25], [8, 0.25]]),
    S('key', 'Old key', up([[7.2, 0], [6.5, 1.7], [4.8, 2.4], [3.1, 1.7], [2.4, 0.75], [1.4, 0.58], [-5, 0.58], [-6.9, 0.5], [-7.2, 0], [-7.0, -0.7], [-6.8, -2.3], [-5.6, -2.4], [-5.3, -1.4], [-4.5, -1.4], [-4.3, -2.3], [-3.2, -2.3], [-2.9, -0.9], [-2.0, -0.58], [1.4, -0.58], [2.4, -0.75], [3.1, -1.7], [4.8, -2.4], [6.5, -1.7]])),
    T('lighthouse', 'Lighthouse', 12, [[0, 1.5], [0.6, 1.5], [0.8, 1.2], [4, 0.95], [8.2, 0.7], [8.4, 1.05], [8.8, 1.05], [9.0, 0.6], [10, 0.6], [10.15, 0.9], [10.4, 0.85], [11.3, 0.4], [11.6, 0.25], [12, 0.25]]),
    S('mitten', 'Mitten', up([[6.7, 0.7], [6.0, 2.4], [4, 3.1], [0, 3.0], [-3.4, 2.4], [-6.7, 2.6], [-7.0, 0.1], [-6.7, -2.3], [-3.4, -2.1], [-2.1, -2.5], [-0.6, -3.9], [1.2, -4.1], [2.0, -3.2], [1.4, -2.0], [2.4, -1.5], [4.6, -1.5], [6.2, -0.8]])),
    T('cone', 'Ice cream cone', 9, [[0, 0.25], [0.3, 0.32], [5.2, 1.12], [5.5, 1.3], [5.9, 1.3], [6.05, 1.18], [6.5, 1.45], [7.3, 1.5], [8.2, 1.12], [8.75, 0.6], [9, 0.25]]),
    S('star', 'Star', star().map(([x, y]) => [x, -y])),
    T('bulb', 'Light bulb', 8, [[0, 0.3], [0.3, 0.55], [0.6, 0.72], [1, 0.62], [1.4, 0.74], [1.8, 0.62], [2.2, 0.74], [2.6, 0.66], [3.4, 0.85], [4.8, 1.4], [5.8, 1.6], [6.8, 1.42], [7.6, 0.85], [8, 0.25]]),
    S('rabbit', 'Rabbit', up([[4.4, 0.8], [3.9, 1.8], [3.0, 2.3], [2.8, 3.3], [2.4, 4.4], [1.6, 4.2], [1.5, 2.9], [0.9, 1.9], [-0.8, 1.2], [-2.9, 0.3], [-4.2, -1.4], [-5.1, -1.9], [-5.6, -2.8], [-4.8, -3.6], [-3.4, -4.2], [1.8, -4.2], [3.1, -4.0], [3.0, -3.4], [2.0, -3.0], [2.1, -1.8], [2.7, -0.6], [3.6, 0.0]])),
    T('hourglass', 'Hourglass', 9, [[0, 1.55], [0.6, 1.55], [0.75, 1.2], [1.4, 1.42], [2.6, 1.3], [3.8, 0.7], [4.5, 0.3], [5.2, 0.7], [6.4, 1.3], [7.6, 1.42], [8.25, 1.2], [8.4, 1.55], [9, 1.55]]),
    S('boot', 'Work boot', up([[6.5, -2.4], [5.7, -0.9], [3.4, -0.2], [1.7, 0.7], [1.2, 2.2], [1.3, 4.2], [-3.4, 4.2], [-3.2, 1.2], [-3.9, -1.4], [-3.9, -4.1], [-1.5, -4.1], [-1.1, -3.5], [0.6, -3.5], [1.4, -4.1], [4.5, -4.1], [6.4, -3.7]])),
    T('pear', 'Pear', 7, [[0, 0.3], [0.2, 0.75], [1, 1.35], [2, 1.56], [3, 1.42], [4.1, 0.98], [5, 0.78], [5.6, 0.62], [5.95, 0.28], [6.6, 0.25], [7, 0.3]]),
    S('moon', 'Crescent moon', up([[2.4, 3.6], [0.6, 4.2], [-1.6, 3.8], [-3.5, 2.3], [-4.2, 0], [-3.5, -2.3], [-1.6, -3.8], [0.6, -4.2], [2.4, -3.6], [0.9, -3.0], [-0.5, -1.8], [-1.0, 0], [-0.5, 1.8], [0.9, 3.0]])),
    T('rook', 'Chess rook', 8, [[0, 1.5], [0.3, 1.58], [0.8, 1.5], [1.15, 1.05], [1.5, 1.2], [1.9, 0.9], [3.2, 0.78], [5.4, 0.72], [5.6, 1.1], [5.95, 1.1], [6.15, 0.85], [6.5, 1.15], [7.7, 1.2], [8, 1.2]]),
    S('uke', 'Ukulele body', both([[7.0, 0], [6.5, 1.9], [4.6, 2.75], [2.8, 2.4], [1.2, 2.1], [-0.6, 2.5], [-3.2, 3.8], [-5.8, 3.4], [-7.1, 1.6], [-7.3, 0]])),
    T('mushroom', 'Mushroom', 6, [[0, 0.75], [0.4, 0.85], [1.6, 0.6], [3, 0.55], [3.25, 0.7], [3.4, 1.5], [3.7, 1.6], [4.4, 1.5], [5.2, 1.08], [5.8, 0.5], [6, 0.25]]),
    S('pine', 'Pine tree', up([[4.0, -2.8], [2.3, -0.9], [3.1, -0.7], [1.6, 1.1], [2.2, 1.4], [0, 4.3], [-2.2, 1.4], [-1.6, 1.1], [-3.1, -0.7], [-2.3, -0.9], [-4.0, -2.8], [-1.0, -2.9], [-0.9, -4.2], [0.9, -4.2], [1.0, -2.9]])),
    T('snowman', 'Snowman', 10, [[0, 0.7], [0.5, 1.2], [1.7, 1.58], [3, 1.3], [3.7, 0.9], [4.2, 1.05], [5.1, 1.25], [6, 1.0], [6.45, 0.65], [6.9, 0.82], [7.5, 0.95], [8.1, 0.75], [8.3, 1.05], [8.5, 1.05], [8.65, 0.62], [9.9, 0.6], [10, 0.5]]),
    S('boat', 'Sailboat', up([[5.9, -1.8], [4.4, -3.8], [-3.8, -3.8], [-5.5, -1.8], [-1.0, -1.7], [-0.7, -1.2], [-3.9, -0.9], [-2.2, 1.6], [0.2, 4.3], [0.8, 3.9], [0.7, 1], [0.8, -1.7]])),
    T('bell', 'Hand bell', 10, [[0, 1.6], [0.3, 1.58], [1.2, 1.2], [2.8, 0.98], [3.8, 0.7], [4.1, 0.3], [4.4, 0.55], [4.8, 0.55], [5.1, 0.34], [6.8, 0.52], [8.4, 0.62], [9.4, 0.46], [10, 0.3]]),
    S('elephant', 'Elephant', up([[6.6, -2.3], [6.3, -0.5], [5.9, 1.6], [4.6, 3.1], [2.6, 3.2], [1.0, 2.7], [-1.5, 3.0], [-4.2, 2.4], [-5.6, 0.6], [-5.7, -1.8], [-5.6, -4.1], [-3.4, -4.1], [-3.1, -2.1], [-1.5, -1.6], [0.8, -1.9], [1.0, -4.1], [3.2, -4.1], [3.3, -1.5], [4.1, -0.6], [4.9, -0.9], [5.3, -2.2], [5.6, -3.0], [6.4, -3.1]])),
    T('rocket', 'Rocket', 12, [[0, 0.9], [0.5, 1.05], [0.9, 0.75], [1.2, 1.35], [2.2, 1.45], [2.6, 1.1], [5, 1.22], [7.4, 1.15], [9.4, 0.85], [11, 0.45], [11.7, 0.25], [12, 0.25]]),
    S('mug', 'Coffee mug', up([[5.4, 0.9], [4.9, 2.5], [2.9, 2.9], [2.6, 3.9], [-4.4, 3.9], [-4.5, 0], [-4.3, -3.7], [-3.6, -4.1], [1.9, -4.1], [2.6, -3.7], [2.7, -1.6], [4.1, -1.3], [5.2, -0.4]])),
    T('gavel', 'Gavel', 8, [[0, 1.05], [0.35, 1.25], [1.2, 1.3], [1.35, 1.05], [1.6, 1.05], [1.75, 1.35], [4, 1.5], [6.25, 1.35], [6.4, 1.05], [6.65, 1.05], [6.8, 1.3], [7.65, 1.25], [8, 1.05]]),
  ];

  /* one rule for each day of the week, Sunday first */
  const RULES = [
    { id: 'line', name: 'Follow the line', how: 'The drawing is marked on the wood. No tricks today.' },
    { id: 'memory', name: 'From memory', how: 'The line disappears at your first cut. Each peek costs 25 points.' },
    { id: 'clock', name: 'Beat the clock', how: 'The machine stops 60 seconds after your first cut.' },
    { id: 'dark', name: 'Power cut', how: 'The lights are out. You have a flashlight, and it points where you point.' },
    { id: 'eye', name: 'By eye', how: 'No line. The drawing is pinned up beside you.' },
    { id: 'mirror', name: 'Mirror day', how: 'Left is right. Your mouse works backwards from side to side.' },
    { id: 'race', name: 'Race day', how: 'Every second after the first 20 costs 3 points. Fast or tidy, you choose.' },
  ];
  const WOODS = ['cherry', 'maple', 'walnut', 'pine', 'padauk', 'oak'];

  const dayNumber = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); if (!m) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).toISOString().slice(0, 10) === d ? t / 864e5 : NaN; };
  const mod = (a, b) => ((a % b) + b) % b;
  // the same date gives everyone the same challenge
  function challenge(date) { const n = dayNumber(date); return { date, n, item: ITEMS[mod(n, ITEMS.length)], rule: RULES[mod(n + 4, 7)], wood: WOODS[mod(n, WOODS.length)] }; }

  /* ---------- geometry, shared by every drawing in the game ---------- */
  function slopes(p) { const n = p.length, h = [], d = [], m = []; for (let i = 0; i < n - 1; i++) { h.push(p[i + 1][0] - p[i][0]); d.push((p[i + 1][1] - p[i][1]) / h[i]); } for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i] + h[i - 1])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]); m[0] = d[0]; m[n - 1] = d[n - 2]; return m; }
  // radius in metres at x inches: a smooth curve through the points that never overshoots them
  function radiusAt(o, x) { const p = o.prof, m = o._m || (o._m = slopes(p)); let k = 0; while (k < p.length - 2 && x > p[k + 1][0]) k++; const h = p[k + 1][0] - p[k][0], t = Math.max(0, Math.min(1, (x - p[k][0]) / h)), t2 = t * t, t3 = t2 * t; return ((2 * t3 - 3 * t2 + 1) * p[k][1] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * p[k + 1][1] + (t3 - t2) * h * m[k + 1]) * IN; }
  function profile(o) { const L = o.len || 18, a = []; for (let i = 0; i <= N; i++) a.push(radiusAt(o, (i / N) * L)); return a; }
  // closed centripetal Catmull-Rom curve through the points, then evenly spaced along its length. Metres.
  function outline(o, n = 240) {
    const P = o.pts, L = P.length, dense = [], per = 40;
    for (let i = 0; i < L; i++) { const a = P[(i + L - 1) % L], b = P[i], c = P[(i + 1) % L], d = P[(i + 2) % L]; const q = (u, v) => Math.max(1e-4, Math.sqrt(Math.hypot(u[0] - v[0], u[1] - v[1]))), t0 = q(a, b), t1 = q(b, c), t2 = q(c, d);
      const tan = (k) => { let m1 = (b[k] - a[k]) / t0 - (c[k] - a[k]) / (t0 + t1) + (c[k] - b[k]) / t1, m2 = (c[k] - b[k]) / t1 - (d[k] - b[k]) / (t1 + t2) + (d[k] - c[k]) / t2; return [m1 * t1, m2 * t1]; }, X = tan(0), Y = tan(1);
      for (let s = 0; s < per; s++) { const t = s / per, u = t * t, v = u * t, h = (k, m) => (2 * v - 3 * u + 1) * b[k] + (v - 2 * u + t) * m[0] + (-2 * v + 3 * u) * c[k] + (v - u) * m[1]; dense.push([h(0, X) * IN, h(1, Y) * IN]); } }
    dense.push(dense[0]); const at = [0]; for (let i = 1; i < dense.length; i++) at.push(at[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const total = at[at.length - 1], out = []; let k = 0; for (let i = 0; i < n; i++) { const g = (i / n) * total; while (at[k + 1] < g) k++; const t = (g - at[k]) / (at[k + 1] - at[k] || 1); out.push([dense[k][0] + (dense[k + 1][0] - dense[k][0]) * t, dense[k][1] + (dense[k + 1][1] - dense[k][1]) * t]); } return out;
  }
  // average distance from the points of A to the closed line through B
  function gap(A, B) {
    let s = 0; const n = B.length; for (const a of A) { let m = 1; for (let i = 0; i < n; i++) { const p = B[i], q = B[i + 1 === n ? 0 : i + 1], dx = q[0] - p[0], dy = q[1] - p[1], ax = a[0] - p[0], ay = a[1] - p[1]; let t = (ax * dx + ay * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const u = ax - t * dx, v = ay - t * dy, d = u * u + v * v; if (d < m) m = d; } s += Math.sqrt(m); } return s / A.length;
  }

  /* ---------- scoring ---------- */
  // A made piece travels as whole numbers, in hundredths of a millimetre.
  // turned: N + 1 radii. shaped: x, z, x, z... around the outline.
  function pack(kind, data) { const r = (v) => Math.round(v * 1e5); if (kind === 'turn') return Array.from(data, r); const k = Math.max(1, Math.ceil(data.length / 220)), o = []; for (let i = 0; i < data.length; i += k) o.push(r(data[i][0]), r(data[i][1])); return o; }
  function valid(item, s) { if (!Array.isArray(s) || !s.every((v) => Number.isInteger(v))) return false; if (item.kind === 'turn') return s.length === N + 1 && s.every((v) => v >= 400 && v <= 6000); return s.length >= 48 && s.length <= 480 && s.length % 2 === 0 && s.every((v, i) => Math.abs(v) <= (i % 2 ? 12800 : 20500)); }
  // average distance from the drawing, in millimetres
  function error(item, s) { if (item.kind === 'turn') { const t = profile(item); let e = 0; for (let i = 0; i <= N; i++) e += Math.abs(s[i] / 1e5 - t[i]); return (e / (N + 1)) * 1000; } const P = []; for (let i = 0; i < s.length; i += 2) P.push([s[i] / 1e5, s[i + 1] / 1e5]); return Math.max(gap(P, outline(item, 300)), gap(outline(item, 160), P)) * 1000; }
  // five marks for the shared result, left to right along the piece: 2 good, 1 near, 0 off
  function marks(item, s) { const n = 5, sum = Array(n).fill(0), cnt = Array(n).fill(0); if (item.kind === 'turn') { const t = profile(item); for (let i = 0; i <= N; i++) { const k = Math.min(n - 1, Math.floor((i / (N + 1)) * n)); sum[k] += Math.abs(s[i] / 1e5 - t[i]); cnt[k]++; } } else { const P = []; for (let i = 0; i < s.length; i += 2) P.push([s[i] / 1e5, s[i + 1] / 1e5]); const o = outline(item, 160), x0 = Math.min(...o.map((a) => a[0])), x1 = Math.max(...o.map((a) => a[0])); for (const a of o) { const k = Math.min(n - 1, Math.floor(((a[0] - x0) / (x1 - x0)) * n)); sum[k] += gap([a], P); cnt[k]++; } } return sum.map((v, i) => { const e = (v / Math.max(1, cnt[i])) * 1000; return e < 1.5 ? 2 : e < 4 ? 1 : 0; }); }
  function score(ch, s, secs, peeks) { const e = error(ch.item, s); let p = 1000 * Math.exp(-Math.max(0, e - 0.15) / 4); if (ch.rule.id === 'memory') p -= 25 * peeks; if (ch.rule.id === 'race') p -= 3 * Math.max(0, secs - 20); return Math.max(0, Math.round(p)); }

  root.KerfDaily = { ITEMS, RULES, WOODS, N, IN, challenge, dayNumber, radiusAt, profile, outline, gap, pack, valid, error, marks, score };
})(typeof globalThis !== 'undefined' ? globalThis : window);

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
