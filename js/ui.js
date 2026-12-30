/* Kerf: everything drawn on top of the 3D view. */
(function () {
  const K = window.K; const $ = (id) => document.getElementById(id); const UI = (K.ui = {});
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  UI.el = el;

  /* ---------- the tape measure ---------- */
  const tp = (UI.tape = { on: false, x: 0, goal: 0, mode: 'len', ppi: 40, target: null, text: '', shown: 0 });
  tp.show = (o) => { if (!tp.on) { K.sound.tape(true); } Object.assign(tp, { target: null, targetText: '', text: '' }, o, { on: true }); };
  tp.hide = () => { if (tp.on) K.sound.tape(false); tp.on = false; };
  UI.drawTape = function (dt) {
    const cv = $('tape'), S = K.tapeScale || 1, W = innerWidth / S, H = 166, px = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(innerWidth * px) || cv.height !== Math.round(H * S * px)) { cv.width = Math.round(innerWidth * px); cv.height = Math.round(H * S * px); if (S !== 1) cv.style.height = H * S + 'px'; tp.pw = 0; }
    const room = W - 32 - 128 - 40 - (K.tapeReserve || 0) / S; const max = tp.mode === 'pct' ? 100 : tp.max || 28; tp.ppi = tp.mode === 'pct' ? room / 100 : Math.min(tp.mode === 'dia' ? 330 : 46, room / max);
    const goal = tp.on ? tp.value * tp.ppi : 0; tp.x = K.damp(tp.x, goal, tp.on ? 22 : 16, dt); tp.shown = K.damp(tp.shown, tp.on ? 1 : 0, 9, dt);
    if (Math.abs(tp.x - tp.px) < 0.05 && tp.shown === tp.ps && tp.text === tp.pt && tp.target === tp.pg && tp.pw === W) return; Object.assign(tp, { px: tp.x, ps: tp.shown, pt: tp.text, pg: tp.target, pw: W });
    const g = cv.getContext('2d'); g.setTransform(px * S, 0, 0, px * S, 0, 0); g.clearRect(0, 0, W, H); if (tp.shown < 0.01) return; g.globalAlpha = Math.min(1, tp.shown * 1.6); g.translate(32, (1 - tp.shown) * 90);
    const y = 100, h = 42, L = tp.x + 30;
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = '#ffc61a'; g.fillRect(0, y, L, h); g.shadowColor = 'transparent';
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffdd5e'); gr.addColorStop(0.35, '#ffc61a'); gr.addColorStop(1, '#d99a00'); g.fillStyle = gr; g.fillRect(0, y, L, h);
    g.save(); g.beginPath(); g.rect(0, y - 40, L, h + 40); g.clip(); g.fillStyle = '#17181a'; g.textBaseline = 'alphabetic'; g.textAlign = 'right';
    const step = tp.mode === 'pct' ? 1 : tp.ppi > 100 ? 1 / 32 : tp.ppi > 34 ? 1 / 16 : 1 / 8, n = Math.ceil(L / tp.ppi / step);
    for (let i = 1; i <= n; i++) { const v = i * step, x = v * tp.ppi; let t; if (tp.mode === 'pct') t = i % 10 === 0 ? 1 : i % 5 === 0 ? 0.55 : 0.3; else t = v % 1 === 0 ? 1 : v % 0.5 === 0 ? 0.62 : v % 0.25 === 0 ? 0.46 : v % 0.125 === 0 ? 0.32 : 0.2; g.fillRect(x - 0.6, y, t === 1 ? 1.8 : 1.1, h * t);
      if (t === 1) { const ft = tp.mode === 'len' && v % 12 === 0; g.fillStyle = ft ? '#c8240f' : '#17181a'; g.font = `900 ${tp.mode === 'dia' ? 34 : 25}px "Big Shoulders Display"`; g.fillText(v, x - 4, y + h - 7); g.fillStyle = '#17181a'; } }
    g.restore();
    g.fillStyle = '#b9bfc2'; g.fillRect(-7, y - 3, 7, h + 14); g.fillStyle = '#7e8689'; g.fillRect(-7, y + h + 4, 12, 7); // hook
    if (tp.target != null) { const x = tp.target * tp.ppi; g.fillStyle = '#e03a22'; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x - 9, y - 12); g.lineTo(x + 9, y - 12); g.fill(); g.fillRect(x - 1, y, 2, h); g.font = '700 20px "Big Shoulders Display"'; g.textAlign = 'center'; const s = tp.targetText || K.frac(tp.target) + ' in', w = g.measureText(s).width + 16; const up = x + w / 2 > tp.x - 2 && x - w / 2 < tp.x + 126 ? 42 : 0; if (up) g.fillRect(x - 1, y - 50, 2, 42); g.fillRect(x - w / 2, y - 37 - up, w, 26); g.fillStyle = '#fff'; g.fillText(s, x, y - 17 - up); }
    // case
    const cx = tp.x + 4; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = '#1b1d1f'; g.beginPath(); g.roundRect(cx, y - 46, 118, 98, [30, 40, 12, 8]); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = '#ffc61a'; g.beginPath(); g.roundRect(cx + 7, y - 39, 104, 82, [24, 33, 8, 5]); g.fill(); g.fillStyle = '#17181a'; g.beginPath(); g.roundRect(cx + 13, y - 20, 92, 42, 5); g.fill();
    g.fillStyle = '#ffe9a8'; g.textAlign = 'center'; g.font = '700 27px "Big Shoulders Display"'; g.fillText(tp.text, cx + 59, y + 11, 84); g.fillStyle = '#17181a'; g.font = '900 13px "Big Shoulders Display"'; g.fillText('Kerf', cx + 59, y - 25); g.fillText(tp.label || '', cx + 59, y + 37); g.globalAlpha = 1;
  };

  /* ---------- job ticket ---------- */
  UI.ticket = function (job, steps) {
    const t = $('ticket'); t.replaceChildren(); t.classList.toggle('blank', !job); t.classList.remove('quest');
    if (job && (job.daily || job.friend)) { const it = K.prod(job.prod), ru = window.KerfDaily.RULES.find((q) => q.id === job.rule); t.classList.add('quest'); t.append(el('h2', '', it.name), el('p', 'sub', job.friend ? 'A friend\u2019s challenge' : `Today\u2019s challenge. ${ru.name}.`), el('p', 'rule', job.friend ? 'Match the drawing.' : ru.how)); return; }
    if (job && job.build) { t.append(el('h2', '', K.project(job.build).name), el('p', 'sub', `${K.SPECIES[job.species].name}, ${K.FINISHES[job.finish].name.toLowerCase()}, for ${job.who}`)); const ol = el('ol'); let cur = true; steps.forEach((s) => { ol.append(el('li', s.done ? 'done' : cur ? 'now' : '', s.text)); if (!s.done) cur = false; }); t.append(ol, el('b', 'pay', '$' + job.pay)); return; }
    if (!job) { t.append(el('h2', '', 'No job yet'), el('p', 'sub', 'Pick one from the board by the counter, or take any wood you like and make something up.')); return; }
    t.classList.toggle('quest', !!job.quest); const pr = K.prod(job.prod); t.append(el('h2', '', pr.name), el('p', 'sub', `${K.woodName(job)}, ${K.FINISHES[job.finish].name.toLowerCase()}${job.quest ? '' : ', for ' + job.who}`));
    const ol = el('ol'); let cur = true; steps.forEach((s) => { const li = el('li', s.done ? 'done' : cur ? 'now' : '', s.text); if (!s.done) cur = false; ol.append(li); }); t.append(ol, el('b', 'pay', '$' + job.pay));
  };
  // the drawing pinned beside you when a campaign piece has no line to follow
  UI.ref = (pr) => { const e = $('ref'); e.hidden = !pr; e.replaceChildren(); if (pr) e.append(K.drawing(pr)); };
  UI.money = (m, d) => { $('cash').textContent = '$' + m; $('count').textContent = d === 1 ? '1 job done' : d + ' jobs done'; };
  UI.prompt = (o) => { const p = $('prompt'); const s = o ? o.text + !!o.ok : ''; if (p._s === s) return; p._s = s; p.hidden = !o; if (!o) return; p.replaceChildren(); if (o.ok) p.append(el('kbd', '', 'E')); p.append(el('span', '', o.text)); p.classList.toggle('no', !o.ok); };
  let tt; UI.toast = (s, ms = 3200) => { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); };

  /* ---------- buttons shown while using a machine ---------- */
  UI.tools = function (o) {
    const b = $('tools'); b.replaceChildren(); $('station').hidden = !o; if (!o) return; $('hint').textContent = o.hint || '';
    (o.tools || []).forEach((t, i) => { const x = el('button', 'tool' + (t.on ? ' on' : '')); x.type = 'button'; x.disabled = !!t.off; x.append(el('kbd', '', String(i + 1))); if (t.swatch) { const s = el('i'); s.style.background = t.swatch; x.append(s); } x.append(el('span', '', t.name)); x.onclick = () => { x.blur(); t.pick(); }; b.append(x); }); if (o.extra) b.append(o.extra);
    const a = $('acts'); a.replaceChildren(); [...(o.acts || []), ...K.how.act()].forEach((t) => { const x = el('button', t.main ? 'main' : 'plain'); x.type = 'button'; x.append(el('kbd', '', t.key), el('span', '', t.name)); x.onclick = () => { x.blur(); t.pick(); }; a.append(x); });
  };
  UI.hint = (s) => { if ($('hint').textContent !== s) $('hint').textContent = s; };

  /* ---------- panels ---------- */
  UI.panel = function (build, cls) { const p = $('panel'); p.hidden = false; const c = $('card'); c.className = cls || ''; c.replaceChildren(); build(c); const tip = K.tut.tip(cls); if (tip) c.prepend(el('p', 'coachtip', tip)); c.scrollTop = 0; const f = c.querySelector('.want:not(:disabled)') || c.querySelector('button.main') || c.querySelector('.foot button') || c.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  UI.closePanel = () => { $('panel').hidden = true; $('card').replaceChildren(); };
  UI.btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

  /* ---------- little 3D pictures of products and lumber ---------- */
  let tr, ts, tc; const cache = {};
  function studio() { const T = THREE; if (tr) return; tr = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); tr.domElement.addEventListener('webglcontextlost', () => { tr = null; }); tr.toneMapping = T.AgXToneMapping; tr.toneMappingExposure = 1.25; ts = new T.Scene(); const pm = new T.PMREMGenerator(tr); ts.environment = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; ts.environmentIntensity = 0.55; const k = new T.DirectionalLight('#fff1da', 3.4); k.position.set(-1.5, 2.6, 1.6); ts.add(k); const r = new T.DirectionalLight('#cfe4ff', 0.8); r.position.set(2, 0.6, -1); ts.add(r); tc = new T.PerspectiveCamera(24, 1, 0.01, 10); }
  // set the picture studio up early, with one of each kind of wood that stays, so the job board opens at once
  UI.readyStudio = async function () { studio(); const g = new THREE.Group(), lam = { w: ['maple', 'walnut'], p: Object.keys(K.LAMS)[0] }; for (const p of [new K.Piece('long', 'pine'), new K.Piece('blank', 'pine'), new K.Piece('long', 'maple', lam)]) g.add(p.obj); UI.kept = g; await tr.compileAsync(g, tc, ts); };
  UI.hasThumb = (key) => !!cache[key];
  UI.thumb = function (key, make, w = 360, h = 240, pose = 'item') {
    if (cache[key]) return cache[key]; const T = THREE;
    studio();
    tr.setSize(w, h, false); tc.aspect = w / h; tc.updateProjectionMatrix(); const p = make(), o = p.obj; ts.add(o); o.updateMatrixWorld();
    if (p.isBuild) { const R = Math.max(p.tall * 1.15, p.wide), d = R * 3.15; o.position.copy(p.mid).multiplyScalar(-1); const rig = new T.Group(); rig.add(o); rig.rotation.y = -0.55; ts.add(rig); o.updateMatrixWorld(); tc.position.set(0, d * 0.42, d * 0.92); tc.lookAt(0, 0, 0); } else if (pose === 'wood') { tc.position.set(0, 0.62, 0.0001); tc.lookAt(0, 0, 0); } else if (p.round) { const z = Math.max(0.5, p.len / 0.457); o.rotation.set(0.5, 0, 0.5); tc.position.set(0, 0.28 * z, 0.98 * z); tc.lookAt(0, 0, 0); } else { const d = Math.max(0.74, (p.len / 0.4) * 0.8); tc.position.set(0.15 * d, 0.72 * d, 0.72 * d); tc.lookAt(0, 0, 0); o.rotation.y = 0.32; }
    tr.render(ts, tc); const u = tr.domElement.toDataURL('image/png'); if (o.parent !== ts) ts.remove(o.parent); p.dispose(); return (cache[key] = u);
  };
})();
