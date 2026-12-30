/* Kerf: things to buy for the shop, your maker's mark, and challenges you can send to a friend. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI, DC = window.KerfDaily; const G = () => K.game;

  /* ---------- the tool catalog ---------- */
  K.TOOLS = [
    { id: 'pads', name: 'Wide sanding pads', price: 30, text: 'Sanding and finishing cover 40% more at a time.' },
    { id: 'band', name: 'Fine bandsaw blade', price: 35, text: 'Feeds a third faster and takes tighter curves.' },
    { id: 'laser', name: 'Laser guide', price: 45, text: 'A red line on the board shows where the table saw will cut.' },
    { id: 'blade', name: 'New saw blade', price: 65, text: 'Boards go through the table saw twice as fast.' },
    { id: 'carbide', name: 'Carbide lathe tools', price: 130, text: 'The lathe removes wood 60% faster.' },
  ];
  K.PAINTS = [['green', 'Workshop green', '#1f6b5a', '#123c34', 0], ['oxblood', 'Oxblood', '#7d2a26', '#4a1614', 40], ['blue', 'Tractor blue', '#2a5d91', '#163655', 40], ['orange', 'Safety orange', '#d9611e', '#7c3510', 40], ['cream', 'Cream', '#e4d6b4', '#a3936c', 40], ['black', 'Gloss black', '#24272a', '#111314', 60]];
  K.NEONS = [['red', 'Red', '#ff3f1c', 0], ['amber', 'Amber', '#ffa01e', 25], ['pink', 'Pink', '#ff3d9a', 25], ['blue', 'Blue', '#3d8bff', 25], ['green', 'Green', '#3dff7a', 25], ['white', 'White', '#fff0dc', 25]];
  // the daily challenge ignores upgrades, so everyone has the same tools
  K.has = (id) => { const g = G(); return !!g.own[id] && !(g.job && (g.job.daily || g.job.friend)); };
  K.applyLook = function () { const l = G().look, p = K.PAINTS.find((q) => q[0] === l.paint) || K.PAINTS[0], n = K.NEONS.find((q) => q[0] === l.neon) || K.NEONS[0]; K.M.enamel.color.set(p[2]); K.M.enamelDark.color.set(p[3]); K.neonColor = n[2]; };

  /* ---------- maker's mark ---------- */
  const mats = {};
  function markMat(t) {
    if (mats[t]) return mats[t]; const c = K.canvas(256, 256, (g) => { g.translate(128, 128); g.strokeStyle = g.fillStyle = '#1c0d04'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * PI, b = ((i + 0.75) / 20) * 2 * PI; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 116, Math.sin(a) * 116); g.lineTo(Math.cos(b) * 98, Math.sin(b) * 98); } g.closePath(); g.stroke(); g.font = `900 ${t.length > 2 ? 84 : 112}px "Big Shoulders Display"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 8, 160); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = Math.random() * 0.4; g.fillRect(K.rnd(-128, 128), K.rnd(-128, 128), 3, 3); } });
    return (mats[t] = new T.MeshStandardMaterial({ map: K.tex(c, true), transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3 }));
  }
  // a small patch that hugs the surface of the piece
  K.markMesh = function (p, t) {
    let g; if (!p.round) { const s = Math.min(1.1 * IN, p.w * 0.3); g = new T.PlaneGeometry(s, s); g.rotateX(-PI / 2); let x = 0, z = 0; if (p.poly) { let best = -1; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const a = (i / 8 - 0.5) * p.len * 0.8, b = (j / 6 - 0.5) * p.w * 0.7; if (!K.inPoly(p.poly, a, b)) continue; let d = 1; for (const q of p.poly) d = Math.min(d, (q[0] - a) ** 2 + (q[1] - b) ** 2); if (d > best) { best = d; x = a; z = b; } } } else { x = p.len / 2 - s * 0.95; z = p.w / 2 - s * 0.85; } g.translate(x, p.t / 2 + 0.0003, z); }
    else { const N = K.LN, s = 0.85 * IN, half = Math.max(2, Math.round((s / 2 / p.len) * N)); let c = Math.round(N / 2), best = -1; for (let i = half + 4; i < N - half - 4; i++) { let m = 1, x = 0; for (let k = -half; k <= half; k++) { m = Math.min(m, p.R[i + k]); x = Math.max(x, p.R[i + k]); } const sc = m - (x - m) * 2.5; if (sc > best) { best = sc; c = i; } } const n = 10, pos = [], uv = [], ix = []; for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const q = K.clamp(c + (a / n - 0.5) * 2 * half, 0, N - 1), k = Math.floor(q), r = p.R[k] + (p.R[k + 1] - p.R[k]) * (q - k) + 0.0004, th = ((b / n - 0.5) * s) / Math.max(0.006, p.R[c]); pos.push((q / N - 0.5) * p.len, Math.cos(th) * r, Math.sin(th) * r); uv.push(a / n, 1 - b / n); if (a < n && b < n) { const o = a * (n + 1) + b; ix.push(o, o + 1, o + n + 1, o + n + 1, o + 1, o + n + 2); } } g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); }
    const m = new T.Mesh(g, markMat(t)); m.receiveShadow = true; m.renderOrder = 3; m.userData.noAO = true; return m;
  };
  K.cleanMark = (v) => String(v || '').toUpperCase().replace(/[^\p{L}\p{N}&]/gu, '').slice(0, 3);
  // button shown at the finishing bench once a piece is done
  K.markAct = (p, then) => (p.fin > 0.95 && !p.mark && G().mark ? [{ key: 'F', name: 'Burn in your mark', pick: () => { p.setMark(G().mark); K.sound.sizzle(); const o = p.obj.position; K.fx.dust(p.species, o.x, o.y + 0.05, o.z, 14, 0, 0.5, 0, 0.12); G().changed(); then(); } }] : []);

  /* ---------- challenge a friend: the drawing travels inside a short code ---------- */
  const enc = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  K.canChallenge = (d) => !d.build && (!!d.R || !!d.poly);
  K.friendCode = function (w, from) {
    const d = w.data, r = (v) => Math.round((v / IN) * 100); let k, body;
    if (d.R) { const n = 26, a = []; for (let i = 0; i <= n; i++) a.push(K.clamp(r(d.R[Math.round((i / n) * (d.R.length - 1))]), 25, 160)); k = 't'; body = [r(d.len), ...a]; } else { const P = d.poly, L = P.length; let s = 0; P.forEach((p, i) => { if (p[0] > P[s][0]) s = i; }); const n = 40, a = []; for (let i = 0; i < n; i++) { const q = P[(s + Math.round((i / n) * L)) % L]; a.push(r(q[0]), r(q[1])); } k = 's'; body = a; }
    return 'K1' + enc(JSON.stringify([k, String(w.name).slice(0, 34), d.species, String(from || '').slice(0, 16), ...body]));
  };
  K.readFriend = function (code) {
    try {
      code = String(code).trim(); const h = code.indexOf('#c='); if (h >= 0) code = code.slice(h + 3); if (!/^K1[\w-]{20,4000}$/.test(code)) return null; const a = JSON.parse(dec(code.slice(2))); if (!Array.isArray(a) || !K.SPECIES[a[2]] || a[2].startsWith('_')) return null; const b = a.slice(4); if (!b.every((v) => Number.isInteger(v))) return null; const base = { id: 'friend', name: String(a[1]).slice(0, 34) || 'Mystery piece', species: a[2], from: String(a[3]).slice(0, 16) };
      if (a[0] === 't') { const len = b[0] / 100, n = b.length - 2; if (n < 8 || n > 60 || !(len >= 1 && len <= 18.1) || b.slice(1).some((v) => v < 20 || v > 165)) return null; return Object.assign(base, { kind: 'turn', len: Math.min(18, len), prof: b.slice(1).map((v, i) => [(i / n) * Math.min(18, len), v / 100]) }); }
      if (a[0] !== 's' || b.length < 24 || b.length > 200 || b.length % 2) return null; const pts = []; for (let i = 0; i < b.length; i += 2) { if (Math.abs(b[i]) > 790 || Math.abs(b[i + 1]) > 490) return null; pts.push([b[i] / 100, b[i + 1] / 100]); } return Object.assign(base, { kind: 'shape', pts });
    } catch (e) { return null; }
  };
  K.shareLink = (code) => (/^https?:$/.test(location.protocol) && self === top ? location.origin + location.pathname + '#c=' + code : code);
  K.copy = (t) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard')));
})();
