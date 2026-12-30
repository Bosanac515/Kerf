/* Kerf: renderer, camera, picture quality, main loop. */
(function () {
  const T = THREE, K = window.K;

  // Lamps that can't reach a surface are skipped instead of worked out and then thrown away. The picture is the same.
  T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight/g, 'if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0 ) RE_Direct( directLight');

  K.initEngine = function (canvas) {
    const r = (K.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1.5;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    K.scene = new T.Scene(); K.scene.background = new T.Color('#0b0a08'); K.scene.fog = new T.Fog('#c79a66', 14, 60);
    K.camera = new T.PerspectiveCamera(68, 1, 0.03, 60); K.scene.add(K.camera);
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    const c = (K.composer = new T.EffectComposer(r, rt));
    c.addPass(new T.RenderPass(K.scene, K.camera));
    K.ao = new T.GTAOPass(K.scene, K.camera, 4, 4); K.ao.blendIntensity = 0.9; K.ao.updateGtaoMaterial({ radius: 0.32, distanceExponent: 1.4, thickness: 0.6, scale: 1.25, samples: 10 }); K.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 10 });
    // keep see-through things (light shafts, dust) out of the contact-shadow pass
    const hide = K.ao._overrideVisibility.bind(K.ao);
    K.ao._overrideVisibility = function () { hide(); K.scene.traverse((o) => { if (o.userData.noAO && o.visible) { o.visible = false; K.ao._visibilityCache.push(o); } }); if (K.aoFlats) K.aoFlats.visible = true; };
    const show = K.ao._restoreVisibility.bind(K.ao); K.ao._restoreVisibility = function () { if (K.aoFlats) K.aoFlats.visible = false; show(); };
    { const m = K.ao.blendMaterial; m.uniforms.uPx = { value: new T.Vector2() }; m.fragmentShader = m.fragmentShader.replace('void main()', 'uniform vec2 uPx;\nvoid main()').replace('texture2D( tDiffuse, vUv )', '( .25 * ( texture2D( tDiffuse, vUv + uPx ) + texture2D( tDiffuse, vUv - uPx ) + texture2D( tDiffuse, vUv + vec2( uPx.x, -uPx.y ) ) + texture2D( tDiffuse, vUv + vec2( -uPx.x, uPx.y ) ) ) )'); }
    { const size = K.ao.setSize.bind(K.ao); K.ao.setSize = (w, h) => { const s = K.LEVELS[K.level || 0].ao || 0.5; size(Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))); const b = s < 1 ? 0.6 / s : 0; K.ao.blendMaterial.uniforms.uPx.value.set(b / w, b / h); }; }
    c.addPass(K.ao);
    K.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.28, 0.65, 0.95);
    { const size = K.bloom.setSize.bind(K.bloom); K.bloom.setSize = (w, h) => { const s = K.LEVELS[K.level || 0].bloom; size(Math.max(64, w * s), Math.max(64, h * s)); }; }
    // one broken pixel must never reach the glow, which would smear it into big black blocks
    { const m = K.bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 500.0 );'); }
    c.addPass(K.bloom);
    const out = new T.OutputPass(); c.addPass(out);
    // a little more punch than the stock film curve
    out.material.fragmentShader = out.material.fragmentShader.replace('// color space', `vec3 kc=gl_FragColor.rgb; float kl=dot(kc,vec3(.2126,.7152,.0722)); kc=max(mix(vec3(kl),kc,1.06),0.); gl_FragColor.rgb=pow(kc,vec3(1.16))*1.1;\n// color space`).replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = clamp( texture2D( tDiffuse, vUv ), 0.0, 500.0 );');
    K.smaa = new T.SMAAPass(); for (const t of [K.smaa._edgesRT, K.smaa._weightsRT]) t.texture.type = T.UnsignedByteType; c.addPass(K.smaa); // small buffers: same picture, less memory traffic
    K.setQuality(K.save ? K.save.quality : 'auto');
    addEventListener('resize', K.resize); K.resize();
  };

  /* Picture levels, best first. Effects go before sharpness does.
     px: share of the screen's own pixels. aa: 4x hardware smoothing, or 0 for the lighter SMAA pass. ao, bloom: size of those effects.
     fps: below this, Auto moves one level down. */
  K.LEVELS = [
    { px: 1, aa: 4, ao: 1, bloom: 1, fps: 45 },
    { px: 1, aa: 0, ao: 0.5, bloom: 0.5, fps: 40 },
    { px: 1, aa: 0, ao: 0, bloom: 0.5, fps: 33 },
    { px: 0.85, aa: 0, ao: 0, bloom: 0.5, fps: 30 },
    { px: 0.72, aa: 0, ao: 0, bloom: 0.5, fps: 26 },
    { px: 0.6, aa: 0, ao: 0, bloom: 0.5, fps: 0 },
  ];
  K.QUALITY = { high: 0, medium: 1, low: 3 };
  // built-in graphics share the computer's memory, so they start one level down
  function firstLevel() {
    if (window.KERF_TOUCH) return 2; // phones start without the soft contact shadows
    const gl = K.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|basic render/i.test(name)) return 4;
    return /intel(?!.*\barc\b)|\buhd\b|\biris\b|radeon(\(tm\))? (graphics|vega)|vega \d|mali|adreno/i.test(name) ? 1 : 0;
  }
  K.setQuality = function (q) { K.quality = q in K.QUALITY ? q : 'auto'; top = K.quality === 'auto' ? firstLevel() : K.QUALITY[q]; good = tries = 0; K.setLevel(top); };
  K.setLevel = function (i) {
    const L = K.LEVELS[(K.level = Math.max(0, Math.min(K.LEVELS.length - 1, i)))], c = K.composer; K.ao.enabled = L.ao > 0; K.smaa.enabled = !L.aa;
    if (c.renderTarget1.samples !== L.aa) for (const t of [c.renderTarget1, c.renderTarget2]) { t.samples = L.aa; t.dispose(); }
    acc = n = 0; wait = 40; K.resize();
  };
  K.resize = function () {
    const w = innerWidth, h = innerHeight, L = K.LEVELS[K.level || 0], most = K.level ? 2.2e6 : 5e6; // pixels to draw at most
    const px = Math.min(devicePixelRatio || 1, K.level ? 2 : 1.5, Math.sqrt(most / Math.max(1, w * h))) * L.px;
    K.renderer.setPixelRatio(px); K.renderer.setSize(w, h, false); K.composer.setPixelRatio(px); K.composer.setSize(w, h);
    K.camera.aspect = w / h; K.camera.updateProjectionMatrix(); if (K.dyn && K.dyn.motes) K.dyn.motes.material.uniforms.uH.value = h * px;
  };

  // On Auto, step down quietly if the computer can't keep up. After a long smooth stretch, try one level up again, twice at most.
  let acc = 0, n = 0, wait = 40, good = 0, tries = 0, top = 0;
  K.autoTune = function (dt) {
    if (K.quality !== 'auto' || document.hidden || dt > 0.25) return; if (wait > 0) { wait--; return; }
    acc += dt; if (++n < 60) return; const fps = n / acc; acc = n = 0; 
    // on a dense screen a slightly lower resolution is hard to see, so prefer smooth motion there
    const need = K.LEVELS[K.level].fps + (devicePixelRatio > 1.2 && K.level < 3 ? 9 : 0);
    if (fps < need) { good = 0; K.setLevel(K.level + 1); } else if (fps > 56 && K.level > top && tries < 2) { if (++good >= 10) { good = 0; tries++; K.setLevel(K.level - 1); } } else good = 0;
  };

  K.damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  K.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  K.ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
})();
