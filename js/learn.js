/* Kerf: everything that helps you find your way. The guided first job, a how-to for each machine, the shop guide,
   the yellow line on the floor and the name signs. */
(function () {
  const T = THREE, K = window.K, $ = (id) => document.getElementById(id), TOUCH = !!window.KERF_TOUCH, NS = 'http://www.w3.org/2000/svg'; const G = () => K.game;
  const by = (mouse, touch) => (TOUCH ? touch : mouse); const el = (...a) => K.ui.el(...a);
  const svg = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };

  /* ---------- little pictures of what your hand does ---------- */
  function icon(kind) {
    const e = svg('svg', { viewBox: '0 0 64 48', class: 'ico', 'aria-hidden': 'true' }); const s = (d, c = 'l') => svg('path', { d, class: c }, e);
    if (kind === 'key') { svg('rect', { x: 18, y: 9, width: 28, height: 28, rx: 5, class: 'f' }, e); const t = svg('text', { x: 32, y: 30, 'text-anchor': 'middle', class: 't' }, e); t.textContent = 'E'; return e; }
    if (kind === 'tap') { svg('rect', { x: 8, y: 13, width: 48, height: 22, rx: 6, class: 'y' }, e); svg('circle', { cx: 32, cy: 24, r: 6, class: 'k' }, e); svg('circle', { cx: 32, cy: 24, r: 11, class: 'l' }, e); return e; }
    const x = kind === 'side' ? 32 : kind === 'right' ? 22 : 32, y = 25;
    if (TOUCH) { svg('circle', { cx: x, cy: y, r: 7, class: 'y' }, e); svg('circle', { cx: x, cy: y, r: 12, class: 'l' }, e); }
    else { svg('rect', { x: x - 10, y: y - 15, width: 20, height: 30, rx: 10, class: 'l' }, e); s(`M${x} ${y - 15}V${y - 3}M${x - 10} ${y - 3}H${x + 10}`); if (kind === 'scroll') svg('rect', { x: x - 2.5, y: y - 13, width: 5, height: 9, rx: 2.5, class: 'y' }, e); else if (kind !== 'side') s(`M${x - 9} ${y - 4}V${y - 5}A9 9 0 0 1 ${x - 1} ${y - 14}V${y - 4}Z`, 'y'); }
    if (kind === 'side') s(`M12 ${y}H4M7 ${y - 4}L3 ${y}L7 ${y + 4}M52 ${y}H60M57 ${y - 4}L61 ${y}L57 ${y + 4}`); if (kind === 'right') s(`M40 ${y}H58M53 ${y - 5}L59 ${y}L53 ${y + 5}`); if (kind === 'up') s(`M53 40V12M48 17L53 11L58 17`); if (kind === 'rub') s('M46 12C60 10 60 18 50 20S46 30 58 32'); if (kind === 'scroll') s(TOUCH ? 'M3 25H13M51 25H61M56 20V30' : 'M53 20V10M49 14L53 9L57 14M53 30V40M49 36L53 41L57 36');
    return e;
  }

  /* ---------- the guide: what each place is for ---------- */
  // steps are [picture, words for a mouse, words for a finger]
  const LEAVE = ['key', 'Press E to take your piece and step away.', 'Tap the yellow button to take your piece.'];
  const GUIDE = (K.GUIDE = {
    counter: { name: 'Job counter', does: 'Pick a job here. Bring the finished piece back to get paid.' },
    rack: { name: 'Lumber rack', does: 'Buy boards and round blanks. Offcuts are free.' },
    glue: { name: 'Glue-up bench', does: 'Glues strips of two woods into a striped or checkered board.', wood: 'Nothing. You pick the woods there', steps: [['up', 'Hold the mouse button to tighten the clamp.', 'Hold your finger down to tighten the clamp.'], ['key', 'Let go when the tape reaches the red mark.', 'Let go when the tape reaches the red mark.'], ['up', 'Do the same for all three clamps.', 'Do the same for all three clamps.']] },
    planer: { name: 'Planer', does: 'Makes a board thinner and smoother.', wood: 'Any flat board', steps: [['side', 'Move the mouse to set how thick it should come out.', 'Drag left or right to set how thick it should come out.'], ['up', 'Hold the button and the planer pulls the board through.', 'Hold the Feed button until the board is through.'], ['side', 'It takes 1/4 inch at most each time, so go again if you need to.', 'It takes 1/4 inch at most each time, so go again if you need to.']] },
    saw: { name: 'Table saw', does: 'Cuts a board to length.', wood: 'A long or narrow board', steps: [['side', 'Move the mouse to set the length. The red mark is what the ticket asks for.', 'Drag left or right to set the length. The red mark is what the ticket asks for.'], ['scroll', 'Scroll for small steps of 1/16 inch.', 'Tap \u2212 or + for small steps of 1/16 inch.'], ['up', 'Hold the button until the board is all the way through.', 'Hold the Cut button until the board is all the way through.']] },
    band: { name: 'Bandsaw', does: 'Cuts curves: fish, leaves, trays.', wood: 'A short board', steps: [['up', 'Hold the button to push the wood into the blade.', 'Hold your finger on the board to push it into the blade.'], ['side', 'Point at the pencil line just ahead of the blade. The board turns to follow you.', 'Keep your finger on the pencil line just ahead of the blade. The board turns to follow you.'], LEAVE] },
    lathe: { name: 'Lathe', does: 'Makes round things: candlesticks, legs, vases.', wood: 'A turning blank', steps: [['up', 'Hold the button below the spinning wood, then push the chisel up into it.', 'Touch below the spinning wood, then slide your finger up into it.'], ['side', 'Move left and right to shape it. Stop when you reach the blue line.', 'Slide left and right to shape it. Stop when you reach the blue line.'], LEAVE] },
    router: { name: 'Router', does: 'Shapes the edge of a board: rounded, chamfered, cove or ogee.', wood: 'A board you have already cut to size', steps: [['right', 'Hold the button and pull right to feed the board past the cutter.', 'Hold your finger to the right of the cutter to feed the board.'], ['side', 'Further right is faster. Too slow scorches the wood, too fast chips it.', 'Further right is faster. Too slow scorches the wood, too fast chips it.'], ['right', 'Keep the tape near the red mark, all the way around.', 'Keep the tape near the red mark, all the way around.']] },
    laser: { name: 'Laser engraver', does: 'Burns words, pictures or your own drawing into a flat piece.', wood: 'Any flat board or shape', steps: [['rub', 'Pick Draw, Words or Picture. Then draw on the board, or drag things into place.', 'Pick Draw, Words or Picture. Then draw on the board, or drag things into place.'], ['scroll', 'Scroll to change the size.', 'Tap \u2212 or + to change the size.'], ['tap', 'Red is only a preview. Choose Burn it when you like it.', 'Red is only a preview. Tap Burn it when you like it.']] },
    join: { name: 'Joinery bench', does: 'Builds furniture. Pick a project, then drill or saw the joints and knock it together.', wood: 'Nothing to start. You pick a project there' },
    bench: { name: 'Finishing bench', does: 'Sands a piece, then finishes it with oil, stain or paint.', wood: 'Anything you have cut or turned', steps: [['rub', 'Hold the button and rub the sander over the whole piece until it reaches 100%.', 'Rub your finger over the whole piece until it reaches 100%.'], ['tap', 'Pick a finish at the top. The one on your ticket is picked for you.', 'Pick a finish at the top. The one on your ticket is picked for you.'], ['rub', 'Brush it on the same way.', 'Brush it on the same way.']] },
    book: { name: 'The old book', does: 'Twelve real objects from history to remake, from easy to very hard.' },
    door: { name: 'Gallery', does: 'Everything you have ever finished, on show.' },
    shelf: { name: 'Your shelf', does: 'Put a finished piece here if you made it for yourself.' },
    barrel: { name: 'Scrap barrel', does: 'Throw away a piece that went wrong.' },
  });

  /* ---------- how a machine works: opens by itself the first time, and any time from the button ---------- */
  const how = (K.how = { on: false });
  how.open = function (id) {
    const o = GUIDE[id]; if (!o || !o.steps) return; how.on = true; K.down = false; const b = $('how'); b.replaceChildren(); const c = el('div', 'howcard'); c.append(el('h2', '', o.name), el('p', 'does', o.does)); const ol = el('ol'); o.steps.forEach(([i, m, t]) => { const li = el('li'); li.append(icon(TOUCH && i === 'key' ? 'tap' : i), el('span', '', by(m, t))); ol.append(li); }); const go = K.ui.btn('Got it', 'main', how.close); c.append(ol, go); b.append(c); b.hidden = false; go.focus({ preventScroll: true });
  };
  how.close = () => { how.on = false; $('how').hidden = true; K.down = false; if (document.activeElement) document.activeElement.blur(); };
  const howId = (id) => (id === 'joint' ? null : id);
  how.first = function (id) { const g = G(); if (g.piece && g.piece.isBuild) return; if (!howId(id) || !GUIDE[id] || !GUIDE[id].steps || g.seen[id]) return; g.seen[id] = 1; g.save(); if (!K.tut.on) how.open(id); };
  how.act = () => { const g = G(), id = g.mode === 'station' && g.stationId; return id && GUIDE[id] && GUIDE[id].steps && !(g.piece && g.piece.isBuild) && !K.tut.on && g.station.phase !== 'burn' ? [{ key: 'H', name: 'How it works', pick: () => how.open(id) }] : []; };

  /* ---------- shop guide with a map ---------- */
  K.openGuide = function () {
    const g = G(), P = K.player; g.openPanel((c) => {
      c.append(el('h1', '', 'Shop guide'), el('p', 'lead', 'Pick a place and a yellow line on the floor takes you there.')); const w = el('div', 'guide'), m = svg('svg', { viewBox: '-6.2 -4.7 12.4 9.4', class: 'map', role: 'img', 'aria-label': 'Map of the shop' }); svg('rect', { x: -6, y: -4.5, width: 12, height: 9, class: 'floor' }, m); K.solids.forEach(([a, b, x, z]) => svg('rect', { x: a, y: b, width: x - a, height: z - b, rx: 0.08, class: 'thing' }, m)); const l = el('div', 'places'), ids = Object.keys(GUIDE);
      const at = { counter: [5.6, 2.6], rack: [1.6, -4.1], bench: [5.4, -0.3], door: [2.9, 4.25], book: [0.3, 4.0], shelf: [-1.9, 4.3], barrel: [1.1, 3.75], join: [-2.6, 2.6], lathe: [-2.65, -3.9], band: [4.1, -3.6], saw: [0.1, 0.3], glue: [-0.95, -4.1], planer: [-2.7, -0.92], router: [2.85, -1.05], laser: [-5.4, 3.42] };
      const go = (id) => { K.guideTo = id; K.sound.click(); g.closePanel(); if (g.place !== 'shop') g.travel('shop'); K.ui.toast(`Follow the yellow line to the ${GUIDE[id].name.toLowerCase().replace(/^the |^your /, '')}.`); };
      ids.forEach((id, i) => { const [x, z] = at[id], q = svg('g', { class: 'pin' }, m); svg('circle', { cx: x, cy: z, r: 0.34 }, q); svg('text', { x, y: z + 0.155, 'text-anchor': 'middle' }, q).textContent = i + 1; q.onclick = () => go(id); const b = K.ui.btn('', 'place', () => go(id)); b.append(el('i', '', String(i + 1)), el('b', '', GUIDE[id].name), el('span', '', GUIDE[id].does), ...(GUIDE[id].wood ? [el('em', '', `Bring: ${GUIDE[id].wood.charAt(0).toLowerCase() + GUIDE[id].wood.slice(1)}.`)] : [])); l.append(b); });
      if (g.place === 'shop') svg('path', { d: 'M0 -.34L.24 .24L0 .12L-.24 .24Z', class: 'you', transform: `translate(${P.x} ${P.z}) rotate(${(-P.yaw * 180) / Math.PI})` }, m); const s = el('div', 'mapside'); s.append(m, el('p', 'tip', 'The yellow arrow is you.')); const f = el('div', 'foot'); f.append(K.ui.btn('Close', 'main', g.closePanel), K.ui.btn('Play the tutorial', 'plain', () => { g.closePanel(); K.tut.start(); })); s.append(f); w.append(s, l); c.append(w);
    }, 'guidebook');
  };

  /* ---------- the yellow line on the floor ---------- */
  const trail = (K.trail = {}), CS = 0.15, NX = 80, NZ = 60, GAP = 0.36; let free, fields = {}, dash, shown = null, path = [], recalc = 0, grow = 0; const m4 = new T.Matrix4(), q4 = new T.Quaternion(), s3 = new T.Vector3(), p3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const cx = (i) => -6 + (i + 0.5) * CS, cz = (j) => -4.5 + (j + 0.5) * CS, open = (x, z, r = 0.27) => Math.abs(x) < 6 - r && Math.abs(z) < 4.5 - r && K.solids.every(([a, b, c, d]) => Math.hypot(x - K.clamp(x, a, c), z - K.clamp(z, b, d)) >= r);
  // distance from every bit of floor to a place, worked out once for each place
  function field(id) {
    if (fields[id]) return fields[id]; const d = new Float32Array(NX * NZ).fill(1e9), f = K.stations[id].focus; let best = 1e9; const c = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (free[j * NX + i]) { const r = Math.hypot(cx(i) - f.x, cz(j) - f.z); c.push([r, j * NX + i]); best = Math.min(best, r); } let q = []; for (const [r, k] of c) if (r < best + 0.1) { d[k] = 0; q.push(k); }
    while (q.length) { const n = []; for (const k of q) { const i = k % NX, j = (k / NX) | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const x = i + a, z = j + b, w = z * NX + x; if ((!a && !b) || x < 0 || z < 0 || x >= NX || z >= NZ || !free[w] || !free[j * NX + x] || !free[z * NX + i]) continue; const v = d[k] + (a && b ? 1.4142 : 1); if (v < d[w] - 1e-4) { d[w] = v; n.push(w); } } } q = n; } return (fields[id] = d);
  }
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06); for (let i = 1; i < n; i++) if (!open(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.25)) return false; return true; };
  function route(id, x, z) {
    const d = field(id); let i = K.clamp(Math.floor((x + 6) / CS), 0, NX - 1), j = K.clamp(Math.floor((z + 4.5) / CS), 0, NZ - 1), k = j * NX + i; if (d[k] > 1e8) { let b = 1e9; for (let a = -3; a < 4; a++) for (let c = -3; c < 4; c++) { const u = i + a, v = j + c; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const w = v * NX + u, r = Math.hypot(a, c); if (d[w] < 1e8 && r < b) { b = r; k = w; } } }
    const P = [[x, z]]; for (let n = 0; n < 400 && d[k] > 0 && d[k] < 1e8; n++) { i = k % NX; j = (k / NX) | 0; let b = k; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const u = i + a, v = j + c, w = v * NX + u; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; if (d[w] < d[b] && free[j * NX + u] && free[v * NX + i]) b = w; } if (b === k) break; k = b; P.push([cx(k % NX), cz((k / NX) | 0)]); }
    // pull the path tight, then round the corners off
    let S = [P[0]], a = 0; while (a < P.length - 1) { let b = P.length - 1; while (b > a + 1 && !clear(P[a], P[b])) b--; S.push(P[b]); a = b; } for (let r = 0; r < 3; r++) { const Q = [S[0]]; for (let n = 0; n < S.length - 1; n++) { const u = S[n], v = S[n + 1]; if (n > 0) Q.push([u[0] * 0.8 + v[0] * 0.2, u[1] * 0.8 + v[1] * 0.2]); if (n < S.length - 2) Q.push([u[0] * 0.2 + v[0] * 0.8, u[1] * 0.2 + v[1] * 0.8]); } Q.push(S[S.length - 1]); S = Q; } return S;
  }
  trail.update = function (id, pl, dt, t) {
    if (!dash) return; if (id !== shown) { shown = id; recalc = 0; grow = 0; } if (!id || !K.stations[id]) { dash.visible = false; return; } recalc -= dt; if (recalc <= 0) { recalc = 0.12; path = route(id, pl.x, pl.z); } grow = Math.min(1, grow + dt * 1.6);
    const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const len = L[L.length - 1]; let n = 0, i = path.length - 1; const slide = K.reduced ? 0 : (t * 0.32) % GAP;
    for (let s = len - 0.05 - GAP + slide; s > 0.62 && n < 60; s -= GAP) { while (i > 1 && L[i - 1] > s) i--; const a = path[i - 1], b = path[i], u = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); const k = Math.min(1, (len - s) / 0.3, (s - 0.5) / 0.5) * K.clamp(grow * 3 - (s / Math.max(1, len)) * 2, 0, 1); q4.setFromAxisAngle(UP, Math.atan2(-(b[1] - a[1]), b[0] - a[0])); m4.compose(p3.set(a[0] + (b[0] - a[0]) * u, 0.0065, a[1] + (b[1] - a[1]) * u), q4, s3.setScalar(Math.max(0.001, k))); dash.setMatrixAt(n++, m4); }
    dash.count = n; dash.visible = n > 0; dash.instanceMatrix.needsUpdate = true;
  };

  /* ---------- name signs ---------- */
  // id, position, direction it faces, letter height, hanging from the ceiling
  const SIGNS = [['saw', 0, 2.42, -0.35, 0, 0.13, 1], ['lathe', -2.6, 2.8, -4.4, 0, 0.17, 0], ['band', 3.92, 2.62, -4.42, 0, 0.17, 0], ['rack', 2.75, 2.53, -4.42, 0, 0.15, 0], ['glue', -0.95, 2.24, -4.42, 0, 0.15, 0], ['planer', -2.7, 2.42, -0.72, 0, 0.13, 1], ['router', 2.85, 2.1, -1.0, 0, 0.13, 1], ['bench', 5.93, 2.55, -0.3, -Math.PI / 2, 0.17, 0], ['counter', 5.93, 2.62, 2.6, -Math.PI / 2, 0.17, 0], ['join', -2.6, 2.5, 2.35, Math.PI / 2, 0.13, 1], ['laser', -5.15, 2.42, 2.55, Math.PI / 2, 0.13, 1], ['shelf', -1.9, 2.62, 4.42, Math.PI, 0.14, 0], ['door', 2.9, 2.98, 4.42, Math.PI, 0.16, 0]];
  K.buildLearn = function () {
    free = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) free[j * NX + i] = open(cx(i), cz(j)) ? 1 : 0;
    const a = new T.Shape([[-0.1, -0.095], [-0.01, -0.095], [0.085, 0], [-0.01, 0.095], [-0.1, 0.095], [-0.005, 0]].map((p) => new T.Vector2(...p))), g = new T.ShapeGeometry(a); g.rotateX(-Math.PI / 2); dash = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: new T.Color('#ffab00').multiplyScalar(1.15), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 60); g.computeVertexNormals(); dash.count = 0; dash.visible = false; dash.frustumCulled = false; dash.receiveShadow = true; dash.renderOrder = 4; dash.userData.noAO = true; K.room.add(dash);
    const RH = 96, W = 1024, w = []; const c = K.canvas(W, RH * SIGNS.length, (x) => { SIGNS.forEach((s, i) => { x.font = '900 74px "Big Shoulders Display"'; const t = GUIDE[s[0]].name.replace('Your shelf', 'Finished work'), l = Math.min(W - 8, x.measureText(t).width + 64); w.push(l); const y = i * RH; x.fillStyle = '#f3ead2'; x.fillRect(0, y, l, RH); x.fillStyle = '#12382f'; x.fillRect(5, y + 5, l - 10, RH - 10); x.fillStyle = '#f7efd9'; x.textBaseline = 'middle'; x.fillText(t, 32, y + RH / 2 + 4); }); });
    const tx = K.tex(c, true); tx.wrapS = tx.wrapT = T.ClampToEdgeWrapping; const B = K.build, M = K.M, faces = [], H = RH * SIGNS.length;
    SIGNS.forEach(([, x, y, z, ry, h, hang], i) => { const hh = h * 1.45, ww = (w[i] / RH) * hh; const f = (back) => { const p = new T.PlaneGeometry(ww, hh), u = p.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, u.getX(k) * (w[i] / W), 1 - ((1 - u.getY(k)) * RH + i * RH) / H); p.translate(0, 0, 0.0125); if (back) p.rotateY(Math.PI); p.rotateY(ry); p.translate(x, y, z); faces.push(p); }; f(false); if (hang) f(true); B.at(x, y, z, ry, () => { B.box(M.enamelDark, ww, hh, 0.022, 0, 0, 0, 0, 0, 0, 0.003); if (hang) for (const s of [-1, 1]) B.cyl(M.black, 0.004, 0.004, 3.66 - y - hh / 2, s * ww * 0.4, (3.66 - y + hh / 2) / 2, 0, 0, 0, 0, 6); }); });
    B.flush((ge, mat) => { const m = new T.Mesh(ge, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; K.room.add(m); }); const sm = new T.Mesh(T.mergeGeometries(faces), new T.MeshStandardMaterial({ map: tx, roughness: 0.55, emissive: '#fff', emissiveMap: tx, emissiveIntensity: 0.16 })); sm.receiveShadow = true; K.room.add(sm);
  };

  /* ---------- the guided first job ---------- */
  const tut = (K.tut = { on: false }); let looked, walked, last, key = '', warn = 0;
  const DOTS = ['Look', 'Walk', 'Job', 'Wood', 'Cut', 'Sand', 'Finish', 'Deliver'];
  const mine = () => { const p = K.prod('bread'); return { prod: 'bread', species: 'pine', finish: 'oil', who: 'Walt', note: 'Nothing fancy. Just needs to last.', pay: K.payFor(p, 'pine'), tut: true }; };
  tut.start = function () {
    const g = G(); if (g.run || g.mode === 'station') return; if (g.place !== 'shop') { g.travel('shop'); setTimeout(tut.start, 900); return; }
    K.guideTo = null; tut.on = true; looked = walked = 0; last = null; key = '';
    if (!(g.job && g.job.tut) && !g.tutKeep && (g.job || g.piece)) { g.tutKeep = { job: g.job, piece: g.piece && g.piece.toJSON() }; if (g.piece) { g.piece.dispose(); g.piece = null; } g.job = null; } if (!g.tutKeep && !g.job && g.piece) { g.piece.dispose(); g.piece = null; }
    board(); g.changed(); document.body.classList.add('coaching');
  };
  // Walt's order is always the first card on the board while you're learning
  function board() { const g = G(); if (!g.job && !g.jobs.some((j) => j && j.tut)) { g.jobs[0] = mine(); g.jobs.forEach((j, i) => { if (i && j && j.prod === 'bread') g.jobs[i] = K.makeJob(['pine'], g.jobs.filter(Boolean).map((x) => x.prod), i === 1 ? 'turn' : 'shape'); }); } }
  function end() { const g = G(); tut.on = false; g.tut = true; key = ''; $('coach').hidden = true; document.body.classList.remove('coaching'); g.jobs.forEach((j) => j && delete j.tut); if (g.job) delete g.job.tut; }
  function giveBack() { const g = G(), k = g.tutKeep; g.tutKeep = null; if (!k) return; g.job = k.job; if (k.piece) { try { g.hold(K.revive(k.piece)); } catch (e) { g.piece = null; } } }
  tut.finish = function () { end(); giveBack(); G().changed(); };
  tut.skip = function () { const g = G(); if (!tut.on) return; if (g.mode === 'station') { K.ui.toast('Step away from the machine first.'); return; } end(); if (g.tutKeep) { if (g.piece) { g.piece.dispose(); g.piece = null; } g.job = null; giveBack(); } g.changed(); K.ui.toast('Tutorial off. You can play it again from the menu.', 4000); };
  tut.mark = () => (looked >= 0.7 && walked >= 1 ? 'counter' : null);
  tut.wait = () => { warn = performance.now() + 900; };
  tut.tip = (cls) => { const g = G(); if (!tut.on) return null; if (cls === 'lumber') return by('Click the glowing pine board.', 'Tap the glowing pine board.'); if (cls === 'board') return !g.job ? by('Click \u201cTake this job\u201d on Walt\u2019s card, the one that glows.', 'Tap \u201cTake this job\u201d on Walt\u2019s card, the one that glows.') : g.ready() ? by('Click \u201cDeliver it\u201d to get paid.', 'Tap \u201cDeliver it\u201d to get paid.') : null; return null; };
  function now(near) {
    const g = G(), at = (id) => near && near.id === id && near.ok, use = by('Press E.', 'Tap the yellow button.'), p = g.piece, st = g.mode === 'station' ? g.stationId : null;
    const walk = (id, n, title, go, here) => [n, title, at(id) ? here : go];
    if (looked < 0.7) return [0, 'Look around', !g.locked() ? 'Click anywhere on the screen first. Then move the mouse.' : by('Move the mouse to turn your head.', 'Drag your right thumb across the screen to turn your head.')];
    if (walked < 1) return [1, 'Walk', by('Hold W to walk forward. S goes back, A and D go sideways.', 'Put your left thumb on the yellow circle and push it forward.')];
    if (!g.job) return walk('counter', 2, 'Get a job', 'Follow the yellow line on the floor to the job counter.', `${use} The job board opens.`);
    const s = g.steps(), i = s.findIndex((x) => !x.done), a = s[i] && s[i].at;
    if (st === 'saw') { const S = K.stations.saw; if (S.phase === 'set') return !S.set ? [4, 'Set the length', by('Slide the mouse left or right until the tape reads 11 1/2, at the red mark.', 'Drag left or right until the tape reads 11 1/2, at the red mark.')] : [4, 'Make the cut', by('That\u2019s the length. Now hold the left mouse button and don\u2019t let go.', 'That\u2019s the length. Now hold the yellow Cut button and don\u2019t let go.')]; if (S.phase === 'cut') return [4, 'Make the cut', by('Keep holding until the board is all the way through.', 'Keep holding until the board is all the way through.')]; return [4, 'Take the board', by('Press E to pick it up.', 'Tap \u201cTake the board\u201d.')]; }
    if (st === 'bench') { if (p.sand < 0.95) return [5, 'Sand it smooth', by('Hold the left mouse button and rub over the whole board, until the tape says 100%.', 'Rub your finger over the whole board, until the tape says 100%.')]; if (p.fin < 0.95) return [6, 'Brush on the oil', by('Same again. Hold the button and brush every part of the board.', 'Same again. Brush every part of the board with your finger.')]; return [6, 'Take the piece', by('Press E to pick it up.', 'Tap \u201cTake the piece\u201d.')]; }
    if (st) return [4, 'Not this one', by('Press E to step away, then follow the yellow line.', 'Tap \u201cStep away\u201d, then follow the yellow line.')];
    if (a === 'barrel') return walk('barrel', 3, 'Wrong piece of wood', 'That one won\u2019t fit the job. Follow the line and drop it in the scrap barrel.', `${use} Then get a fresh board.`);
    if (a === 'rack') return walk('rack', 3, 'Get the wood', 'Walt wants a pine bread board. Follow the line to the lumber rack.', `${use} Then pick the glowing board.`);
    if (a === 'saw') return walk('saw', 4, 'Cut it to length', 'You\u2019re holding the board. Follow the line to the table saw.', use);
    if (a === 'bench') return walk('bench', i > 2 ? 6 : 5, 'Finish it', 'Follow the line to the finishing bench on the right wall.', use);
    return walk('counter', 7, 'Get paid', 'It\u2019s done. Follow the line back to the job counter.', `${use} Then deliver it.`);
  }
  tut.tick = function (near, P) {
    if (!tut.on) return; const g = G(), c = $('coach'); if (g.mode === 'walk') { if (last) { looked += Math.min(0.3, Math.abs(P.yaw - last[0]) + Math.abs(P.pitch - last[3])); if (looked >= 0.7) walked += Math.min(0.2, Math.hypot(P.x - last[1], P.z - last[2])); } last = [P.yaw, P.x, P.z, P.pitch]; } if (g.job) { looked = walked = 9; } board();
    const show = (g.mode === 'walk' || g.mode === 'station') && g.place === 'shop', n = show ? now(g.mode === 'walk' ? near : null) : null, w = warn > performance.now(), k = n ? n.join() + w + g.mode : ''; if (k === key) return; const fresh = n && key.split(',')[1] !== n[1]; key = k; c.hidden = !n; if (!n) return;
    c.replaceChildren(); const d = el('div', 'dots'); d.setAttribute('aria-label', `Step ${n[0] + 1} of ${DOTS.length}`); DOTS.forEach((_, i) => d.append(el('i', i < n[0] ? 'was' : i === n[0] ? 'is' : ''))); c.append(d, el('h2', '', n[1]), el('p', '', n[2])); if (g.mode === 'walk') { const s = K.ui.btn('', 'skip', tut.skip); if (!TOUCH) s.append(el('kbd', '', 'T')); s.append(el('span', '', 'Skip the tutorial')); c.append(s); } c.classList.toggle('warn', w); if (fresh) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); if (n[0] || looked) K.sound.click(); }
  };
})();
