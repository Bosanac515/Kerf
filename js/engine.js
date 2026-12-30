/* Kerf: renderer, camera, picture quality, main loop. */
(function () {
  const T = THREE, K = window.K;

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
    K.ao._overrideVisibility = function () { hide(); K.scene.traverse((o) => { if (o.userData.noAO && o.visible) { o.visible = false; K.ao._visibilityCache.push(o); } }); };
    c.addPass(K.ao);
    K.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.28, 0.65, 0.95); c.addPass(K.bloom);
    const out = new T.OutputPass(); c.addPass(out);
    // a little more punch than the stock film curve
    out.material.fragmentShader = out.material.fragmentShader.replace('// color space', `vec3 kc=gl_FragColor.rgb; float kl=dot(kc,vec3(.2126,.7152,.0722)); kc=max(mix(vec3(kl),kc,1.06),0.); gl_FragColor.rgb=pow(kc,vec3(1.16))*1.1;\n// color space`);
    K.setQuality(K.save ? K.save.quality : 'high');
    addEventListener('resize', K.resize); K.resize();
  };

  K.QUALITY = { low: { px: 0.75, ao: false, shadow: 0.5 }, medium: { px: 1, ao: false, shadow: 0.75 }, high: { px: 1.5, ao: true, shadow: 1 } };
  K.setQuality = function (q) { K.quality = K.QUALITY[q] ? q : 'high'; K.scalePx = 1; K.ao.enabled = K.QUALITY[K.quality].ao; K.resize(); };
  K.resize = function () {
    const w = innerWidth, h = innerHeight, px = Math.min(devicePixelRatio || 1, K.QUALITY[K.quality].px) * (K.scalePx || 1) * (K.quality === 'low' ? 0.85 : 1);
    K.renderer.setPixelRatio(px); K.renderer.setSize(w, h, false); K.composer.setPixelRatio(px); K.composer.setSize(w, h);
    K.camera.aspect = w / h; K.camera.updateProjectionMatrix(); if (K.dyn && K.dyn.motes) K.dyn.motes.material.uniforms.uH.value = h * px;
  };

  // Quietly lower the picture resolution if the computer can't keep up.
  let acc = 0, n = 0;
  K.autoTune = function (dt) {
    if (document.hidden || dt > 0.25) return; acc += dt; n++; if (n < 90) return; const avg = acc / n; acc = n = 0;
    if (avg > 1 / 38 && K.scalePx > 0.55) { K.scalePx = Math.max(0.55, K.scalePx - 0.15); if (K.scalePx < 0.8) K.ao.enabled = false; K.resize(); }
  };

  K.damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  K.clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  K.ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
})();
