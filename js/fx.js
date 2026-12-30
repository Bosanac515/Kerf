/* Kerf: flying sawdust and curled shavings. Shavings stay on the floor until newer ones replace them. */
(function () {
  const T = THREE, K = window.K, rnd = K.rnd; const FX = (K.fx = {});
  const ND = 1400, NC = 420; let P, V, L, C, di = 0, pts, curl, cd = [], ci = 0; const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s3 = new T.Vector3(), col = new T.Color();
  FX.init = function (scene) {
    P = new Float32Array(ND * 3).fill(-9); V = new Float32Array(ND * 3); L = new Float32Array(ND); C = new Float32Array(ND * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
    const spr = K.tex(K.canvas(32, 32, (c) => { const r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.4, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 32, 32); }));
    pts = new T.Points(g, new T.PointsMaterial({ size: 0.0075, map: spr, vertexColors: true, transparent: true, depthWrite: false, opacity: 0.85 })); pts.frustumCulled = false; K.room.add(pts);
    const pos = [], ix = [], n = 16; for (let i = 0; i <= n; i++) { const t = i / n, a = t * 9, r = 0.0045 + t * 0.0055; for (const w of [-1, 1]) pos.push(Math.cos(a) * r, Math.sin(a) * r, w * 0.0035 + t * 0.004); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cg.setIndex(ix); cg.computeVertexNormals();
    curl = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ roughness: 0.75, side: T.DoubleSide }), NC); curl.frustumCulled = false; curl.receiveShadow = true;
    for (let i = 0; i < NC; i++) { cd.push({ on: false }); curl.setMatrixAt(i, m4.makeScale(0, 0, 0)); curl.setColorAt(i, col.set('#fff')); } K.room.add(curl);
  };
  const tint = (sp, d) => col.set(K.SPECIES[sp] ? K.SPECIES[sp].a : sp).lerp(new T.Color('#fff'), 0.12 + d * 0.12);
  FX.dust = function (sp, x, y, z, n, vx, vy, vz, spread) {
    for (let k = 0; k < n; k++) { const i = di; di = (di + 1) % ND; P[i * 3] = x + rnd(-0.006, 0.006); P[i * 3 + 1] = y; P[i * 3 + 2] = z + rnd(-0.006, 0.006); V[i * 3] = vx + rnd(-spread, spread); V[i * 3 + 1] = vy + rnd(-spread, spread) * 0.7; V[i * 3 + 2] = vz + rnd(-spread, spread); L[i] = rnd(0.7, 2); tint(sp, Math.random()); col.toArray(C, i * 3); }
    pts.geometry.attributes.color.needsUpdate = true;
  };
  FX.curl = function (sp, x, y, z, vx, vy, vz, size = 1) { const c = cd[ci]; Object.assign(c, { on: true, p: [x, y, z], v: [vx + rnd(-0.3, 0.3), vy + rnd(-0.2, 0.3), vz + rnd(-0.3, 0.3)], r: [rnd(6), rnd(6), rnd(6)], w: [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)], s: size * rnd(0.7, 1.7), y0: rnd(0.008, 0.02) }); curl.setColorAt(ci, tint(sp, Math.random())); curl.instanceColor.needsUpdate = true; ci = (ci + 1) % NC; };
  const rest = (x, z) => (x > -0.72 && x < 0.72 && z > -0.15 && z < 0.75 ? 0.888 : x > -3.6 && x < -1.6 && z < -3.42 && z > -3.88 ? -1 : 0.004);
  FX.update = function (dt) {
    let any = false; for (let i = 0; i < ND; i++) if (L[i] > 0) { any = true; L[i] -= dt; const k = i * 3; V[k + 1] -= 5.5 * dt; const d = Math.exp(-2.2 * dt); V[k] *= d; V[k + 1] *= d; V[k + 2] *= d; P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt; if (L[i] <= 0) P[k + 1] = -9; else if (P[k + 1] < 0.004) { P[k + 1] = 0.004; V[k] = V[k + 2] = 0; } }
    if (any) pts.geometry.attributes.position.needsUpdate = true;
    let mv = false; for (let i = 0; i < NC; i++) { const c = cd[i]; if (!c.on) continue; mv = true; c.v[1] -= 6.5 * dt; const d = Math.exp(-1.6 * dt); for (let a = 0; a < 3; a++) { c.v[a] *= d; c.p[a] += c.v[a] * dt; c.r[a] += c.w[a] * dt; } const f = rest(c.p[0], c.p[2]) + c.y0; if (c.p[1] < f && c.v[1] < 0) { c.p[1] = f; c.on = false; } s3.setScalar(c.s); m4.compose(new T.Vector3(...c.p), q.setFromEuler(e.set(...c.r)), s3); curl.setMatrixAt(i, m4); } if (mv) curl.instanceMatrix.needsUpdate = true;
  };
})();
