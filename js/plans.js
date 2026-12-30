/* Kerf: printable plans. Page one is the measured drawing. After that, full-size templates you can cut out and use. */
(function () {
  const K = window.K, IN = K.IN, NS = 'http://www.w3.org/2000/svg'; const el = (...a) => K.ui.el(...a);
  const svg = (t, a, p, text) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (text !== undefined) e.textContent = text; if (p) p.append(e); return e; };
  const PW = 9.8, PH = 6.3; // printable inches used on each page: fits Letter and A4, landscape
  const dia = (v) => K.frac(v * 2) + ' in';

  // a saved piece or a drawing, as plain inches
  function shapeOf(o) {
    if (o.pr) { const p = o.pr; return p.kind === 'turn' ? { kind: 'turn', len: p.len || 18, R: Array.from(K.profile(p), (r) => r / IN) } : p.kind === 'shape' ? { kind: 'shape', P: K.outline(p, 240).map((q) => [q[0] / IN, q[1] / IN]), t: 1.25 } : { kind: 'board', len: p.inches, w: p.stock === 'strip' ? 5 : 10, t: p.stock === 'strip' ? 0.75 : 1.25 }; }
    const d = o.data; return d.R ? { kind: 'turn', len: d.len / IN, R: d.R.map((r) => Math.min(r, 1.625 * IN) / IN) } : d.poly ? { kind: 'shape', P: d.poly.map((q) => [q[0] / IN, q[1] / IN]), t: d.t ? d.t / IN : 1.25 } : { kind: 'board', len: d.len / IN, w: (d.w || (d.form === 'strip' ? 5 : 10) * IN) / IN, t: d.t ? d.t / IN : d.form === 'strip' ? 0.75 : 1.25 };
  }
  const path = (s) => (s.kind === 'turn' ? (() => { const n = s.R.length - 1, a = [], b = []; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * s.len; a.push([x, -s.R[i]]); b.unshift([x, s.R[i]]); } return a.concat(b); })() : s.kind === 'shape' ? s.P : [[-s.len / 2, -s.w / 2], [s.len / 2, -s.w / 2], [s.len / 2, s.w / 2], [-s.len / 2, s.w / 2]]);
  const box = (P) => { const x = P.map((p) => p[0]), y = P.map((p) => p[1]); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };
  const pts = (P) => P.map((p) => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(' ');
  // the places on a turned piece worth measuring: both ends, every peak, valley and shoulder
  function stops(s) {
    const R = s.R, n = R.length - 1, near = 0.3, c = [], mid = (i) => { let a = i, b = i; while (a > 0 && Math.abs(R[a - 1] - R[i]) < 0.004) a--; while (b < n && Math.abs(R[b + 1] - R[i]) < 0.004) b++; return (a + b) >> 1; };
    let dir = 0, hi = 0, lo = 0; for (let i = 1; i <= n; i++) { if (R[i] > R[hi]) hi = i; if (R[i] < R[lo]) lo = i; if (dir >= 0 && R[hi] - R[i] > 0.02) { if (hi) c.push(mid(hi)); dir = -1; lo = i; hi = i; } else if (dir <= 0 && R[i] - R[lo] > 0.02) { if (lo) c.push(mid(lo)); dir = 1; hi = i; lo = i; } }
    for (let i = 3; i < n - 3; i++) if (Math.abs(R[i] - R[i - 3]) < 0.004 && Math.abs(R[i + 3] - R[i]) > 0.03) c.push(i); // where a straight part ends
    const a = [0, n]; for (const i of c) if (a.every((k) => (Math.abs(i - k) / n) * s.len > near)) a.push(i); return a.sort((p, q) => p - q).map((i) => ({ x: (i / n) * s.len, r: R[i] }));
  }

  // saw lines for dovetails: [end x, y, baseline x, y]. The strips between the tails are waste
  const tails = (xEnd, dir) => K.DOVETAIL.cuts.map(([c, k]) => [xEnd, c, xEnd + dir * K.DOVETAIL.t, c + k * K.DOVETAIL.slope * K.DOVETAIL.t]);
  function drawTails(e, xEnd, dir, sw) { const D = K.DOVETAIL, t = tails(xEnd, dir), xb = xEnd + dir * D.t, edge = (y) => [xEnd, y, xb, y]; const all = [edge(-D.w / 2), ...t, edge(D.w / 2)]; for (let i = 0; i < all.length; i += 2) { const a = all[i], b = all[i + 1]; svg('polygon', { points: `${a[0]},${a[1]} ${a[2]},${a[3]} ${b[2]},${b[3]} ${b[0]},${b[1]}`, class: 'waste' }, e); } t.forEach((q) => svg('line', { x1: q[0], y1: q[1], x2: q[2], y2: q[3], class: 'pl', 'stroke-width': sw }, e)); svg('line', { x1: xb, x2: xb, y1: -D.w / 2, y2: D.w / 2, class: 'cl', 'stroke-width': sw }, e); }

  function figure(s, holes, k = 1, dt) {
    const P = path(s), b = box(P), w = b.x1 - b.x0, h = b.y1 - b.y0, turn = s.kind === 'turn', u = Math.max(w / (100 / k - 16), h / (52 / k - 12)), L = 8, T = turn ? 8 : 1.5, B = 9.5, e = svg('svg', { viewBox: `${b.x0 - u * L} ${b.y0 - u * T} ${w + u * L * 2} ${h + u * (T + B)}`, class: 'plan-fig' }); if (dt) { drawTails(e, b.x0, 1, u * 0.2); drawTails(e, b.x1, -1, u * 0.2); } svg('polygon', { points: pts(P), class: 'pl', 'stroke-width': u * 0.32 }, e);
    const dim = (x1, y1, x2, y2, t, vert) => { const g = svg('g', { class: 'dm', 'stroke-width': u * 0.16 }, e), k = u * 0.9; svg('line', { x1, y1, x2, y2 }, g); for (const [x, y] of [[x1, y1], [x2, y2]]) vert ? svg('line', { x1: x - k, x2: x + k, y1: y, y2: y }, g) : svg('line', { x1: x, x2: x, y1: y - k, y2: y + k }, g); const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2; svg('text', { x: vert ? cx - u * 1.4 : cx, y: vert ? cy : cy + u * 3.6, 'font-size': u * 2.8, 'text-anchor': 'middle', transform: vert ? `rotate(-90 ${cx - u * 1.4} ${cy})` : '' }, g, t); };
    dim(b.x0, b.y1 + u * 4.5, b.x1, b.y1 + u * 4.5, K.frac(w) + ' in');
    if (s.kind === 'turn') { svg('line', { x1: b.x0 - u * 3, x2: b.x1 + u * 3, y1: 0, y2: 0, class: 'cl', 'stroke-width': u * 0.14, 'stroke-dasharray': `${u * 3} ${u} ${u} ${u}` }, e); const free = [-99, -99]; stops(s).forEach((q) => { const x = q.x - s.len / 2, t = K.frac(q.r * 2), half = u * (t.length * 0.52 + 0.5), row = x - half > free[0] ? 0 : x - half > free[1] ? 1 : -1; if (row < 0) return; free[row] = x + half; const y = b.y0 - u * (row ? 4.6 : 1.8); svg('line', { x1: x, x2: x, y1: -q.r, y2: y + u * 0.4, class: 'cl', 'stroke-width': u * 0.12 }, e); svg('text', { x, y, 'font-size': u * 2.1, 'text-anchor': 'middle', class: 'tx' }, e, K.frac(q.r * 2)); }); } else dim(b.x0 - u * 3.6, b.y0, b.x0 - u * 3.6, b.y1, K.frac(h) + ' in', true);
    (holes || []).forEach((q) => { svg('circle', { cx: q[0], cy: q[1], r: q[2] / 2, class: 'pl', 'stroke-width': u * 0.25 }, e); svg('path', { d: `M${q[0] - q[2]} ${q[1]}H${q[0] + q[2]}M${q[0]} ${q[1] - q[2]}V${q[1] + q[2]}`, class: 'cl', 'stroke-width': u * 0.14 }, e); }); return e;
  }
  // full-size pages. Neighbouring pages meet at their frames
  function tiles(name, s, holes) {
    if (s.kind === 'board' && !holes) return []; const P = path(s), b = box(P), m = 0.3, w = b.x1 - b.x0 + m * 2, h = b.y1 - b.y0 + m * 2, nx = Math.ceil(w / PW - 0.001), ny = Math.ceil(h / PH - 0.001), ox = b.x0 - m - (nx * PW - w) / 2, oy = b.y0 - m - (ny * PH - h) / 2, out = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = ox + i * PW, Y = oy + j * PH, sh = el('section', 'sheet'), e = svg('svg', { viewBox: `${X} ${Y} ${PW} ${PH}`, width: PW + 'in', height: PH + 'in', class: 'tile' }); svg('rect', { x: X, y: Y, width: PW, height: PH, class: 'fr' }, e); svg('polygon', { points: pts(P), class: 'pl', 'stroke-width': 0.02 }, e); if (s.kind === 'turn') { svg('line', { x1: b.x0 - 0.2, x2: b.x1 + 0.2, y1: 0, y2: 0, class: 'cl', 'stroke-width': 0.01, 'stroke-dasharray': '.3 .08 .08 .08' }, e); stops(s).forEach((q) => { const x = q.x - s.len / 2; svg('line', { x1: x, x2: x, y1: -q.r, y2: q.r, class: 'cl', 'stroke-width': 0.008 }, e); svg('text', { x: x + 0.04, y: 0.17, 'font-size': 0.13, class: 'tx' }, e, dia(q.r)); }); }
      (holes || []).forEach((q) => { svg('circle', { cx: q[0], cy: q[1], r: q[2] / 2, class: 'pl', 'stroke-width': 0.015 }, e); svg('path', { d: `M${q[0] - q[2]} ${q[1]}H${q[0] + q[2]}M${q[0]} ${q[1] - q[2]}V${q[1] + q[2]}`, class: 'cl', 'stroke-width': 0.01 }, e); });
      const id = String.fromCharCode(65 + i) + (j + 1), next = [i < nx - 1 ? `right edge to ${String.fromCharCode(66 + i)}${j + 1}` : '', j < ny - 1 ? `bottom edge to ${String.fromCharCode(65 + i)}${j + 2}` : ''].filter(Boolean).join(', '); const ft = el('footer'); const sq = svg('svg', { width: '1in', height: '.32in', viewBox: '0 0 1 .32' }); svg('path', { d: 'M0 .16H1M.005 0V.32M.995 0V.32', class: 'dm', 'stroke-width': 0.012 }, sq); ft.append(el('b', '', `${name}, full size`), el('span', '', nx * ny > 1 ? `Page ${id}. ${next ? 'Tape the ' + next + '.' : ''}` : ''), sq, el('span', '', 'This bar should measure 1 inch')); sh.append(e, ft); out.push(sh);
    } return out;
  }

  function tailPage(name) {
    const L = 5.5, sh = el('section', 'sheet'), e = svg('svg', { viewBox: `-1.4 ${-PH / 2} ${PW} ${PH}`, width: PW + 'in', height: PH + 'in', class: 'tile' }); drawTails(e, 0, 1, 0.014); svg('path', { d: `M${L} -2.5H0V2.5H${L}`, class: 'pl', 'stroke-width': 0.02 }, e); svg('path', { d: `M${L} -2.5l.12 .8l-.24 .9l.24 1.4l-.2 1.1l.08 .8`, class: 'cl', 'stroke-width': 0.012 }, e);
    const t = (x, y, s) => svg('text', { x, y, 'font-size': 0.17, class: 'tx' }, e, s); t(1, -2.05, 'Baseline, 3/4 in from the end'); t(1, 0.06, 'Tail. Keep the clear parts, cut away the shaded ones.'); t(1, 2.2, 'Edge of the board, 5 in wide');
    const ft = el('footer'), sq = svg('svg', { width: '1in', height: '.32in', viewBox: '0 0 1 .32' }); svg('path', { d: 'M0 .16H1M.005 0V.32M.995 0V.32', class: 'dm', 'stroke-width': 0.012 }, sq); ft.append(el('b', '', `${name}: tails for the long sides, full size`), sq, el('span', '', 'This bar should measure 1 inch')); sh.append(e, ft); return sh;
  }

  const STEPS = {
    turn: ['Mount the blank between centers and round it with a roughing gouge.', 'Mark every diameter below with a pencil, then cut to size there with a parting tool and calipers.', 'Join the marks with smooth curves. Check against the full-size pages.', 'Sand while it spins, then brush on the finish.'],
    shape: ['Tape the full-size pages together at their frames and glue them to the board with spray adhesive.', 'Cut just outside the line on a bandsaw or with a jigsaw.', 'File and sand to the line, then peel off the paper.', 'Round the edges slightly and brush on the finish.'],
    board: ['Cut the board to length. Check the first end is square before you measure.', 'Sand to 180 grit and ease the edges.', 'Brush on the finish.'],
  };
  function head(title, sub) { const h = el('header'); h.append(el('h1', '', title), el('p', '', sub)); return h; }
  function onePage(title, sub, s, steps) {
    const sh = el('section', 'sheet first'); sh.append(head(title, sub), figure(s)); const r = el('div', 'cols'); const ol = el('ol'); steps.forEach((t) => ol.append(el('li', '', t))); r.append(ol);
    if (s.kind === 'turn') { const t = el('table'); const a = stops(s); const row = (n, v) => { const tr = el('tr'); tr.append(el('th', '', n)); v.forEach((q) => tr.append(el('td', '', q))); t.append(tr); }; row('From left, in', a.map((q) => K.frac(q.x))); row('Diameter, in', a.map((q) => K.frac(q.r * 2))); r.append(t); } sh.append(r); return sh;
  }
  const buy = (sp, s) => `${K.SPECIES[sp].name}. ${s.kind === 'turn' ? `Blank ${K.frac(Math.ceil(Math.max(...s.R) * 8 + 1) / 4)} in square, ${K.frac(Math.ceil(s.len) + 1)} in long` : s.kind === 'shape' ? (() => { const b = box(s.P); return `Board ${K.frac(Math.ceil(b.x1 - b.x0 + 0.5))} x ${K.frac(Math.ceil(b.y1 - b.y0 + 0.5))} in, ${K.frac(s.t)} in thick`; })() : `Board ${K.frac(s.len)} x ${K.frac(s.w)} in, ${K.frac(s.t)} in thick`}.`;

  /* o = { name, species, finish, pr } or { name, species, finish, data } or { name, species, finish, build } */
  K.makePlan = function (o) {
    const root = el('div'), fin = o.finish ? ` ${K.FINISHES[o.finish].name}.` : '';
    if (!o.build) { const s = shapeOf(o), d = o.data || {}, st = STEPS[s.kind].slice(), last = st.pop(); if (d.lam) st.unshift(`Glue up ${K.LAMS[d.lam.p].say} of ${K.woodName(d).toLowerCase()} and leave the clamps on overnight. Plane the board flat.`); if (d.edge) st.push(`Rout ${K.EDGES[d.edge.type].say} around the top.`); if (d.burn) st.push('Burn or carve the lettering before you finish it.'); st.push(last); root.append(onePage(o.name, (d.lam ? buy(o.species, s).replace(K.SPECIES[o.species].name, K.woodName(d)) : buy(o.species, s)) + fin, s, st), ...tiles(o.name, s)); return root; }
    const b = K.project(o.build), sh = el('section', 'sheet first'); sh.append(head(o.name, `${K.SPECIES[o.species].name}.${fin} ${b.look}`)); const g = el('div', 'partgrid'), holes = (p) => (b.joint.type === 'drill' && b.joint.on === p.key ? b.joint.holes.map((h) => [h[0], h[1], b.joint.dia]) : null);
    b.parts.forEach((p) => { const f = el('figure'), s = shapeOf({ pr: p }); f.append(figure(s, holes(p), 1.75, b.joint.type !== 'drill' && p.key === b.parts[0].key), el('figcaption', '', `${p.name}, make ${p.qty}. ${buy(o.species, s)}${holes(p) ? ` ${holes(p).length} holes, ${K.frac(b.joint.dia)} in.` : ''}`)); g.append(f); }); sh.append(g); const ol = el('ol');
    (b.joint.type === 'drill' ? ['Make the parts. The full-size pages follow.', `Drill the ${K.frac(b.joint.dia)} in holes where marked.${b.id === 'stool' || b.id === 'table' ? ` Tilt the drill about ${b.id === 'stool' ? 12 : 8} degrees so the legs splay outward.` : b.id === 'shelf' ? ' Drill matching holes in the brackets and join them with 1/2 in dowels.' : b.id === 'car' ? ' Run a loose axle through each hole and glue the wheels to its ends.' : ''}`, 'Dry fit everything before you open the glue.', 'Glue, knock together with a mallet, wipe off the squeeze-out and leave it overnight.', 'Trim, sand and finish.'] : ['Cut the four sides to length. The two long sides get tails, the two short sides get pins.', 'Mark a baseline 3/4 in from each end, all the way round.', 'Mark three tails with the full-size page, saw down to the baseline and chisel out the waste.', 'Trace the tails onto the short sides to mark the pins, then saw and chisel those.', 'Cut a groove for a 1/4 in bottom, glue up and check the corners are square.']).forEach((t) => ol.append(el('li', '', t))); const c = el('div', 'cols'); c.append(ol); sh.append(c); root.append(sh); b.parts.forEach((p) => root.append(...tiles(`${o.name}: ${p.name.toLowerCase()}`, shapeOf({ pr: p }), holes(p)))); if (b.joint.type !== 'drill') root.append(tailPage(o.name)); return root;
  };
  K.showPlan = function (o, back) {
    const root = K.makePlan(o), n = root.children.length, can = self === top; K.game.openPanel((c) => { c.append(el('h1', '', `Plan: ${o.name}`), el('p', 'lead', can ? `${n} ${n === 1 ? 'page' : 'pages'}${n > 1 ? ', with full-size templates' : ''}. Print at 100% scale, landscape, on Letter or A4.` : 'Open the game from your own folder or website to print this with its full-size templates.')); const v = el('div', 'planview'); v.append(root.firstElementChild.cloneNode(true)); c.append(v); const f = el('div', 'foot'); if (can) f.append(K.ui.btn('Print the plan', 'main', () => { const p = document.getElementById('print'); p.replaceChildren(...root.cloneNode(true).children); window.print(); })); f.append(K.ui.btn('Back', can ? 'plain' : 'main', back)); c.append(f); }, 'plan');
  };
})();
