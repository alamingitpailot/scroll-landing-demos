// Larkmont Residences: two towers on a golf course, built live in Three.js.
import * as THREE from 'three';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const phone = () => innerWidth < 760;
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
const loadBar = $('#loadBar');
const progress = p => { loadBar.style.width = Math.round(p * 100) + '%'; };
const tick = () => new Promise(r => requestAnimationFrame(() => r()));

/* ------------------------------------------------------------------ data */
const NAMES = {
  A: ['Altair', 'Vega', 'Rigel', 'Deneb', 'Capella', 'Arcturus', 'Sirius', 'Mira', 'Elara', 'Castor', 'Pollux', 'Antares', 'Spica', 'Bellatrix', 'Alcor', 'Mizar', 'Electra'],
  B: ['Adhara', 'Alnair', 'Merak', 'Dubhe', 'Alioth', 'Shaula', 'Nunki', 'Sabik', 'Hadar', 'Mimosa', 'Acrux', 'Gienah', 'Atria', 'Avior', 'Naos'],
};
const FH = 3.6, Y0 = 9.2, LV0 = 4;                 // floor height, first residential slab, first level number
const W = 28, D = 22, RAD = 9;                      // floor plate (glass line)
const TOWERS = { A: { x: 16, z: -4, top: 21 }, B: { x: -16, z: 4, top: 18 } };
const floorY = L => Y0 + (L - LV0) * FH;

const RES_ROOMS = [
  { n: 'Living room', s: 'Round lounge · Views over the greens', img: 'res-living.jpg', c: [6.5, -4.5], head: 200 },
  { n: 'Main bedroom', s: 'Onyx wall · Morning light', img: 'res-bedroom.jpg', c: [8.5, 6.2], head: 95 },
  { n: 'Kitchen & dining', s: 'Stone island · Seats eight', img: 'res-kitchen.jpg', c: [-4.6, -6.5], head: 320 },
  { n: 'Guest suite', s: 'Own bath · Quiet side', img: 'res-guest.jpg', c: [-9.8, 4.8], head: 260 },
  { n: 'Spa bath', s: 'Stone tub · Treetop view', img: 'res-bath.jpg', c: [-0.8, 6.4], head: 140 },
];
const PH_ROOMS = [
  { n: 'Grand salon', s: 'Piano corner · Ring chandelier', img: 'ph-salon.jpg', c: [6, -5], head: 185 },
  { n: 'Sky lounge', s: 'Evening seating · City view', img: 'ph-lounge.jpg', c: [-8, -5.5], head: 300 },
  { n: 'Spa room', s: 'Green marble · Rain shower', img: 'ph-spa.jpg', c: [-8, 5.5], head: 230 },
  { n: 'Sky terrace', s: 'Open-air deck · Plunge pool', img: 'ph-terrace.jpg', c: [6, 6], head: 120 },
];
// where the "go to room" pills sit inside each photo (fractions of the photo)
const PHOTO_SPOTS = {
  'res-living.jpg': [[.13, .48, 2], [.86, .44, 1]],
  'res-bedroom.jpg': [[.28, .5, 0], [.88, .62, 4]],
  'res-kitchen.jpg': [[.24, .52, 0], [.7, .42, 3]],
  'res-guest.jpg': [[.16, .52, 1], [.8, .46, 0]],
  'res-bath.jpg': [[.36, .46, 1], [.86, .52, 3]],
  'ph-salon.jpg': [[.22, .52, 1], [.88, .5, 3]],
  'ph-lounge.jpg': [[.16, .5, 0], [.62, .46, 2]],
  'ph-spa.jpg': [[.3, .46, 3], [.82, .44, 0]],
  'ph-terrace.jpg': [[.32, .56, 0], [.9, .44, 2]],
};

const floors = [];
{
  const r = rng(11);
  for (const t of ['A', 'B']) {
    for (let L = LV0; L <= TOWERS[t].top; L++) {
      const ph = t === 'A' && L === TOWERS.A.top;
      const roll = r();
      const f = {
        tower: t, level: L, ph,
        id: ph ? 'PH ' + L : L + t,
        name: ph ? 'The Meridian' : 'The ' + NAMES[t][L - LV0],
        y: floorY(L),
        int: ph ? 468 : 318 + ((L * 7 + (t === 'A' ? 3 : 0)) % 6) * 7,
        ter: ph ? 140 : 56 + ((L * 3) % 5) * 4,
        beds: ph ? 4 : (L % 3 === 0 ? 3 : 2),
        bedX: ph ? '+ study' : (L % 3 === 0 ? 'bed' : '+ study'),
        status: ph ? 'av' : roll < .58 ? 'av' : roll < .82 ? 'rs' : 'sd',
      };
      f.up = Math.round(f.y + 2);
      f.rooms = ph ? PH_ROOMS : RES_ROOMS;
      floors.push(f);
    }
  }
}
const STATUS = { av: 'Available', rs: 'Reserved', sd: 'Sold' };
const floorById = id => floors.find(f => f.id === id);

/* ------------------------------------------------------------ renderer */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfdbe4, 380, 4700);
const camera = new THREE.PerspectiveCamera(35, 1, 1, 12000);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

/* --------------------------------------------------------- geometry kit */
function rrShape(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + d - r); s.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + d); s.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
  return s;
}
function loopPts(shape, n) {
  const p = shape.getSpacedPoints(n);
  if (p.length > 1 && p[0].distanceTo(p[p.length - 1]) < 1e-3) p.pop();
  return p;
}
// vertical band that follows a closed outline (outline is in shape XY, world z = -y)
function ribbon(pts, h, y0 = 0, out = 0) {
  const n = pts.length, pos = [], uv = [], idx = [];
  let L = 0; const lens = [0];
  for (let i = 1; i <= n; i++) { L += pts[i % n].distanceTo(pts[i - 1]); lens.push(L); }
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    let ox = 0, oz = 0;
    if (out) { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; const tx = b.x - a.x, tz = -(b.y - a.y); const l = Math.hypot(tx, tz); ox = tz / l * out; oz = -tx / l * out; }
    pos.push(p.x + ox, y0, -p.y + oz, p.x + ox, y0 + h, -p.y + oz);
    uv.push(lens[i] / L, 0, lens[i] / L, 1);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  g.userData.length = L;
  return g;
}
function flatShape(shape, segs = 24) {
  const g = new THREE.ShapeGeometry(shape, segs);
  g.rotateX(-Math.PI / 2);
  return g;
}
function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const prep = (g, m) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); return g; };
const M4 = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));

/* ----------------------------------------------------------- materials */
const MAT = {
  slab: new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: .55 }),
  rail: new THREE.MeshStandardMaterial({ color: 0xcfe3ea, roughness: .05, metalness: .2, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false }),
  handrail: new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: .35, metalness: .6, side: THREE.DoubleSide }),
  led: new THREE.MeshStandardMaterial({ color: 0xf2efe8, emissive: 0xfff1d8, emissiveIntensity: 0, side: THREE.DoubleSide }),
  mull: new THREE.MeshStandardMaterial({ color: 0x4f4338, roughness: .45, metalness: .55 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: .38, metalness: .65 }),
  darkBronze: new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: .5, metalness: .5 }),
  plant: new THREE.MeshStandardMaterial({ color: 0x4f6e35, roughness: .9 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xd8d1c4, roughness: .8 }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x3c3d40, roughness: .92 }),
  curb: new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: .7 }),
  hl: new THREE.MeshBasicMaterial({ color: 0xe4c890, transparent: true, opacity: .0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  hlEdge: new THREE.MeshBasicMaterial({ color: 0xffd58a, side: THREE.DoubleSide, toneMapped: false }),
};

// window light patterns for night (one per material variant)
const glassMats = [];
for (let k = 0; k < 4; k++) {
  const r = rng(100 + k);
  const em = canvasTex(1024, 64, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    let x = 0;
    while (x < w) {
      const cw = 14 + r() * 40;
      if (r() < .62) {
        const warm = ['#ffcf8f', '#ffe0ae', '#fff0d2', '#ffc27a'][Math.floor(r() * 4)];
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, warm); gr.addColorStop(1, '#6b4a2a');
        g.globalAlpha = .55 + r() * .45; g.fillStyle = gr; g.fillRect(x + 1, 6, cw - 2, h - 8);
        if (r() < .4) { g.globalAlpha = .55; g.fillStyle = '#000'; g.fillRect(x + 1, 6, cw * (.3 + r() * .5), h - 8); }
        g.globalAlpha = 1;
      }
      x += cw;
    }
  });
  em.wrapS = THREE.RepeatWrapping; em.offset.x = r();
  const map = canvasTex(1024, 64, (g, w, h) => {
    let x = 0;
    while (x < w) {
      const cw = 10 + r() * 30, t = r();
      const col = t < .3 ? '#d9d1c4' : t < .55 ? '#b4aca1' : t < .8 ? '#8f8b86' : '#5d5f63';
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, col); gr.addColorStop(1, '#6f6a64');
      g.fillStyle = gr; g.fillRect(x, 0, cw, h);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 1.5, h);
      x += cw;
    }
  });
  map.wrapS = THREE.RepeatWrapping; map.offset.x = em.offset.x;
  glassMats.push(new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: .1, metalness: .55, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: 0, side: THREE.DoubleSide, envMapIntensity: 1.1 }));
}

/* --------------------------------------------------------------- sky */
const SKY_GLSL = {
  vertex: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
  fragment: `
  uniform vec3 uSun, uZen, uHor, uGround, uSunCol, uCloudLit, uCloudShade; uniform float uNight, uTime;
  varying vec3 vDir;
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n2(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v; }
  void main(){
    vec3 d = normalize(vDir); float h = d.y;
    vec3 col = mix(uHor, uZen, pow(clamp(h,0.,1.), .33));
    col = mix(col, uGround, smoothstep(0.0, -0.06, h));
    float sd = max(dot(d, uSun), 0.);
    col += uSunCol * (pow(sd, 1600.)*14. + pow(sd, 14.)*.32 + pow(sd, 3.)*.10) * (1.-uNight) * smoothstep(-.05,.02,h);
    if (h > 0.0) {
      vec2 uv = d.xz / (h + .16) * 1.25 + vec2(uTime*.006, uTime*.002);
      float c = fbm(uv*1.4);
      float band = smoothstep(.0,.12,h) * (1. - smoothstep(.45,.95,h));
      c = smoothstep(.5, .82, c) * band;
      float lit = clamp(dot(normalize(vec3(d.x,0.,d.z)), normalize(vec3(uSun.x,0.,uSun.z)))*.5+.5, 0., 1.);
      vec3 cc = mix(uCloudShade, uCloudLit, lit*.7 + fbm(uv*3.1)*.3);
      col = mix(col, cc, c*.9);
    }
    float st = step(.9986, h31(floor(d*700.))) * uNight * smoothstep(.04,.3,h);
    col += vec3(st);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
};
const skyUniforms = {
  uSun: { value: new V3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGround: { value: new THREE.Color(0x56663f) },
  uSunCol: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 },
};
const skyMat = new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_GLSL.vertex, fragmentShader: SKY_GLSL.fragment, side: THREE.BackSide, depthWrite: false, fog: false });
const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), skyMat);
sky.renderOrder = -1; sky.frustumCulled = false;
scene.add(sky);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
function refreshEnv() {
  const rt = pmrem.fromScene(envScene, 0, .1, 200);
  scene.environment = rt.texture;
  if (envRT) envRT.dispose();
  envRT = rt;
}

/* -------------------------------------------------------------- lights */
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 20, far: 1400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = .6;
scene.add(sun, sun.target);
sun.target.position.set(0, 30, 10);
const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x4d5a36, 1);
scene.add(hemi);

/* ----------------------------------------------------------- golf land */
const LAND = 1600;
const lakes = [
  { x: -150, z: -175, rx: 230, rz: 34, rot: .05, seed: 1 },
  { x: 230, z: -150, rx: 160, rz: 30, rot: -.08, seed: 2 },
  { x: -360, z: 150, rx: 90, rz: 60, rot: .4, seed: 3 },
  { x: 380, z: 210, rx: 70, rz: 45, rot: -.3, seed: 4 },
];
function lakePoly(l, n = 64) {
  const r = rng(l.seed * 31), pts = [], ph = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const k = 1 + .12 * Math.sin(a * 2 + ph[0]) + .07 * Math.sin(a * 3 + ph[1]) + .04 * Math.sin(a * 5 + ph[2]);
    const x = Math.cos(a) * l.rx * k, z = Math.sin(a) * l.rz * k;
    pts.push([l.x + x * Math.cos(l.rot) - z * Math.sin(l.rot), l.z + x * Math.sin(l.rot) + z * Math.cos(l.rot)]);
  }
  return pts;
}
const lakePolys = lakes.map(l => lakePoly(l));
const fairways = [
  { w: 46, p: [[-700, -90], [-480, -120], [-300, -95], [-120, -110], [60, -95], [220, -100], [420, -80], [700, -110]] },
  { w: 40, p: [[-640, 60], [-460, 40], [-300, 70], [-170, 40], [-110, 90]] },
  { w: 42, p: [[160, 70], [300, 40], [480, 80], [690, 50]] },
  { w: 38, p: [[-560, 330], [-380, 300], [-200, 350], [0, 320], [220, 360], [420, 300], [620, 340]] },
  { w: 40, p: [[-600, -300], [-400, -260], [-180, -300], [60, -270], [300, -310], [520, -260], [700, -290]] },
  { w: 36, p: [[-300, -480], [-80, -440], [160, -470], [400, -430]] },
];
const greens = [[-110, 90, 16], [60, -95, 18], [690, 50, 14], [-640, 60, 14], [0, 320, 15], [520, -260, 16], [-180, -300, 14], [160, -470, 13], [-460, 40, 12]];
const bunkers = [[-130, 72, 9, 5], [80, -80, 8, 4], [40, -112, 7, 4], [300, 58, 10, 5], [-380, 316, 9, 5], [-160, -280, 8, 4], [540, -244, 8, 5], [-480, 24, 7, 4]];
function distToPolyline(x, z, p) {
  let best = 1e9;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
function inPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const inSite = (x, z) => x > -80 && x < 80 && z > -45 && z < 95;
const onRoad = (x, z) => (Math.abs(x) < 12 && z > 60 && z < 820);

function buildLand() {
  const S = 2048, k = S / LAND;
  const px = (x, z) => [(x + LAND / 2) * k, (z + LAND / 2) * k];
  const tex = canvasTex(S, S, (g) => {
    const r = rng(5);
    g.fillStyle = '#5a7340'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { // rough patches
      g.fillStyle = `rgba(${40 + r() * 40 | 0},${70 + r() * 40 | 0},${25 + r() * 20 | 0},${.08 + r() * .12})`;
      g.beginPath(); g.ellipse(r() * S, r() * S, 4 + r() * 40, 4 + r() * 30, r() * 3, 0, 7); g.fill();
    }
    const path = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = px(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    const fw = document.createElement('canvas'); fw.width = fw.height = S; const q = fw.getContext('2d');
    q.lineCap = 'round'; q.lineJoin = 'round';
    const qpath = (pts) => { q.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = px(x, z); i ? q.lineTo(a, b) : q.moveTo(a, b); }); };
    for (const f of fairways) { path(f.p); g.strokeStyle = '#66894a'; g.lineWidth = (f.w + 12) * k; g.stroke(); }
    for (const f of fairways) { qpath(f.p); q.strokeStyle = '#78a04c'; q.lineWidth = f.w * k; q.stroke(); }
    q.globalCompositeOperation = 'source-atop';
    q.save(); q.translate(S / 2, S / 2); q.rotate(.5); q.translate(-S, -S);
    for (let s = 0; s < S * 2; s += 16) { q.fillStyle = (s / 16) % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.04)'; q.fillRect(s, 0, 8, S * 2); }
    q.restore();
    g.drawImage(fw, 0, 0);
    for (const [x, z, rr] of greens) { const [a, b] = px(x, z); g.fillStyle = '#8cc057'; g.beginPath(); g.ellipse(a, b, rr * k, rr * .8 * k, 0, 0, 7); g.fill(); }
    for (const [x, z, rx, rz] of bunkers) { const [a, b] = px(x, z); g.fillStyle = '#e4d6ab'; g.beginPath(); g.ellipse(a, b, rx * k, rz * k, r() * 3, 0, 7); g.fill(); }
    for (const poly of lakePolys) { // lake beds and banks
      path(poly); g.closePath(); g.strokeStyle = '#4f6a37'; g.lineWidth = 8 * k; g.stroke(); g.fillStyle = '#3e5a5c'; g.fill();
    }
    // the site: lawn, paving and the access road
    const [sx, sz] = px(-80, -45); g.fillStyle = '#6c9443'; g.fillRect(sx, sz, 160 * k, 140 * k);
    const [rx0, rz0] = px(-12, 60); g.fillStyle = '#3d3e41'; g.fillRect(rx0, rz0, 24 * k, 760 * k);
    g.fillStyle = '#dcd6c8'; const [ex, ez] = px(-13, 60); g.fillRect(ex, ez, 1.2 * k, 760 * k); const [fx, fz] = px(11.8, 60); g.fillRect(fx, fz, 1.2 * k, 760 * k);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LAND, LAND).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: .96 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const outer = new THREE.Mesh(new THREE.RingGeometry(LAND * .7, 9000, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x57703a, roughness: 1 }));
  outer.position.y = -.05; scene.add(outer);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(LAND * 1.42, LAND * 1.42).rotateX(-Math.PI / 2), outer.material);
  fill.position.y = -.1; scene.add(fill);
  // water
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x6d8f9c, roughness: .06, metalness: .85, envMapIntensity: 1.2 });
  for (const poly of lakePolys) {
    const s = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const m = new THREE.Mesh(flatShape(s, 1), waterMat); m.position.y = .18; m.receiveShadow = true; scene.add(m);
  }
}

/* --------------------------------------------------------------- trees */
function treeGeometry() {
  const r = rng(3), parts = [];
  const blobs = [[0, .62, 0, .34], [.18, .55, .08, .25], [-.16, .57, -.1, .26], [.03, .8, -.03, .22], [-.06, .5, .19, .21], [.1, .7, -.17, .2]];
  for (const [x, y, z, s] of blobs) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position, n = new Float32Array(p.count * 3), c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const k = 1 + .14 * Math.sin(vx * 5.1 + vz * 3.3) * Math.cos(vy * 4.7 + vx * 2.1);
      p.setXYZ(i, x + vx * s * k, y + vy * s * .86 * k, z + vz * s * k);
      const l = Math.hypot(vx, vy * 1.2, vz); n.set([vx / l, vy * 1.2 / l, vz / l], i * 3);
      const sh = .5 + .5 * (vy * .5 + .5) * (.8 + r() * .2); c.set([sh, sh, sh], i * 3);
    }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  return mergeGeos(parts);
}
function palmGeometry() {
  const parts = [];
  for (let f = 0; f < 11; f++) {
    const a = f / 11 * Math.PI * 2 + (f % 2) * .2, tilt = .15 + (f % 3) * .08;
    const pos = [], seg = 7;
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg, t1 = (i + 1) / seg;
      const P = t => [t * .48, .02 + t * .1 - t * t * (.32 + tilt)];
      const Wd = t => .075 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + .006;
      const [x0, y0] = P(t0), [x1, y1] = P(t1);
      pos.push(x0, y0, -Wd(t0), x1, y1, -Wd(t1), x1, y1 - .02, Wd(t1), x0, y0, -Wd(t0), x1, y1 - .02, Wd(t1), x0, y0 - .02, Wd(t0));
    }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals(); g.applyMatrix4(M4(0, 0, 0, 1, 1, 1, a));
    parts.push(g);
  }
  return mergeGeos(parts);
}
function buildTrees() {
  const r = rng(9);
  const spots = [];
  const tries = 9000;
  const clumps = []; for (let i = 0; i < 150; i++) clumps.push([(r() - .5) * LAND * .96, (r() - .5) * LAND * .96, 14 + r() * 40]);
  for (let i = 0; i < tries && spots.length < 1500; i++) {
    const c = clumps[Math.floor(r() * clumps.length)], a = r() * 6.283, dd = Math.sqrt(r()) * c[2];
    const inC = r() < .82;
    const x = inC ? c[0] + Math.cos(a) * dd : (r() - .5) * LAND * .96, z = inC ? c[1] + Math.sin(a) * dd : (r() - .5) * LAND * .96;
    if (inSite(x, z) || onRoad(x, z)) continue;
    let nearF = 1e9, inF = false;
    for (const f of fairways) { const d = distToPolyline(x, z, f.p); nearF = Math.min(nearF, d - f.w / 2); if (d < f.w / 2 + 6) inF = true; }
    if (inF) continue;
    if (lakePolys.some(p => inPoly(x, z, p))) continue;
    if (greens.some(([gx, gz, gr]) => Math.hypot(x - gx, z - gz) < gr + 8)) continue;
    const keep = nearF < 40 ? .9 : .55;
    if (r() > keep) continue;
    spots.push([x, z, .6 + r() * .8]);
  }
  // a few trees on the site lawns
  for (const [x, z] of [[-66, 52], [-72, 74], [-58, 88], [-72, -20], [72, -26], [-64, -36], [66, -38]]) spots.push([x, z, .9 + r() * .3]);
  const canopy = new THREE.InstancedMesh(treeGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, color: 0xffffff }), spots.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.025, .04, .5, 6).translate(0, .25, 0), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), spots.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  spots.forEach(([x, z, s], i) => {
    const H = 13 * s;
    m.compose(new V3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)), new V3(H * (.85 + r() * .3), H, H * (.85 + r() * .3)));
    canopy.setMatrixAt(i, m); trunk.setMatrixAt(i, m);
    col.setHSL(.22 + r() * .07, .28 + r() * .18, .15 + r() * .09); canopy.setColorAt(i, col);
  });
  canopy.castShadow = true; canopy.receiveShadow = true; trunk.castShadow = true;
  scene.add(canopy, trunk);

  // palms around the fountain court and the drive
  const palmSpots = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; if (Math.abs(Math.sin(a)) > .45) continue; palmSpots.push([Math.cos(a) * 27, 54 + Math.sin(a) * 27]); }
  for (let z = 96; z < 320; z += 26) { palmSpots.push([-17, z], [17, z]); }
  const pr = rng(21);
  const palms = new THREE.InstancedMesh(palmGeometry(), new THREE.MeshStandardMaterial({ color: 0x3f6b2c, roughness: .8, side: THREE.DoubleSide, vertexColors: true }), palmSpots.length);
  const ptr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.016, .028, 1, 7).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0x8a7a64, roughness: .9 }), palmSpots.length);
  palmSpots.forEach(([x, z], i) => {
    const H = 9 + pr() * 4;
    m.compose(new V3(x, 0, z), new THREE.Quaternion(), new V3(H, H, H)); ptr.setMatrixAt(i, m);
    m.compose(new V3(x, H, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, pr() * 6, 0)), new V3(H * .55, H * .55, H * .55)); palms.setMatrixAt(i, m);
  });
  palms.castShadow = ptr.castShadow = true;
  scene.add(palms, ptr);
}

/* ---------------------------------------------------------------- city */
const cityUniform = { value: 0 };
function buildCity() {
  const r = rng(77), items = [];
  const add = (a, d, h, w, dd) => items.push({ x: Math.sin(a) * d, z: -Math.cos(a) * d, h, w, d: dd, rot: r() * .5 });
  for (let i = 0; i < 560; i++) {
    const a = (r() - .5) * 2.2, d = 2400 + r() * 1500;
    const tall = r() < .2;
    add(a, d, tall ? 95 + r() * 120 : 30 + r() * 60, 34 + r() * 50, 34 + r() * 50);
  }
  for (let i = 0; i < 140; i++) { const a = Math.PI + (r() - .5) * 3.4; add(a, 3200 + r() * 900, 20 + r() * 40, 40 + r() * 50, 40 + r() * 50); }
  add(-.5, 3100, 330, 40, 40); // one supertall
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: .25 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCityNight = cityUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCP = (instanceMatrix * vec4(transformed,1.0)).xyz; vCN = normalize(mat3(instanceMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN; uniform float uCityNight;\nfloat ch(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y);} ')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 an = abs(vCN); float u = an.x > an.z ? vCP.z : vCP.x;
        vec2 cell = vec2(u / 4.2, vCP.y / 3.8); vec2 fc = fract(cell); vec2 id = floor(cell);
        float win = step(.16, fc.x) * step(fc.x, .84) * step(.22, fc.y) * step(fc.y, .82) * (1.0 - step(.5, an.y));
        diffuseColor.rgb *= 1.0 - win * .22;
        float lit = step(.7, ch(id + floor(vCP.xz / 60.0)));
        totalEmissiveRadiance += uCityNight * win * lit * vec3(1.0, .78, .5) * 1.5;`);
  };
  const city = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  items.forEach((b, i) => {
    m.compose(new V3(b.x, 0, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.rot, 0)), new V3(b.w, b.h, b.d));
    city.setMatrixAt(i, m);
    c.setHSL(.57 + r() * .05, .1 + r() * .1, .62 + r() * .18); city.setColorAt(i, c);
  });
  scene.add(city);
  // spire on the supertall
  const sp = new THREE.Mesh(new THREE.ConeGeometry(10, 140, 8), mat.clone());
  const a = -.5; sp.position.set(Math.sin(a) * 3100, 330 + 70, -Math.cos(a) * 3100); scene.add(sp);
}

/* -------------------------------------------------------------- towers */
const slabShape = rrShape(W + 2.6, D + 2.6, RAD + 1.3);
const glassShape = rrShape(W, D, RAD);
const slabGeo = new THREE.ExtrudeGeometry(slabShape, { depth: .42, bevelEnabled: true, bevelThickness: .08, bevelSize: .12, bevelSegments: 2, curveSegments: 18 }).rotateX(-Math.PI / 2);
const slabPts = loopPts(slabShape, 160), glassPts = loopPts(glassShape, 160);
const glassGeo = ribbon(glassPts, FH - .42, .42);
const railGeo = ribbon(loopPts(rrShape(W + 2.3, D + 2.3, RAD + 1.15), 160), 1.05, .5);
const handGeo = ribbon(loopPts(rrShape(W + 2.3, D + 2.3, RAD + 1.15), 160), .06, 1.55);
const ledGeo = ribbon(slabPts, .1, .02, .14);
const hitGeo = new THREE.ExtrudeGeometry(slabShape, { depth: FH, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2);
const hlGeo = ribbon(loopPts(rrShape(W + .05, D + .05, RAD), 160), FH - .5, .46);
const hlEdgeGeo = ribbon(slabPts, .16, .02, .2);
const mullGeo = new THREE.BoxGeometry(.12, FH - .42, .3).translate(0, (FH - .42) / 2 + .42, 0);
const potGeo = new THREE.SphereGeometry(.55, 8, 6).scale(1, .7, 1);

const floorObjs = new Map(); // floor.id → { group, glass, mull, ... }
const hitMeshes = [];
const towerExtras = { A: [], B: [] };

function mullionMesh(pts, every) {
  const list = [];
  for (let i = 0; i < pts.length; i += every) list.push(i);
  const im = new THREE.InstancedMesh(mullGeo, MAT.mull, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((i, k) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length], p = pts[i];
    e.set(0, Math.atan2(b.y - a.y, b.x - a.x), 0); q.setFromEuler(e);
    m.compose(new V3(p.x, 0, -p.y), q, new V3(1, 1, 1)); im.setMatrixAt(k, m);
  });
  return im;
}
function buildTower(t) {
  const T = TOWERS[t], r = rng(t === 'A' ? 41 : 42);
  const root = new THREE.Group(); root.position.set(T.x, 0, T.z); scene.add(root);
  for (const f of floors.filter(f => f.tower === t)) {
    const g = new THREE.Group(); g.position.y = f.y; root.add(g);
    const slab = new THREE.Mesh(slabGeo, MAT.slab); slab.castShadow = slab.receiveShadow = true;
    const glass = new THREE.Mesh(glassGeo, glassMats[(f.level * 7 + (t === 'A' ? 1 : 0)) % 4]); glass.castShadow = true;
    const rail = new THREE.Mesh(railGeo, MAT.rail);
    const hand = new THREE.Mesh(handGeo, MAT.handrail);
    const led = new THREE.Mesh(ledGeo, MAT.led);
    const mull = mullionMesh(glassPts, 5);
    g.add(slab, glass, rail, hand, led, mull);
    // balcony planters
    const pots = new THREE.InstancedMesh(potGeo, MAT.plant, 5);
    for (let k = 0; k < 5; k++) {
      const p = slabPts[Math.floor(r() * slabPts.length)];
      const cx = p.x * .955, cz = -p.y * .94;
      pots.setMatrixAt(k, new THREE.Matrix4().makeTranslation(cx, .75, cz));
    }
    g.add(pots);
    const hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.floor = f; g.add(hit); hitMeshes.push(hit);
    floorObjs.set(f.id, { g, glass, mull, rail, hand, pots, led });
  }
  const topY = floorY(T.top) + FH;
  const roof = new THREE.Mesh(slabGeo, MAT.slab); roof.position.y = topY; roof.castShadow = roof.receiveShadow = true; root.add(roof);
  towerExtras[t].push(roof);
  if (t === 'A') { // bronze crown
    const crownPts = loopPts(rrShape(W + 1.6, D + 1.6, RAD + .8), 120);
    const fin = new THREE.BoxGeometry(.32, 5.2, .9).translate(0, 2.6, 0);
    const crown = new THREE.InstancedMesh(fin, MAT.bronze, crownPts.length / 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0, k = 0; i < crownPts.length; i += 2, k++) {
      const a = crownPts[(i - 1 + crownPts.length) % crownPts.length], b = crownPts[(i + 1) % crownPts.length], p = crownPts[i];
      e.set(0, Math.atan2(b.y - a.y, b.x - a.x), 0); q.setFromEuler(e); m.compose(new V3(p.x, topY + .5, -p.y), q, new V3(1, 1, 1)); crown.setMatrixAt(k, m);
    }
    crown.castShadow = true; root.add(crown); towerExtras.A.push(crown);
    const band = new THREE.Mesh(ribbon(crownPts, .5, topY + 5.6), MAT.bronze); root.add(band); towerExtras.A.push(band);
  } else { // roof garden
    const garden = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), MAT.plant, 7);
    for (let k = 0; k < 7; k++) {
      const p = slabPts[Math.floor(k / 7 * slabPts.length)];
      garden.setMatrixAt(k, M4(p.x * .8, topY + 2.2, -p.y * .78, 1.6, 2, 1.6));
    }
    garden.castShadow = true; root.add(garden); towerExtras.B.push(garden);
    const par = new THREE.Mesh(railGeo, MAT.rail); par.position.y = topY; root.add(par); towerExtras.B.push(par);
  }
  return root;
}
const towerRoots = {};
let hlGlass, hlEdge;
function buildBuilding() {
  towerRoots.A = buildTower('A');
  towerRoots.B = buildTower('B');
  // spine between the towers
  const spineH = floorY(TOWERS.A.top) + FH - 2;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(4.6, spineH, 9).translate(0, spineH / 2, 0), MAT.darkBronze);
  spine.position.set(0, 0, 0); spine.castShadow = spine.receiveShadow = true; scene.add(spine);
  const finG = new THREE.BoxGeometry(.18, spineH - 9, .5).translate(0, (spineH - 9) / 2 + 9, 0);
  const fins = new THREE.InstancedMesh(finG, MAT.bronze, 12);
  for (let i = 0; i < 12; i++) fins.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-2.1 + i * .38, 0, 4.7));
  scene.add(fins);
  // podium
  const pod = new THREE.Group(); scene.add(pod);
  const PW = 96, PD = 44, PZ = 0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(PW, 4.2, PD).translate(0, 2.1, PZ), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: .2, metalness: .6 }));
  const lobbyTex = canvasTex(512, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2a1c'); gr.addColorStop(.25, '#c9935a'); gr.addColorStop(1, '#ffe2b8');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(4); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,28,18,${.3 + r() * .4})`; g.fillRect(r() * w, 22 + r() * 20, 3 + r() * 10, 20 + r() * 20); }
  });
  const lobbyGlow = new THREE.Mesh(new THREE.PlaneGeometry(PW - 6, 3.6), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: .1, metalness: .6, emissive: 0xffffff, emissiveMap: lobbyTex, emissiveIntensity: .3 }));
  lobbyGlow.position.set(0, 2.1, PD / 2 + .02);
  lobbyGlowMat = lobbyGlow.material;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(PW, 4.4, PD).translate(0, 6.4, PZ), MAT.darkBronze);
  base.castShadow = base.receiveShadow = upper.castShadow = upper.receiveShadow = true;
  pod.add(base, lobbyGlow, upper);
  // bronze fins on the podium faces
  const pfin = new THREE.BoxGeometry(.25, 4.4, .7).translate(0, 6.4, 0);
  const nF = 2 * Math.floor(PW / 1.1) + 2 * Math.floor(PD / 1.1);
  const pf = new THREE.InstancedMesh(pfin, MAT.bronze, nF); let k = 0;
  for (let x = -PW / 2 + .5; x < PW / 2; x += 1.1) { pf.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, 0, PD / 2 + .3)); pf.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, 0, -PD / 2 - .3)); }
  for (let z = -PD / 2 + .5; z < PD / 2; z += 1.1) { pf.setMatrixAt(k++, M4(PW / 2 + .3, 0, z, 1, 1, 1, Math.PI / 2)); pf.setMatrixAt(k++, M4(-PW / 2 - .3, 0, z, 1, 1, 1, Math.PI / 2)); }
  pf.count = k; pf.castShadow = true; pod.add(pf);
  // ground-floor mullions
  const gm = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 4.2, .2).translate(0, 2.1, 0), MAT.mull, 60);
  for (let i = 0; i < 60; i++) gm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-PW / 2 + 1 + i * (PW - 2) / 59, 0, PD / 2 + .1));
  pod.add(gm);
  // podium roof deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(PW + .4, .4, PD + .4).translate(0, 8.8, 0), new THREE.MeshStandardMaterial({ color: 0xa99c88, roughness: .85 })); deck.receiveShadow = true; pod.add(deck);
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(22, .5, 14).translate(-34, 9.1, 8), MAT.plant); const lawn2 = lawn.clone(); lawn2.position.x = 68; pod.add(lawn, lawn2);
  // porte-cochère canopy
  const can = new THREE.Group(); can.position.set(22, 0, 31); pod.add(can);
  const cs = rrShape(30, 15, 7);
  const canopy = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: .9, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), MAT.bronze);
  canopy.position.y = 6.2; canopy.castShadow = true; can.add(canopy);
  const under = new THREE.Mesh(flatShape(rrShape(29.4, 14.4, 6.7)).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: .6 }));
  under.position.y = 6.18; can.add(under);
  const canLed = new THREE.Mesh(ribbon(loopPts(cs, 120), .12, 6.18, .02), MAT.led); can.add(canLed);
  const dl = new THREE.InstancedMesh(new THREE.CircleGeometry(.16, 10).rotateX(Math.PI / 2), downMat, 24);
  for (let i = 0; i < 24; i++) dl.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-11 + (i % 8) * 3.1, 6.15, -3.6 + Math.floor(i / 8) * 3.6));
  can.add(dl);
  for (const [x, z] of [[-9, 4], [9, 4]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 6.2, 16).translate(0, 3.1, 0), MAT.bronze); c.position.set(x, 0, z); c.castShadow = true; can.add(c); }

  // highlight overlays
  hlGlass = new THREE.Mesh(hlGeo, MAT.hl); hlGlass.visible = false;
  hlEdge = new THREE.Mesh(hlEdgeGeo, MAT.hlEdge); hlEdge.visible = false;
  scene.add(hlGlass, hlEdge);
}
let lobbyGlowMat;
const downMat = new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false });

/* ----------------------------------------------------- arrival + fountain */
const FC = new V3(0, 0, 54);
const fountainU = { uTime: { value: 0 }, uSize: { value: 1 }, uGlow: { value: 0 } };
let waterTopMat;
function buildArrival() {
  // plaza paving texture
  const pave = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d9d2c3'; g.fillRect(0, 0, w, h);
    const r = rng(8);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 128) { g.fillStyle = `rgba(${200 + r() * 30 | 0},${192 + r() * 28 | 0},${178 + r() * 26 | 0},.6)`; g.fillRect(x + ((y / 64) % 2) * 64, y, 126, 62); }
    g.strokeStyle = 'rgba(120,110,95,.35)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  pave.wrapS = pave.wrapT = THREE.RepeatWrapping; pave.repeat.set(16, 4);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(110, 18).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pave, roughness: .8 }));
  plaza.position.set(0, .04, 31); plaza.receiveShadow = true; scene.add(plaza);
  // circular drive
  const ring = new THREE.Mesh(new THREE.RingGeometry(12, 20, 96).rotateX(-Math.PI / 2), MAT.asphalt); ring.position.set(FC.x, .06, FC.z); ring.receiveShadow = true; scene.add(ring);
  const isl = new THREE.Mesh(new THREE.CircleGeometry(12, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f9a46, roughness: .95 })); isl.position.set(FC.x, .07, FC.z); scene.add(isl);
  for (const rr of [12, 20]) { const c = new THREE.Mesh(new THREE.TorusGeometry(rr, .18, 6, 96).rotateX(Math.PI / 2), MAT.curb); c.position.set(FC.x, .12, FC.z); scene.add(c); }
  const link = new THREE.Mesh(new THREE.PlaneGeometry(40, 9).rotateX(-Math.PI / 2), MAT.asphalt); link.position.set(22, .055, 31); link.receiveShadow = true; scene.add(link);
  const link2 = new THREE.Mesh(new THREE.PlaneGeometry(9, 14).rotateX(-Math.PI / 2), MAT.asphalt); link2.position.set(14, .055, 40); scene.add(link2);
  const access = new THREE.Mesh(new THREE.PlaneGeometry(22, 40).rotateX(-Math.PI / 2), MAT.asphalt); access.position.set(0, .055, 82); scene.add(access);
  // fountain basin
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(10, 10.3, .8, 80, 1, true).translate(0, .4, 0), MAT.stone); basin.position.copy(FC); basin.castShadow = true; scene.add(basin);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(10.1, .35, 8, 96).rotateX(Math.PI / 2), MAT.stone); lip.position.set(FC.x, .82, FC.z); scene.add(lip);
  waterTopMat = new THREE.MeshStandardMaterial({ color: 0x5e8ea0, roughness: .04, metalness: .5, emissive: 0x4fb4d8, emissiveIntensity: 0 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(9.9, 80).rotateX(-Math.PI / 2), waterTopMat); water.position.set(FC.x, .62, FC.z); scene.add(water);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.2, .7, 40).translate(0, 1.6, 0), MAT.stone); bowl.position.copy(FC); scene.add(bowl);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 1.3, 20).translate(0, .65, 0), MAT.stone); stem.position.copy(FC); scene.add(stem);
  // jets
  const N_ARC = 18, PER = 46, N_C = 160, g = 9.8;
  const total = N_ARC * PER + N_C;
  const aS = new Float32Array(total * 3), aV = new Float32Array(total * 3), aP = new Float32Array(total), aT = new Float32Array(total);
  let i = 0; const r = rng(13);
  for (let j = 0; j < N_ARC; j++) {
    const a = j / N_ARC * Math.PI * 2, T = 1.45;
    const sx = Math.cos(a) * 8.6, sz = Math.sin(a) * 8.6, ex = Math.cos(a) * 3.2, ez = Math.sin(a) * 3.2;
    for (let k = 0; k < PER; k++, i++) {
      aS.set([sx, .9, sz], i * 3);
      aV.set([(ex - sx) / T * (.97 + r() * .06), (1.2 + .5 * g * T * T) / T * (.97 + r() * .06) - 1.2 / T, (ez - sz) / T * (.97 + r() * .06)], i * 3);
      aP[i] = k / PER + r() * .02; aT[i] = T;
    }
  }
  for (let k = 0; k < N_C; k++, i++) {
    aS.set([0, 2.1, 0], i * 3);
    aV.set([(r() - .5) * .9, 10.5 + r() * 1.5, (r() - .5) * .9], i * 3);
    aP[i] = r(); aT[i] = 2.15;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(aS, 3));
  pg.setAttribute('aVel', new THREE.BufferAttribute(aV, 3));
  pg.setAttribute('aPhase', new THREE.BufferAttribute(aP, 1));
  pg.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  const pm = new THREE.ShaderMaterial({
    uniforms: fountainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aVel; attribute float aPhase; attribute float aT; uniform float uTime; uniform float uSize; varying float vA;
      void main(){ float t = fract(uTime / aT + aPhase) * aT; vec3 p = position + aVel * t + vec3(0., -4.9 * t * t, 0.);
        vA = smoothstep(0., .08, t) * (1. - smoothstep(aT * .82, aT, t));
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * 4.2 / -mv.z * 60.; }`,
    fragmentShader: `uniform float uGlow; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard; float a = smoothstep(.5, .0, d) * vA * .5;
      gl_FragColor = vec4(mix(vec3(.85,.93,1.), vec3(.55,.85,1.), uGlow) * (1. + uGlow), a); }`,
  });
  const pts = new THREE.Points(pg, pm); pts.position.copy(FC); pts.frustumCulled = false; scene.add(pts);

  // cars
  const car = (color, x, z, ry) => {
    const s = new THREE.Shape();
    s.moveTo(-2.45, .35); s.lineTo(2.45, .35); s.quadraticCurveTo(2.6, .5, 2.55, .85); s.quadraticCurveTo(2.4, 1.0, 1.4, 1.05);
    s.quadraticCurveTo(.8, 1.55, -.3, 1.55); s.quadraticCurveTo(-1.3, 1.55, -1.9, 1.08); s.quadraticCurveTo(-2.5, 1.0, -2.5, .7); s.closePath();
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 3 }).translate(0, 0, -.9),
      new THREE.MeshStandardMaterial({ color, roughness: .18, metalness: .7 }));
    const win = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const w = new THREE.Shape(); w.moveTo(1.25, 1.06); w.quadraticCurveTo(.75, 1.48, -.3, 1.48); w.quadraticCurveTo(-1.2, 1.48, -1.75, 1.08); w.closePath(); return w; })(), { depth: 1.86, bevelEnabled: false }).translate(0, 0, -.93),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: .05, metalness: .9 }));
    grp.add(body, win);
    for (const [wx, wz] of [[1.55, .92], [1.55, -.92], [-1.6, .92], [-1.6, -.92]]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .26, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .6 }));
      wh.position.set(wx, .36, wz); grp.add(wh);
    }
    grp.traverse(o => { if (o.isMesh) o.castShadow = true; });
    grp.position.set(x, 0, z); grp.rotation.y = ry; scene.add(grp);
  };
  car(0xeeeeea, 20, 31.5, 0);
  car(0x9b8a6e, -11, 35, Math.PI * .92);

  // planters with trees along the entrance
  const tg = treeGeometry();
  const tmat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x5f7a3a, roughness: .95 });
  for (const x of [-40, -28, -16, 40]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, .9, 3.2).translate(0, .45, 0), MAT.stone); box.position.set(x, 0, 27); box.castShadow = true; scene.add(box);
    const t = new THREE.Mesh(tg, tmat); t.scale.set(6, 6.5, 6); t.position.set(x, .9, 27); t.castShadow = true; scene.add(t);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 3.2, 8).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ color: 0x4a3a2c })); tr.position.set(x, .9, 27); scene.add(tr);
  }
  // lamp posts
  const lp = [];
  for (let z = 70; z < 400; z += 24) lp.push([-13, z], [13, z]);
  for (let x = -44; x <= 44; x += 11) if (Math.abs(x) > 6) lp.push([x, 38.5]);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 5, 6).translate(0, 2.5, 0), MAT.mull, lp.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 10, 8), lampMat, lp.length);
  lp.forEach(([x, z], k) => { pole.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x, 0, z)); head.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x, 5.1, z)); });
  scene.add(pole, head);
}
const lampMat = new THREE.MeshBasicMaterial({ color: 0x6d6a64, toneMapped: false });

/* --------------------------------------------------------- floor interior */
const inside = (x, z, inset = 0) => {
  const hx = W / 2 - inset, hz = D / 2 - inset, r = RAD - inset;
  const cx = W / 2 - RAD, cz = D / 2 - RAD;
  if (Math.abs(x) > hx || Math.abs(z) > hz) return false;
  const dx = Math.abs(x) - cx, dz = Math.abs(z) - cz;
  return !(dx > 0 && dz > 0 && dx * dx + dz * dz > r * r);
};
function clipSegment(x0, z0, x1, z1, inset) { // keep the part of a straight wall inside the plate
  const n = 60; let a = -1, b = -1;
  for (let i = 0; i <= n; i++) { const t = i / n; if (inside(lerp(x0, x1, t), lerp(z0, z1, t), inset)) { if (a < 0) a = t; b = t; } }
  return a < 0 ? null : [lerp(x0, x1, a), lerp(z0, z1, a), lerp(x0, x1, b), lerp(z0, z1, b)];
}
const PLANS = {
  res: {
    floors: [['core', -14, -11, -8, -2], ['stone', -8, -11, -1, -2], ['marble', -1, -11, 14, 1.5], ['marble', -5, -2, 3.5, 1.5], ['wood', 3.5, 1.5, 14, 11], ['tile', -5, 1.5, 3.5, 11], ['wood', -14, -2, -5, 11]],
    walls: [[-5, 1.5, 14, 1.5, [[-1.2, .2], [5, 6.4]]], [3.5, 1.5, 3.5, 11, []], [-5, -2, -5, 11, [[-1.6, -.2]]], [-14, -2, -5, -2, []], [-8, -11, -8, -2, []], [-1, -11, -1, -7.6, []]],
    rugs: [['round', 6.5, -4.5, 3.9], ['rect', 8.6, 6.6, 3.4, 2.8, '#cfc3ad'], ['rect', -9.8, 5, 2.6, 2.2, '#a9b7a1']],
  },
  ph: {
    floors: [['marble', -2, -11, 14, 1], ['wood', -14, -11, -2, 0], ['stone', -14, 0, -2, 11], ['deck', -2, 1, 14, 11]],
    walls: [[-2, -11, -2, 11, [[-6.2, -4.6], [3.8, 5.4]]], [-14, 0, -2, 0, [[-8.2, -6.6]]], [-2, 1, 14, 1, [[3, 5.2]], 'glass']],
    rugs: [['round', 6, -5, 4.2], ['rect', -8, -5.5, 3, 2.4, '#b9a88c']],
  },
};
function paintFloorTex(plan) {
  const S = 50, CW = W * S, CH = D * S;
  return canvasTex(CW, CH, (g) => {
    const r = rng(17);
    const X = x => (x + W / 2) * S, Z = z => (z + D / 2) * S;
    for (const [kind, x0, z0, x1, z1] of plan.floors) {
      const x = X(x0), y = Z(z0), w = (x1 - x0) * S, h = (z1 - z0) * S;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (kind === 'wood' || kind === 'deck') {
        const pw = kind === 'deck' ? .16 * S : .2 * S;
        for (let yy = y; yy < y + h; yy += pw) for (let xx = x - r() * 80; xx < x + w; xx += 70 + r() * 80) {
          const l = kind === 'deck' ? 120 + r() * 20 : 105 + r() * 35;
          g.fillStyle = kind === 'deck' ? `hsl(28,${30 + r() * 10}%,${l / 3.6}%)` : `hsl(${24 + r() * 6},${42 + r() * 12}%,${l / 4.2}%)`;
          g.fillRect(xx, yy, 160, pw - 1.5);
        }
      } else if (kind === 'core') { g.fillStyle = '#2a2724'; g.fillRect(x, y, w, h); }
      else {
        const base = { marble: '#ece6dc', stone: '#d3cabb', tile: '#e7e4de' }[kind];
        const tile = { marble: 1.2, stone: .9, tile: .6 }[kind] * S;
        g.fillStyle = base; g.fillRect(x, y, w, h);
        for (let yy = y; yy < y + h; yy += tile) for (let xx = x; xx < x + w; xx += tile) { g.fillStyle = `rgba(0,0,0,${r() * .04})`; g.fillRect(xx, yy, tile, tile); }
        g.strokeStyle = 'rgba(90,80,70,.18)'; g.lineWidth = 1;
        for (let yy = y; yy <= y + h; yy += tile) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
        for (let xx = x; xx <= x + w; xx += tile) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
        if (kind === 'marble') for (let v = 0; v < 26; v++) {
          g.strokeStyle = `rgba(150,130,105,${.08 + r() * .1})`; g.lineWidth = .6 + r() * 1.6; g.beginPath();
          let px = x + r() * w, py = y + r() * h; g.moveTo(px, py);
          for (let s = 0; s < 5; s++) { px += (r() - .3) * 120; py += (r() - .5) * 90; g.quadraticCurveTo(px - 30, py + 20, px, py); } g.stroke();
        }
      }
      g.restore();
    }
    for (const rg of plan.rugs) {
      if (rg[0] === 'round') {
        const [, cx, cz, rr] = rg;
        g.fillStyle = '#c9b48d'; g.beginPath(); g.arc(X(cx), Z(cz), rr * S, 0, 7); g.fill();
        g.strokeStyle = '#a8844c'; g.lineWidth = 6; g.beginPath(); g.arc(X(cx), Z(cz), rr * S - 10, 0, 7); g.stroke();
        g.fillStyle = '#d8ccb6'; g.beginPath(); g.arc(X(cx), Z(cz), (rr - 1.4) * S, 0, 7); g.fill();
      } else {
        const [, cx, cz, w, h, col] = rg;
        g.fillStyle = col; g.fillRect(X(cx - w / 2), Z(cz - h / 2), w * S, h * S);
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.strokeRect(X(cx - w / 2) + 10, Z(cz - h / 2) + 10, w * S - 20, h * S - 20);
      }
    }
  });
}
const IM = {}; // interior materials
function im(name, color, o = {}) { return IM[name] || (IM[name] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .7 }, o))); }
function box(w, h, d, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; return m; }
function cyl(rt, rb, h, mat, x, y, z, seg = 28) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; return m; }
function plant(G, x, z, s = 1) {
  G.add(cyl(.32 * s, .26 * s, .55 * s, im('pot', 0xe9e4da), x, 0, z));
  const f = new THREE.Mesh(new THREE.IcosahedronGeometry(.55 * s, 1), im('leaf', 0x4c7a3a, { roughness: .9, flatShading: true }));
  f.position.set(x, .55 * s + .6 * s, z); f.scale.set(1, 1.25, 1); f.castShadow = true; G.add(f);
}
function bed(G, x, z, ry, w, head) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g);
  g.add(box(w, .42, 2.2, im('bedbase', 0x6e5e4e), 0, 0, 0));
  g.add(box(w - .08, .22, 2.0, im('duvet', 0xf6f3ee, { roughness: .95 }), 0, .42, .06));
  g.add(box(w - .1, .05, .7, im('throw', 0xc77a3c, { roughness: .95 }), 0, .64, .55));
  g.add(box(w + .3, 1.15, .14, im('head' + head, head), 0, 0, -1.12));
  for (const px of [-w / 4, w / 4]) g.add(box(w / 2 - .2, .16, .4, im('pillow', 0xffffff, { roughness: .95 }), px, .64, -.75));
  for (const s of [-1, 1]) { g.add(box(.5, .5, .45, im('night', 0x3a2f27), s * (w / 2 + .45), 0, -.85)); g.add(cyl(.12, .14, .32, im('lamp', 0xfff2da, { emissive: 0xffd9a0, emissiveIntensity: .6 }), s * (w / 2 + .45), .5, -.85, 12)); }
  g.add(box(w - .3, .42, .5, im('bench', 0x1f6b5c), 0, 0, 1.45));
}
function sofaRing(G, x, z, R, open) {
  const t = new THREE.Mesh(new THREE.TorusGeometry(R, .5, 10, 48, Math.PI * 2 - open).rotateX(Math.PI / 2), im('sofa', 0xeee5d6, { roughness: .95 }));
  t.scale.y = .9; t.position.set(x, .45, z); t.rotation.y = open / 2 + Math.PI / 2; t.castShadow = t.receiveShadow = true; G.add(t);
  const back = new THREE.Mesh(new THREE.TorusGeometry(R + .45, .22, 8, 48, Math.PI * 2 - open).rotateX(Math.PI / 2), im('sofa'));
  back.position.set(x, .85, z); back.rotation.y = t.rotation.y; back.castShadow = true; G.add(back);
  for (let i = 0; i < 6; i++) { const a = t.rotation.y + .35 + i * (Math.PI * 2 - open - .7) / 5; G.add(box(.55, .4, .18, im('cush', 0xd27b3e), x + Math.cos(a) * (R + .2), .7, z - Math.sin(a) * (R + .2), a + Math.PI / 2)); }
  G.add(cyl(1, 1, .34, im('ctable', 0x2b2622, { roughness: .3, metalness: .3 }), x, 0, z));
  G.add(cyl(.42, .3, .14, im('fire', 0xffb366, { emissive: 0xff9a3c, emissiveIntensity: 1.6 }), x, .34, z, 18));
}
function piano(G, x, z, ry) {
  const s = new THREE.Shape(); s.moveTo(-.75, -1.2); s.lineTo(.75, -1.2); s.lineTo(.75, .1); s.bezierCurveTo(.75, .9, .2, .6, .05, 1.3); s.bezierCurveTo(-.3, 1.5, -.75, 1.1, -.75, .7); s.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: true, bevelSize: .03, bevelThickness: .03 }).rotateX(-Math.PI / 2), im('piano', 0xf7f5f0, { roughness: .15, metalness: .1 }));
  m.position.set(x, .72, z); m.rotation.y = ry; m.castShadow = true; G.add(m);
  const lid = m.clone(); lid.position.y = 1.1; lid.scale.set(.97, .15, .97); lid.rotation.x = 0; G.add(lid);
}
function chairs(G, cx, cz, len, n) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i % (n / 2)) / (n / 2 - 1 || 1) : .5, side = i < n / 2 ? -1 : 1;
    const x = cx - len / 2 + .4 + t * (len - .8);
    G.add(box(.5, .46, .5, im('chair', 0xb4602f), x, 0, cz + side * .95));
    G.add(box(.5, .5, .08, im('chair'), x, .46, cz + side * 1.18));
  }
}
function buildInterior(f) {
  const kind = f.ph ? 'ph' : 'res', plan = PLANS[kind];
  const G = new THREE.Group();
  const T = TOWERS[f.tower];
  G.position.set(T.x, f.y + .5, T.z);
  const fl = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(W - .1, D - .1, RAD - .05), 28), new THREE.MeshStandardMaterial({ map: paintFloorTex(plan), roughness: .55 }));
  const uv = fl.geometry.attributes.uv, p = fl.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / W, (p.getY(i) + D / 2) / D);
  fl.geometry.rotateX(-Math.PI / 2); fl.position.y = .01; fl.receiveShadow = true; G.add(fl);
  const wallMat = [im('wall', 0xf2ede4), im('wall'), im('wallTop', 0x4c443c), im('wall'), im('wall'), im('wall')];
  const glassWall = im('gwall', 0xcfe3ea, { transparent: true, opacity: .3, roughness: .05, metalness: .2 });
  for (const [x0, z0, x1, z1, doors, type] of plan.walls) {
    const horiz = z0 === z1, a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
    const cuts = [[a0, a1]];
    for (const [d0, d1] of doors) { const last = cuts.pop(); cuts.push([last[0], d0], [d1, last[1]]); }
    for (const [s0, s1] of cuts) {
      const seg = horiz ? clipSegment(s0, z0, s1, z0, .55) : clipSegment(x0, s0, x0, s1, .55);
      if (!seg) continue;
      const [sx0, sz0, sx1, sz1] = seg, len = Math.hypot(sx1 - sx0, sz1 - sz0);
      if (len < .2) continue;
      const geo = new THREE.BoxGeometry(horiz ? len : .16, type === 'glass' ? 2.4 : 2.9, horiz ? .16 : len);
      const w = new THREE.Mesh(geo, type === 'glass' ? glassWall : wallMat);
      w.position.set((sx0 + sx1) / 2, (type === 'glass' ? 2.4 : 2.9) / 2, (sz0 + sz1) / 2);
      w.castShadow = type !== 'glass'; w.receiveShadow = true; G.add(w);
    }
  }
  if (kind === 'res') {
    G.add(box(5.4, 2.9, 8.4, [im('core', 0x4a443e), im('core'), im('coreTop', 0x6b645c), im('core'), im('core'), im('core')], -11, 0, -6.5));            // lift core
    sofaRing(G, 6.5, -4.5, 2.3, 1.3);
    piano(G, 11.4, -2.2, -.5);
    plant(G, 12.5, -7.5); plant(G, 1.5, -9.4); plant(G, 12.8, 0.5, .8);
    G.add(box(3.2, .95, 1.1, im('island', 0xe9e4dc, { roughness: .25 }), -4.6, 0, -4.2));
    G.add(box(5.6, .92, .7, im('counter', 0x3a312a), -4.6, 0, -9.8));
    G.add(box(3.2, .06, 1.2, im('dtable', 0x5a4535, { roughness: .4 }), -4.6, .74, -7));
    G.add(box(.2, .74, .2, im('dtable'), -5.9, 0, -7)); G.add(box(.2, .74, .2, im('dtable'), -3.3, 0, -7));
    chairs(G, -4.6, -7, 3.2, 6);
    bed(G, 8.6, 6.4, Math.PI, 2.1, 0xe3a41c); G.add(box(3, 2.2, .7, im('robe', 0x7b6250), 12.2, 0, 3, Math.PI / 2)); plant(G, 5, 9.6, .8);
    G.add(box(.8, .8, .8, im('arm', 0x2a2a2a), 12.2, 0, 8.4));
    bed(G, -9.8, 5.4, Math.PI, 1.8, 0x1f6b5c); G.add(box(1.4, .76, .6, im('desk', 0x5a4535), -12.6, 0, 0.6, Math.PI / 2)); plant(G, -6.2, 9.8, .7);
    const tub = new THREE.Mesh(new THREE.CapsuleGeometry(.75, 1.1, 6, 18).rotateZ(Math.PI / 2), im('tub', 0xfbfaf7, { roughness: .2 })); tub.scale.set(1, .55, 1); tub.position.set(-.4, .42, 7.6); tub.castShadow = true; G.add(tub);
    G.add(box(2.6, .85, .6, im('vanity', 0x3b332c), -2.2, 0, 2.3)); G.add(box(1.6, 2.2, 1.6, glassWall, 2.4, 0, 9.2));
  } else {
    sofaRing(G, 6, -5, 2.6, 1.1);
    piano(G, 11.6, -7.4, -.9);
    G.add(box(4.6, .06, 1.3, im('dtable'), 1.6, .74, -8.8)); chairs(G, 1.6, -8.8, 4.6, 8);
    G.add(box(.2, .74, .2, im('dtable'), -.4, 0, -8.8)); G.add(box(.2, .74, .2, im('dtable'), 3.6, 0, -8.8));
    plant(G, 12.6, -1, .9); plant(G, -1.2, -1, .8);
    G.add(box(3.4, .7, 1, im('lsofa', 0x6a5a4a), -8, 0, -3.2)); G.add(box(1, .7, 2.4, im('lsofa'), -10.2, 0, -4.9));
    G.add(box(3.2, 1.2, .5, im('fireplace', 0x2b2622), -8, 0, -9.9)); G.add(box(1.6, .3, .2, im('fire'), -8, .5, -9.62));
    G.add(cyl(.6, .6, .35, im('ctable'), -8, 0, -5.4));
    const tub = new THREE.Mesh(new THREE.CapsuleGeometry(.8, 1.2, 6, 18).rotateZ(Math.PI / 2), im('gtub', 0x4f5f4a, { roughness: .35 })); tub.scale.set(1, .55, 1); tub.position.set(-8.5, .45, 6.5); tub.castShadow = true; G.add(tub);
    G.add(box(3, 2.4, 2.4, im('sauna', 0x9a6a42), -11.4, 0, 2.4)); plant(G, -4, 9.8, .8);
    G.add(cyl(2.4, 2.4, .5, im('poolrim', 0xe8e2d6), 7.4, 0, 6.4, 40));
    const pw = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, .1, 40), im('poolw', 0x5fb6c9, { roughness: .05, metalness: .2, emissive: 0x2d8fb0, emissiveIntensity: .25 })); pw.position.set(7.4, .46, 6.4); G.add(pw);
    for (const x of [1, 3, 11.8]) G.add(box(.8, .35, 2, im('lounger', 0xf1ece3), x, 0, 8.6));
    plant(G, 12.4, 3.6, 1); plant(G, 0, 4, .9);
  }
  // room light for evenings
  const lamp = new THREE.PointLight(0xffd7a8, 0, 40, 0); lamp.position.set(0, 8, 0); G.add(lamp); G.userData.lamp = lamp;
  return G;
}

/* --------------------------------------------------------- time of day */
const C = (h) => new THREE.Color(h);
const PAL = {
  day: { zen: C(0x3a71bd), hor: C(0xc9dae8), sun: C(0xfff4e2), cl: C(0xffffff), cs: C(0xb9c4d1), fog: C(0xcfdbe4), hemi: C(0xd2e2f2) },
  gold: { zen: C(0x4a5f92), hor: C(0xf1bf8e), sun: C(0xff9b55), cl: C(0xffd0a6), cs: C(0x8e7b88), fog: C(0xd9b49a), hemi: C(0xe7c0a0) },
  night: { zen: C(0x060b18), hor: C(0x1a2540), sun: C(0x6f86c4), cl: C(0x1d2436), cs: C(0x121828), fog: C(0x141c30), hemi: C(0x34456e) },
};
const state = { hours: 16.5, night: 0 };
const tmp = { c1: new THREE.Color(), c2: new THREE.Color() };
function mix3(key, d, g, n) { return tmp.c1.copy(PAL.day[key]).lerp(PAL.gold[key], g).lerp(PAL.night[key], n); }
let lastEnvH = -99, envTimer = 0;
function applyTime(h, forceEnv) {
  state.hours = h;
  const alt = Math.sin(clamp((h - 6.2) / 12.7, -.25, 1.25) * Math.PI) * 52 * Math.PI / 180;
  const az = lerp(-1.9, 1.75, (h - 6) / 13.5);
  const dir = new V3(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt) * .9 + .25).normalize();
  const deg = alt * 180 / Math.PI;
  const night = 1 - smooth(-8, 1, deg), gold = (1 - smooth(5, 24, deg)) * (1 - night * .9);
  state.night = night;
  skyUniforms.uSun.value.copy(dir);
  skyUniforms.uZen.value.copy(mix3('zen', 0, gold, night));
  skyUniforms.uHor.value.copy(mix3('hor', 0, gold, night));
  skyUniforms.uSunCol.value.copy(mix3('sun', 0, gold, night));
  skyUniforms.uCloudLit.value.copy(mix3('cl', 0, gold, night));
  skyUniforms.uCloudShade.value.copy(mix3('cs', 0, gold, night));
  skyUniforms.uNight.value = night;
  skyUniforms.uGround.value.set(0x56663f).lerp(C(0x0c1220), night);
  scene.fog.color.copy(mix3('fog', 0, gold, night));
  const lightDir = dir.y < .08 ? new V3(dir.x, .08, dir.z).normalize() : dir;
  sun.position.copy(sun.target.position).addScaledVector(lightDir, 600);
  sun.color.copy(mix3('sun', 0, gold, 0));
  sun.intensity = 3.1 * smooth(-3, 9, deg) + .35 * night;
  if (night > .5) sun.color.set(0x8fa4d8);
  hemi.color.copy(mix3('hemi', 0, gold, night));
  hemi.groundColor.set(0x4d5a36).lerp(C(0x0d1220), night);
  hemi.intensity = lerp(1.05, .5, night);
  renderer.toneMappingExposure = lerp(1.0, 1.15, night) * lerp(1, 1.04, gold);
  const win = night * 1.7 + gold * .18;
  for (const m of glassMats) { m.emissiveIntensity = win; m.envMapIntensity = lerp(1.1, .45, night); m.color.setScalar(lerp(1, .35, night)); }
  MAT.led.emissiveIntensity = night * 3.2;
  cityUniform.value = night;
  if (lobbyGlowMat) lobbyGlowMat.emissiveIntensity = .3 + night * 1.5;
  downMat.color.set(0x6d6a64).lerp(C(0xfff1d6), clamp(night * 1.3 + .15, 0, 1));
  lampMat.color.set(0x6d6a64).lerp(C(0xffe2b0), night);
  if (waterTopMat) waterTopMat.emissiveIntensity = night * .9;
  fountainU.uGlow.value = night;
  if (interior) interior.userData.lamp.intensity = night * 2.2;
  // bubble label
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 5) * 5, H = ((hh + 11) % 12) + 1;
  $('#clockBubble').textContent = `${H}:${String(mm % 60).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`;
  const inp = $('#time'), frac = (h - +inp.min) / (+inp.max - +inp.min);
  $('#clockBubble').style.left = `calc(${frac * 100}% * ${inp.offsetWidth / $('#clock').offsetWidth} + ${inp.offsetLeft}px)`;
  if (forceEnv || Math.abs(h - lastEnvH) > .12) {
    clearTimeout(envTimer);
    if (forceEnv) { refreshEnv(); lastEnvH = h; }
    else envTimer = setTimeout(() => { refreshEnv(); lastEnvH = state.hours; }, 60);
  }
}

/* ---------------------------------------------------------- camera rig */
const ctl = { target: new V3(0, 42, 0), theta: .3, phi: 1.36, r: 250, lim: { r: [140, 620], phi: [.62, 1.5] } };
let tween = null, lastInput = 0, autoSpin = true;
function applyCam() {
  const sp = Math.sin(ctl.phi);
  camera.position.set(ctl.target.x + ctl.r * sp * Math.sin(ctl.theta), ctl.target.y + ctl.r * Math.cos(ctl.phi), ctl.target.z + ctl.r * sp * Math.cos(ctl.theta));
  if (camera.position.y < 1.6) camera.position.y = 1.6;
  camera.lookAt(ctl.target);
}
function flyTo(pose, dur = 1.8) {
  return new Promise(res => {
    const from = { target: ctl.target.clone(), theta: ctl.theta, phi: ctl.phi, r: ctl.r };
    let dTheta = pose.theta - from.theta; dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
    tween = { from, to: { target: new V3(...pose.target), theta: from.theta + dTheta, phi: pose.phi, r: pose.r }, t: 0, dur, res, lift: pose.lift ?? 0 };
  });
}
function stepTween(dt) {
  if (!tween) return;
  tween.t = Math.min(1, tween.t + dt / tween.dur);
  const k = ease(tween.t), { from, to } = tween;
  ctl.target.lerpVectors(from.target, to.target, k);
  ctl.theta = lerp(from.theta, to.theta, k); ctl.phi = lerp(from.phi, to.phi, k);
  ctl.r = lerp(from.r, to.r, k) * (1 + tween.lift * Math.sin(Math.PI * k));
  if (tween.t >= 1) { const r = tween.res; tween = null; r(); }
}
const poses = {
  hero: () => ({ target: [0, phone() ? 44 : 40, 0], theta: .26, phi: 1.465, r: phone() ? 262 : 236 }),
  intro: () => ({ target: [0, 36, 0], theta: -.6, phi: 1.49, r: 600 }),
  plan: f => ({ target: [TOWERS[f.tower].x, f.y + 1, TOWERS[f.tower].z + (phone() ? 13 : 1.5)], theta: .24, phi: phone() ? .5 : .74, r: phone() ? 74 : 60, lift: .25 }),
  arrival: () => ({ target: [4, 5, 40], theta: .4, phi: 1.3, r: phone() ? 140 : 104, lift: .1 }),
};
const ARR = [
  { n: 'Entrance', s: 'Two-storey glass lobby', pose: { target: [-6, 4.2, 22], theta: -.15, phi: 1.4, r: 40 }, spot: [-6, 3.4, 22.6] },
  { n: 'Fountain court', s: 'Circular drive and jets', pose: { target: [0, 2.6, 54], theta: .62, phi: 1.37, r: 42 }, spot: [0, 5.2, 54] },
  { n: 'Porte-cochère', s: 'Covered drop-off in bronze', pose: { target: [22, 4, 31], theta: .55, phi: 1.35, r: 44 }, spot: [22, 7.6, 31] },
];

/* --------------------------------------------------------- input */
const pointers = new Map();
let dragMoved = 0, pinchD = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  dragMoved = 0; lastInput = performance.now(); canvas.classList.add('drag');
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) { hoverAt(e.clientX, e.clientY); return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy); lastInput = performance.now();
  if (tween || mode === 'pano') return;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchD) ctl.r = clamp(ctl.r * pinchD / d, ...ctl.lim.r); pinchD = d; return;
  }
  ctl.theta -= dx * .0045; ctl.phi = clamp(ctl.phi - dy * .0035, ...ctl.lim.phi);
  if (dragMoved > 6) hideCard();
});
const endPtr = e => {
  const was = pointers.has(e.pointerId); pointers.delete(e.pointerId); canvas.classList.remove('drag');
  if (pointers.size < 2) pinchD = 0;
  if (was && e.type === 'pointerup' && dragMoved < 6) clickAt(e.clientX, e.clientY, e.pointerType);
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('pointerleave', () => { if (mode === 'hero' && !pickerHover) setHover(null); });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (tween) return; lastInput = performance.now(); ctl.r = clamp(ctl.r * (1 + e.deltaY * .0011), ...ctl.lim.r); }, { passive: false });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickFloor(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(hitMeshes, false)[0];
  return hit ? hit.object.userData.floor : null;
}
function hoverAt(x, y) {
  if (mode !== 'hero' || tween || pickerHover) return;
  const f = pickFloor(x, y);
  setHover(f);
  canvas.classList.toggle('hot', !!f);
}
function clickAt(x, y, type) {
  if (mode !== 'hero' || tween) return;
  const f = pickFloor(x, y);
  if (!f) return;
  enterPlan(f);
}

/* --------------------------------------------------------- hover card */
const fcard = $('#fcard');
let hoverFloor = null, pickerHover = false;
function setHover(f) {
  if (f === hoverFloor) return;
  hoverFloor = f;
  if (!f) { hlGlass.visible = hlEdge.visible = false; hideCard(); markRow(null); return; }
  const T = TOWERS[f.tower];
  hlGlass.position.set(T.x, f.y, T.z); hlEdge.position.set(T.x, f.y, T.z);
  hlGlass.visible = hlEdge.visible = true; MAT.hl.opacity = .0;
  $('#fcId').textContent = f.id; $('#fcName').textContent = f.name;
  $('#fcLine1').textContent = `Residence · ${f.int} m² + terrace`;
  $('#fcLine2').textContent = `${f.up} m up · ${f.beds} ${f.bedX === 'bed' ? 'bed' : 'bed + study'}`;
  $('#fcDot').className = 'dot ' + f.status; $('#fcSt').textContent = STATUS[f.status];
  fcard.classList.add('on');
  $('#pickerVal').textContent = f.id;
  markRow(f);
}
function hideCard() { fcard.classList.remove('on'); }
function placeCard() {
  if (!hoverFloor || !fcard.classList.contains('on')) return;
  const T = TOWERS[hoverFloor.tower];
  const side = hoverFloor.tower === 'A' ? 1 : -1;
  const p = new V3(T.x + side * (W / 2 + 3), hoverFloor.y + FH / 2, T.z).project(camera);
  let x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
  const cw = fcard.offsetWidth, ch = fcard.offsetHeight;
  x = side > 0 ? x + 24 : x - cw - 24;
  if (phone()) { x = innerWidth - cw - 12; y = 124 + ch / 2; }
  fcard.style.left = clamp(x, 12, innerWidth - cw - 12) + 'px';
  fcard.style.top = clamp(y - ch / 2, 120, innerHeight - ch - 90) + 'px';
}

/* ------------------------------------------------------------ picker */
const picker = $('#picker'), rowsEl = $('#floorRows');
let pickTower = 'B';
function renderRows() {
  rowsEl.innerHTML = '';
  floors.filter(f => f.tower === pickTower).sort((a, b) => b.level - a.level).forEach(f => {
    const li = document.createElement('li');
    li.dataset.id = f.id;
    li.innerHTML = `<b>${f.id}</b><span>${f.name}</span><em>${f.int} m²</em><i class="dot ${f.status}"></i>`;
    li.addEventListener('mouseenter', () => { pickerHover = true; if (mode === 'hero') setHover(f); });
    li.addEventListener('click', () => { picker.classList.remove('open'); $('#pickerBtn').setAttribute('aria-expanded', 'false'); pickerHover = false; enterPlan(f); });
    rowsEl.appendChild(li);
  });
  if (current) markRow(current, 'cur');
}
function markRow(f, cls = 'hot') {
  rowsEl.querySelectorAll('li.' + cls).forEach(l => l.classList.remove(cls));
  if (f) rowsEl.querySelector(`li[data-id="${f.id}"]`)?.classList.add(cls);
}
$('#pickerBtn').addEventListener('click', () => {
  const open = !picker.classList.contains('open'); picker.classList.toggle('open', open);
  $('#pickerBtn').setAttribute('aria-expanded', String(open));
});
picker.addEventListener('mouseleave', () => { pickerHover = false; if (mode === 'hero') setHover(null); });
document.querySelectorAll('.pl-tabs button').forEach(b => b.addEventListener('click', () => {
  pickTower = b.dataset.t; document.querySelectorAll('.pl-tabs button').forEach(x => x.classList.toggle('on', x === b)); renderRows();
}));
document.addEventListener('pointerdown', e => { if (!picker.contains(e.target)) { picker.classList.remove('open'); $('#pickerBtn').setAttribute('aria-expanded', 'false'); } });

/* ------------------------------------------------------------- labels */
const labelsEl = $('#labels');
let labels = [];
function setLabels(list) {
  labelsEl.innerHTML = ''; labels = [];
  for (const L of list) {
    const el = document.createElement('div');
    el.className = 'spot' + (L.label ? ' label' : '');
    el.innerHTML = `<button class="n" aria-label="${L.text}">${L.n}</button><span class="t">${L.text}</span>`;
    el.querySelector('.n').addEventListener('click', L.go);
    el.addEventListener('mouseenter', () => L.hover?.(true)); el.addEventListener('mouseleave', () => L.hover?.(false));
    labelsEl.appendChild(el);
    labels.push({ el, pos: new V3(...L.pos) });
  }
}
function placeLabels() {
  for (const L of labels) {
    const p = L.pos.clone().project(camera);
    const off = p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1;
    L.el.classList.toggle('hidden', off || !!tween);
    L.el.style.left = (p.x + 1) / 2 * innerWidth + 'px'; L.el.style.top = (1 - p.y) / 2 * innerHeight + 'px';
  }
}

/* -------------------------------------------------------------- modes */
let mode = 'hero', current = null, interior = null;
function setMode(m) {
  mode = m;
  app.className = 'mode-' + m;
  const tab = m === 'arrival' ? 'arrival' : (current?.ph && (m === 'plan' || m === 'pano')) ? 'penthouse' : 'residences';
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  ctl.lim = m === 'plan' ? { r: [34, 140], phi: [.3, 1.25] } : m === 'arrival' ? { r: [16, 200], phi: [.9, 1.53] } : { r: [140, 620], phi: [.62, 1.5] };
}
function showFloorsFor(f) {
  for (const fl of floors) {
    const o = floorObjs.get(fl.id);
    const above = f && fl.tower === f.tower && fl.level > f.level;
    o.g.visible = !above;
    const sel = f && fl.id === f.id;
    o.glass.visible = !sel; o.mull.visible = !sel; o.pots.visible = !sel;
  }
  for (const t of ['A', 'B']) for (const x of towerExtras[t]) x.visible = !(f && f.tower === t);
}
async function enterPlan(f) {
  setHover(null); hideCard();
  current = f; $('#pickerVal').textContent = f.id; markRow(f, 'cur');
  pickTower = f.tower; document.querySelectorAll('.pl-tabs button').forEach(x => x.classList.toggle('on', x.dataset.t === f.tower)); renderRows();
  if (interior) { scene.remove(interior); interior = null; }
  showFloorsFor(f);
  interior = buildInterior(f); scene.add(interior);
  interior.userData.lamp.intensity = state.night * 2.2;
  setMode('plan'); fillPlan(f); setLabels([]);
  await flyTo(poses.plan(f), mode === 'plan' && ctl.r < 150 ? 1.2 : 2.1);
  if (current !== f || mode !== 'plan') return;
  const T = TOWERS[f.tower];
  setLabels(f.rooms.map((r, i) => ({
    n: String(i + 1).padStart(2, '0'), text: r.n, pos: [T.x + r.c[0], f.y + 2.2, T.z + r.c[1]], go: () => enterPano(i),
    hover: on => $('#ppRooms').children[i]?.classList.toggle('hot', on),
  })));
}
function fillPlan(f) {
  $('#ppTower').textContent = f.ph ? `Penthouse · Tower A · Level ${f.level}` : `Residence · Tower ${f.tower} · Level ${f.level}`;
  $('#ppId').textContent = f.id; $('#ppName').textContent = f.name;
  $('#ppInt').textContent = f.int; $('#ppTer').textContent = f.ter; $('#ppBed').textContent = f.beds;
  $('#ppBedX').textContent = f.bedX === 'bed' ? 'bed' : '+ study'; $('#ppH').textContent = f.up;
  const ol = $('#ppRooms'); ol.innerHTML = '';
  f.rooms.forEach((r, i) => {
    const li = document.createElement('li'); li.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i>${r.n}`;
    li.addEventListener('click', () => enterPano(i));
    li.addEventListener('mouseenter', () => labels[i]?.el.classList.add('hot')); li.addEventListener('mouseleave', () => labels[i]?.el.classList.remove('hot'));
    ol.appendChild(li);
  });
}
function stepFloor(dir) {
  if (!current) return;
  const list = floors.filter(f => f.tower === current.tower).sort((a, b) => a.level - b.level);
  const i = list.indexOf(current), n = list[clamp(i + dir, 0, list.length - 1)];
  if (n !== current) enterPlan(n);
}
async function enterHero(fromIntro) {
  setLabels([]); current = null; markRow(null, 'cur');
  if (interior) { const old = interior; interior = null; setTimeout(() => scene.remove(old), 900); }
  showFloorsFor(null);
  setMode('hero');
  await flyTo(poses.hero(), fromIntro ? 3.4 : 2.0);
}
async function enterArrival() {
  setHover(null); setLabels([]);
  if (interior) { scene.remove(interior); interior = null; }
  current = null; showFloorsFor(null);
  setMode('arrival');
  await flyTo(poses.arrival(), 2.2);
  if (mode !== 'arrival') return;
  arrivalLabels();
}
function arrivalLabels() {
  setLabels(ARR.map((a, i) => ({ n: i + 1, text: a.n, label: true, pos: a.spot, go: () => goArrival(i) })));
}
async function goArrival(i) {
  document.querySelectorAll('#arrCards button').forEach((b, k) => b.classList.toggle('on', k === i));
  setLabels([]);
  await flyTo({ ...ARR[i].pose, lift: .05 }, 1.9);
  if (mode === 'arrival') arrivalLabels();
}

/* ------------------------------------------------------------- room viewer */
const pano = { idx: 0, x: 0, y: 0, vx: 0, z: 1.18, aspect: 1.5, img: null, drag: null, t0: 0 };
const panoImg = $('#panoImg'), panoNext = $('#panoNext'), stage = $('.pano-stage');
const imgCache = {};
function loadImg(src) {
  return imgCache[src] || (imgCache[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'img/rooms/' + src; }));
}
async function enterPano(i) {
  if (!current) return;
  const f = current, r = f.rooms[i], T = TOWERS[f.tower];
  if (mode === 'plan') {
    setLabels([]);
    await flyTo({ target: [T.x + r.c[0], f.y + 1.4, T.z + r.c[1]], theta: ctl.theta, phi: .9, r: 16 }, 1.0);
  }
  await showRoom(i, true);
  setMode('pano');
}
async function showRoom(i, instant) {
  const f = current, r = f.rooms[i];
  pano.idx = i;
  const img = await loadImg(r.img);
  pano.aspect = img ? img.naturalWidth / img.naturalHeight : 1.5;
  const url = `url("img/rooms/${r.img}")`;
  if (instant) { panoImg.style.backgroundImage = url; }
  else {
    panoNext.style.backgroundImage = url; panoNext.style.opacity = 1;
    await new Promise(res => setTimeout(res, 650));
    panoImg.style.backgroundImage = url; panoNext.style.transition = 'none'; panoNext.style.opacity = 0;
    requestAnimationFrame(() => { panoNext.style.transition = ''; });
  }
  pano.x = 0; pano.y = 0; pano.vx = 0; pano.z = 1.18; pano.t0 = performance.now();
  $('#panoKicker').textContent = `${f.id} · ${f.name} · Room ${String(i + 1).padStart(2, '0')}`;
  $('#panoName').textContent = r.n; $('#panoSub').textContent = r.s;
  $('#cwhere').textContent = 'Inside ' + f.id;
  const chips = $('#panoChips'); chips.innerHTML = '';
  f.rooms.forEach((rr, k) => {
    const b = document.createElement('button'); b.className = k === i ? 'on' : '';
    b.innerHTML = `<i>${String(k + 1).padStart(2, '0')}</i>${rr.n}`; b.addEventListener('click', () => k !== pano.idx && showRoom(k)); chips.appendChild(b);
  });
  const spots = $('#panoSpots'); spots.innerHTML = '';
  for (const [fx, fy, k] of (PHOTO_SPOTS[r.img] || [])) {
    if (k >= f.rooms.length || k === i) continue;
    const b = document.createElement('button'); b.className = 'pspot'; b.innerHTML = `<i></i>${f.rooms[k].n}`;
    b.dataset.fx = fx; b.dataset.fy = fy; b.addEventListener('click', () => showRoom(k)); spots.appendChild(b);
  }
  $('#panoHint').classList.remove('off');
  clearTimeout(pano.hintT); pano.hintT = setTimeout(() => $('#panoHint').classList.add('off'), 2600);
  layoutPano();
}
function panoDims() {
  const vw = innerWidth, vh = innerHeight;
  let w = Math.max(vw, vh * pano.aspect), h = w / pano.aspect;
  if (h < vh) { h = vh; w = h * pano.aspect; }
  return { w: w * pano.z, h: h * pano.z, vw, vh };
}
function layoutPano() {
  const d = panoDims(), mx = (d.w - d.vw) / 2, my = (d.h - d.vh) / 2;
  pano.x = clamp(pano.x, -mx, mx); pano.y = clamp(pano.y, -my, my);
  for (const el of [panoImg, panoNext]) { el.style.width = d.w + 'px'; el.style.height = d.h + 'px'; el.style.transform = `translate(calc(-50% + ${pano.x}px), calc(-50% + ${pano.y}px))`; }
  $('#panoSpots').querySelectorAll('.pspot').forEach(s => {
    const sx = d.vw / 2 + pano.x + (s.dataset.fx - .5) * d.w, sy = d.vh / 2 + pano.y + (s.dataset.fy - .5) * d.h;
    s.style.left = sx + 'px'; s.style.top = sy + 'px';
    const ok = sx > 90 && sx < d.vw - 90 && sy > 150 && sy < d.vh - 150;
    s.style.opacity = ok ? 1 : 0; s.style.pointerEvents = ok ? 'auto' : 'none';
  });
  const r = current?.rooms[pano.idx];
  if (r) {
    const deg = ((r.head - (mx ? pano.x / mx : 0) * 38) % 360 + 360) % 360;
    $('#deg').textContent = Math.round(deg) + '°';
    $('.dial i').style.transform = `rotate(${deg}deg)`;
    $('#cdir').textContent = 'Facing ' + ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(deg / 45) % 8];
  }
}
stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); pano.drag = { x: e.clientX, y: e.clientY }; pano.vx = 0; stage.classList.add('drag'); $('#panoHint').classList.add('off'); });
stage.addEventListener('pointermove', e => {
  if (!pano.drag) return;
  const dx = e.clientX - pano.drag.x, dy = e.clientY - pano.drag.y; pano.drag = { x: e.clientX, y: e.clientY };
  pano.x += dx; pano.y += dy; pano.vx = dx; layoutPano();
});
const panoUp = () => { pano.drag = null; stage.classList.remove('drag'); };
stage.addEventListener('pointerup', panoUp); stage.addEventListener('pointercancel', panoUp);
stage.addEventListener('wheel', e => { e.preventDefault(); pano.z = clamp(pano.z * (1 - e.deltaY * .0012), 1.02, 2.2); layoutPano(); }, { passive: false });
function stepPano(dt) {
  if (mode !== 'pano' || pano.drag) return;
  if (Math.abs(pano.vx) > .05) { pano.x += pano.vx; pano.vx *= .92; layoutPano(); }
  else if (performance.now() - pano.t0 > 2500) { pano.x -= dt * 9; const d = panoDims(); if (Math.abs(pano.x) >= (d.w - d.vw) / 2 - 1) pano.t0 = performance.now() + 1e9; layoutPano(); }
}
$('#panoClose').addEventListener('click', () => leavePano());
$('#panoPrev').addEventListener('click', () => showRoom((pano.idx - 1 + current.rooms.length) % current.rooms.length));
$('#panoNextBtn').addEventListener('click', () => showRoom((pano.idx + 1) % current.rooms.length));
async function leavePano() {
  if (!current) return enterHero();
  setMode('plan');
  await flyTo(poses.plan(current), 1.3);
  if (mode === 'plan') enterPlanLabels();
}
function enterPlanLabels() {
  const f = current, T = TOWERS[f.tower];
  setLabels(f.rooms.map((r, i) => ({ n: String(i + 1).padStart(2, '0'), text: r.n, pos: [T.x + r.c[0], f.y + 2.2, T.z + r.c[1]], go: () => enterPano(i), hover: on => $('#ppRooms').children[i]?.classList.toggle('hot', on) })));
}

/* ------------------------------------------------------------- booking */
const modal = $('#modal'), form = $('#mform');
const sel = $('#mSelect');
floors.slice().sort((a, b) => (a.tower + String(100 - a.level)).localeCompare(b.tower + String(100 - b.level))).forEach(f => {
  const o = document.createElement('option'); o.value = f.id; o.textContent = `${f.id} · ${f.name.replace('The ', '')}${f.status === 'sd' ? ' (sold)' : ''}`; sel.appendChild(o);
});
function openModal() {
  const f = current || floorById('PH 21');
  sel.value = f.id;
  $('#mRes').textContent = `${f.id} · ${f.name}`;
  $('#mResSub').textContent = `${f.int} m² · ${f.ter} m² terrace · ${f.up} m up`;
  const d = new Date(); d.setDate(d.getDate() + 3);
  const iso = d.toISOString().slice(0, 10); form.date.min = new Date().toISOString().slice(0, 10); if (!form.date.value) form.date.value = iso;
  $('#mDone').classList.remove('on');
  modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false');
  setTimeout(() => form.name.focus(), 300);
}
function closeModal() { modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); }
document.querySelectorAll('.book-open').forEach(b => b.addEventListener('click', openModal));
$('#mClose').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
sel.addEventListener('change', () => { const f = floorById(sel.value); $('#mRes').textContent = `${f.id} · ${f.name}`; $('#mResSub').textContent = `${f.int} m² · ${f.ter} m² terrace · ${f.up} m up`; });
document.querySelectorAll('.slots button').forEach(b => b.addEventListener('click', () => document.querySelectorAll('.slots button').forEach(x => x.classList.toggle('on', x === b))));
form.addEventListener('submit', e => {
  e.preventDefault();
  let ok = true;
  for (const el of [form.name, form.email, form.date]) { const bad = !el.value.trim() || (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value)); el.classList.toggle('bad', bad); if (bad) ok = false; }
  if (!ok) return;
  const slot = document.querySelector('.slots .on')?.dataset.s || 'Afternoon';
  const date = new Date(form.date.value + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#mDoneTxt').textContent = `${form.name.value.trim().split(' ')[0]}, your ${slot.toLowerCase()} tour of ${sel.value} on ${date} is noted. On a live site an advisor would now confirm it by email.`;
  $('#mDone').classList.add('on');
  const keep = sel.value; form.reset(); sel.value = keep;
});
$('#mDoneBtn').addEventListener('click', closeModal);

/* ------------------------------------------------------------- nav */
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  const k = t.dataset.tab;
  if (k === 'residences') { if (mode === 'pano') setMode('plan'); enterHero(); }
  if (k === 'penthouse') enterPlan(floorById('PH 21'));
  if (k === 'arrival') enterArrival();
}));
$('#logo').addEventListener('click', e => { e.preventDefault(); enterHero(); });
$('#ppExit').addEventListener('click', () => enterHero());
$('#ppPrev').addEventListener('click', () => stepFloor(-1));
$('#ppNext').addEventListener('click', () => stepFloor(1));
$('#arrBack').addEventListener('click', () => enterHero());
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (modal.classList.contains('on')) return closeModal();
  if (picker.classList.contains('open')) return picker.classList.remove('open');
  if (mode === 'pano') return leavePano();
  if (mode === 'plan' || mode === 'arrival') return enterHero();
});
const timeIn = $('#time');
timeIn.addEventListener('input', () => applyTime(+timeIn.value));
timeIn.addEventListener('change', () => applyTime(+timeIn.value, true));

/* ------------------------------------------------------------- resize */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w / h < 1 ? 52 : 35; camera.updateProjectionMatrix();
  fountainU.uSize.value = renderer.getPixelRatio() * h / 900;
  if (mode === 'pano') layoutPano();
  applyTime(state.hours);
}
addEventListener('resize', resize);

/* ------------------------------------------------------------- loop */
const clock = new THREE.Clock();
let paused = false;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  stepTween(dt); stepPano(dt);
  if (!tween && mode === 'hero' && !hoverFloor && !pointers.size && performance.now() - lastInput > 3500) ctl.theta += dt * .03;
  applyCam();
  if (hlGlass.visible) MAT.hl.opacity = .16 + .08 * Math.sin(t * 4);
  skyUniforms.uTime.value = t;
  fountainU.uTime.value = t;
  placeCard(); placeLabels();
  paused = mode === 'pano' && !tween;
  if (!paused || (t * 10 | 0) % 10 === 0) renderer.render(scene, camera);
}

/* ------------------------------------------------------------- arrival cards (live thumbnails) */
function makeArrivalCards() {
  const wrap = $('#arrCards');
  const save = { target: ctl.target.clone(), theta: ctl.theta, phi: ctl.phi, r: ctl.r };
  const oldAspect = camera.aspect, oldFov = camera.fov;
  camera.aspect = 1.4; camera.fov = 45; camera.updateProjectionMatrix();
  ARR.forEach((a, i) => {
    Object.assign(ctl, { theta: a.pose.theta, phi: a.pose.phi, r: a.pose.r }); ctl.target.set(...a.pose.target); applyCam();
    renderer.render(scene, camera);
    const c = document.createElement('canvas'); c.width = 124; c.height = 88;
    const src = renderer.domElement, sw = src.width, sh = src.height, cw = Math.min(sw, sh * 1.4), chh = cw / 1.4;
    c.getContext('2d').drawImage(src, (sw - cw) / 2, (sh - chh) / 2, cw, chh, 0, 0, 124, 88);
    const b = document.createElement('button'); b.appendChild(c);
    const tx = document.createElement('div'); tx.innerHTML = `<b>${a.n}</b><span>${a.s}</span>`; b.appendChild(tx);
    b.addEventListener('click', () => goArrival(i));
    wrap.appendChild(b);
  });
  camera.aspect = oldAspect; camera.fov = oldFov; camera.updateProjectionMatrix();
  Object.assign(ctl, { theta: save.theta, phi: save.phi, r: save.r }); ctl.target.copy(save.target);
}

/* ------------------------------------------------------------- boot */
(async function boot() {
  resize();
  progress(.1); await tick();
  applyTime(state.hours, true);
  buildLand(); progress(.3); await tick();
  buildTrees(); progress(.5); await tick();
  buildCity(); progress(.6); await tick();
  buildBuilding(); progress(.8); await tick();
  buildArrival(); progress(.9); await tick();
  renderRows();
  applyTime(state.hours, true);
  renderer.compile(scene, camera);
  makeArrivalCards();
  const p = poses.intro(); ctl.target.set(...p.target); Object.assign(ctl, { theta: p.theta, phi: p.phi, r: p.r }); applyCam();
  progress(1);
  frame();
  setTimeout(() => $('#loader').classList.add('off'), 250);
  enterHero(true);
  window.__larkmont = { enterPlan: id => enterPlan(floorById(id)), enterPano, enterArrival, goArrival, enterHero, applyTime, setHover: id => setHover(id ? floorById(id) : null), openModal, pick: (x, y) => pickFloor(x, y)?.id || null, state: () => ({ mode, tween: !!tween, current: current?.id }) };
})();
