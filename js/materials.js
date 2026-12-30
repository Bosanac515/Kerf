/* Kerf: materials.
   Every wood surface is drawn by one "solid wood" shader: growth rings, fibres and pores
   exist all the way through the board, so cutting or turning a piece shows the right grain. */
(function () {
  const T = THREE;
  const K = (window.K = window.K || {});
  K.IN = 0.0254; // one inch in metres

  /* a = pale early wood, b = dark late wood, freq = rings per metre.
     bf = dollars per board foot (12 x 12 x 1 inch), checked against US lumberyard price lists, late 2026.
     The last three are campaign rewards; purpleheart is a list price, zebrawood and bog oak are estimates. */
  K.SPECIES = {
    pine:   { name: 'Pine',       bf: 4,  jobs: 0, a: '#edc98d', b: '#bd7c3c', freq: 95,  con: 0.8,  pore: 0.05, fib: 0.25 },
    maple:  { name: 'Maple',      bf: 7,  jobs: 1, a: '#efd3a6', b: '#cf9f68', freq: 120, con: 0.42, pore: 0.05, fib: 0.22 },
    cherry: { name: 'Cherry',     bf: 8,  jobs: 2, a: '#b57a4c', b: '#7a452a', freq: 100, con: 0.55, pore: 0.15, fib: 0.3 },
    oak:    { name: 'White oak',  bf: 10, jobs: 3, a: '#cf9f64', b: '#8a582c', freq: 130, con: 0.75, pore: 0.75, fib: 0.45 },
    walnut: { name: 'Walnut',     bf: 14, jobs: 5, a: '#775a40', b: '#352317', freq: 90,  con: 0.8,  pore: 0.5,  fib: 0.4 },
    padauk: { name: 'Padauk',     bf: 16, jobs: 7, a: '#c2401c', b: '#6d170c', freq: 80,  con: 0.6,  pore: 0.6,  fib: 0.4 },
    purple: { name: 'Purpleheart', bf: 14, chapter: 0, a: '#8a3d74', b: '#4c1a45', freq: 85, con: 0.5, pore: 0.25, fib: 0.35 },
    zebra:  { name: 'Zebrawood',  bf: 28, chapter: 1, a: '#dcb26f', b: '#3a2010', freq: 150, con: 1.25, pore: 0.35, fib: 0.3 },
    bog:    { name: 'Bog oak',    bf: 60, chapter: 2, a: '#4a4038', b: '#14110f', freq: 130, con: 0.75, pore: 0.8,  fib: 0.45 },
  };
  // board feet in each piece the rack sells. Thick turning stock costs about a quarter more per foot.
  const FEET = { long: (28 * 10 * 1.25) / 144, short: (16 * 10 * 1.25) / 144, blank: ((18 * 3.25 * 3.25) / 144) * 1.25, strip: (28 * 5 * 0.75) / 144 };
  K.price = (species, form) => Math.round(K.SPECIES[species].bf * FEET[form]);
  K.feet = FEET;

  K.FINISHES = {
    oil:   { name: 'Clear oil',   tool: 'Clear oil', mode: 0, color: '#ffffff', can: '#d9a441' },
    stain: { name: 'Dark stain',  tool: 'Stain', mode: 1, color: '#6b4326', can: '#4a2a17' },
    red:   { name: 'Red paint',   tool: 'Red', mode: 2, color: '#a92a1c', can: '#a92a1c' },
    blue:  { name: 'Blue paint',  tool: 'Blue', mode: 2, color: '#2c5f86', can: '#2c5f86' },
    green: { name: 'Green paint', tool: 'Green', mode: 2, color: '#2f5a3c', can: '#2f5a3c' },
    gold:  { name: 'Gold leaf',   tool: 'Gold leaf', mode: 3, color: '#ffc04a', can: '#ffcf5a', chapter: 3 },
  };

  const NOISE = `
float kh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float kn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

  const WOOD = NOISE + `
uniform vec3 uA,uB,uTint; uniform vec4 uW; uniform vec3 uS; uniform float uSpin;
varying vec3 vWp;
float kH=0.; float kR=.6;
vec3 kWood(vec3 p){
  float px=length(fwidth(p))+1e-6;
  float w1=kn(vec3(p.x*1.6,p.y*5.,p.z*5.));
  float w2=kn(vec3(p.x*5.+7.,p.y*24.,p.z*24.));
  vec2 c=p.yz+vec2((w1-.5)*.075,(w1-.5)*.03)+(w2-.5)*.007;
  float r=length(c)*uW.x; float fw=length(c)*0.+px*uW.x*.7;
  float id=floor(r), f=r-id;
  float ring=smoothstep(0.,.82,f)*(1.-smoothstep(.88,1.,f));
  ring*=.55+.75*kh(vec3(id,3.,7.));
  ring=mix(ring,.42,smoothstep(.3,1.,fw));
  ring=mix(ring,.45,uSpin*.75);
  float fd=1.-smoothstep(.0007,.0036,px);
  float fib=.5; if(fd>0.) fib=mix(.5,kn(vec3(p.x*9.,p.y*420.,p.z*420.)),fd*(1.-uSpin*.6)); // too fine to see from far off
  float big=kn(vec3(p.x*2.3,p.y*11.+3.,p.z*11.));
  float pd=1.-smoothstep(.0003,.0016,px);
  float po=0.; if(pd>0.) po=smoothstep(.66,.84,kn(vec3(p.x*42.,p.y*900.,p.z*900.)))*pd*uW.z*(1.-uSpin*.7);
  float t=clamp(ring*uW.y+(fib-.5)*uW.w+(big-.5)*.3+.04,0.,1.);
  vec3 col=mix(uA,uB,t);
  col*=1.-po*.5;
  kH=fib*.35*fd-po*.8-ring*.15;
  return col;
}
vec3 kBump(vec3 vp,vec3 n,float h,float s){
  vec3 dx=dFdx(vp),dy=dFdy(vp); float hx=dFdx(h)*s,hy=dFdy(h)*s;
  vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1);
  vec3 g=sign(det)*(hx*r1+hy*r2);
  vec3 q=abs(det)*n-g; float l=dot(q,q); return l>1e-30?q*inversesqrt(l):n;
}
`;

  // the same wood in two species, glued up as strips or as a checkerboard with the end grain showing
  const WOOD2 = (() => {
    const a = WOOD.indexOf('vec3 kWood('), b = WOOD.indexOf('vec3 kBump('); const one = WOOD.slice(a, b).replace('kWood(vec3 p)', 'kWoodS(vec3 p,vec3 cA,vec3 cB,vec4 cW)').replace(/\buA\b/g, 'cA').replace(/\buB\b/g, 'cB').replace(/\buW\b/g, 'cW');
    return WOOD.slice(0, a) + one + `
uniform vec3 uA2,uB2,uSd; uniform vec4 uW2; uniform float uLE[10]; uniform float uLN,uCh;
vec3 kWood(vec3 w){
  vec3 q=w-uSd,p=w; float i=0.,j=0.,d=1.;
  for(int k=0;k<10;k++){ if(float(k)<uLN){ i+=step(uLE[k],q.z); d=min(d,abs(q.z-uLE[k])); } }
  if(uCh>.5){ float c=(q.x+.3556)/.03175; j=floor(c); d=min(d,(.5-abs(fract(c)-.5))*.03175); p=vec3(w.y+.3,(fract(c)-.5)*.03175,w.z); }
  float a=kh(vec3(i+1.,j+2.,5.)),b=kh(vec3(j+3.,i+7.,2.)); p+=vec3(a*9.,(a-.5)*.16,(b-.5)*.2);
  float o=mod(i+j,2.); vec3 col=kWoodS(p,mix(uA,uA2,o),mix(uB,uB2,o),mix(uW,uW2,o));
  float gx=length(fwidth(w)); return col*(1.-.5*(1.-smoothstep(.0002,.0008+gx,d)));
}
` + WOOD.slice(b);
  })();

  const VERT_HEAD = `attribute vec3 wp; varying vec3 vWp;\n`;

  function woodUniforms(sp, o) {
    return {
      uA: { value: new T.Color(sp.a) }, uB: { value: new T.Color(sp.b) },
      uTint: { value: new T.Color(o.tint || '#ffffff') },
      uW: { value: new T.Vector4(sp.freq, sp.con, sp.pore, sp.fib) },
      uS: { value: new T.Vector3(o.rough ?? 0.62, o.bump ?? 0.0006, o.paint ?? 0) },
      uSpin: { value: 0 },
    };
  }

  /* Wood for the building, benches and lumber. o.paint 0..1 covers the grain with o.tint. */
  K.wood = function (species, o = {}) {
    const sp = typeof species === 'string' ? K.SPECIES[species] : species;
    const m = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
    const u = (m.userData.u = woodUniforms(sp, o));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      // sawdust lying on the floor is part of the floor, so it doesn't have to be lit twice
      if (o.dust) Object.assign(s.uniforms, { uDust: { value: o.dust }, uDustC: { value: new T.Color('#d9b27a') } });
      s.vertexShader = (o.dust ? 'varying vec2 vDs;\n' : '') + VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=wp;' + (o.dust ? ' vDs=vec2(position.x/12.+.5,.5-position.z/9.);' : ''));
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + (o.dust ? 'uniform sampler2D uDust; uniform vec3 uDustC; varying vec2 vDs;\n' : '') + WOOD)
        .replace('#include <color_fragment>', `
          vec3 kc=kWood(vWp); float grime=kn(vWp*vec3(3.,9.,9.)+5.);
          diffuseColor.rgb=kc*uTint*(.78+.4*grime);
          if(uS.z>0.){ vec3 painted=uTint*(.8+.25*grime)*(1.-.25*smoothstep(.62,.8,kn(vWp*vec3(7.,60.,60.))));
            float chip=smoothstep(.70,.78,kn(vWp*vec3(9.,40.,40.)+11.))*.8; diffuseColor.rgb=mix(diffuseColor.rgb,painted,uS.z*(1.-chip*step(.01,uS.z)*.55)); }
          ${o.dust ? 'vec4 ds=texture2D(uDust,vDs); ds.rgb*=uDustC; diffuseColor.rgb=mix(diffuseColor.rgb,ds.rgb,ds.a);' : ''}`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(uS.x+(grime-.5)*.28,.08,1.);${o.dust ? ' roughnessFactor=mix(roughnessFactor,1.,ds.a); kH*=1.-ds.a;' : ''}`)
        .replace('#include <normal_fragment_maps>', 'normal=kBump(-vViewPosition,normal,kH,uS.y);');
    };
    m.customProgramCacheKey = () => (o.dust ? 'kwoodd' : 'kwood');
    return m;
  };

  /* Wood for the piece in your hands: raw, sanded and finished states blend through a painted mask. */
  K.pieceMat = function (species, mask, marks, lam) {
    const sp = K.SPECIES[species];
    const m = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0 });
    const u = (m.userData.u = Object.assign(woodUniforms(sp, {}), {
      uMask: { value: mask }, uFin: { value: new T.Color('#fff') }, uMode: { value: 0 }, uMarks: { value: marks },
    }));
    if (lam) { const s2 = K.SPECIES[lam.w[1]], cuts = K.lamCuts(lam.p), le = new Array(10).fill(9); cuts.forEach((v, i) => (le[i] = v * K.IN)); Object.assign(u, { uA2: { value: new T.Color(s2.a) }, uB2: { value: new T.Color(s2.b) }, uW2: { value: new T.Vector4(s2.freq, s2.con, s2.pore, s2.fib) }, uSd: { value: new T.Vector3() }, uLE: { value: le }, uLN: { value: cuts.length }, uCh: { value: lam.p === 'check' ? 1 : 0 } }); }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'attribute vec2 mk; varying vec2 vMk;\n' + VERT_HEAD +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=wp; vMk=mk;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform vec3 uFin; uniform float uMode,uMarks; varying vec2 vMk;\n' + (lam ? WOOD2 : WOOD))
        .replace('#include <color_fragment>', `
          vec3 kc=kWood(vWp); vec4 mk=texture2D(uMask,vMk); float sd=mk.r,fi=mk.g;
          float lum=dot(kc,vec3(.3,.6,.1));
          float mpx=length(fwidth(vWp));
          float mark=.5,fuzz=.5; if(sd<.999){ // saw marks and fuzz, gone once it's sanded
            mark=uMarks<.5? sin(vWp.x*1150.+kn(vWp*vec3(8.,30.,30.))*9.)*.5+.5 : sin(vWp.x*3300.)*.5+.5;
            mark=mix(mark,.5,smoothstep(.0005,.0022,mpx)); fuzz=kn(vWp*vec3(160.,900.,900.)); }
          vec3 raw=mix(kc,vec3(lum)*vec3(1.05,.99,.84)+.02,.26)*(.78+.2*mark)*(.92+.16*fuzz);
          vec3 smo=mix(kc,vec3(lum)*1.05+.02,.12)*1.04;
          vec3 oil=pow(max(kc,0.),vec3(1.3,1.36,1.42))*1.15; oil=mix(oil,vec3(dot(oil,vec3(.3,.6,.1))),.1);
          vec3 fin=uMode<.5?oil:(uMode<1.5?oil*mix(vec3(1.),uFin*2.1,.85):uFin*(uMode>2.5? .9+.16*kn(vWp*vec3(60.,60.,60.)) : .86+.2*kn(vWp*vec3(14.,240.,240.))));
          diffuseColor.rgb=mix(mix(raw,smo,sd),fin,fi); diffuseColor.rgb*=1.-vec3(.8,.88,.95)*mk.b; /* mk.b: scorched by a slow router */
          kH=mix(mark*.9+fuzz*.5,kH*.35,sd)*(1.-fi*.75);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.62,sd),uMode>2.5?.27:uMode>1.5?.5:.26,fi);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=uMode>2.5?fi:0.;')
        .replace('#include <normal_fragment_maps>', 'normal=kBump(-vViewPosition,normal,kH,.0005);');
    };
    m.customProgramCacheKey = () => (lam ? 'kpiece2' : 'kpiece');
    return m;
  };

  /* ---------- canvas textures ---------- */
  function canvas(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h); return c;
  }
  function tex(c, srgb, rx, ry) {
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = T.SRGBColorSpace; if (rx) t.repeat.set(rx, ry ?? rx); return t;
  }
  K.canvas = canvas; K.tex = tex;
  const rnd = (K.rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)));

  function speckle(g, w, h, n, col, a, s) {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { g.globalAlpha = Math.random() * a; const r = Math.random() * s + 0.4; g.fillRect(rnd(w), rnd(h), r, r); }
    g.globalAlpha = 1;
  }

  K.buildMaterials = function () {
    const M = (K.M = {});
    // brick: 1 texture tile = 1.2 m x 0.9 m
    const cols = 6, rows = 12, W = 1024, H = 768, bw = W / cols, bh = H / rows;
    const bump = document.createElement('canvas'); bump.width = W; bump.height = H; const bg = bump.getContext('2d');
    bg.fillStyle = '#333'; bg.fillRect(0, 0, W, H);
    const brick = canvas(W, H, (g) => {
      g.fillStyle = '#8f8172'; g.fillRect(0, 0, W, H); speckle(g, W, H, 9000, '#5d5145', 0.5, 3);
      for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0) + 4, y = r * bh + 4, w = bw - 8, h = bh - 8;
        const seed = Math.sin((r * 31 + ((c + cols) % cols) * 17) * 12.9898) * 43758.5; const q = seed - Math.floor(seed);
        g.fillStyle = `hsl(${10 + q * 12},${34 + q * 22}%,${23 + q * 17}%)`; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill();
        const v = 150 + q * 90; bg.fillStyle = `rgb(${v},${v},${v})`; bg.beginPath(); bg.roundRect(x, y, w, h, 6); bg.fill();
      }
      speckle(g, W, H, 26000, '#1c0d08', 0.35, 4); speckle(g, W, H, 9000, '#e9d6bd', 0.22, 4);
    });
    speckle(bg, W, H, 22000, '#000', 0.35, 4);
    M.brick = new T.MeshStandardMaterial({ map: tex(brick, true), bumpMap: tex(bump), bumpScale: 3, roughness: 0.92 });

    // brushed / scuffed metal roughness
    const scuff = canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) { g.strokeStyle = Math.random() > 0.5 ? '#fff' : '#222'; g.globalAlpha = rnd(0.16); g.lineWidth = rnd(1.4); const x = rnd(w), y = rnd(h), l = rnd(20, 160); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + rnd(-5, 5)); g.stroke(); }
      for (let i = 0; i < 70; i++) { g.globalAlpha = rnd(0.12); const x = rnd(w), y = rnd(h), r = rnd(20, 70), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    });
    const sr = tex(scuff, false, 1.5);
    const std = (color, roughness, metalness, x = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...x });
    M.enamel = new T.MeshPhysicalMaterial({ color: '#1f6b5a', roughness: 0.55, metalness: 0.05, roughnessMap: sr, clearcoat: 0.55, clearcoatRoughness: 0.28 });
    M.enamelDark = std('#123c34', 0.6, 0.1, { roughnessMap: sr });
    M.iron = std('#9a9c9c', 0.62, 0.85, { roughnessMap: sr });
    M.ironDark = std('#45484a', 0.8, 0.7, { roughnessMap: sr });
    M.steel = std('#d6d9db', 0.42, 1, { roughnessMap: sr });
    M.chrome = std('#f1f3f4', 0.12, 1);
    M.galv = std('#aeb6ba', 0.72, 0.8, { roughnessMap: sr });
    M.black = std('#17191a', 0.55, 0.1); M.shell = new T.MeshBasicMaterial({ color: '#070707' }); // the box around the building: keeps light out, seen only through cracks
    M.rubber = std('#111213', 0.9, 0);
    M.red = std('#c62d1c', 0.35, 0.05);
    M.yellow = std('#ffc21a', 0.4, 0.05);
    M.brass = std('#c99a45', 0.3, 1);
    M.white = std('#ece9df', 0.7, 0);
    M.shadeIn = std('#fff4dd', 0.6, 0, { emissive: '#ffcf8a', emissiveIntensity: 0.6, side: T.DoubleSide });
    M.bulb = new T.MeshBasicMaterial({ color: new T.Color('#ffd9a0').multiplyScalar(5) });
    M.glow = new T.MeshBasicMaterial({ color: new T.Color('#ff6a1a').multiplyScalar(3) });
    M.cork = std('#a9743f', 0.95, 0, { map: tex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#e7d1b2'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, '#6b4320', 0.7, 4); speckle(g, w, h, 2500, '#fff', 0.5, 3); }), true, 2) });
    M.paper = std('#f1e4c4', 0.9, 0, { side: T.DoubleSide });
    M.kraft = std('#b98a55', 0.9, 0);
    M.leather = std('#4b2a18', 0.7, 0);

    // sawdust drifts on the floor
    const dust = tex(canvas(2048, 1536, (g, w, h) => {
        const blob = (x, y, r, a) => {
          for (let i = 0; i < 26; i++) { const an = rnd(6.28), d = Math.pow(Math.random(), 0.7) * r * 0.7, rr = rnd(r * 0.18, r * 0.5), px = x + Math.cos(an) * d, py = y + Math.sin(an) * d; const gr = g.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, `rgba(255,240,215,${a * 0.16})`); gr.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = gr; g.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
          g.fillStyle = '#fff'; for (let i = 0; i < r * 34; i++) { const an = rnd(6.28), d = Math.pow(Math.random(), 0.55) * r; g.globalAlpha = rnd(0.15, 0.75) * a * (1 - (d / r) * 0.6); const s = rnd(0.7, 1.9); g.fillRect(x + Math.cos(an) * d, y + Math.sin(an) * d, s, s * rnd(0.6, 1.6)); } g.globalAlpha = 1;
        };
        const at = (x, z) => [((x + 6) / 12) * w, ((z + 4.5) / 9) * h];
        [[0, 0.3, 120, 1], [-0.6, 0.9, 80, 0.7], [-2.6, -3.1, 130, 1], [4.3, -2.6, 110, 1], [4.4, -0.3, 80, 0.7], [1.4, -3.3, 70, 0.5], [-4.6, 0.6, 80, 0.5], [1.6, 2, 60, 0.35]].forEach(([x, z, r, a]) => blob(...at(x, z), r * 2, a));
      }), true);

    // wood used around the building
    M.floor = K.wood({ a: '#a07c52', b: '#5a4029', freq: 80, con: 0.7, pore: 0.3, fib: 0.5 }, { rough: 0.55, tint: '#c9b79c', dust });
    M.ceil = K.wood('oak', { rough: 0.85, tint: '#8c745c' });
    M.beam = K.wood('oak', { rough: 0.8, tint: '#a08a6e' });
    M.wall = K.wood('pine', { rough: 0.8, tint: '#cfcabb', paint: 0.93, bump: 0.0009 });
    M.dado = K.wood('pine', { rough: 0.6, tint: '#2b5a4c', paint: 0.95, bump: 0.0008 });
    M.board = K.wood('pine', { rough: 0.55, tint: '#17352e', paint: 0.97 });
    M.bench = K.wood('maple', { rough: 0.5, tint: '#d8c09a' });
    M.legs = K.wood('oak', { rough: 0.7, tint: '#b59a78' });
    M.handle = K.wood('cherry', { rough: 0.35 });
    for (const k in K.SPECIES) M['w_' + k] = K.wood(k, { rough: 0.8 });

    // soft contact shadow
    M.blob = new T.MeshBasicMaterial({
      color: '#000', transparent: true, depthWrite: false, opacity: 0.62, polygonOffset: true, polygonOffsetFactor: -1,
      map: tex(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })),
    });
    return M;
  };
})();
