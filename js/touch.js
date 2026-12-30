/* Kerf: controls for phones and tablets. None of this runs on a computer with a mouse. */
(function () {
  if (!window.KERF_TOUCH) return;
  const K = window.K, g = K.game, $ = (id) => document.getElementById(id), body = document.body;
  const phone = Math.min(screen.width, screen.height) < 600;
  body.classList.add('touch'); if (phone) body.classList.add('phone');
  K.tapeScale = phone ? 0.56 : 1;

  /* ---------- words that assume a mouse and keys ---------- */
  const SAY = {
    'Move the mouse to set the length. Scroll for 1/16 inch steps. Hold the button to cut.': 'Drag to set the length, or tap \u2212 and + for 1/16 inch. Hold Cut.',
    'Hold the button and push the chisel into the wood. Any shape you like.': 'Touch below the wood and drag up into it. Any shape you like.',
    'Hold the button and push the chisel into the wood. Stop at the blue line.': 'Touch below the wood and drag up into it. Stop at the blue line.',
    'Hold the button to feed the wood. Keep the mouse on the pencil line just in front of the blade.': 'Hold your finger on the pencil line, just ahead of the blade.',
    'Hold the button to feed the wood and steer with the mouse. Come back to the red dot to finish the shape.': 'Hold your finger where you want to cut. Finish back at the red dot.',
    'Hold the button and rub over the whole surface.': 'Rub your finger over the whole surface.',
    'Hold the button and brush the finish on. Watch the grain wake up.': 'Brush the finish on with your finger. Watch the grain wake up.',
    'Hold the button and brush. It turns so you can reach every side.': 'Brush with your finger. It turns so you can reach every side.',
    'Slide the board until a blue cross sits right under the bit. Hold the button to drill.': 'Drag to slide a blue cross under the bit, then hold Drill.',
    'Line the saw up with a blue line, then hold the button. Let go at the baseline.': 'Drag the saw to a blue line, then hold Saw. Let go at the baseline.',
    'Click to knock each part home.': 'Tap to knock each part home.',
    'The shape isn\u2019t cut out yet. Press E again to stop anyway.': 'The shape isn\u2019t cut out yet. Tap Step away again to stop.',
    'Press E again to hand it in.': 'Tap Step away again to hand it in.',
    'Finish the cut first. Hold the button.': 'Finish the cut first. Keep holding Cut.',
  };
  const say = (s) => SAY[s] || s;
  const tools = K.ui.tools, hint = K.ui.hint, toast = K.ui.toast;
  K.ui.tools = (o) => tools(o && { ...o, hint: say(o.hint) });
  K.ui.hint = (s) => hint(say(s));
  K.ui.toast = (s, ms) => toast(say(s), ms);
  const mirror = window.KerfDaily.RULES.find((r) => r.id === 'mirror'); if (mirror) mirror.how = mirror.how.replace('mouse', 'finger');

  /* ---------- the extra things on screen ---------- */
  const add = (tag, id, text, parent) => { const e = document.createElement(tag); e.id = id; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; (parent || $('hud')).append(e); return e; };
  const stickEl = add('div', 'stick'), knob = add('i', 'knob', '', stickEl);
  const holdBtn = add('button', 'hold', 'Cut'), nudge = add('div', 'nudge'), less = add('button', 'less', '\u2212', nudge), more = add('button', 'more', '+', nudge);
  const turn = add('div', 'rotate', '', body); turn.innerHTML = '<i aria-hidden="true"></i><b>Turn your phone sideways</b><span>If it stays upright, switch off rotation lock.</span>';
  holdBtn.hidden = nudge.hidden = true;
  $('prompt').onclick = () => g.useNear();
  $('ticket').onclick = () => $('ticket').classList.toggle('open');
  less.onclick = () => K.wheel--; more.onclick = () => K.wheel++;

  /* ---------- holding the wood or the button ---------- */
  let since = 0, late = 0;
  const press = () => { clearTimeout(late); if (g.mode !== 'station' || !K.settled()) return; K.down = true; since = performance.now(); };
  // a quick tap still has to last long enough for the game to see it
  const release = () => { clearTimeout(late); const left = 120 - (performance.now() - since); if (K.down && left > 0) late = setTimeout(() => (K.down = false), left); else K.down = false; };
  let holdId = null;
  holdBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); holdId = e.pointerId; holdBtn.setPointerCapture(holdId); holdBtn.classList.add('on'); press(); });
  const unhold = (e) => { if (e && e.pointerId !== holdId) return; holdId = null; holdBtn.classList.remove('on'); release(); };
  holdBtn.addEventListener('pointerup', unhold); holdBtn.addEventListener('pointercancel', unhold);

  /* ---------- fingers on the 3D view ---------- */
  const fingers = new Map(); let stick = null, pinch = 0, engage = 0;
  // machines where you drag to aim and press a separate button to work
  const aiming = () => { if (g.mode !== 'station') return false; const s = g.station; if (s.aim) return s.aim(); return s === K.stations.saw ? s.phase !== 'after' : s === K.stations.joint && s.mode !== 'glue' && !s.ready; };
  // the point being worked sits a little above the fingertip, so the finger doesn't hide it
  const lift = () => { const s = g.station; return s === K.stations.lathe ? 46 : s === K.stations.band ? 36 : s === K.stations.bench ? 30 : s === K.stations.laser && s.tool === 'draw' ? 26 : 0; };
  const pointAt = (e) => { const flip = g.run && g.run.rule.id === 'mirror' ? -1 : 1; K.mouse.set(((e.clientX / innerWidth) * 2 - 1) * flip, -((e.clientY - lift()) / innerHeight) * 2 + 1); };
  function setStick(dx, dy) {
    const R = 52, d = Math.hypot(dx, dy), k = d > R ? R / d : 1, x = (dx * k) / R, y = (dy * k) / R, dead = d < 7;
    g.stick.x = dead ? 0 : x; g.stick.y = dead ? 0 : -y; knob.style.transform = `translate(${x * R}px,${y * R}px)`;
  }
  function dropStick() { stick = null; g.stick.x = g.stick.y = 0; knob.style.transform = ''; stickEl.style.left = stickEl.style.top = stickEl.style.bottom = ''; }
  K.touchBind = function (cv) {
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); cv.setPointerCapture(e.pointerId); const f = { x: e.clientX, y: e.clientY, kind: 'look' }; fingers.set(e.pointerId, f);
      if (g.mode === 'walk') { if (stick === null && e.clientX < innerWidth * 0.42) { f.kind = 'stick'; f.x0 = e.clientX; f.y0 = e.clientY; stick = e.pointerId; stickEl.style.left = e.clientX - 56 + 'px'; stickEl.style.top = e.clientY - 56 + 'px'; stickEl.style.bottom = 'auto'; } }
      else if (g.mode === 'station') {
        if (aiming()) f.kind = 'aim';
        else if (![...fingers.values()].some((q) => q.kind === 'work')) { f.kind = 'work'; pointAt(e); if (g.station === K.stations.lathe) engage = setTimeout(press, 110); else press(); } // the chisel travels to your finger before it bites
        else f.kind = 'spare';
      } else if (g.mode === 'inspect') pinch = 0;
    });
    cv.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
      if (f.kind === 'stick') setStick(e.clientX - f.x0, e.clientY - f.y0);
      else if (f.kind === 'work') pointAt(e);
      else if (f.kind === 'aim') { const s = g.station, fine = s === K.stations.joint ? 0.7 : 1, top = s === K.stations.saw ? 0.75 : 1.1; K.mouse.set(K.clamp(K.mouse.x + (dx / innerWidth) * 2 * fine, -top, top), K.clamp(K.mouse.y - (dy / innerHeight) * 2 * fine, -top, top)); }
      else if (g.mode === 'walk') g.lookBy(dx, dy);
      else if (g.mode === 'inspect') { const all = [...fingers.values()]; if (all.length > 1) { const d = Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y); if (pinch) g.zoomLook((pinch - d) * 0.12); pinch = d; } else g.turnLook(dx); }
    });
    const up = (e) => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); pinch = 0; if (f.kind === 'stick') dropStick(); if (f.kind === 'work') { clearTimeout(engage); release(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  const letGo = () => { clearTimeout(engage); clearTimeout(late); holdId = null; holdBtn.classList.remove('on'); fingers.clear(); dropStick(); K.down = false; };
  addEventListener('orientationchange', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // Android can fill the screen and turn itself; iPhones can't, so they get the turn-sideways note
  if (phone) for (const id of ['go', 'learn', 'today', 'friend']) $(id).addEventListener('click', () => { const full = document.documentElement.requestFullscreen; if (full) full.call(document.documentElement).then(() => screen.orientation.lock('landscape')).catch(() => {}); });

  /* ---------- show what fits the moment ---------- */
  let was = '';
  (function sync() {
    requestAnimationFrame(sync); const s = g.mode === 'station' ? g.station : null, aim = aiming(), now = g.mode + (s ? [s.mode, s.ready, aim].join() : '');
    if (now !== was) { if (was.split(/station/)[0] !== now.split(/station/)[0] || !aim) letGo(); was = now; stickEl.hidden = g.mode !== 'walk'; holdBtn.hidden = !aim; body.classList.toggle('aiming', aim); K.tapeReserve = aim ? 104 : 0; if (aim) holdBtn.textContent = s.holdName || (s === K.stations.saw ? 'Cut' : s.mode === 'drill' ? 'Drill' : 'Saw'); if (g.mode !== 'walk') $('ticket').classList.remove('open'); }
    const n = !((s === K.stations.saw && s.phase === 'set') || (s && s.sizes && s.sizes())) || K.how.on; if (nudge.hidden !== n) nudge.hidden = n;
  })();
})();
