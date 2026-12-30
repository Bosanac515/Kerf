/* Kerf: the gallery. One long hall with a lit niche for every piece you have made, newest first.
   The hall grows by one bay for every two pieces. Only the pieces near you are loaded. */
(function () {
  const T = THREE, K = window.K, IN = K.IN, PI = Math.PI; const A = (K.gallery = { live: new Map(), near: -1 });
  const BAY = 2.6, HW = 2.2, H = 2.7, SILL = 0.93, MAX = 170; // hall half-width, wall height, sill height, most bays
  let root, bays = [], end, endTex, plates = {};

  A.build = function (scene) {
    const M = K.M, { at, put, box, bd, cyl, sph, ext, flush } = K.build; root = A.root = new T.Group(); root.visible = false; scene.add(root);
    M.gWall = new T.MeshStandardMaterial({ color: '#2a5f51', roughness: 0.88 });
    M.gNiche = new T.MeshStandardMaterial({ color: '#d8c7a4', roughness: 0.95 });
    M.gFloor = K.wood({ a: '#c9a878', b: '#6e4f33', freq: 210, con: 0.95, pore: 0.3, fib: 0.2 }, { rough: 0.3, tint: '#d8c8b0', bump: 0.0003 });
    M.gSlat = K.wood('walnut', { rough: 0.55, tint: '#d9c3ab' });
    M.gCove = new T.MeshBasicMaterial({ color: new T.Color('#ffc98a').multiplyScalar(1.5) });

    // one bay, from z = 0 to z = -BAY, repeated down the hall
    const arch = (r, y0, y1, n = 22) => { const p = [[-r, y0], [r, y0], [r, y1]]; for (let i = 1; i < n; i++) { const a = (i / n) * PI; p.push([Math.cos(a) * r, y1 + Math.sin(a) * r]); } p.push([-r, y1]); return p.map((q) => new T.Vector2(q[0], q[1])); };
    for (const s of [-1, 1]) at(s * HW, 0, -BAY / 2, s < 0 ? PI / 2 : -PI / 2, () => {
      const w = new T.Shape([[-BAY / 2, 0], [BAY / 2, 0], [BAY / 2, H], [-BAY / 2, H]].map((p) => new T.Vector2(p[0], p[1]))); w.holes.push(new T.Path(arch(0.71, SILL - 0.045, 1.72)));
      put(M.gWall, new T.ExtrudeGeometry(w, { depth: 0.1, bevelEnabled: false }), 0, 0, -0.1);
      const lin = new T.Shape(arch(0.72, SILL - 0.05, 1.72)); lin.holes.push(new T.Path(arch(0.68, SILL - 0.03, 1.72))); put(M.gSlat, K.addWp(new T.ExtrudeGeometry(lin, { depth: 0.46, bevelEnabled: false }), undefined, 'z'), 0, 0, -0.44);
      put(M.gNiche, new T.PlaneGeometry(1.4, 1.6), 0, 1.68, -0.43);
      bd(M.w_walnut, 1.52, 0.05, 0.56, 0, SILL - 0.025, -0.16);
      box(M.black, BAY, 0.13, 0.03, 0, 0.065, 0.012); bd(M.gSlat, BAY, 0.05, 0.05, 0, H - 0.02, 0.02); box(M.gCove, BAY - 0.02, 0.03, 0.05, 0, H + 0.035, -0.04, 0, 0, 0, 0.002);
      cyl(M.brass, 0.008, 0.008, 0.3, 0, 2.56, 0.13, PI / 2 - 0.25); lathe(M);
    });
    function lathe(M2) { put(M2.brass, new T.LatheGeometry([[0.012, 0.05], [0.03, 0.03], [0.05, -0.03]].map((p) => new T.Vector2(p[0], p[1])), 20), 0, 2.56, 0.28, -0.5); sph(M2.bulb, 0.018, 0, 2.55, 0.276); }
    // floor of end-grain blocks: you are looking at the ends of the boards, so the rings show
    const b = BAY / 13; for (let i = 0; i < 13; i++) for (let j = -11; j < 11; j++) { const g = new T.PlaneGeometry(b - 0.004, 0.196); g.rotateX(-PI / 2); g.rotateY(PI / 2); const seed = K.newSeed(); put(M.gFloor, K.addWp(g, [seed[0], (Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 0.24], 'y'), (j + 0.5) * 0.2, 0, -(i + 0.5) * b); }
    box(M.black, HW * 2, 0.02, BAY, 0, -0.014, -BAY / 2);
    // ribbed wooden vault
    const R = 2.5, cy = H - 0.95, n = 15, lim = Math.asin((HW + 0.12) / R); for (let i = 0; i < n; i++) { const a = -lim + (i / (n - 1)) * 2 * lim; if (Math.abs(a) < 0.04) continue; bd(M.gSlat, 0.21, 0.025, BAY - 0.01, Math.sin(a) * R, cy + Math.cos(a) * R, -BAY / 2, 0, 0, -a); }
    box(M.gCove, 0.1, 0.02, BAY - 0.3, 0, cy + R + 0.02, -BAY / 2, 0, 0, 0, 0.002);
    for (let i = 0; i < 9; i++) { const a = -lim + ((i + 0.5) / 9) * 2 * lim; bd(M.w_walnut, 0.57, 0.1, 0.1, Math.sin(a) * (R - 0.08), cy + Math.cos(a) * (R - 0.08), 0, 0, 0, -a); }
    box(M.black, HW * 2 + 0.8, 0.02, BAY, 0, cy + R + 0.1, -BAY / 2);
    const m4 = new T.Matrix4(); flush((g, mat) => { const m = new T.InstancedMesh(g, mat, MAX); for (let i = 0; i < MAX; i++) m.setMatrixAt(i, m4.makeTranslation(0, 0, -i * BAY)); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; root.add(m); bays.push(m); });

    // wall with the door back to the shop, and the far wall
    put(M.gWall, new T.PlaneGeometry(6, 5), 0, 2.5, 0.02, 0, PI, 0); for (let i = 0; i < 8; i++) bd(M.legs, 0.178, 2.2, 0.045, -0.62 + i * 0.18, 1.1, 0); for (const y of [0.3, 1.9]) bd(M.beam, 1.42, 0.14, 0.03, 0, y, -0.03); box(M.ironDark, 0.03, 0.26, 0.05, 0.52, 1.1, -0.05); bd(M.beam, 1.62, 0.12, 0.09, 0, 2.26, 0); for (const s of [-1, 1]) bd(M.beam, 0.1, 2.2, 0.09, s * 0.77, 1.1, 0);
    flush((g, mat) => { const m = new T.Mesh(g, mat); m.receiveShadow = true; root.add(m); });
    end = new T.Group(); root.add(end); const w = new T.Mesh(new T.PlaneGeometry(6, 5), M.gWall); w.position.y = 2.5; end.add(w); endTex = K.tex(K.canvas(1400, 700, () => {}), true); const t = new T.Mesh(new T.PlaneGeometry(3.6, 1.8), new T.MeshStandardMaterial({ map: endTex, transparent: true, roughness: 0.8, emissive: '#fff', emissiveMap: endTex, emissiveIntensity: 0.22 })); t.position.set(0, 1.62, 0.01); end.add(t);
  };

  const works = () => K.game.works;
  A.count = () => works().length; A.bays = () => Math.min(MAX, Math.max(4, Math.ceil(works().length / 2) + 1)); A.length = () => A.bays() * BAY;
  A.spot = (i) => { const s = i % 2 ? 1 : -1, z = -(Math.floor(i / 2) + 0.5) * BAY; return { s, x: s * (HW + 0.17), z }; };
  A.work = (i) => works()[works().length - 1 - i]; // newest first

  function sign() {
    const c = endTex.image.getContext('2d'), n = works().length; c.clearRect(0, 0, 1400, 700); c.fillStyle = '#ead9b2'; c.textAlign = 'center'; c.font = '900 300px "Big Shoulders Display"'; c.fillText(n === 0 ? 'Empty' : n === 1 ? '1 piece' : n + ' pieces', 700, 330, 1300); c.font = '700 84px "Big Shoulders Display"';
    c.fillText(n === 0 ? 'Go and make something.' : 'The next one goes by the door.', 700, 470, 1300); endTex.needsUpdate = true;
  }
  A.plate = function (w) {
    const c = K.canvas(640, 176, (g, W, Hh) => { const q = g.createLinearGradient(0, 0, 0, Hh); q.addColorStop(0, '#e2bf74'); q.addColorStop(1, '#b98f42'); g.fillStyle = q; g.fillRect(0, 0, W, Hh); g.fillStyle = '#2a1c08'; g.textAlign = 'center'; g.font = '900 66px "Big Shoulders Display"'; g.fillText(w.name, W / 2, 78, W - 60); g.font = '400 32px Barlow'; const f = w.data.finish ? K.FINISHES[w.data.finish].name.toLowerCase() : 'no finish'; g.fillText(`${K.woodName(w.data)}, ${f}${w.at ? '. ' + A.date(w.at) : ''}`, W / 2, 124, W - 60); for (const [x, y] of [[16, 16], [W - 16, 16], [16, Hh - 16], [W - 16, Hh - 16]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      if (w.stars) for (let i = 0; i < w.stars; i++) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * PI - PI / 2, r = k % 2 ? 5 : 12; g[k ? 'lineTo' : 'moveTo'](W / 2 + (i - (w.stars - 1) / 2) * 30 + Math.cos(a) * r, 150 + Math.sin(a) * r); } g.fill(); } });
    return K.tex(c, true);
  };
  A.date = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const revive = (d) => { try { return K.revive(d); } catch (e) { return new K.Piece('short', 'pine'); } }; // a damaged piece shows as a plain board instead of closing the gallery
  function load(i) {
    const w = A.work(i), p = revive(w.data), at = A.spot(i), h = new T.Group(), o = p.obj, k = p.round ? K.clamp(0.8 / p.len, 1, 2.6) : K.clamp(0.86 / p.len, 0.9, 1.9); o.scale.setScalar(Math.min(k, p.round ? 9 : 1.0 / p.len, p.round ? 9 : 0.9 / p.w)); o.castShadow = true; if (p.isBuild) o.scale.setScalar(Math.min(0.78 / p.tall, 0.9 / p.wide, 0.56 / Math.min(p.len, p.w), 2.2));
    const s = o.scale.x; if (p.isBuild) { o.position.y = -p.low * s; } else if (p.round) { o.rotation.z = p.R[0] > p.R[p.R.length - 1] ? PI / 2 : -PI / 2; o.position.y = (p.len * s) / 2; } else { let lo = -p.w / 2; if (p.poly) { lo = -Math.max(...p.poly.map((q) => q[1])); } o.rotation.x = PI / 2 - 0.1; o.position.y = -lo * s; o.position.z = -0.02; }
    h.add(o); h.position.set(at.x, SILL + 0.003, at.z); h.rotation.y = at.s < 0 ? PI / 2 : -PI / 2; root.add(h);
    const t = A.plate(w), pl = new T.Mesh(new T.PlaneGeometry(0.62, 0.17), new T.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.45, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.12 })); pl.position.set(at.s * (HW - 0.008), 0.72, at.z); pl.rotation.y = at.s < 0 ? PI / 2 : -PI / 2; root.add(pl);
    A.live.set(i, { p, h, pl, w, ry: h.rotation.y, tall: p.isBuild ? p.tall * s : p.round ? p.len * s : (p.poly ? Math.max(...p.poly.map((q) => q[1])) - Math.min(...p.poly.map((q) => q[1])) : p.w) * s, wide: p.isBuild ? p.wide * s : p.round ? 0.1 : p.len * s });
  }
  function drop(i) { const l = A.live.get(i); l.p.dispose(); l.h.removeFromParent(); l.pl.removeFromParent(); l.pl.material.map.dispose(); l.pl.material.dispose(); l.pl.geometry.dispose(); A.live.delete(i); }
  A.clear = () => { for (const i of [...A.live.keys()]) drop(i); };
  A.relabel = (i) => { const l = A.live.get(i); if (!l) return; const m = l.pl.material; m.map.dispose(); m.map = m.emissiveMap = A.plate(l.w); m.needsUpdate = true; };

  A.open = function () {
    const L = K.lights; root.visible = true; K.room.visible = false; for (const b of bays) b.count = A.bays(); end.position.z = -A.length(); sign(); A.pos = 99; A.update(0, { x: 0, z: -1 }, true);
    L.sun.intensity = 0; L.fire.intensity = L.neon.intensity = L.neon2.intensity = 0; L.hemi.intensity = 1.35; L.hemi.color.set('#f2e6d0'); L.hemi.groundColor.set('#b39470'); K.M.bulb.color.set('#ffd9a0').multiplyScalar(5); L.spots.forEach((s) => { s.angle = 0.62; s.color.set('#ffdfb4'); });
    A.lights({ x: 0, z: -1.6 }); K.capture(K.renderer, K.scene, new T.Vector3(0, 1.6, -BAY * 1.5), 'gallery ' + A.bays()); K.dyn.shafts.visible = K.dyn.motes.visible = true; K.scene.environmentIntensity = 0.9;
  };
  A.close = function () { A.clear(); root.visible = false; K.room.visible = true; };

  // six lamps follow you: each niche brightens as you walk up to it
  A.lights = function (pl) {
    const near = []; const b0 = Math.max(0, Math.round(-pl.z / BAY - 0.5) - 1); for (let b = b0; b < b0 + 3; b++) for (const s of [0, 1]) near.push(b * 2 + s);
    const d = (i) => { const a = A.spot(i); return Math.hypot(a.z - pl.z, (a.x - pl.x) * 0.35); }; near.sort((a, b) => d(a) - d(b));
    near.forEach((i, k) => { const s = K.lights.spots[k], a = A.spot(i); s.position.set(a.s * (HW - 0.62), 2.62, a.z + 0.28); s.target.position.set(a.s * (HW + 0.2), 1.12, a.z); s.intensity = 17 * K.clamp((3.9 - Math.abs(a.z - pl.z)) / 2.2, 0, 1); });
    if (near[0] !== A.near) A.near = near[0]; K.lights.spots[0].shadow.needsUpdate = true; K.renderer.shadowMap.needsUpdate = true;
  };
  A.update = function (dt, pl, all) {
    const n = works().length; let made = 0; for (let i = 0; i < n; i++) { const dz = Math.abs(A.spot(i).z - pl.z), on = A.live.has(i); if (!on && dz < 9 && (all || made < 1)) { load(i); made++; } else if (on && dz > 12) drop(i); }
    for (const [i, l] of A.live) if ((l.p.round || (l.p.isBuild && l.w.data.pid !== 'rack' && l.w.data.pid !== 'shelf')) && i !== A.held) l.h.rotation.y += dt * 0.35; if (!all) A.lights(pl);
  };
  // the piece you are facing, if any
  A.facing = function (cam, fw) { let best = -1, bs = 0.8; const v = new T.Vector3(); for (const i of A.live.keys()) { const a = A.spot(i); v.set(a.x, 1.25, a.z).sub(cam.position); const d = Math.hypot(v.x, v.z); if (d > 3) continue; const q = v.normalize().dot(fw); if (q > bs) { bs = q; best = i; } } return best; };
  A.pose = function (i) { const a = A.spot(i), l = A.live.get(i), y = SILL + l.tall / 2, side = 0.16 + l.wide * 0.24, back = l.p.isBuild ? 0.75 : 0; return { cam: new T.Vector3(a.s * (HW - 1.0 - back), y + 0.14 + back * 0.3, a.z), look: new T.Vector3(a.s * (HW + 0.17), y, a.z + a.s * side), fov: K.clamp((Math.atan(Math.max(l.tall * 0.72, l.wide * 0.62) / (1.17 + back)) * 360) / PI, 18, 56) }; };
  A.HW = HW;
})();
