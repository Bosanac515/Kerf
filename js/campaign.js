/* Kerf: the old book. Twelve real objects to remake, in four chapters that each take something away. */
(function () {
  const K = window.K, IN = K.IN; const NS = 'http://www.w3.org/2000/svg';
  const mirror = (h) => h.concat(h.slice(1, -1).reverse().map(([x, y]) => [x, -y]));
  const flip = (h) => h.map(([x, y]) => [x, -y]);

  K.CHAPTERS = [
    { name: 'Follow the line', mode: 'line', how: 'The drawing is marked right on the wood. Learn the machines.', reward: 'Purpleheart on the lumber rack', wood: 'purple' },
    { name: 'Steady hands', mode: 'line', how: 'Still marked on the wood, but with smaller parts and tighter curves.', reward: 'Zebrawood on the lumber rack', wood: 'zebra' },
    { name: 'From memory', mode: 'memory', how: 'You see the line until your first cut. After that you can peek, but every peek costs you 2%.', reward: 'Bog oak on the lumber rack', wood: 'bog' },
    { name: 'By eye', mode: 'eye', how: 'No line at all. The drawing is pinned up beside you, and the rest is judgement.', reward: 'Gold leaf at the finishing bench', wood: null },
  ];

  const Q = (ch, id, kind, name, place, species, finish, pay, fact, shape) => Object.assign({ ch, id, kind, name, place, species, finish, pay, fact, mode: K.CHAPTERS[ch].mode }, shape);
  K.QUESTS = [
    Q(0, 'q-skate', 'saw', 'The first skateboard', 'California, 1950s', 'pine', 'red', 30, 'Surfers wanted something to ride when the sea was flat, so they fixed roller-skate wheels to a plank. This is the plank.', { inches: 24 }),
    Q(0, 'q-peg', 'turn', 'Shaker peg', 'New Lebanon, New York, 1820s', 'maple', 'stain', 32, 'The Shakers ran a rail of pegs around every room and hung up chairs, hats and brooms to keep the floor clear. Drawn at about twice real size.', { len: 8, prof: [[0, 0.4], [2.3, 0.4], [2.4, 0.7], [2.75, 0.72], [3.1, 0.5], [4.6, 0.38], [6.0, 0.52], [6.7, 0.92], [7.05, 1.02], [7.5, 0.9], [7.85, 0.55], [8, 0.3]] }),
    Q(0, 'q-dala', 'shape', 'Dala horse', 'Dalarna, Sweden, 1800s', 'pine', 'red', 46, 'Carved on winter nights as toys, and later traded for food and lodging. Red became the color everyone knows.', { pts: flip([[5.35, 1.5], [5.2, 2.2], [4.4, 3.2], [3.85, 4.4], [3.3, 3.9], [2.2, 3.0], [1.0, 1.9], [-1.0, 1.5], [-3.2, 1.95], [-4.4, 1.0], [-4.3, -1.2], [-4.6, -4.1], [-2.7, -4.1], [-2.0, -1.8], [0, -1.35], [1.3, -1.8], [1.6, -4.1], [3.5, -4.1], [3.3, -1.0], [3.5, 0.6], [4.0, 1.25], [4.8, 1.0]]) }),
    Q(1, 'q-paddle', 'shape', 'Beavertail paddle', 'Great Lakes, North America', 'cherry', 'oil', 48, 'The long rounded blade is called a beavertail, and it slips quietly through deep water. Drawn at about a quarter size.', { pts: mirror([[7.4, 0], [7.0, 1.3], [4.6, 2.2], [1.6, 1.6], [-0.8, 0.78], [-2.6, 0.55], [-5.4, 0.55], [-6.2, 1.0], [-7.1, 1.0], [-7.5, 0]]) }),
    Q(1, 'q-tenpin', 'turn', 'Bowling pin', 'New York, 1895', 'maple', 'oil', 46, 'In 1895 the bowling clubs finally agreed on one set of rules. Pins were maple then, and there is still maple under the plastic. Two-thirds size.', { len: 10, prof: [[0, 0.7], [0.3, 0.86], [1.5, 1.3], [3, 1.55], [4.4, 1.34], [5.8, 0.82], [6.7, 0.6], [7.6, 0.68], [8.8, 0.85], [9.5, 0.7], [9.85, 0.42], [10, 0.25]] }),
    Q(1, 'q-kokeshi', 'turn', 'Kokeshi doll', 'T\u014dhoku, Japan, 1800s', 'maple', 'oil', 50, 'Woodturners near the hot springs sold these to bathers as souvenirs. No arms and no legs, just a good line.', { len: 10, prof: [[0, 1.18], [0.3, 1.3], [3, 1.24], [5.4, 1.08], [6.0, 0.9], [6.35, 0.55], [6.6, 0.6], [7.0, 1.08], [7.6, 1.42], [8.2, 1.52], [8.8, 1.42], [9.4, 1.05], [9.8, 0.6], [10, 0.28]] }),
    Q(2, 'q-pawn', 'turn', 'Staunton pawn', 'London, 1849', 'walnut', 'oil', 42, 'Nathaniel Cooke registered the design, and the champion Howard Staunton lent it his name. It is still the shape used in tournaments.', { len: 8, prof: [[0, 1.5], [0.3, 1.58], [0.8, 1.52], [1.1, 1.12], [1.35, 1.14], [1.7, 1.24], [2.05, 0.95], [2.9, 0.66], [4.6, 0.46], [5.05, 0.52], [5.2, 0.98], [5.5, 1.0], [5.7, 0.52], [6.0, 0.72], [6.6, 1.02], [7.2, 0.9], [7.75, 0.52], [8, 0.25]] }),
    Q(2, 'q-bat', 'turn', 'The 1884 bat', 'Louisville, Kentucky, 1884', 'oak', 'oil', 52, 'The story goes that Bud Hillerich, seventeen, turned a new bat for Pete Browning, a star in a slump. Three hits in the next game. Half size, with oak standing in for ash.', { prof: [[0, 0.42], [0.25, 0.64], [0.55, 0.62], [1.0, 0.38], [2, 0.34], [6, 0.38], [10, 0.7], [13, 1.03], [16.2, 1.14], [17.2, 1.08], [17.8, 0.72], [18, 0.4]] }),
    Q(2, 'q-alaia', 'shape', 'Alaia surfboard', 'Hawai\u02bbi, 1800s', 'cherry', 'oil', 50, 'A thin board with no fin, ridden long before surfing left the islands. Koa was a favourite wood for them. Cherry stands in for it here.', { pts: mirror([[7.4, 0], [6.9, 1.25], [4.5, 2.2], [0, 2.4], [-4, 2.15], [-7.1, 1.75], [-7.4, 0]]) }),
    Q(3, 'q-windsor', 'turn', 'Windsor chair leg', 'Philadelphia, 1760s', 'maple', 'green', 40, 'Chairmakers turned these by the hundred, all from the same few cuts, then painted the finished chair green.', { prof: [[0, 0.5], [2.4, 0.74], [3.3, 0.46], [3.55, 0.76], [3.9, 0.76], [4.2, 0.48], [5.2, 0.8], [6.6, 1.12], [8.2, 0.86], [9.4, 0.46], [9.7, 0.82], [10.1, 0.82], [10.45, 0.46], [13.2, 0.84], [16, 0.52], [18, 0.4]] }),
    Q(3, 'q-doll', 'turn', 'Matryoshka doll', 'Moscow, 1890', 'pine', 'red', 54, 'Vasily Zvyozdochkin turned the first set and Sergey Malyutin painted it. In 1900 it won a bronze medal in Paris.', { len: 9, prof: [[0, 1.22], [0.35, 1.4], [1.6, 1.58], [3, 1.62], [4.8, 1.42], [5.9, 1.12], [6.4, 1.1], [7.1, 1.2], [7.9, 1.06], [8.5, 0.72], [8.85, 0.4], [9, 0.25]] }),
    Q(3, 'q-violin', 'shape', 'Violin back', 'Cremona, Italy, 1700s', 'maple', 'stain', 78, 'The back of a violin is maple, as it was in Stradivari\u2019s shop. Every curve here is there for the sound, or for the bow.', { pts: mirror([[7.0, 0], [6.7, 1.6], [5.2, 3.15], [3.5, 3.2], [2.4, 2.75], [1.95, 2.95], [1.5, 2.5], [0.2, 2.15], [-1.4, 2.45], [-1.95, 3.15], [-2.6, 3.1], [-4.0, 4.05], [-5.8, 3.5], [-6.8, 1.8], [-7.0, 0]]) }),
  ];
  K.stars = (q) => (q >= 0.94 ? 3 : q >= 0.8 ? 2 : q >= 0.5 ? 1 : 0);
  K.questJob = (q) => ({ prod: q.id, species: q.species, finish: q.finish, who: q.place, note: q.fact, pay: K.payFor(q, q.species), quest: true, peeks: 0 });

  /* ---------- working drawings, made from the same numbers the machines use ---------- */
  const svg = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const turned = (R, len) => { const n = R.length - 1, up = [], dn = []; for (let i = 0; i <= n; i += 2) { const x = ((i / n - 0.5) * len) / IN, r = R[i] / IN; up.push(`${x.toFixed(2)},${(-r).toFixed(2)}`); dn.unshift(`${x.toFixed(2)},${r.toFixed(2)}`); } return up.concat(dn).join(' '); };
  const shape = (P) => P.map((a) => `${(a[0] / IN).toFixed(2)},${(a[1] / IN).toFixed(2)}`).join(' ');
  const poly = (pr) => (pr.kind === 'turn' ? turned(K.profile(pr), (pr.len || 18) * IN) : pr.kind === 'shape' ? shape(K.outline(pr, 160)) : `${-pr.inches / 2},-5 ${pr.inches / 2},-5 ${pr.inches / 2},5 ${-pr.inches / 2},5`);
  K.drawing = function (pr, dims = true) {
    const L = pr.kind === 'turn' ? pr.len || 18 : pr.kind === 'saw' ? pr.inches : 15.4, H = pr.kind === 'turn' ? Math.max(...pr.prof.map((p) => p[1])) * 2 : pr.kind === 'saw' ? 10 : 9; const w = L * 1.16, h = Math.max(H + L * 0.3, w * 0.56), s = w / 100;
    const e = svg('svg', { viewBox: `${-w / 2} ${-h / 2} ${w} ${h}`, class: 'draw', role: 'img', 'aria-label': 'Drawing of ' + pr.name });
    svg('polygon', { points: poly(pr), class: 'o', 'stroke-width': s * 0.75 }, e); svg('line', { x1: -w / 2 + s * 3, x2: w / 2 - s * 3, y1: 0, y2: 0, class: 'c', 'stroke-width': s * 0.3, 'stroke-dasharray': `${s * 4} ${s} ${s} ${s}` }, e);
    if (dims) { const y = H / 2 + L * 0.055, d = (a) => svg('line', { ...a, class: 'c', 'stroke-width': s * 0.35 }, e), x0 = pr.kind === 'shape' ? Math.min(...pr.pts.map((p) => p[0])) : -L / 2, x1 = pr.kind === 'shape' ? Math.max(...pr.pts.map((p) => p[0])) : L / 2, real = x1 - x0; d({ x1: x0, x2: x1, y1: y, y2: y }); for (const x of [x0, x1]) d({ x1: x, x2: x, y1: y - s * 2, y2: y + s * 2 }); const t = svg('text', { x: (x0 + x1) / 2, y: y + s * 7, 'text-anchor': 'middle', 'font-size': s * 6.4 }, e); t.textContent = K.frac(real) + ' in'; }
    return e;
  };
  // your piece laid over the drawing
  K.compare = function (pr, data) {
    if (pr.kind === 'saw') return null; const L = pr.kind === 'turn' ? pr.len || 18 : 15.8, H = pr.kind === 'turn' ? Math.max(...pr.prof.map((p) => p[1])) * 2.5 : 9.4, w = L * 1.06, s = w / 100, e = svg('svg', { viewBox: `${-w / 2} ${-H / 2} ${w} ${H}`, class: 'compare', role: 'img', 'aria-label': 'Your piece over the drawing' });
    svg('polygon', { points: poly(pr), class: 't' }, e); svg('polygon', { points: pr.kind === 'turn' ? turned(data.R, data.len) : shape(data.poly.filter((_, i) => i % 2 === 0)), class: 'y', 'stroke-width': s * 0.8 }, e); return e;
  };
  K.starRow = function (n, big) { const e = svg('svg', { viewBox: '0 0 64 20', class: 'stars' + (big ? ' big' : ''), role: 'img', 'aria-label': n + ' of 3 stars' }); for (let i = 0; i < 3; i++) { let p = ''; for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * Math.PI - Math.PI / 2, r = k % 2 ? 4 : 9.4; p += `${(10 + i * 22 + Math.cos(a) * r).toFixed(1)},${(10.6 + Math.sin(a) * r).toFixed(1)} `; } svg('polygon', { points: p, class: i < n ? 'on' : '' }, e); } return e; };
})();
