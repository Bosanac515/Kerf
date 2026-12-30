/* Kerf: walking around, jobs, money, saving, and the frame loop. */
(function () {
  const T = THREE, K = window.K, $ = (id) => document.getElementById(id); const KEY = 'kerf-shop-1';
  const g = (K.game = { mode: 'title', piece: null, job: null, jobs: [], money: 30, done: 0, shelf: [], works: [], quests: {}, own: {}, look: { paint: 'green', neon: 'red' }, mark: '', offcuts: [], daily: { days: {}, name: '', id: '' }, seen: {}, tut: false, tutKeep: null, place: 'shop', station: null });
  K.mouse = new T.Vector2(); K.wheel = 0; K.down = false; K.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pl = { x: 1.7, z: 3.35, yaw: 0.42, pitch: -0.07, vx: 0, vz: 0, bob: 0, step: 0 }; const keys = {}; let still = 3, sens = 1, tween = null, near = null, noLock = !!window.KERF_TOUCH, drag = false; g.stick = { x: 0, y: 0 };
  const opts = { quality: 'auto', sens: 1, mute: false, night: false, fps: false, line: true };

  /* ---------- save ---------- */
  const WKEY = KEY + '-works';
  function save() { try { const run = g.stash || g; localStorage.setItem(KEY, JSON.stringify({ v: 3, money: g.money, done: g.done, job: run.job, jobs: g.jobs, quests: g.quests, own: g.own, look: g.look, mark: g.mark, offcuts: g.offcuts, daily: g.daily, seen: g.seen, tut: g.tut, keep: g.tutKeep, piece: run.piece && run.piece.toJSON(), opts })); } catch (e) { /* private window or storage off */ } }
  function saveWorks() { try { localStorage.setItem(WKEY, JSON.stringify({ v: 1, works: g.works })); } catch (e) { K.ui.toast('This browser has no room left to save. Back up your shop from the menu.', 7000); } }
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  /* A damaged save must never keep the shop shut. Whatever can't be used is left out, the rest is kept,
     and the untouched original goes to one side. */
  const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null), num = (v, d) => (Number.isFinite(v) ? v : d), list = (a, ok) => (Array.isArray(a) ? a.filter(ok) : []);
  const okWood = (d) => !!plain(d) && (d.build ? !!K.project(d.pid) && !!plain(d.parts) : !!K.SPECIES[d.species] && Array.isArray(d.seed) && ['blank', 'long', 'short', 'strip'].includes(d.form));
  function okJob(j) { try { if (!K.SPECIES[j.species] || !K.FINISHES[j.finish]) return false; K.woodName(j); if (j.build) return !!K.project(j.build); const p = K.prod(j.prod); return !!p && (!!j.quest || K.payFor(p, j.species, j.woods) > 0); } catch (e) { return false; } }
  function load() {
    const s = read(KEY), raw = JSON.stringify(s); if (!plain(s)) { try { if (localStorage.getItem(KEY)) localStorage.setItem(KEY + '-damaged', localStorage.getItem(KEY)); } catch (e) { /* storage off */ } return null; }
    const o = plain(s.opts) || {}; if ('sens' in o) o.sens = K.clamp(num(o.sens, 1), 0.3, 2.5); if (!['auto', 'low', 'medium', 'high'].includes(o.quality)) o.quality = 'auto'; for (const k of ['mute', 'night', 'fps', 'line']) if (k in o) o[k] = !!o[k]; s.opts = o;
    s.money = Math.round(num(s.money, g.money)); s.done = Math.max(0, Math.floor(num(s.done, 0))); if (s.job && !okJob(s.job)) s.job = null; s.jobs = list(s.jobs, () => true).map((j) => (j === null || okJob(j) ? j : 0));
    for (const k of ['quests', 'own', 'seen']) s[k] = plain(s[k]) || {}; s.look = plain(s.look); s.mark = typeof s.mark === 'string' ? s.mark : ''; s.offcuts = list(s.offcuts, okWood); if (s.piece && !okWood(s.piece)) s.piece = null; if (s.shelf) s.shelf = list(s.shelf, okWood);
    if (s.daily && !plain(s.daily.days)) s.daily = null; if (s.keep && ((s.keep.job && !okJob(s.keep.job)) || (s.keep.piece && !okWood(s.keep.piece)))) s.keep = null;
    try { if (raw.length > 2 && (s.jobs.includes(0) || (JSON.parse(raw).job && !s.job) || (JSON.parse(raw).piece && !s.piece))) localStorage.setItem(KEY + '-damaged', raw); } catch (e) { /* storage off or full */ } return s;
  }
  function loadWorks() { const w = plain(read(WKEY)); if (!w || !Array.isArray(w.works)) return null; const good = w.works.filter((x) => plain(x) && okWood(x.data)); good.forEach((x) => { x.name = String(x.name || 'Early piece'); x.id = x.id || uid(); }); if (good.length < w.works.length) try { localStorage.setItem(WKEY + '-damaged', JSON.stringify(w)); } catch (e) { /* storage full */ } return good; }
  // saves from the first version kept bare pieces on the shelf, so work out what each one was
  function guess(d) { let best = null, bq = 0.6; try { const p = K.Piece.from(d); for (const pr of K.PRODUCTS) { if ((pr.kind === 'turn') !== p.round || (pr.kind === 'shape') !== !!p.poly) continue; const q = K.fit(p, { prod: pr.id }).q; if (q > bq) { bq = q; best = pr.name; } } p.dispose(); } catch (e) { return null; } return best || 'Early piece'; }
  const uid = () => Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  g.save = save;

  /* ---------- the job ---------- */
  g.steps = function () {
    const j = g.job, p = g.piece; if (!j || j.daily || j.friend) return []; if (j.build) return buildSteps(j, p); const pr = K.prod(j.prod), sp = K.SPECIES[j.species].name.toLowerCase(), k = pr.kind; const ok = p && !p.isBuild && rightWood(p, j, pr) && fits(p, pr); const s = [];
    s.push(pr.lam ? { text: `Glue up ${K.woodName(j).toLowerCase()} in ${K.LAMS[pr.lam].say}`, done: !!ok, at: p ? 'barrel' : 'glue' } : { text: `Take a ${sp} ${k === 'turn' ? 'turning blank' : k === 'shape' ? 'short board' : 'long board'} from the rack`, done: !!ok, at: p ? 'barrel' : 'rack' });
    const planed = !pr.thick || (ok && p.t / K.IN < pr.thick + 0.07); if (pr.thick) s.push({ text: `Plane it to ${K.frac(pr.thick)} in thick`, done: !!planed, at: 'planer' });
    const made = ok && (k === 'saw' ? p.cut && !p.poly && Math.abs(p.len / K.IN - pr.inches) < 1.5 : k === 'turn' ? p.turned && K.fit(p, j).q > 0.45 : !!p.poly);
    const cut = { text: k === 'saw' ? `Cut it to ${K.frac(pr.inches)} in on the table saw` : k === 'turn' ? 'Turn it to the blue line on the lathe' : 'Follow the pencil line on the bandsaw', done: !!made, at: { saw: 'saw', turn: 'lathe', shape: ok && p.len > 18.1 * K.IN ? 'saw' : 'band' }[k] }; s.push(cut);
    if (j.quest) cut.text = k === 'saw' ? cut.text : pr.mode === 'eye' ? (k === 'turn' ? 'Turn it on the lathe, by eye' : 'Cut it on the bandsaw, by eye') : pr.mode === 'memory' ? (k === 'turn' ? 'Turn it from memory on the lathe' : 'Cut it from memory on the bandsaw') : cut.text;
    const edged = !pr.edge || !!(ok && p.edge), worded = !pr.words || !!(ok && p.burn && p.burn.l.some((i) => i.k === 't' && i.s === j.words)); if (pr.edge) s.push({ text: `Give it ${K.EDGES[pr.edge].say} on the router`, done: edged, at: 'router' }); if (pr.words) s.push({ text: `Engrave \u201c${j.words}\u201d with the laser`, done: worded, at: 'laser' }); const all = made && planed && edged && worded;
    s.push({ text: 'Sand it smooth', done: !!(all && p.sand > 0.95), at: 'bench' }); s.push({ text: `Brush on ${K.FINISHES[j.finish].name.toLowerCase()}`, done: !!(all && p.fin > 0.95), at: 'bench' }); s.push(j.quest ? { text: 'Set it beside the old book', done: false, at: 'book' } : { text: 'Deliver it to the counter', done: false, at: 'counter' }); return s;
  };
  const rightWood = (p, j, pr) => (pr.lam ? !!p.lam && p.lam.p === pr.lam && p.lam.w.slice().sort().join() === (j.woods || []).slice().sort().join() : p.species === j.species && !p.lam);
  // on a job, the step that has to come before this machine, if it hasn't been done
  g.before = function (id) { const j = g.job; if (!j || j.build || !g.piece) return null; const s = g.steps(), i = s.findIndex((x) => !x.done); if (i < 1) return null; const k = s.findIndex((x, n) => x.at === id && n >= i); return k > i && s[i].at !== id ? s[i].text : null; };
  // is this piece of wood the right kind, and big enough, for the drawing?
  const fits = (p, pr) => (pr.kind === 'turn' ? p.round : !p.round && Math.abs(p.w / K.IN - (pr.stock === 'strip' ? 5 : 10)) < 0.1 && (pr.kind === 'saw' ? p.len / K.IN > pr.inches - 1.5 : p.poly || p.len / K.IN > Math.max(...pr.pts.map((q) => Math.abs(q[0]))) * 2 + 0.2));
  const FORM = { long: 'long board', short: 'short board', strip: 'narrow board', blank: 'turning blank' };
  // where the current part of a project has got to
  g.partState = function () { const j = g.job, p = g.piece, pr = K.prod(j.prod), ok = p && !p.isBuild && p.species === j.species && fits(p, pr), made = ok && (pr.kind === 'saw' ? p.cut && !p.poly && Math.abs(p.len / K.IN - pr.inches) < 1.5 : pr.kind === 'turn' ? p.turned && K.fit(p, j).q > 0.45 : !!p.poly); return { pr, ok, made }; };
  function buildSteps(j, p) {
    const b = K.project(j.build), out = [], sp = K.SPECIES[j.species].name.toLowerCase(); let cur = false;
    b.parts.forEach((pt) => { const done = !!j.parts[pt.key], many = pt.qty > 1 ? `${pt.name}, make 1 and copy ${pt.qty - 1}` : pt.name; if (done || cur) { out.push({ text: many, done, at: 'join' }); return; } cur = true; const s = g.partState(); out.push(!s.ok ? { text: `${many}: take a ${sp} ${FORM[K.stockFor(pt)]} from the rack`, done: false, at: p ? 'barrel' : 'rack' } : !s.made ? { text: `${many}: ${pt.kind === 'saw' ? `cut it to ${K.frac(pt.inches)} in on the table saw` : pt.kind === 'turn' ? 'turn it to the blue line on the lathe' : 'follow the pencil line on the bandsaw'}`, done: false, at: { saw: 'saw', turn: 'lathe', shape: p.len > 18.1 * K.IN ? 'saw' : 'band' }[pt.kind] } : { text: `${many}: set it on the joinery bench`, done: false, at: 'join' }); });
    const glued = !!(p && p.isBuild); out.push({ text: b.joint.type === 'drill' ? `Drill ${b.joint.holes.length} holes` : 'Saw the dovetails', done: !!j.joint, at: 'join' }, { text: 'Glue it together', done: glued, at: 'join' }, { text: `Brush on ${K.FINISHES[j.finish].name.toLowerCase()}`, done: glued && p.fin > 0.95, at: 'bench' }, { text: 'Take it to the counter', done: false, at: 'counter' }); return out;
  }
  // put a finished part on the bench. Copies are made to match, the way a shop uses a pattern
  g.setPart = function () { const j = g.job, p = g.piece, s = g.partState(); if (!s.made) return; const f = K.fit(p, j); j.parts[s.pr.key] = p.toJSON(); j.fits = { ...(j.fits || {}), [s.pr.key]: f.q }; j.cost = (j.cost || 0) + p.cost; p.dispose(); g.piece = null; const n = K.project(j.build).parts.find((q) => !j.parts[q.key]); j.prod = n ? n.id : 'b-' + j.build; K.sound.knock(); K.ui.toast(s.pr.qty > 1 ? `Good. The other ${s.pr.qty - 1} ${s.pr.qty === 2 ? 'is' : 'are'} copied to match.` : n ? 'On the bench. Next part.' : 'All the parts are here. Now the joints.'); g.changed(); };
  g.ready = () => { const s = g.steps(); return s.length > 0 && s.slice(0, -1).every((x) => x.done); };
  g.refresh = function () { const s = g.steps(); const k = JSON.stringify([g.job, s]); if (k === g._k) return; g._k = k; K.ui.ticket(g.job, s); };
  g.changed = function () { g.refresh(); save(); };
  g.chapterDone = (c) => K.QUESTS.filter((q) => q.ch === c).every((q) => g.quests[q.id]);
  const openWoods = () => Object.keys(K.SPECIES).filter((k) => !K.isLocked(K.SPECIES[k]));
  // once you've done a job, the board always has at least one that uses the newer machines
  const newJob = (kind) => { const on = g.jobs.filter(Boolean).map((x) => x.prod); return K.makeJob(openWoods(), on, kind || (g.done && !on.some((x) => K.prod(x).jobs) ? 'new' : undefined)); };
  const returnJob = () => { if (g.job && !g.job.quest && !g.job.build) { const i = g.jobs.findIndex((q) => q === null); g.jobs[i < 0 ? 0 : i] = g.job; } g.job = null; };
  function nextMark() { if (g.place !== 'shop') return null; if (K.guideTo) return K.guideTo; if (K.tut.on && !g.job) return K.tut.mark(); if (!g.job) return g.piece && g.piece.fin > 0.95 ? 'shelf' : g.piece || g.done > 3 ? null : 'counter'; const s = g.steps().find((x) => !x.done); return s ? s.at : null; }

  /* ---------- holding things ---------- */
  const redrawShadows = () => { K.lights.sun.shadow.needsUpdate = K.lights.spots[0].shadow.needsUpdate = K.renderer.shadowMap.needsUpdate = true; };
  function hold(p) {
    g.piece = p; if (!p) return; const o = p.obj; o.castShadow = false; redrawShadows(); K.hand.add(o); o.rotation.order = 'XYZ'; o.visible = true; const s = p && p.isBuild ? Math.min(0.62, 0.21 / Math.max(p.tall, p.wide)) : 0.62; o.scale.setScalar(s);
    if (p.isBuild) { o.rotation.set(0.12, -0.5, 0); o.position.set(0.24, -0.27 - p.low * s, -0.6); } else if (p.round) { o.position.set(0.3, -0.26, -0.62); o.rotation.set(0.5, 0.75, 0.42); } else { o.position.set(0.34, -0.3, -0.68 - Math.max(0, p.len - 0.4) * 0.35); o.rotation.set(0.55, 0.95, 0.28); }
  }

  /* ---------- stations ---------- */
  g.enter = function (id) {
    let st = K.stations[id]; if (K.guideTo === id) K.guideTo = null; if (st.use) { K.sound.click(); st.use(); return; } if (st.forBuild && g.piece && g.piece.isBuild) st = st.forBuild; g.go(st, id);
  };
  g.go = function (st, id) {
    g.mode = 'station'; g.station = st; g.stationId = id; near = null; K.ui.prompt(null); unlock(); document.body.classList.add('at-station');
    K.camera.updateMatrixWorld(); tween = { t: 0, d: K.reduced ? 0.01 : 0.75, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, ...pose(st) }; K.down = false; K.wheel = 0; K.mouse.set(0, 0); if (g.piece) { if (g.piece.isBuild) g.piece.items.forEach((i) => (i.p.obj.castShadow = true)); else g.piece.obj.castShadow = true; } st.enter(g.piece); const pr = g.job && K.prod(g.job.prod); K.ui.ref(pr && K.modeOf(g.job) === 'eye' && ((pr.kind === 'turn' && id === 'lathe') || (pr.kind === 'shape' && id === 'band')) ? pr : null); K.how.first(id);
  };
  g.leave = function () {
    const st = g.station; if (!st) return; if (K.how.on) { K.how.close(); return; } if (st.busy && st.busy()) { K.sound.buzz(); K.ui.hint(st.busyText || 'Finish the cut first. Hold the button.'); return; }
    if (g.run && !g.canHandIn()) return;
    st.leave(); K.ui.ref(null); g.station = null; g.mode = 'walk'; K.ui.tools(null); K.ui.tape.hide(); document.body.classList.remove('at-station'); if (st.again) { st.again = false; g.go(st, 'joint'); return; } if (g.run) { K.down = false; tween = { t: 0, d: 0.5, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, walk: true, f1: 68 }; g.runDone(); return; } hold(g.piece); tween = { t: 0, d: K.reduced ? 0.01 : 0.55, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, walk: true, f1: 68 }; K.down = false; g.changed(); lock();
  };
  const pose = (st) => { const v = st.view ? st.view(g.piece) : st; return { p1: v.cam.clone(), q1: look(v.cam, v.look), f1: v.fov || st.fov }; };
  const lm = new T.Matrix4(); const look = (a, b) => new T.Quaternion().setFromRotationMatrix(lm.lookAt(a, b, new T.Vector3(0, 1, 0)));
  function lock() { if (noLock || g.mode !== 'walk') return; try { const r = K.renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { if (!document.pointerLockElement) lockFail(); }); } catch (e) { lockFail(); } }
  let hadLock = false, ours = false; const unlock = () => { if (document.pointerLockElement) { ours = true; document.exitPointerLock(); } };
  // some embedded previews never allow the mouse to be captured, so fall back to dragging
  function lockFail() { if (!hadLock && !noLock) { noLock = true; K.ui.toast('Drag with the mouse to look around.', 5000); } }

  /* ---------- panels ---------- */
  function openPanel(build, cls) { still = 3; g.mode = 'panel'; K.ui.prompt(null); near = null; unlock(); K.ui.panel(build, cls); }
  g.closePanel = function () { K.ui.closePanel(); if (g.mode === 'panel' || g.mode === 'pause') { g.mode = 'walk'; lock(); } };
  g.openPanel = openPanel; g.hold = hold;
  const el = K.ui.el, btn = K.ui.btn;

  const woodPic = (id) => K.ui.thumb('wood-' + id, () => { const p = new K.Piece('long', id); p.seed = [4, 0.045, 0.01]; p.build(); p.fill(0); p.setFinish('oil'); p.fill(1, 150); return p; }, 420, 170, 'wood');
  g.openLumber = function (form) {
    const jp = g.job && K.prod(g.job.prod), building = jp && jp.kind === 'build', want = jp && !building && !jp.lam ? K.stockFor(jp) : null, count = jp ? K.stockCount(jp) : 1; form = form || want || 'long';
    openPanel((c) => {
      c.append(el('h1', '', 'Lumber rack')); c.append(el('p', 'lead', want ? `The ticket asks for ${K.SPECIES[g.job.species].name.toLowerCase()}, as a ${K.FORMS[want][0].toLowerCase()}.${count > 1 ? ` The price covers ${count}, enough for all ${jp.qty}.` : ''}` : jp && jp.lam ? 'This job starts at the glue-up bench on the left, not here. You can still take a board.' : 'Take anything you can afford. Prices follow real lumberyard rates by the board foot. If you\u2019re broke, the pine is free.'));
      const seg = el('div', 'seg'); Object.entries(K.FORMS).forEach(([k, f]) => { const b = btn('', k === form ? 'on' : '', () => { g.openLumber(k); K.sound.click(); }); b.append(el('b', '', f[0]), el('span', '', f[1])); b.setAttribute('aria-pressed', k === form); seg.append(b); }); if (g.offcuts.length) { const b = btn('', form === 'off' ? 'on' : '', () => { g.openLumber('off'); K.sound.click(); }); b.append(el('b', '', 'Offcuts'), el('span', '', `${g.offcuts.length} saved, free`)); seg.append(b); } c.append(seg);
      if (form === 'off') { const l = el('div', 'woods'); g.offcuts.forEach((o, i) => { const b = btn('', 'wood' + (g.job && g.job.species === o.species ? ' want' : ''), () => { g.offcuts.splice(i, 1); const p = K.Piece.from(o); hold(p); K.sound.knock(); g.closePanel(); g.changed(); }); const im = el('img'); im.alt = ''; im.src = woodPic(o.species); const d = el('div'); d.append(el('b', '', K.SPECIES[o.species].name), el('span', '', `${K.frac(o.len / K.IN)} \u00d7 ${K.frac(o.w / K.IN)} in`)); b.append(im, d); l.append(b); }); c.append(l); const f = el('div', 'foot'); f.append(btn('Never mind', 'plain', g.closePanel)); c.append(f); return; }
      const grid = el('div', 'woods'); Object.entries(K.SPECIES).forEach(([id, s]) => {
        const locked = K.isLocked(s) && !(g.job && g.job.species === id), full = K.price(id, form) * (form === want ? count : 1), price = id === 'pine' && g.money < full ? 0 : full, poor = g.money < price; const b = btn('', 'wood' + (g.job && g.job.species === id ? ' want' : ''), () => { g.money -= price; K.ui.money(g.money, g.done); const np = new K.Piece(form, id); np.cost = price; hold(np); K.sound.knock(); g.closePanel(); g.changed(); K.ui.toast(want ? { long: 'Take it to the table saw.', strip: 'Take it to the table saw.', short: 'Take it to the bandsaw.', blank: 'Take it to the lathe.' }[form] : 'Make whatever you like.'); });
        b.disabled = locked || poor || (K.tut.on && want && (id !== g.job.species || form !== want)); const im = el('img'); im.alt = ''; im.src = woodPic(id); const d = el('div'); d.append(el('b', '', s.name), el('span', '', locked ? (s.chapter !== undefined ? `Finish chapter ${s.chapter + 1} of the old book` : `Opens after ${s.jobs} ${s.jobs === 1 ? 'job' : 'jobs'}`) : poor ? `$${price}, not enough cash` : price ? `$${price}, at $${s.bf} a board foot` : 'Free')); b.append(im, d); grid.append(b);
      }); c.append(grid); const f = el('div', 'foot'); f.append(btn('Never mind', 'plain', g.closePanel)); c.append(f);
    }, 'lumber');
  };

  // what the picture for a ticket shows. Pictures are made ahead of time, one at a time, while nothing on screen is moving
  const shot = (j) => (j.build ? [`build-${j.build}-${j.species}-${j.finish}`, () => K.sampleBuild(K.project(j.build), j.species, j.finish)] : [`job-${j.prod}-${j.woods || j.species}-${j.finish}-${j.words || ''}`, () => K.samplePiece(j)]);
  g.nextPicture = function () { const j = [g.job, ...g.jobs].find((q) => q && !K.ui.hasThumb(shot(q)[0])); if (j) K.ui.thumb(...shot(j)); return !!j; };
  function buildCard(j) { const b = K.project(j.build), d = el('article', 'job'), im = el('img'); im.alt = `${b.name} in ${K.SPECIES[j.species].name}`; im.src = K.ui.thumb(...shot(j)); d.append(im, el('h2', '', b.name), el('p', 'spec', `${K.SPECIES[j.species].name}, ${K.FINISHES[j.finish].name.toLowerCase()}`), el('p', 'note', `\u201c${j.note}\u201d`), el('p', 'who', j.who)); const r = el('div', 'row'); r.append(el('b', '', '$' + j.pay)); d.append(r); return d; }
  function jobCard(j, foot) {
    if (j.build) return buildCard(j); const pr = K.prod(j.prod), d = el('article', 'job'), more = [pr.inches && `${K.frac(pr.inches)} in long`, pr.thick && `${K.frac(pr.thick)} in thick`, pr.edge && K.EDGES[pr.edge].say.replace(/^an? /, '')].filter(Boolean).map((t) => ', ' + t).join(''); if (j.tut && K.tut.on) d.classList.add('want'); if (j.quest) d.classList.add('quest'); const im = el('img'); im.alt = `${pr.name} in ${K.woodName(j)}`; im.src = K.ui.thumb(...shot(j)); d.append(im, el('h2', '', pr.name), el('p', 'spec', `${K.woodName(j)}, ${K.FINISHES[j.finish].name.toLowerCase()}${more}${j.words ? `. Says \u201c${j.words}\u201d` : ''}`), el('p', 'note', j.quest ? j.note : `\u201c${j.note}\u201d`), el('p', 'who', j.who)); const r = el('div', 'row'); r.append(el('b', '', '$' + j.pay)); if (foot) r.append(foot); d.append(r); return d;
  }
  g.openJobs = function () {
    openPanel((c) => {
      if (g.job) {
        const rd = g.ready(); c.append(el('h1', '', rd && !g.job.quest ? 'Ready to hand over?' : 'Your job')); const w = el('div', 'one'); w.append(jobCard(g.job)); const s = el('div', 'side');
        if (rd && !g.job.quest) { s.append(el('p', 'lead', `${g.job.who} is here to pick it up.`), btn('Deliver it', 'main', g.deliver)); } else { const n = g.steps().find((x) => !x.done); s.append(el('p', 'lead', `Next: ${n.text.charAt(0).toLowerCase() + n.text.slice(1)}.`), btn('Back to work', 'main', g.closePanel)); }
        s.append(btn('Give up this job', 'plain', () => { if (g.job.quest || g.job.build) { if (g.piece && g.piece.isBuild) { g.piece.dispose(); g.piece = null; } g.job = null; } else { const i = g.jobs.findIndex((q) => q === null); g.jobs[i < 0 ? 0 : i] = newJob(); g.job = null; } g.changed(); g.openJobs(); })); w.append(s); c.append(w); return;
      }
      c.append(el('h1', '', 'Job board')); const l = el('div', 'jobs'); g.jobs.forEach((j, i) => { if (!j) return; const take = btn(K.tut.on && !j.tut ? 'Later' : 'Take this job', 'main', () => { g.job = j; g.jobs[i] = null; K.sound.stamp(); g.closePanel(); g.changed(); if (!g.piece && !K.tut.on) K.ui.toast(`Follow the yellow line to the ${K.prod(j.prod).lam ? 'glue-up bench' : 'lumber rack'}.`); }); take.disabled = K.tut.on && !j.tut; l.append(jobCard(j, take)); }); c.append(l); const f = el('div', 'foot'); f.append(btn('Not now', 'plain', g.closePanel), btn('Tool catalog', 'plain', g.openCatalog), btn('Shop guide', 'plain', () => K.openGuide())); c.append(f);
    }, 'board');
  };
  const bar = (n, v, t) => { const r = el('div', 'bar'); r.append(el('span', '', n), el('em', '', t)); const b = el('i'); b.style.setProperty('--v', Math.round(v * 100) + '%'); r.append(b); return r; };
  function sellBuild() {
    const j = g.job, p = g.piece, b = K.project(j.build), f = Object.values(j.fits), pf = f.reduce((x, y) => x + y, 0) / f.length, fin = p.finish === j.finish ? 1 : 0.35, q = 0.4 * pf + 0.4 * j.joint.q + 0.2 * fin, tip = j.joint.q > 0.93 && pf > 0.9 ? Math.round(j.pay * 0.15) : 0, paid = Math.round(j.pay * (0.35 + 0.65 * q)) + tip; p.cost = j.cost; g.money += paid; g.done++; g.job = null; g.piece = null; keep(p, { name: b.name, who: j.who, paid, fit: q }); K.ui.money(g.money, g.done); g.changed(); K.sound.bell();
    openPanel((c) => { const card = buildCard(j); card.append(el('div', 'stamp', q > 0.92 ? 'Heirloom' : q > 0.78 ? 'Good work' : q > 0.6 ? 'Fair' : 'Rough')); c.append(el('h1', '', `${j.who} paid $${paid}`)); const w = el('div', 'one'), s = el('div', 'side'); w.append(card); s.append(bar('Parts', pf, `${Math.round(pf * 100)}% match`), bar(b.joint.type === 'drill' ? 'Drilling' : 'Dovetails', j.joint.q, j.joint.q > 0.93 ? 'Tight' : j.joint.q > 0.7 ? 'Good' : 'Loose'), bar('Finish', fin, fin === 1 ? 'As ordered' : `Asked for ${K.FINISHES[j.finish].name.toLowerCase()}`)); const net = paid - j.cost; s.append(el('p', 'sum', `Paid $${paid}${tip ? `, with a $${tip} tip` : ''}. The wood cost $${j.cost}, so you ${net >= 0 ? 'cleared' : 'lost'} $${Math.abs(net)}.`), el('p', '', 'You kept a twin for your gallery.')); const f2 = el('div', 'foot'); f2.append(btn('Plan another project', 'main', g.openProjects), btn('Back to the shop', 'plain', g.closePanel)); s.append(f2); w.append(s); c.append(w); setTimeout(() => K.sound.stamp(), 420); setTimeout(() => K.sound.cash(), 700); }, 'board');
  }
  g.deliver = function () {
    if (g.job.build) return sellBuild();
    const j = g.job, p = g.piece, pr = K.prod(j.prod), f = K.fitAll(p, j), fq = K.clamp(f.q - 0.02 * (j.peeks || 0), 0, 1), fin = p.finish === j.finish ? p.fin : 0.35, q = 0.55 * fq + 0.2 * p.sand + 0.25 * fin; const again = j.quest && g.quests[pr.id];
    const base = Math.round(j.pay * (0.35 + 0.65 * q) * (again ? 0.4 : 1)), tip = !j.quest && fq > 0.95 && fin > 0.9 ? Math.round(j.pay * 0.2) : 0, paid = base + tip, had = openWoods(), wasDone = K.CHAPTERS.map((_, i) => g.chapterDone(i)), stars = j.quest ? K.stars(fq) : 0;
    g.money += paid; g.done++; g.job = null; g.piece = null; if (j.quest) { const o = g.quests[pr.id]; if (!o || stars > o.stars) g.quests[pr.id] = { stars, best: Math.max(fq, o ? o.best : 0) }; } else { const i = g.jobs.findIndex((x) => x === null); g.jobs[i < 0 ? 0 : i] = newJob(); }
    keep(p, { name: pr.name, who: j.who, paid, fit: fq, stars: stars || undefined, quest: j.quest ? pr.id : undefined, note: j.note }); const fresh = openWoods().filter((k) => !had.includes(k)), chap = K.CHAPTERS.findIndex((_, i) => !wasDone[i] && g.chapterDone(i)); K.ui.money(g.money, g.done); g.changed(); K.sound.bell(); const data = p.toJSON(), lesson = K.tut.on; if (lesson) K.tut.finish();
    openPanel((c) => {
      const card = jobCard(j); card.append(el('div', 'stamp', q > 0.93 ? 'Superb' : q > 0.8 ? 'Good work' : q > 0.6 ? 'Fair' : 'Rough')); c.append(el('h1', '', j.quest ? `${pr.name}, remade` : `${j.who} paid $${paid}`)); const w = el('div', 'one'); w.append(card); const s = el('div', 'side');
      if (j.quest) s.append(K.starRow(stars, true)); const cmp = K.compare(pr, data); if (cmp) { const fg = el('figure', 'cmp'); fg.append(cmp, el('figcaption', '', 'Your piece in yellow, over the drawing')); s.append(fg); }
      s.append(bar('Fit', f.extras.length ? f.base.q : fq, f.text + (j.peeks ? `, ${j.peeks} ${j.peeks === 1 ? 'peek' : 'peeks'}` : '')), ...f.extras.map((x) => bar(x.name, x.q, x.text)), bar('Finish', fin, p.finish === j.finish ? 'As ordered' : `Asked for ${K.FINISHES[j.finish].name.toLowerCase()}`));
      const net = paid - p.cost; s.append(el('p', 'sum', `Paid $${paid}${tip ? `, with a $${tip} tip` : again ? ', less the second time' : ''}. The wood cost $${p.cost}, so you ${net >= 0 ? 'cleared' : 'lost'} $${Math.abs(net)}.`));
      if (chap >= 0) s.append(el('p', 'new', `Chapter ${chap + 1} finished. You earned: ${K.CHAPTERS[chap].reward.charAt(0).toLowerCase() + K.CHAPTERS[chap].reward.slice(1)}.`)); else if (fresh.length) s.append(el('p', 'new', `${K.SPECIES[fresh[0]].name} is now on the lumber rack.`));
      if (lesson) s.append(el('p', 'new', 'That\u2019s how every job goes: board, wood, machine, bench, counter. The ticket always shows the next step, and the yellow line takes you there.')); else s.append(el('p', '', g.done === 1 ? 'You kept a twin of it. It\u2019s on your shelf, and in the gallery through the barn door.' : g.done === 2 ? 'The old book by the door has harder things to try.' : 'It\u2019s in your gallery.')); const b = el('div', 'foot'); b.append(j.quest ? btn('Back to the book', 'main', () => g.openBook()) : g.job ? btn('Back to your job', 'main', g.closePanel) : btn('Pick another job', 'main', g.openJobs), ...(lesson ? [btn('See every machine', 'plain', () => K.openGuide())] : []), btn('Back to the shop', 'plain', g.closePanel)); s.append(b); w.append(s); c.append(w); setTimeout(() => K.sound.stamp(), 420); setTimeout(() => K.sound.cash(), 700);
    }, 'board');
  };

  /* ---------- furniture projects ---------- */
  let wood1 = null;
  const pickWood = () => { const open = openWoods(); if (!open.includes(wood1)) wood1 = open[open.length - 1]; return open; };
  g.openProjects = function () {
    const open = pickWood(); openPanel((c) => {
      c.append(el('h1', '', 'Furniture projects'), el('p', 'lead', 'Make the parts, cut the joints, glue it up. Make one of each repeated part and the rest are copied to match.')); const seg = el('div', 'seg small'); open.forEach((k) => { const x = btn(K.SPECIES[k].name, k === wood1 ? 'on' : '', () => { wood1 = k; K.sound.click(); g.openProjects(); }); seg.append(x); }); c.append(seg); const l = el('div', 'projects');
      K.PROJECTS.forEach((b) => { const lock = g.done < b.jobs, cost = K.woodCost(b, wood1), x = btn('', 'project', () => g.openProject(b)); x.disabled = lock; const im = el('img'); im.alt = ''; im.src = K.ui.thumb(`build-${b.id}-${wood1}-oil`, () => K.sampleBuild(b, wood1, 'oil')); const d = el('div'); d.append(el('b', '', b.name), el('span', '', lock ? `Opens after ${b.jobs} ${b.jobs === 1 ? 'job' : 'jobs'}` : `$${cost} of wood, pays up to $${K.buildPay(b, wood1)}`)); x.append(im, d); l.append(x); }); c.append(l); const f = el('div', 'foot'); f.append(btn('Close', 'plain', g.closePanel)); c.append(f);
    }, 'lumber');
  };
  g.openProject = function (b) {
    pickWood(); K.sound.click(); openPanel((c) => {
      const w = el('div', 'one'), im = el('img', 'hero'); im.alt = b.name; im.src = K.ui.thumb(`build-${b.id}-${wood1}-oil`, () => K.sampleBuild(b, wood1, 'oil')); const s = el('div', 'side'); s.append(el('h1', '', b.name), el('p', 'lead', b.look)); const ul = el('ul', 'cuts'); b.parts.forEach((p) => ul.append(el('li', '', `${p.qty} \u00d7 ${p.name.toLowerCase()}, ${{ saw: 'table saw', turn: 'lathe', shape: 'bandsaw' }[p.kind]}`))); ul.append(el('li', '', b.joint.type === 'drill' ? `${b.joint.holes.length} drilled holes` : 'Dovetails, six saw cuts')); s.append(ul, el('p', 'sum', `$${K.woodCost(b, wood1)} of ${K.SPECIES[wood1].name.toLowerCase()} in all, paid as you take it. Pays up to $${K.buildPay(b, wood1)}.`)); if (g.job) s.append(el('p', '', g.job.quest || g.job.build ? 'This replaces what you\u2019re working on.' : 'Your current job goes back on the board.'));
      const f = el('div', 'foot'); f.append(btn('Start building', 'main', () => { returnJob(); const who = K.makeJob(openWoods()); g.job = { build: b.id, prod: b.parts[0].id, species: wood1, finish: who.finish, who: who.who, note: who.note, pay: K.buildPay(b, wood1), parts: {}, joint: null, cost: 0 }; K.sound.stamp(); g.closePanel(); g.changed(); }), btn('Print the plan', 'plain', () => K.showPlan({ name: b.name, species: wood1, finish: 'oil', build: b.id }, () => g.openProject(b))), btn('Back', 'plain', g.openProjects)); s.append(f); w.append(im, s); c.append(w);
    }, 'board');
  };
  g.openCatalog = function () {
    openPanel((c) => {
      const pay = (n, fn) => { if (g.money < n) { K.sound.buzz(); return; } g.money -= n; fn(); K.ui.money(g.money, g.done); K.sound.cash(); g.changed(); still = 3; g.openCatalog(); }; c.append(el('h1', '', 'Tool catalog'), el('p', 'lead', `You have $${g.money}. The daily challenge always uses standard tools, so it stays fair.`)); const w = el('div', 'two'), t = el('div', 'goods');
      K.TOOLS.forEach((o) => { const x = el('div', 'good'), d = el('div'); d.append(el('b', '', o.name), el('p', '', o.text)); const own = g.own[o.id], b = btn(own ? 'Owned' : '$' + o.price, 'main', () => pay(o.price, () => { g.own[o.id] = true; })); b.disabled = own || g.money < o.price; x.append(d, b); t.append(x); }); const s = el('div', 'set'); const sw = (title, list, key, hex) => { s.append(el('h2', '', title)); const l = el('div', 'swatches'); list.forEach((o) => { const [id, name] = o, price = o[o.length - 1], own = !price || g.own[key + id], on = g.look[key] === id, b = btn('', on ? 'on' : '', () => { const use = () => { g.own[key + id] = true; g.look[key] = id; K.applyLook(); still = 3; if (g.place === 'shop') K.setTime(opts.night, K.renderer, K.scene); }; if (own) { use(); K.sound.click(); g.changed(); g.openCatalog(); } else pay(price, use); }); b.setAttribute('aria-pressed', on); b.disabled = !own && g.money < price; const i = el('i'); i.style.background = o[hex]; b.append(i, el('span', '', name), el('em', '', on ? 'In use' : own ? 'Owned' : '$' + price)); l.append(b); }); s.append(l); };
      sw('Machine paint', K.PAINTS, 'paint', 2); sw('Neon sign', K.NEONS, 'neon', 2); w.append(t, s); c.append(w); const f = el('div', 'foot'); f.append(btn('Close', 'main', g.closePanel)); c.append(f);
    }, 'catalog');
  };

  /* ---------- the campaign ---------- */
  g.openBook = function () {
    openPanel((c) => {
      const got = K.QUESTS.reduce((a, q) => a + (g.quests[q.id] ? g.quests[q.id].stars : 0), 0), made = K.QUESTS.filter((q) => g.quests[q.id]).length; const hd = el('header'); hd.append(el('h1', '', 'The old book'), el('p', 'lead', made ? `${made} of 12 remade, ${got} of 36 stars.` : 'Twelve real things worth making again.')); c.append(hd);
      K.CHAPTERS.forEach((ch, i) => { const open = i === 0 || g.chapterDone(i - 1), sec = el('section', open ? '' : 'shut'); const t = el('div', 'ch'); t.append(el('h2', '', `${i + 1}. ${ch.name}`), el('p', '', open ? ch.how : `Finish chapter ${i} to open this one.`), el('p', 'gift', g.chapterDone(i) ? `Earned: ${ch.reward}` : `Reward: ${ch.reward}`)); const l = el('div', 'plates');
        K.QUESTS.filter((q) => q.ch === i).forEach((q) => { const b = btn('', 'plate', () => g.openPlate(q)); b.disabled = !open; const r = g.quests[q.id]; b.append(K.drawing(q, false), el('b', '', q.name), el('span', '', q.place)); b.append(r ? K.starRow(r.stars) : el('em', '', g.job && g.job.prod === q.id ? 'On your ticket' : open ? 'Not made yet' : 'Locked')); l.append(b); }); sec.append(t, l); c.append(sec); });
      const f = el('div', 'foot'); f.append(btn('Close the book', 'plain', g.closePanel)); c.append(f);
    }, 'book');
  };
  g.openPlate = function (q) {
    K.sound.click(); openPanel((c) => {
      const w = el('div', 'spread'), a = el('div', 'fig'), b = el('div', 'txt'); a.append(K.drawing(q)); const cost = K.price(q.species, K.stockFor(q)), r = g.quests[q.id]; b.append(el('h1', '', q.name), el('p', 'place', q.place), el('p', 'fact', q.fact), el('p', 'how', K.CHAPTERS[q.ch].how)); const dl = el('dl'); [['Wood', `${K.SPECIES[q.species].name}, ${K.FORMS[K.formFor(q.kind)][0].toLowerCase()}, $${cost}`], ['Finish', K.FINISHES[q.finish].name], ['Pays', r ? `Up to $${Math.round(K.payFor(q, q.species) * 0.4)} the second time` : `Up to $${K.payFor(q, q.species)}`]].forEach(([x, y]) => dl.append(el('dt', '', x), el('dd', '', y))); b.append(dl); if (r) b.append(K.starRow(r.stars, true));
      const on = g.job && g.job.prod === q.id; if (g.job && !on) b.append(el('p', 'how', g.job.quest ? 'This replaces the drawing you\u2019re working on.' : 'Your current job goes back on the board.')); const f = el('div', 'foot'); f.append(on ? btn('Keep working', 'main', g.closePanel) : btn(r ? 'Make it again' : 'Make this', 'main', () => { returnJob(); g.job = K.questJob(q); K.sound.stamp(); g.closePanel(); g.changed(); }), btn('Print the plan', 'plain', () => K.showPlan({ name: q.name, species: q.species, finish: q.finish, pr: q }, () => g.openPlate(q))), btn('Back to the book', 'plain', g.openBook)); b.append(f); w.append(a, b); c.append(w);
    }, 'book');
  };
  g.scrap = function () { const p = g.piece; if (!p) return; p.dispose(); g.piece = null; K.sound.knock(); K.ui.toast('Into the barrel.'); g.changed(); };
  // every finished piece is kept: all of them in the gallery, the newest 18 on the shelf in the shop
  g.keep = (p, i) => keep(p, i);
  function keep(p, info) { g.works.push(Object.assign({ id: uid(), at: Date.now(), data: p.toJSON() }, info)); saveWorks(); putOnShelf(p); }
  function putOnShelf(p) {
    if (g.shelf.length >= 18) { g.shelf.shift().dispose(); g.shelf.forEach((s, i) => seat(s, i)); }
    g.shelf.push(p); seat(p, g.shelf.length - 1); redrawShadows();
  }
  function fillShelf() { g.shelf.forEach((p) => p.dispose()); g.shelf = []; g.works.slice(-18).forEach((w) => { try { putOnShelf(K.revive(w.data)); } catch (e) { /* skip a damaged entry */ } }); }
  function seat(p, i) { const s = K.shelfSlot(i), o = p.obj; K.room.add(o); o.visible = o.castShadow = true; o.rotation.order = 'YXZ'; if (p.isBuild) { const k = Math.min(0.46 / p.tall, 0.47 / Math.max(p.wide, 0.1), 0.24 / Math.min(p.len, p.w)); o.scale.setScalar(k); o.position.set(s.x, s.y - p.low * k, s.z); o.rotation.set(0, Math.PI, 0); } else if (p.round) { const k = 0.96; o.scale.setScalar(k); o.position.set(s.x, s.y + (p.len * k) / 2, s.z); o.rotation.set(0, 0, p.R[0] > p.R[p.R.length - 1] ? Math.PI / 2 : -Math.PI / 2); } else { const k = Math.min(1, 0.49 / p.len), low = p.poly ? Math.max(...p.poly.map((q) => q[1])) : p.w / 2; o.scale.setScalar(k); o.position.set(s.x, s.y + low * k, s.z + 0.05); o.rotation.set(Math.PI / 2 - 0.16, Math.PI, 0); } }
  g.shelve = function () { const p = g.piece; g.piece = null; const n = g.works.filter((w) => w.free).length + 1; keep(p, { name: `Untitled no. ${n}`, free: true }); K.sound.knock(); K.ui.toast('It\u2019s on your shelf and in your gallery. You can name it there.', 5000); g.changed(); };

  /* ---------- the gallery ---------- */
  g.travel = function (to) {
    if (g.mode !== 'walk') return; g.mode = 'travel'; near = null; K.ui.prompt(null); const f = $('fade'); f.classList.add('on'); K.sound.knock();
    setTimeout(() => {
      g.place = to; document.body.classList.toggle('in-gallery', to === 'gallery');
      if (to === 'gallery') { K.gallery.open(); K.bloom.strength = 0.3; pl.x = 0; pl.z = -0.75; pl.yaw = 0; pl.pitch = 0; } else { K.gallery.close(); K.setTime(opts.night, K.renderer, K.scene); K.bloom.strength = opts.night ? 0.5 : 0.24; pl.x = 2.9; pl.z = 3.55; pl.yaw = 0.3; pl.pitch = 0; }
      pl.vx = pl.vz = 0; g.mode = 'walk'; f.classList.remove('on'); lock(); if (to === 'gallery' && !g.works.length) K.ui.toast('Nothing here yet. Everything you finish will hang in this hall.', 5000);
    }, K.reduced ? 20 : 330);
  };
  let look1 = null; // the piece being looked at up close
  const info = $('info');
  g.inspect = function (i) {
    const w = K.gallery.work(i), v = K.gallery.pose(i); look1 = { i, w, zoom: v.fov }; K.gallery.held = i; g.mode = 'inspect'; near = null; K.ui.prompt(null); unlock(); K.sound.click(); K.camera.updateMatrixWorld(); tween = { t: 0, d: K.reduced ? 0.01 : 0.7, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, p1: v.cam, q1: look(v.cam, v.look), f1: v.fov };
    info.replaceChildren(); const nm = el('input'); nm.type = 'text'; nm.id = 'piece-name'; nm.maxLength = 34; nm.value = w.name; nm.setAttribute('aria-label', 'Name of this piece'); nm.onchange = () => { w.name = nm.value.trim() || 'Untitled'; nm.value = w.name; saveWorks(); K.gallery.relabel(i); }; nm.onkeydown = (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); nm.blur(); } };
    const lines = [`${K.woodName(w.data)}, ${w.data.finish ? K.FINISHES[w.data.finish].name.toLowerCase() : 'no finish'}`]; if (w.at) lines.push(`Made ${K.gallery.date(w.at)}`); if (w.quest) lines.push(`From the old book: ${w.who}`); else if (w.who) lines.push(`Made for ${w.who}, who paid $${w.paid}`); else if (w.free) lines.push('Made for the fun of it'); if (w.copyOf) lines.push(`Copied from ${w.copyOf}`); if (w.daily) lines.push('Daily challenge'); if (w.score !== undefined) lines.push(`${w.score} points`); if (w.fit !== undefined) lines.push(`${Math.round(w.fit * 100)}% ${w.data.build ? 'overall' : 'match to the drawing'}`);
    info.append(nm); if (w.stars) info.append(K.starRow(w.stars, true)); lines.forEach((t) => info.append(el('p', '', t))); info.append(el('p', 'tip', window.KERF_TOUCH ? 'Drag to turn it. Pinch to zoom. Tap the name to change it.' : 'Drag to turn it. Scroll to zoom. Click the name to change it.')); const b = el('div', 'foot'); b.append(btn('Step back', 'main', g.stepBack));
    b.append(btn('Print the plan', 'plain', () => { const plan = w.data.build ? { build: w.data.pid } : { data: w.data }; g.stepBack(); K.showPlan({ name: w.name, species: w.data.species, finish: w.data.finish, ...plan }, g.closePanel); })); if (K.canChallenge(w.data)) { const ch = btn('Challenge a friend', 'plain', () => { const t = K.shareLink(K.friendCode(w, g.daily.name)); K.copy(t).then(() => { ch.textContent = /^http/.test(t) ? 'Link copied' : 'Code copied'; }).catch(() => { const a = el('textarea'); a.rows = 3; a.value = t; info.append(a); a.select(); }); }); b.append(ch); }
    if (self === top) b.append(btn('Save a picture', 'plain', () => { K.composer.render(0); const a = el('a'); a.href = $('view').toDataURL('image/png'); a.download = w.name.replace(/[^\p{L}\p{N} ._-]/gu, '') + '.png'; a.click(); }));
    const rm = btn('Remove', 'plain', () => { if (!rm._a) { rm._a = true; rm.textContent = 'Remove for good?'; return; } g.works.splice(g.works.indexOf(w), 1); saveWorks(); g.stepBack(); K.gallery.clear(); K.gallery.open(); fillShelf(); }); b.append(rm); info.append(b); info.hidden = false;
  };
  g.stepBack = function () { if (!look1) return; if (document.activeElement) document.activeElement.blur(); K.gallery.held = -1; const l = K.gallery.live.get(look1.i); if (l && !l.p.round) l.h.rotation.y = l.ry; look1 = null; info.hidden = true; g.mode = 'walk'; tween = { t: 0, d: K.reduced ? 0.01 : 0.5, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, walk: true, f1: 68 }; lock(); };

  /* ---------- backup ---------- */
  const pack = () => JSON.stringify({ kerf: 2, main: read(KEY), works: g.works }); const enc = (t) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return 'KERF' + btoa(s); }; const dec = (t) => { t = t.trim(); return JSON.parse(t.startsWith('KERF') ? new TextDecoder().decode(Uint8Array.from(atob(t.slice(4)), (c) => c.charCodeAt(0))) : t); };
  g.openBackup = function () {
    save(); openPanel((c) => {
      c.append(el('h1', '', 'Back up your shop'), el('p', 'lead', 'Your shop is saved in this browser only. Copy the save code to keep it safe or to move it to another computer.')); const say = el('p', 'new', ''); const f = el('div', 'foot'); const ta = el('textarea'); ta.id = 'save-code'; ta.rows = 5; ta.placeholder = 'Paste a save code here to load it'; ta.setAttribute('aria-label', 'Save code');
      f.append(btn('Copy my save code', 'main', () => { const t = enc(pack()); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => (say.textContent = 'Copied. Paste it somewhere safe, like a note or an email to yourself.')).catch(() => { ta.value = t; ta.select(); say.textContent = 'Select the code in the box and copy it.'; }); }));
      if (self === top) f.append(btn('Save it as a file', 'plain', () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([pack()], { type: 'application/json' })); a.download = 'Kerf shop backup.json'; a.click(); })); const fi = el('input'); fi.type = 'file'; fi.id = 'save-file'; fi.accept = '.json,.txt'; fi.hidden = true; fi.onchange = async () => { if (fi.files[0]) { ta.value = await fi.files[0].text(); say.textContent = 'File read. Press Load to use it.'; } }; f.append(fi, btn('Choose a backup file', 'plain', () => fi.click())); c.append(f, ta);
      const f2 = el('div', 'foot'); const go = btn('Load this save', 'main', () => { let d; try { d = dec(ta.value); if (!d.kerf || !Array.isArray(d.works)) throw 0; } catch (e) { say.textContent = 'That isn\u2019t a Kerf save code. Copy the whole code and try again.'; return; } if (!go._a) { go._a = true; go.textContent = 'Replace this shop?'; say.textContent = `This save has ${d.works.length} ${d.works.length === 1 ? 'piece' : 'pieces'}. Loading it replaces the shop you have now.`; return; } try { if (d.main) localStorage.setItem(KEY, JSON.stringify(d.main)); localStorage.setItem(WKEY, JSON.stringify({ v: 1, works: d.works })); } catch (e) { say.textContent = 'This browser wouldn\u2019t save it.'; return; } location.reload(); }); f2.append(go, btn('Close', 'plain', g.closePanel)); c.append(f2, say);
    }, 'pause');
  };

  g.relight = function () { still = 3; if (g.place === 'gallery') K.gallery.open(); else K.setTime(opts.night, K.renderer, K.scene); };
  g.setNight = function (n) { opts.night = n; still = 3; K.sound.click(); if (g.place !== 'shop') { save(); return; } K.setTime(n, K.renderer, K.scene); K.bloom.strength = n ? 0.5 : 0.24; save(); };

  g.pause = function () {
    if (g.mode !== 'walk') return; still = 3; g.mode = 'pause'; K.ui.prompt(null); unlock();
    K.ui.panel((c) => {
      c.append(el('h1', '', 'Paused')); const keysTxt = window.KERF_TOUCH ? [['Left thumb', 'Walk'], ['Drag', 'Look around'], ['Yellow button', 'Use what you\u2019re facing'], ['Machines', 'Drag on the wood, or hold the round button'], ['Ticket', 'Tap to see every step']] : [['W A S D', 'Walk'], ['Mouse', 'Look around'], ['E', 'Use what you\u2019re facing, or step away'], ['Hold button', 'Cut, turn, sand or brush'], ['1 to 7', 'Change tool'], ['F', 'Peek, cut again or burn your mark'], ['H', 'How this machine works'], ['G', 'Shop guide and map'], ['M', 'Sound on or off']]; const w = el('div', 'two'); const dl = el('dl'); keysTxt.forEach(([a, b]) => dl.append(el('dt', '', a), el('dd', '', b))); const lf = el('div'); lf.append(dl); w.append(lf); const s = el('div', 'set');
      const row = (n, x) => { const r = el('div', 'opt'); r.append(el('span', '', n), x); s.append(r); }; const seg = (list, cur, fn) => { const d = el('div', 'seg small'); list.forEach(([v, n]) => { const b = btn(n, v === cur ? 'on' : '', () => { [...d.children].forEach((q) => q.classList.remove('on')); b.classList.add('on'); fn(v); save(); K.sound.click(); }); d.append(b); }); return d; };
      row('Picture', seg([['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], opts.quality, (v) => { opts.quality = v; K.setQuality(v); still = 3; })); row('Light', seg([[false, 'Golden hour'], [true, 'Night']], opts.night, (v) => g.setNight(v))); row('Sound', seg([[false, 'On'], [true, 'Off']], opts.mute, (v) => { opts.mute = v; K.sound.mute(v); }));
      const r = el('input'); r.type = 'range'; r.id = 'sens'; r.min = 0.3; r.max = 2.5; r.step = 0.1; r.value = opts.sens; r.setAttribute('aria-label', 'Mouse speed'); r.oninput = () => { opts.sens = sens = +r.value; save(); }; row(window.KERF_TOUCH ? 'Look speed' : 'Mouse speed', r); const mk1 = el('input'); mk1.type = 'text'; mk1.id = 'mark'; mk1.maxLength = 3; mk1.value = g.mark; mk1.placeholder = 'Initials'; mk1.setAttribute('aria-label', 'Your maker\u2019s mark, up to 3 letters'); mk1.oninput = () => { mk1.value = g.mark = K.cleanMark(mk1.value); save(); }; row('Maker\u2019s mark', mk1); row('Yellow floor line', seg([[true, 'Show'], [false, 'Hide']], opts.line, (v) => { opts.line = v; })); row('Frame rate', seg([[false, 'Hide'], [true, 'Show']], opts.fps, (v) => { opts.fps = v; $('fps').hidden = !v; })); const ch = K.chip(); if (ch.slow) lf.append(el('p', 'tip', `Running on ${ch.name}, the graphics built into the processor. If this computer also has a graphics card, Kerf runs faster on it: in Windows, open Settings, System, Display, Graphics, add your browser and pick High performance.`)); w.append(s); c.append(w);
      const f = el('div', 'foot'); f.append(btn(g.place === 'shop' ? 'Back to the shop' : 'Back to the gallery', 'main', g.closePanel)); if (g.place === 'shop' && !g.run) f.append(btn('Shop guide', 'plain', () => K.openGuide()), btn(K.tut.on ? 'Skip the tutorial' : 'Play the tutorial', 'plain', () => { g.closePanel(); K.tut.on ? K.tut.skip() : K.tut.start(); })); f.append(btn('Tool catalog', 'plain', g.openCatalog), btn('Back up my shop', 'plain', g.openBackup)); const wipe = btn('Start over', 'plain', () => { if (!wipe._a) { wipe._a = true; wipe.textContent = 'Erase the shop and the gallery?'; return; } try { localStorage.removeItem(KEY); localStorage.removeItem(WKEY); } catch (e) { /* nothing saved */ } location.reload(); }); f.append(wipe); c.append(f);
    }, 'pause');
  };

  /* ---------- input ---------- */
  const use = (n) => (n.piece !== undefined ? g.inspect(n.piece) : n.id === 'back' ? g.travel('shop') : g.enter(n.id));
  addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.code; if (e.repeat) { if (['ArrowLeft', 'ArrowRight'].includes(k) && g.mode === 'station') K.wheel += k === 'ArrowLeft' ? -1 : 1; if (g.mode === 'walk' || g.mode === 'station') e.preventDefault(); return; } keys[k] = true;
    if (g.mode === 'title') { if (k === 'Enter') { e.preventDefault(); start(); } return; }
    if (k === 'KeyM') { opts.mute = !opts.mute; K.sound.mute(opts.mute); K.ui.toast(opts.mute ? 'Sound off' : 'Sound on', 1200); save(); }
    if (K.how.on && (k === 'Enter' || k === 'Space')) { e.preventDefault(); K.how.close(); return; } if (k === 'KeyT' && K.tut.on) K.tut.skip(); if (k === 'KeyG' && g.mode === 'walk' && g.place === 'shop') { K.openGuide(); return; }
    if (g.mode === 'panel' || g.mode === 'pause') { if (k === 'Escape') { e.preventDefault(); g.closePanel(); } return; }
    if (g.mode === 'walk') { if (k === 'KeyE' && near && near.ok) use(near); else if (k === 'KeyE' && near) K.sound.buzz(); if (k === 'Escape') g.pause(); if (k === 'Space') e.preventDefault(); }
    else if (g.mode === 'inspect') { if (k === 'KeyE' || k === 'Escape') g.stepBack(); }
    else if (g.mode === 'station') { if (k === 'KeyE' || k === 'Escape') g.leave(); const n = /^Digit(\d)$/.exec(k); if (n) { const b = $('tools').children[n[1] - 1]; if (b && !b.disabled) b.click(); } if (k === 'KeyF' || k === 'KeyH') { const b = [...$('acts').children].find((x) => x.firstChild.textContent === k[3]); if (b) b.click(); } if (k === 'ArrowLeft') K.wheel--; if (k === 'ArrowRight') K.wheel++; }
    if (/^Arrow|Space/.test(k)) e.preventDefault();
  });
  addEventListener('resize', () => { still = 3; });
  addEventListener('keyup', (e) => (keys[e.code] = false)); addEventListener('blur', () => { for (const k in keys) keys[k] = false; K.down = false; });
  // the same actions for touch.js
  g.useNear = () => { if (g.mode !== 'walk' || !near) return; if (near.ok) use(near); else K.sound.buzz(); };
  g.lookBy = (dx, dy) => { if (g.mode !== 'walk' || tween) return; pl.yaw -= dx * 0.0052 * sens; pl.pitch = K.clamp(pl.pitch - dy * 0.0042 * sens, -1.35, 1.3); };
  g.turnLook = (dx) => { const l = look1 && K.gallery.live.get(look1.i); if (l) l.h.rotation.y += dx * 0.011; };
  g.zoomLook = (d) => { if (look1) look1.zoom = K.clamp(look1.zoom + d, 12, 60); };
  function bindCanvas(cv) {
    if (window.KERF_TOUCH) return K.touchBind(cv);
    cv.addEventListener('mousedown', (e) => { if (e.button) return; if (g.mode === 'station') { if (!tween) K.down = true; setMouse(e); } else if (g.mode === 'inspect') drag = true; else if (g.mode === 'walk') { if (document.pointerLockElement || noLock) { drag = noLock; if (!noLock && near && near.ok) use(near); } else lock(); } });
    addEventListener('mouseup', () => { K.down = false; drag = false; });
    addEventListener('mousemove', (e) => { setMouse(e); if (look1 && drag) { const l = K.gallery.live.get(look1.i); if (l) { l.h.rotation.y += e.movementX * 0.009; } } if (g.mode === 'walk' && !tween && (document.pointerLockElement || drag)) { const mx = K.clamp(e.movementX, -160, 160), my = K.clamp(e.movementY, -160, 160), s = 0.0021 * sens; pl.yaw -= mx * s; pl.pitch = K.clamp(pl.pitch - my * s, -1.35, 1.3); } });
    addEventListener('wheel', (e) => { if (g.mode === 'station') K.wheel += e.deltaY > 0 ? -1 : 1; else if (look1) look1.zoom = K.clamp(look1.zoom + Math.sign(e.deltaY) * 3, 12, 60); }, { passive: true }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { hadLock = true; ours = false; return; } const mine = ours; ours = false; if (mine) { if (g.mode === 'walk') lock(); } else setTimeout(() => { if (g.mode === 'walk' && !document.pointerLockElement && !ours) g.pause(); }, 140); });
  }
  const setMouse = (e) => { if (!document.pointerLockElement) K.mouse.set(((e.clientX / innerWidth) * 2 - 1) * (g.run && g.run.rule.id === 'mirror' ? -1 : 1), -(e.clientY / innerHeight) * 2 + 1); };

  /* ---------- walking ---------- */
  function walk(dt) {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + g.stick.y, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + g.stick.x, l = Math.max(1, Math.hypot(f, r)), sp = keys.ShiftLeft || keys.ShiftRight ? 4.1 : 2.6; const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw);
    pl.vx = K.damp(pl.vx, ((-s * f + c * r) / l) * sp, 11, dt); pl.vz = K.damp(pl.vz, ((-c * f - s * r) / l) * sp, 11, dt); pl.x += pl.vx * dt; pl.z += pl.vz * dt; const R = 0.27;
    if (g.place === 'gallery') { pl.x = K.clamp(pl.x, -K.gallery.HW + 0.42, K.gallery.HW - 0.42); pl.z = K.clamp(pl.z, -K.gallery.length() + 0.6, -0.4); }
    else {
    pl.x = K.clamp(pl.x, -6 + R, 6 - R); pl.z = K.clamp(pl.z, -4.5 + R, 4.5 - R);
    for (const [x0, z0, x1, z1] of K.solids) { const nx = K.clamp(pl.x, x0, x1), nz = K.clamp(pl.z, z0, z1), dx = pl.x - nx, dz = pl.z - nz, d = Math.hypot(dx, dz); if (d < R) { if (d > 1e-5) { pl.x = nx + (dx / d) * R; pl.z = nz + (dz / d) * R; } else { const e = [pl.x - x0, x1 - pl.x, pl.z - z0, z1 - pl.z], m = e.indexOf(Math.min(...e)); if (m === 0) pl.x = x0 - R; if (m === 1) pl.x = x1 + R; if (m === 2) pl.z = z0 - R; if (m === 3) pl.z = z1 + R; } } } }
    const v = Math.hypot(pl.vx, pl.vz); pl.bob += v * dt * 3.6; if (Math.floor(pl.bob / Math.PI) !== pl.step) { pl.step = Math.floor(pl.bob / Math.PI); if (v > 0.6) K.sound.step(); } pl.v = v;
  }
  const eul = new T.Euler(0, 0, 0, 'YXZ'), wp = new T.Vector3(), wq = new T.Quaternion();
  function walkPose() { const b = K.reduced ? 0 : Math.min(1, (pl.v || 0) / 2.6); wp.set(pl.x + Math.cos(pl.yaw) * Math.cos(pl.bob) * 0.012 * b, 1.66 + Math.abs(Math.sin(pl.bob)) * 0.028 * b, pl.z - Math.sin(pl.yaw) * Math.cos(pl.bob) * 0.012 * b); wq.setFromEuler(eul.set(pl.pitch, pl.yaw, 0)); }
  const fw = new T.Vector3(), to = new T.Vector3();
  function findNear() { if (!document.pointerLockElement && !noLock) { near = null; K.ui.prompt({ text: 'Click to look around' }); return; } K.camera.getWorldDirection(fw);
    if (g.place === 'gallery') { const i = K.gallery.facing(K.camera, fw); near = i >= 0 ? { piece: i, text: `Look closer: ${K.gallery.work(i).name}`, ok: true } : fw.z > 0.6 && pl.z > -1.9 ? { id: 'back', text: 'Back to the shop', ok: true } : null; K.ui.prompt(near); return; }
    let best = null, bs = 0; for (const id in K.stations) { const s = K.stations[id]; to.copy(s.focus).sub(K.camera.position); const hd = Math.hypot(to.x, to.z), d = to.length(); if (hd > s.reach) continue; to.normalize(); const dot = to.dot(fw); const need = s.tight || (hd < 1.2 ? 0.6 : 0.78); if (dot < need) continue; const sc = dot + (s.tight ? 0.12 : 0) - d * 0.03; if (sc > bs) { bs = sc; best = id; } } near = best ? { id: best, ...K.stations[best].prompt() } : null; K.ui.prompt(near); }

  // when the next stop is out of view, point to it from the edge of the screen
  const NAMES = { counter: 'Job counter', rack: 'Lumber rack', saw: 'Table saw', lathe: 'Lathe', band: 'Bandsaw', bench: 'Finishing bench', shelf: 'Your shelf', barrel: 'Scrap barrel', book: 'The old book', join: 'Joinery bench', glue: 'Glue-up bench', planer: 'Planer', router: 'Router', laser: 'Laser engraver', door: 'Gallery' }, ev = new T.Vector3();
  function edge(id) {
    const e = $('edge'); let s = ''; if (id) { ev.copy(K.stations[id].mark).applyMatrix4(K.camera.matrixWorldInverse); const a = Math.atan2(ev.x, -ev.z), lim = Math.atan(Math.tan((K.camera.fov * Math.PI) / 360) * K.camera.aspect) * 0.9; if (Math.abs(a) > lim) s = a > 0 ? 'right' : 'left'; }
    const k = s + id; if (e._k === k) return; e._k = k; e.hidden = !s; e.className = s; if (s) e.textContent = NAMES[id];
  }

  /* ---------- the frame ---------- */
  let last = 0, titleT = 0, mk = new T.Vector3(3, 2, 2), prepared = false, sh = 0, fn = 0, ft = 0, chalkT = 0;
  const tp0 = new T.Vector3(3.6, 1.75, 3.7), tp1 = new T.Vector3(1.9, 1.62, 3.5), tl0 = new T.Vector3(-0.9, 1.25, -1.4);
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); const real = (now - last) / 1000; last = now; const cam = K.camera, t = now / 1000; K.dyn.shaft.uniforms.uT.value = t; K.dyn.motes.material.uniforms.uT.value = t;
    if (g.mode === 'title') { titleT += dt; const k = K.reduced ? 0.4 : 0.5 - 0.5 * Math.cos(titleT * 0.11); cam.position.lerpVectors(tp0, tp1, k); cam.quaternion.copy(look(cam.position, tl0)); if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix(); } }
    else {
      if (g.mode === 'walk' && !tween) walk(dt); walkPose(); K.hand.visible = g.mode !== 'station' && g.mode !== 'inspect' && !(tween && tween.walk && tween.t < tween.d * 0.6);
      if (tween) { tween.t += dt; const k = K.ease(Math.min(1, tween.t / tween.d)); cam.position.lerpVectors(tween.p0, tween.walk ? wp : tween.p1, k); cam.quaternion.slerpQuaternions(tween.q0, tween.walk ? wq : tween.q1, k); cam.fov = tween.f0 + (tween.f1 - tween.f0) * k; cam.updateProjectionMatrix(); if (tween.t >= tween.d) tween = null; }
      else if (g.mode === 'inspect') { cam.fov = K.damp(cam.fov, look1.zoom, 10, dt); cam.updateProjectionMatrix(); }
      else if (g.mode !== 'station') { cam.position.copy(wp); cam.quaternion.copy(wq); }
      cam.updateMatrixWorld(); if (g.mode === 'station') { if (g.run) g.tickRun(); if (g.mode === 'station') g.station.update(dt); } else if (g.mode === 'walk' && !tween) findNear();
      const m = g.mode === 'walk' ? nextMark() : null; K.trail.update(opts.line || K.tut.on || K.guideTo ? m : null, pl, dt, t); K.tut.tick(near, pl); if (K.guideTo && near && near.id === K.guideTo) K.guideTo = null; const ptr = K.dyn.pointer; ptr.visible = !!m && !(near && near.id === m); edge(m); if (m) { const st = K.stations[m]; mk.lerp(st.mark, 1 - Math.exp(-5 * dt)); ptr.position.copy(mk); ptr.position.y += 0.2 + Math.sin(t * 3.2) * 0.045; ptr.rotation.y = t * 1.3; if (ptr.position.distanceTo(cam.position) < 1.35) ptr.visible = false; }
      if (K.hand.visible) K.hand.position.y = Math.sin(pl.bob * 2) * 0.006 * Math.min(1, pl.v || 0) + 0;
    }
    K.ui.drawTape(dt); if (g.chalkDay && now - chalkT > 30000) { chalkT = now; if (g.today().date !== g.chalkDay) g.drawChalk(); }
    if (opts.fps) { fn++; ft += real; if (ft > 0.5) { $('fps').textContent = `${Math.round(fn / ft)} frames a second`; fn = ft = 0; } }
    // nothing moves behind an open panel, so don't redraw it
    if ((g.mode === 'panel' || g.mode === 'pause') && !tween && --still < 0) { if (prepared && still % 12 === 0) g.nextPicture(); return; }
    K.fx.update(dt); if (g.place === 'gallery' && g.mode !== 'travel') K.gallery.update(dt, pl);
    // redraw only the shadows that the machine in use can change
    if (g.mode === 'station' && g.station.shadow && ++sh % 2 === 0) { K.lights.sun.shadow.needsUpdate = true; if (g.station.shadow === 'both') K.lights.spots[0].shadow.needsUpdate = true; K.renderer.shadowMap.needsUpdate = true; }
    K.composer.render(dt); if (g.mode !== 'title') K.autoTune(real);
  }

  /* ---------- start ---------- */
  function start(then) {
    if (typeof then !== 'function') then = null; if (g.mode !== 'title') return; K.sound.init(); K.sound.stamp(); document.body.classList.add('opening'); g.mode = 'walk'; tween = { t: 0, d: K.reduced ? 0.01 : 1.6, p0: K.camera.position.clone(), q0: K.camera.quaternion.clone(), f0: K.camera.fov, walk: true, f1: 68 }; lock(); setTimeout(() => { $('title').hidden = true; document.body.classList.replace('opening', 'playing'); if (then) then(); else if (!g.tut && g.done < 3) K.tut.start(); }, 900);
  }
  // get everything the shop will need built while the title is up
  async function prepare() {
    const rest = (ms) => new Promise((r) => setTimeout(r, ms));
    try { await rest(60); await K.prepare(); await rest(30); await K.ui.readyStudio(); while (g.mode === 'title' && g.nextPicture()) await rest(120); } catch (e) { /* it will all be built when it's first needed instead */ } prepared = K.prepared = true;
  }
  K.boot = async function () {
    const s = load(); if (s && s.opts) { Object.assign(opts, s.opts); if (!opts.pic) opts.quality = 'auto'; } opts.pic = 2; // older saves stored High without anyone choosing it
    sens = opts.sens; K.sound.on = !opts.mute; K.save = { quality: opts.quality };
    try { await Promise.race([Promise.all(['900 40px "Big Shoulders Display"', '700 40px "Big Shoulders Display"', '400 16px Barlow', '400 40px "Covered By Your Grace"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fall back to system fonts */ }
    try { K.initEngine($('view')); } catch (e) { $('load').textContent = 'This computer\u2019s browser can\u2019t show 3D (WebGL is off). Try Chrome or Edge with hardware acceleration turned on.'; return; }
    K.buildMaterials(); K.buildShop(K.scene); K.buildTools(K.scene); K.fx.init(K.scene); K.buildLearn(); K.gallery.build(K.scene); K.hand = new T.Group(); K.camera.add(K.hand); K.resize();
    if (s) { g.money = s.money; g.done = s.done; g.job = s.job; g.jobs = (s.jobs || []).map((j) => j === 0 ? newJob() : j); g.quests = s.quests || {}; g.own = s.own || {}; g.look = s.look || g.look; g.mark = K.cleanMark(s.mark); g.offcuts = s.offcuts || []; g.seen = s.seen || {}; g.tut = !!s.tut; g.tutKeep = s.keep || null; if (s.daily && s.daily.days) g.daily = s.daily; K.applyLook(); for (const j of [g.job, ...g.jobs]) if (j && !j.quest && !j.build) j.pay = K.payFor(K.prod(j.prod), j.species, j.woods); const wk = loadWorks(); if (wk) g.works = wk; else if (s.shelf) { g.works = s.shelf.map((d) => ({ id: uid(), data: d, name: guess(d) })).filter((w) => w.name); saveWorks(); } fillShelf(); if (s.piece) { try { hold(K.revive(s.piece)); } catch (e) { g.piece = null; } } }
    if (!s || !g.jobs.length) { g.jobs = []; for (const k of ['turn', 'saw', 'shape']) g.jobs.push(newJob(k)); }
    if (g.done && !g.jobs.some((j) => j && K.prod(j.prod).jobs)) g.jobs[g.jobs.length - 1] = newJob('new');
    $('fps').hidden = !opts.fps; K.setTime(opts.night, K.renderer, K.scene); K.bloom.strength = opts.night ? 0.5 : 0.24; K.ui.money(g.money, g.done); g.refresh(); bindCanvas($('view')); $('go').onclick = start; $('learn').onclick = () => start(() => K.tut.start()); $('menu').onclick = () => g.pause(); requestAnimationFrame(frame); document.body.classList.add('ready'); prepare(); if (s && s.done) $('go').textContent = 'Back to work'; const td = g.today(), db = g.daily.days[td.date], tb = $('today'); tb.textContent = db ? `Today\u2019s challenge: ${db.best} points` : `Today\u2019s challenge: ${td.item.name.toLowerCase()}`; tb.onclick = () => start(g.openDaily); g.drawChalk(); const fr = location.hash.startsWith('#c=') && K.readFriend(location.hash); if (fr) { const fb = $('friend'); fb.hidden = false; fb.textContent = `${fr.from || 'A friend'} sent you a challenge: ${fr.name}`; fb.onclick = () => start(() => g.openFriend(fr)); } $('go').focus({ preventScroll: true });
  };
  g.locked = () => !!document.pointerLockElement || noLock; g.returnJob = returnJob;
  K.player = pl; K.settled = () => !tween;
})();
