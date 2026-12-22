/* UNDERFOOT. — a lit sneaker wall drawn in three.js.
   Hover a shelf to light it, select a pair and the camera steps up to it
   while the product panel opens beside it. */
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { SHOES, buildShoe } from './shoes.js';

const $ = s => document.querySelector(s);
const TAU = Math.PI * 2;
const mobileMQ = matchMedia('(max-width:760px)');
const isMobile = () => mobileMQ.matches;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const pad = n => String(n).padStart(2, '0');

/* ---------- renderer ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const DPR = () => Math.min(devicePixelRatio || 1, isMobile() ? 2 : 1.75);
renderer.setPixelRatio(DPR());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x242321);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

/* ---------- layout of the wall ---------- */
const COLS = 5, GAP_X = 1.5, ROWS = [0.66, -0.84], SHELF = { w: 1.24, d: 0.46, t: 0.034 }, SHOE_Z = 0.24;
const slot = n => ({ x: ((n - 1) % COLS - 2) * GAP_X, y: ROWS[Math.floor((n - 1) / COLS)] });

/* ---------- wall, floor, light ---------- */
function plasterTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#252427'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 2600; i++) {
    const r = 10 + Math.random() * 90;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,248,236,.003)' : 'rgba(0,0,0,.004)';
    g.beginPath(); g.ellipse(Math.random() * c.width, Math.random() * c.height, r * 1.6, r, 0, 0, TAU); g.fill();
  }
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const plaster = plasterTexture();
const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshStandardMaterial({ map: plaster, bumpMap: plaster, bumpScale: 0.12, roughness: 0.95 }));
wall.position.set(0, 0.3, 0); wall.receiveShadow = true; scene.add(wall);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 8), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.55, metalness: 0.1 }));
floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.3, 4); floor.receiveShadow = true; scene.add(floor);
const skirting = new THREE.Mesh(new THREE.BoxGeometry(26, 0.06, 0.04), new THREE.MeshStandardMaterial({ color: 0x1d1c1a, roughness: 0.7 }));
skirting.position.set(0, -2.27, 0.02); scene.add(skirting);

const hemi = new THREE.HemisphereLight(0xf4f1ee, 0x1c1a1a, 0.6);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff6ef, 2.9);
key.position.set(-4.2, 3.6, 6.2); key.target.position.set(0.3, -0.2, 0);
key.castShadow = true;
key.shadow.mapSize.set(isMobile() ? 2048 : 4096, isMobile() ? 2048 : 4096);
Object.assign(key.shadow.camera, { left: -5.4, right: 5.4, top: 2.8, bottom: -2.8, near: 1, far: 16 });
key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015; key.shadow.intensity = 0.62;
scene.add(key, key.target);
const wash = new THREE.SpotLight(0xfff1e8, 95, 0, 0.95, 1, 1.5);
wash.position.set(-5.5, 4.4, 3.6); wash.target.position.set(-3.2, 1.6, 0);
scene.add(wash, wash.target);
const fill = new THREE.DirectionalLight(0xdfe6ff, 0.45);
fill.position.set(5, 0.5, 5); scene.add(fill);
/* In the close-up the room dims and one spot picks out the pair. */
const focus = new THREE.SpotLight(0xf7f4f1, 0, 0, 0.42, 0.9, 1.2);
scene.add(focus, focus.target);
const ROOM = { key: 2.9, hemi: 0.6, wash: 95, fill: 0.45 };
let dim = 0, dimTarget = 0, dimShoe = null; // dimShoe: the pair that stays bright while the room dims
function applyDim() {
  key.intensity = ROOM.key * (1 - 0.4 * dim); hemi.intensity = ROOM.hemi * (1 - 0.3 * dim);
  wash.intensity = ROOM.wash * (1 - 0.5 * dim); fill.intensity = ROOM.fill * (1 + 0.6 * dim);
  shelves.forEach(applyGlow);
  focus.intensity = 12 * dim;
  /* photos ignore scene lights, so the neighbours of the chosen pair are dimmed by hand */
  shoes.forEach((s, i) => {
    if (!s.userData.photo) return;
    const v = dimShoe && i + 1 !== dimShoe ? 1 - 0.55 * dim : 1;
    for (const plane of [s.userData.side, s.userData.detail]) plane?.material.color.setScalar(v);
  });
}

/* ---------- shelves, LEDs ---------- */
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture();
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe9e6, roughness: 0.05, transmission: 1, thickness: 0.035, ior: 1.5 });
const edgeMat = new THREE.MeshBasicMaterial({ color: 0xb7c6c1, transparent: true, opacity: 0.55 });
const bracketMat = new THREE.MeshStandardMaterial({ color: 0x8c8f92, metalness: 1, roughness: 0.35 });
const LED = new THREE.Color(0xff8a2c);
const additive = (opacity = 0) => new THREE.MeshBasicMaterial({ color: LED, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

const photoList = await fetch('shoes/manifest.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : {})).then(j => j.photos || []).catch(() => []);
const photoIds = new Set(photoList.map(p => p.id));

const shelves = [], shoes = [];
const ledLight = new THREE.PointLight(0xff8a3a, 0, 2.2, 1.6);
scene.add(ledLight);

for (const spec of SHOES) {
  const { x, y } = slot(spec.id);
  const g = new THREE.Group(); g.position.set(x, y, 0); scene.add(g);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(SHELF.w, SHELF.t, SHELF.d), glassMat);
  glass.position.set(0, -SHELF.t / 2, SHELF.d / 2); glass.receiveShadow = true; g.add(glass);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(SHELF.w, SHELF.t * 0.9, 0.004), edgeMat);
  edge.position.set(0, -SHELF.t / 2, SHELF.d + 0.002); g.add(edge);
  const led = new THREE.Mesh(new THREE.BoxGeometry(SHELF.w * 0.996, SHELF.t * 0.92, SHELF.d * 0.99), additive());
  led.position.copy(glass.position); g.add(led);
  const ledEdge = new THREE.Mesh(new THREE.BoxGeometry(SHELF.w, SHELF.t * 0.7, 0.006), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, toneMapped: false }));
  ledEdge.position.set(0, -SHELF.t / 2, SHELF.d + 0.005); g.add(ledEdge);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(SHELF.w * 1.7, 0.38), additive());
  front.material.map = glowTex; front.position.set(0, -SHELF.t / 2, SHELF.d + 0.02); g.add(front);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(SHELF.w * 2.1, 1.5), additive());
  spill.material.map = glowTex; spill.position.set(0, -0.06, 0.004); g.add(spill);
  for (const bx of [-0.42, 0.42]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.05, SHELF.d * 0.55), bracketMat);
    b.position.set(bx, -SHELF.t - 0.025, SHELF.d * 0.27); b.castShadow = true; g.add(b);
  }
  shelves.push({ n: spec.id, group: g, led, ledEdge, front, spill, glow: 0, target: 0 });

  const shoe = photoIds.has(spec.id) ? new THREE.Group() : buildShoe(spec);
  if (!photoIds.has(spec.id)) shoe.scale.setScalar(1.08);
  shoe.position.set(x, y, SHOE_Z);
  shoe.userData.base = shoe.position.clone();
  scene.add(shoe);
  shoes.push(shoe);
}

function applyGlow(s) {
  const v = s.glow;
  s.led.material.opacity = 0.9 * v;
  s.ledEdge.material.opacity = v;
  s.front.material.opacity = 0.8 * v;
  s.spill.material.opacity = 0.4 * v * (1 - 0.8 * dim);
}

/* ---------- photographed pairs ----------
   shoes/manifest.json lists the cut-out photos (shoes/01.webp …): a side view,
   toe to the right, transparent background, cropped tight. A listed photo
   replaces that 3D pair on the shelf; the others stay 3D. */
const PHOTO_LEN = 1.2;
const contactTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 32, 4, 128, 32, 128);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.45, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.setTransform(1, 0, 0, 0.25, 0, 24); g.fillStyle = r; g.fillRect(0, -100, 256, 300);
  const t = new THREE.CanvasTexture(c); return t;
})();
async function loadPhotos() {
  const list = photoList;
  const tl = new THREE.TextureLoader();
  const load = file => new Promise(done => tl.load(`shoes/${file}`, done, undefined, () => done(null)));
  await Promise.all(list.map(async item => {
    const side = await load(item.file);
    if (!side) { /* photo missing: fall back to the 3D pair */
      const shoe = shoes[item.id - 1];
      if (shoe && !shoe.children.length) { const m = buildShoe(SHOES[item.id - 1]); shoe.add(...m.children); shoe.scale.setScalar(1.08); }
      return;
    }
    usePhoto(item.id, side, item);
  }));
  /* close-up angles are only needed after a click: fetch them once the wall is up.
     A pair clicked before its close-up arrives simply keeps the side view. */
  for (const item of list) {
    if (!item.detail || !shoes[item.id - 1]?.userData.side) continue;
    load(item.detail).then(tex => { if (tex) { useCloseUp(item.id, tex); renderer.initTexture(tex); } });
  }
}
const photoMaterial = tex => {
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, toneMapped: false });
};
const photoDepth = tex => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
/* The close-up angle of a pair (shoes/NN-detail.webp): it stands just in front
   of the side view and takes over from it while the camera steps up. */
function useCloseUp(n, tex) {
  const shoe = shoes[n - 1], w = PHOTO_LEN * shoe.userData.scale, h = w * tex.image.height / tex.image.width;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const plane = new THREE.Mesh(geo, photoMaterial(tex));
  plane.material.opacity = 0; plane.material.depthWrite = false; plane.visible = false;
  plane.position.z = 0.17; plane.customDepthMaterial = photoDepth(tex); /* nearer the front edge, where the sole meets the glass */
  shoe.add(plane);
  /* its own contact shadow, drawn after the LED glow so it still reads on a lit shelf */
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, 0.1), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0, depthWrite: false, color: 0x000000 }));
  blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.003, 0.17); blob.renderOrder = 3; blob.visible = false; shoe.add(blob);
  shoe.userData.detail = plane; shoe.userData.detailBlob = blob; shoe.userData.closeUp = { w, h, z: 0.17 };
}
function usePhoto(n, tex, item = {}) {
  const shoe = shoes[n - 1]; if (!shoe) return;
  const w = PHOTO_LEN * (item.scale || 1), h = w * tex.image.height / tex.image.width;
  const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const plane = new THREE.Mesh(geo, photoMaterial(tex));
  plane.castShadow = true;
  plane.customDepthMaterial = photoDepth(tex);
  shoe.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  shoe.clear(); shoe.add(plane);
  /* a soft contact shadow so the photo sits on the glass */
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, 0.26), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.9, depthWrite: false, color: 0x000000 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; shoe.add(blob);
  shoe.scale.setScalar(1);
  shoe.userData.height = h; shoe.userData.photo = true; shoe.userData.scale = item.scale || 1; shoe.userData.side = plane;
}
const isPhoto = n => !!shoes[n - 1]?.userData.photo;
/* side view -> close-up angle: 0 shows the side view, 1 the close-up */
const swap = { n: null, mix: 0, target: 0 };
function swapTo(n, on) {
  if (on && !shoes[n - 1]?.userData.detail) return;
  if (on && swap.n && swap.n !== n) { swap.mix = 0; applySwap(); } /* still fading back on another shelf */
  if (on) swap.n = n;
  if (swap.n) swap.target = on ? 1 : 0;
}
function applySwap() {
  const { side, detail } = shoes[swap.n - 1].userData, m = swap.mix;
  side.material.opacity = 1 - m; side.visible = m < 0.999;
  detail.material.opacity = m; detail.visible = m > 0.001;
  const blob = shoes[swap.n - 1].userData.detailBlob; blob.material.opacity = 0.7 * m; blob.visible = detail.visible;
  const close = m > 0.5;
  if (detail.castShadow !== close) { detail.castShadow = close; side.castShadow = !close; renderer.shadowMap.needsUpdate = true; }
}
const turnTo = n => (isPhoto(n) ? 0 : DETAIL_TURN);

/* ---------- camera framing ---------- */
const viewport = () => ({ w: innerWidth, h: innerHeight });
const cssVar = name => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;

/* Place the camera so that a world box lands inside a screen rectangle. */
function frame(box, rect, pitch = 0) {
  const { w, h } = viewport(), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const ppu = Math.min((rect.r - rect.l) / (box.x1 - box.x0), (rect.b - rect.t) / (box.y1 - box.y0));
  const d = h / (2 * tan * ppu);
  const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
  const dx = (rect.l + rect.r) / 2 - w / 2, dy = (rect.t + rect.b) / 2 - h / 2;
  const pos = new THREE.Vector3(cx - dx / ppu, cy + dy / ppu + d * Math.tan(pitch), box.z + d);
  return { pos, pitch };
}

function wallPose() {
  const { w, h } = viewport(), head = cssVar('--header'), foot = cssVar('--footer');
  const side = w < 1100 ? 28 : 44;
  return frame({ x0: -3.72, x1: 3.72, y0: ROWS[1] - 0.12, y1: ROWS[0] + 0.66, z: SHOE_Z },
    { l: side, r: w - side, t: head + 56, b: h - foot - 58 });
}

const DETAIL_TURN = -0.55, DETAIL_LIFT = 0.07;
function detailPose(n) {
  const { w, h } = viewport(), head = cssVar('--header'), foot = cssVar('--footer');
  const { x, y } = slot(n), sh = (shoes[n - 1].userData.height || 0.6) * shoes[n - 1].scale.y;
  const pair = shoes[n - 1].userData.closeUp || { w: PHOTO_LEN * (shoes[n - 1].userData.scale || 1), h: sh };
  const box = isPhoto(n)
    ? { x0: x - pair.w / 2 - 0.05, x1: x + pair.w / 2 + 0.05, y0: y - 0.06, y1: y + pair.h + 0.04, z: SHOE_Z + (pair.z || 0) }
    : { x0: x - 0.74, x1: x + 0.74, y0: y + DETAIL_LIFT - 0.1, y1: y + DETAIL_LIFT + sh + 0.08, z: SHOE_Z };
  if (isMobile()) {
    const heading = $('.product-heading').getBoundingClientRect(), plane = $('#plane').getBoundingClientRect();
    const t = heading.bottom + 6, b = Math.max(t + 120, plane.top - 8);
    return frame(box, { l: 18, r: w - 18, t, b }, 0.12);
  }
  if (isPhoto(n)) {
    const bw = pair.w, bh = pair.h;
    const cx = w * (pair.z ? 0.525 : 0.51), b = h * 0.82, maxW = w * 0.64, maxH = b - (head + h * 0.04);
    const ppu = Math.min(maxW / bw, maxH / bh) * (pair.z ? 0.95 : 1); /* the close-up angle stands taller: keep its heel clear of the title */
    return frame({ x0: x - bw / 2, x1: x + bw / 2, y0: y, y1: y + bh, z: SHOE_Z },
      { l: cx - bw * ppu / 2, r: cx + bw * ppu / 2, t: b - bh * ppu, b }, 0.1);
  }
  const tablet = w <= 1100, panelW = tablet ? 250 : clamp(w * 0.24, 240, 336);
  const r = w - (tablet ? w * 0.03 : w * 0.07) - panelW - 36;
  return frame(box, { l: w * 0.05, r, t: head + h * 0.22, b: h - foot - 24 }, 0.12);
}

const pose = { pos: new THREE.Vector3(), pitch: 0 };
function setPose(p) { pose.pos.copy(p.pos); pose.pitch = p.pitch; camera.position.copy(p.pos); camera.rotation.set(-p.pitch, 0, 0); }
let flight = null;
function fly(to, duration, onDone) {
  if (reduced() || duration <= 0) { setPose(to); flight = null; onDone?.(); return; }
  flight = { from: { pos: pose.pos.clone(), pitch: pose.pitch }, to, t0: performance.now(), duration, onDone };
}

/* ---------- overlays: hit areas and shelf names ---------- */
const hitsLayer = $('#hits'), labelsLayer = $('#labels'), hits = [], labels = [];
const project = v => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
for (const spec of SHOES) {
  const hit = document.createElement('button');
  hit.className = 'hit'; hit.type = 'button'; hit.dataset.shoe = spec.id;
  hit.setAttribute('aria-label', `Explore ${spec.name}, ${spec.color}`);
  hit.addEventListener('pointerenter', () => light(spec.id));
  hit.addEventListener('pointerleave', () => { if (mode === 'wall') light(null); });
  hit.addEventListener('focus', () => { if (hit.matches(':focus-visible')) light(spec.id); });
  hit.addEventListener('blur', () => { if (mode === 'wall') light(null); });
  hit.addEventListener('click', () => enter(spec.id, hit));
  hitsLayer.append(hit); hits.push(hit);
  const label = document.createElement('div');
  label.className = 'holo-name'; label.textContent = spec.name;
  const sub = document.createElement('span'); sub.textContent = `${pad(spec.id)} / DROP`; label.append(sub);
  labelsLayer.append(label); labels.push(label);
}
function placeOverlays() {
  camera.updateMatrixWorld();
  SHOES.forEach((spec, i) => {
    const { x, y } = slot(spec.id);
    const a = project(new THREE.Vector3(x - SHELF.w / 2, y + 0.66, SHOE_Z)), b = project(new THREE.Vector3(x + SHELF.w / 2, y - 0.05, SHELF.d));
    Object.assign(hits[i].style, { left: `${a.x}px`, top: `${a.y}px`, width: `${b.x - a.x}px`, height: `${b.y - a.y}px` });
    const l = project(new THREE.Vector3(x, y - 0.2, SHELF.d));
    Object.assign(labels[i].style, { left: `${l.x}px`, top: `${l.y}px` });
  });
}

/* ---------- lighting a shelf ---------- */
let mode = 'wall', active = null, lastButton = null, wantBack = false, dirty = true;
const sceneEl = $('#scene'), status = $('#status'), back = $('#back'), details = $('#details');
function light(n) {
  shelves.forEach(s => { s.target = s.n === n ? 1 : 0; });
  labels.forEach((l, i) => l.classList.toggle('on', i + 1 === n && mode === 'wall'));
  dirty = true;
}

/* ---------- product panel ---------- */
const SIZES = [36, 36.5, 37.5, 38, 38.5, 39, 40, 40.5, 41, 42, 42.5, 43, 44, 44.5, 45, 46, 47];
const money = v => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v);
const sizeText = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(v);
const product = $('#product'), sizeSelect = $('#size'), add = $('#add'), addLabel = $('#add-label'), addHint = $('#add-hint'), selection = $('#selection');
const chosen = new Map();
let addTimer;

function resetAdd() {
  clearTimeout(addTimer); add.classList.remove('is-added');
  addLabel.textContent = 'Add to bag';
  addHint.textContent = chosen.has(active) ? `EU ${sizeText(chosen.get(active))} / Ready to add` : 'Select your size to continue';
}
function stage(n) {
  const p = SHOES[n - 1]; active = n;
  $('#p-kicker').textContent = `UNDERFOOT. / ${pad(n)}`;
  $('#p-title').textContent = p.name;
  $('#p-desc').textContent = p.description;
  $('#p-color').textContent = p.color;
  $('#p-price').textContent = money(p.price);
  $('#p-details').textContent = p.details;
  $('#more').open = false; selection.textContent = '';
  sizeSelect.replaceChildren(new Option('Select a size', '', true, true));
  sizeSelect.options[0].disabled = true;
  for (const s of SIZES) sizeSelect.append(new Option(`EU ${sizeText(s)}`, String(s)));
  add.disabled = true; resetAdd();
  if (chosen.has(n)) selectSize(chosen.get(n));
}
function reveal() { product.hidden = false; product.classList.remove('ready'); void product.offsetWidth; product.classList.add('ready'); }
function hideProduct() { product.hidden = true; product.classList.remove('ready'); resetAdd(); }
function selectSize(v) {
  if (!SIZES.includes(v)) return;
  chosen.set(active, v); sizeSelect.value = String(v);
  add.disabled = false; resetAdd(); selection.textContent = `EU ${sizeText(v)} selected`;
}
sizeSelect.addEventListener('change', () => selectSize(Number(sizeSelect.value)));
add.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || reduced()) return;
  const r = add.getBoundingClientRect();
  add.style.setProperty('--icon-x', `${(e.clientX - r.left - r.width / 2) * 0.035}px`);
});

/* ---------- bag ---------- */
const STORE = 'underfoot.bag.v1';
const bagEl = $('#bag'), bagToggle = $('#bag-toggle'), bagLines = $('#bag-lines');
let bag = [];
try {
  for (const l of JSON.parse(localStorage.getItem(STORE) || '[]')) {
    if (SHOES[l.id - 1] && SIZES.includes(l.size) && Number.isInteger(l.quantity) && l.quantity > 0 && l.quantity < 100) bag.push({ id: l.id, size: l.size, quantity: l.quantity });
  }
} catch { bag = []; }
function save() { try { localStorage.setItem(STORE, JSON.stringify(bag)); } catch {} renderBag(); }
function thumbImg(n, alt = '', lit = false) {
  const img = new Image(); img.alt = alt; img.decoding = 'async';
  if (thumbs[n]) img.src = thumbs[n][lit ? 'on' : 'off']; else { img.dataset.wait = n; if (lit) img.dataset.lit = ''; }
  return img;
}
function renderBag() {
  const count = bag.reduce((s, l) => s + l.quantity, 0);
  bagToggle.textContent = `Bag (${pad(count)})`;
  bagToggle.setAttribute('aria-label', `Bag, ${count} items. Open bag`);
  $('#bag-empty').hidden = bag.length > 0;
  const sub = $('#bag-subtotal'); sub.hidden = !bag.length;
  sub.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Subtotal' }), Object.assign(document.createElement('span'), { textContent: money(bag.reduce((s, l) => s + SHOES[l.id - 1].price * l.quantity, 0)) }));
  bagLines.replaceChildren();
  for (const line of bag) {
    const p = SHOES[line.id - 1], li = document.createElement('li'); li.className = 'bag-line';
    const photo = document.createElement('div'); photo.className = 'bag-line-photo'; photo.append(thumbImg(line.id, `${p.name} in ${p.color}`));
    const copy = document.createElement('div');
    const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
    const controls = el('div', 'bag-line-controls', '');
    const minus = el('button', '', '−'), qty = el('span', '', String(line.quantity)), plus = el('button', '', '+'), remove = el('button', 'bag-remove', 'Remove');
    [minus, plus, remove].forEach(b => { b.type = 'button'; });
    minus.setAttribute('aria-label', `Decrease quantity of ${p.name}, size ${line.size}`);
    plus.setAttribute('aria-label', `Increase quantity of ${p.name}, size ${line.size}`);
    plus.disabled = line.quantity >= 99;
    const change = d => { line.quantity += d; if (line.quantity <= 0) bag = bag.filter(l => l !== line); save(); };
    minus.onclick = () => change(-1); plus.onclick = () => change(1); remove.onclick = () => { bag = bag.filter(l => l !== line); save(); };
    controls.append(minus, qty, plus, remove);
    copy.append(el('p', 'bag-line-name', p.name), el('p', 'bag-line-meta', `EU ${sizeText(line.size)} / ${p.color}`), el('p', 'bag-line-price', money(p.price)), controls);
    li.append(photo, copy); bagLines.append(li);
  }
}
function openBag() { bagEl.hidden = false; bagEl.showModal(); bagToggle.setAttribute('aria-expanded', 'true'); }
function closeBag() { bagEl.close(); bagToggle.setAttribute('aria-expanded', 'false'); }
bagToggle.addEventListener('click', () => (bagEl.open ? closeBag() : openBag()));
$('#bag-close').addEventListener('click', closeBag);
bagEl.addEventListener('close', () => bagToggle.setAttribute('aria-expanded', 'false'));
bagEl.addEventListener('click', e => { if (e.target === bagEl) { const r = bagEl.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeBag(); } });

add.addEventListener('click', () => {
  const p = SHOES[active - 1], size = chosen.get(active);
  if (!p || !SIZES.includes(size)) return;
  const line = bag.find(l => l.id === active && l.size === size);
  if (line) {
    if (line.quantity >= 99) { addLabel.textContent = 'Bag limit reached'; addTimer = setTimeout(resetAdd, 1800); return; }
    line.quantity++;
  } else bag.push({ id: active, size, quantity: 1 });
  save();
  clearTimeout(addTimer); add.classList.add('is-added');
  addLabel.textContent = 'In your bag'; addHint.textContent = `${p.name} / EU ${sizeText(size)}`;
  selection.textContent = `${p.name}, EU ${sizeText(size)} added to your bag`;
  flyToBag(p.id); addTimer = setTimeout(resetAdd, 1800);
});
function flyToBag(n) {
  if (reduced()) { bagToggle.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 200 }); return; }
  const from = $('.add-symbol').getBoundingClientRect(), to = bagToggle.getBoundingClientRect();
  const f = document.createElement('div'); f.className = 'bag-flight'; f.append(thumbImg(n)); document.body.append(f);
  f.style.left = `${from.x + from.width / 2 - 45}px`; f.style.top = `${from.y + from.height / 2 - 31}px`;
  const dx = to.x + to.width / 2 - (from.x + from.width / 2), dy = to.y + to.height / 2 - (from.y + from.height / 2);
  f.animate([
    { transform: 'translate(0,0) scale(.6)', opacity: 0 },
    { transform: `translate(${dx * 0.15}px,${Math.min(-60, dy * 0.2)}px) scale(1)`, opacity: 1, offset: 0.22 },
    { transform: `translate(${dx * 0.75}px,${dy * 0.8 - 35}px) scale(.55)`, opacity: 1, offset: 0.75 },
    { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: 0 },
  ], { duration: 700, easing: 'cubic-bezier(.2,.65,.25,1)', fill: 'forwards' }).finished
    .then(() => { f.remove(); bagToggle.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', color: '#efa767' }, { transform: 'scale(1)' }], { duration: 300 }); }, () => f.remove());
}

/* ---------- the turning pair ---------- */
const turn = { value: 0, target: 0, lift: 0, liftTarget: 0, drag: null };
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'detail' || isPhoto(active)) return;
  turn.drag = { x: e.clientX, start: turn.target, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId); document.body.classList.add('dragging');
});
canvas.addEventListener('pointermove', e => {
  if (!turn.drag || turn.drag.id !== e.pointerId) return;
  turn.target = turn.drag.start + (e.clientX - turn.drag.x) * 0.012;
});
const endDrag = () => { turn.drag = null; document.body.classList.remove('dragging'); };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

/* ---------- going in and coming back ---------- */
function setMode(m) { mode = m; sceneEl.dataset.mode = m; document.body.classList.toggle('mode-detail', m === 'detail'); }

let revealTimer;
function enter(n, button) {
  if (mode !== 'wall') return;
  { const { x, y } = slot(n); focus.position.set(x - 0.9, y + 2.4, 2.6); focus.target.position.set(x, y + 0.2, SHOE_Z); focus.target.updateMatrixWorld(); }
  dimTarget = 1; dimShoe = n; swapTo(n, true);
  lastButton = button || hits[n - 1];
  wantBack = false;
  stage(n); light(n); labels.forEach(l => l.classList.remove('on'));
  document.body.classList.toggle('photo-pair', isPhoto(n));
  setMode('outbound');
  details.hidden = true; status.textContent = '';
  if (isMobile()) {
    document.body.classList.add('mobile-detail');
    reveal(); back.hidden = false;
    const to = detailPose(n);
    setPose({ pos: to.pos.clone().add(new THREE.Vector3(0, 0.25, 2.6)), pitch: to.pitch + 0.05 });
    turn.target = turnTo(n); turn.liftTarget = isPhoto(n) ? 0 : DETAIL_LIFT;
    fly(to, 680, arrived);
  } else {
    fly(detailPose(n), 560, arrived);
    turn.target = turnTo(n); turn.liftTarget = isPhoto(n) ? 0 : DETAIL_LIFT;
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { if (mode === 'outbound') reveal(); }, reduced() ? 0 : 160);
  }
}
function arrived() {
  setMode('detail');
  back.hidden = false;
  if (!isMobile() && product.hidden) reveal();
  status.textContent = isPhoto(active) ? 'Press Esc to step back to the wall.' : 'Drag to turn the pair. Press Esc to step back.';
  if (wantBack) leave();
}
function leave() {
  if (mode === 'outbound') { wantBack = true; return; }
  if (mode !== 'detail') return;
  setMode('inbound');
  clearTimeout(revealTimer); hideProduct(); swapTo(active, false); back.hidden = true; dimTarget = 0;
  turn.target = 0; turn.liftTarget = 0;
  if (isMobile()) {
    const out = { pos: pose.pos.clone().add(new THREE.Vector3(0, 0.25, 2.6)), pitch: pose.pitch };
    fly(out, 600, () => { document.body.classList.remove('mobile-detail'); finishBack(); });
  } else fly(wallPose(), 680, finishBack);
}
function finishBack() {
  if (swap.n) { swap.mix = swap.target = 0; applySwap(); swap.n = null; } /* side view again on the wall */
  setMode('wall'); details.hidden = false; active = null;
  light(null); turn.value = turn.target = 0; turn.lift = turn.liftTarget = 0;
  status.textContent = 'Hover to light a shelf. Select to step closer.';
  if (isMobile()) { syncMobileCards(); lastCard?.focus({ preventScroll: true }); }
  else { lastButton?.focus({ preventScroll: true }); placeOverlays(); }
  dirty = true;
}
back.addEventListener('click', leave);
details.addEventListener('click', e => { e.preventDefault(); if (mode !== 'wall') leave(); });
$('.brand').addEventListener('click', e => { e.preventDefault(); if (mode !== 'wall') leave(); });
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') leave();
  if (mode === 'detail' && !isPhoto(active) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest('select')) {
    turn.target += e.key === 'ArrowLeft' ? -0.35 : 0.35;
  }
});
addEventListener('blur', () => { if (mode === 'wall') light(null); });

/* ---------- studio dialog ---------- */
const studio = $('#studio');
document.querySelectorAll('[data-studio-open]').forEach(b => b.addEventListener('click', () => studio.showModal()));
$('.studio-close').addEventListener('click', () => studio.close());
$('.studio-explore').addEventListener('click', () => { studio.close(); if (mode !== 'wall') leave(); });
studio.addEventListener('click', e => { if (e.target !== studio) return; const r = studio.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) studio.close(); });

/* ---------- thumbnails (mobile shelves, bag) ---------- */
const thumbs = {};
function snapshot(n, lit) {
  const W = 560, H = 384, { x, y } = slot(n);
  const prevPos = camera.position.clone(), prevRot = camera.rotation.clone(), prevAspect = camera.aspect;
  /* only the shelf lights up in a tile: no glow on the wall, so the tiles still join */
  shelves.forEach(s => { s.glow = s.n === n && lit ? 1 : 0; applyGlow(s); s.spill.material.opacity = 0; });
  setLedLight(lit ? n : null, lit ? 0.3 : 0);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const bw = 1.5, d = bw / camera.aspect / 2 / tan;
  camera.position.set(x, y + 0.27, SHOE_Z + d); camera.rotation.set(0, 0, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/jpeg', 0.86);
  camera.position.copy(prevPos); camera.rotation.copy(prevRot); camera.aspect = prevAspect; camera.updateProjectionMatrix();
  return url;
}
function makeThumbs() {
  const evenLight = [wash.intensity, hemi.intensity]; wash.intensity = 0; hemi.intensity = ROOM.hemi * 1.9;
  const size = new THREE.Vector2(); renderer.getSize(size); const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(560, 384, false);
  renderer.shadowMap.needsUpdate = true;
  for (const s of SHOES) thumbs[s.id] = { off: snapshot(s.id, false), on: snapshot(s.id, true) };
  shelves.forEach(s => { s.glow = 0; applyGlow(s); }); setLedLight(null, 0);
  [wash.intensity, hemi.intensity] = evenLight;
  renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false);
  document.querySelectorAll('img[data-wait]').forEach(img => { img.src = thumbs[img.dataset.wait]['lit' in img.dataset ? 'on' : 'off']; img.removeAttribute('data-wait'); });
  dirty = true;
}

/* ---------- mobile shelves ---------- */
const grid = $('#mobile-shelves'), dock = $('#dock'), cards = new Map();
let selected = null, lastCard = null;
function buildMobile() {
  for (const p of SHOES) {
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'mobile-shoe'; card.setAttribute('aria-pressed', 'false');
    card.setAttribute('aria-label', `${p.name}, ${p.color}, ${money(p.price)}`);
    const photo = document.createElement('div'); photo.className = 'mobile-shoe-photo';
    const off = thumbImg(p.id);
    const on = thumbImg(p.id, '', true); on.className = 'lit';
    photo.append(off, on);
    const meta = document.createElement('div'); meta.className = 'mobile-shoe-meta';
    meta.append(Object.assign(document.createElement('span'), { textContent: p.name }), Object.assign(document.createElement('span'), { textContent: money(p.price) }));
    card.append(photo, meta); grid.append(card); cards.set(p.id, card);
    card.addEventListener('click', () => { if (selected === p.id) openFromDock(); else select(p.id); });
  }
}
function select(n) {
  selected = n; lastCard = cards.get(n); syncMobileCards();
  const p = SHOES[n - 1];
  $('#dock-name').textContent = p.name; $('#dock-meta').textContent = `${p.color} / ${money(p.price)}`;
  dock.hidden = false;
}
function syncMobileCards() { for (const [id, c] of cards) c.setAttribute('aria-pressed', String(id === selected)); dock.hidden = !selected || mode !== 'wall' || !isMobile(); }
function openFromDock() { if (!selected || mode !== 'wall') return; dock.hidden = true; enter(selected, cards.get(selected)); }
$('#dock-open').addEventListener('click', openFromDock);

/* ---------- resize ---------- */
function resize() {
  const { w, h } = viewport();
  renderer.setPixelRatio(DPR()); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (mode === 'wall') setPose(wallPose());
  else if (mode === 'detail' && active) setPose(detailPose(active));
  else if (flight && active) { flight.to = mode === 'outbound' ? detailPose(active) : wallPose(); }
  placeOverlays(); dirty = true;
}
addEventListener('resize', resize);
mobileMQ.addEventListener('change', () => {
  if (mode !== 'wall') { flight = null; hideProduct(); document.body.classList.remove('mobile-detail'); dimTarget = 0; finishBack(); }
  syncMobileCards(); resize();
});

/* ---------- loop ---------- */
function setLedLight(n, v) {
  if (n) { const { x, y } = slot(n); ledLight.position.set(x, y + 0.08, SHELF.d * 0.85); }
  ledLight.intensity = 2.4 * v * (1 - 0.6 * dim);
}
let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (isMobile() && !document.body.classList.contains('mobile-detail')) return;

  let moving = false;
  if (flight) {
    const t = clamp((now - flight.t0) / flight.duration, 0, 1), e = ease(t);
    const p = flight.from.pos.clone().lerp(flight.to.pos, e);
    setPose({ pos: p, pitch: flight.from.pitch + (flight.to.pitch - flight.from.pitch) * e });
    moving = true;
    if (t >= 1) { const done = flight.onDone; flight = null; done?.(); }
  }
  let litN = null, litV = 0;
  for (const s of shelves) {
    const k = s.target > s.glow ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * 12);
    const next = s.glow + (s.target - s.glow) * k;
    if (Math.abs(next - s.glow) > 1e-4) { s.glow = next; applyGlow(s); moving = true; }
    else if (s.glow !== s.target) { s.glow = s.target; applyGlow(s); }
    if (s.glow > litV) { litV = s.glow; litN = s.n; }
  }
  setLedLight(litN, litV);
  if (swap.n) {
    if (Math.abs(swap.target - swap.mix) > 2e-3) { swap.mix += (swap.target - swap.mix) * (1 - Math.exp(-dt * 9)); moving = true; }
    else swap.mix = swap.target;
    applySwap();
    if (swap.mix === 0) swap.n = null;
  }
  if (Math.abs(dimTarget - dim) > 1e-3) { dim += (dimTarget - dim) * (1 - Math.exp(-dt * 3)); applyDim(); moving = true; }
  else if (dim !== dimTarget) { dim = dimTarget; applyDim(); }

  if (active) {
    const shoe = shoes[active - 1];
    const k = 1 - Math.exp(-dt * (turn.drag ? 14 : 4.5));
    turn.value += (turn.target - turn.value) * k;
    turn.lift += (turn.liftTarget - turn.lift) * (1 - Math.exp(-dt * 4));
    const float = mode === 'detail' && !reduced() && !isPhoto(active) ? Math.sin(now / 900) * 0.006 : 0;
    shoe.rotation.y = turn.value;
    shoe.position.y = shoe.userData.base.y + turn.lift + float;
    if (Math.abs(turn.target - turn.value) > 1e-4 || Math.abs(turn.liftTarget - turn.lift) > 1e-4 || float) { moving = true; renderer.shadowMap.needsUpdate = true; }
  } else {
    for (const s of shoes) if (s.rotation.y || s.position.y !== s.userData.base.y) { s.rotation.y = 0; s.position.copy(s.userData.base); renderer.shadowMap.needsUpdate = true; moving = true; }
  }

  if (moving || dirty) { renderer.render(scene, camera); dirty = false; }
}

/* ---------- start ---------- */
resize();
await loadPhotos();
renderer.shadowMap.needsUpdate = true;
renderer.compile(scene, camera);
requestAnimationFrame(() => {
  if (isMobile()) makeThumbs();
  buildMobile();
  renderBag();
  setPose(wallPose()); placeOverlays();
  renderer.shadowMap.needsUpdate = true; dirty = true;
  requestAnimationFrame(tick);
  setTimeout(() => document.body.classList.add('ready'), 120);
  /* the bag's thumbnails: made once the wall is up, while it is at rest */
  const thumbsWhenIdle = () => (mode === 'wall' && !flight && dim === 0 ? makeThumbs() : setTimeout(() => requestAnimationFrame(thumbsWhenIdle), 400));
  if (!isMobile()) setTimeout(() => requestAnimationFrame(thumbsWhenIdle), 700);
});
