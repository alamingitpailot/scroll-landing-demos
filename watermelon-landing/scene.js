// 3D story: the melon splits around the can, juice ribbons sweep in, the camera flies to the lid and the tab cracks.
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';

let dirty = true;
const story = document.getElementById('story');
const canvas = document.getElementById('gl');
const PACK = new URLSearchParams(location.search).has('pack'); // used once to render img/pack.webp
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: PACK });
} catch (e) {
  document.getElementById('fallback').style.display = 'grid';
  document.getElementById('load').classList.add('done');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
// opaque page-coloured backdrop, so the juice can refract what is behind it
scene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 6, 6); scene.add(key);
const rim = new THREE.DirectionalLight(0xfff0e6, 1.1); rim.position.set(4, 2, -3); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, 0.6));

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

// ---------- loading ----------
const load = document.getElementById('load');
const manager = new THREE.LoadingManager();
manager.onProgress = (u, n, total) => { load.textContent = `Loading the 3D scene… ${Math.round(n / total * 100)}%`; };
manager.onLoad = () => { wallTex.needsUpdate = wallBump.needsUpdate = true; load.classList.add('done'); dirty = true; }; // clones made before load need their own upload
const tl = new THREE.TextureLoader(manager);
const tex = (url, srgb = true) => { const t = tl.load(url, () => { dirty = true; }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const rindTex = tex('img/rind.jpg'); rindTex.wrapS = THREE.RepeatWrapping;
const fleshTex = tex('img/flesh.jpg');
const fleshBump = tex('img/flesh-bump.jpg', false);
const wallTex = fleshTex.clone(); wallTex.repeat.set(0.28, 0.28); wallTex.offset.set(0.36, 0.36);
const wallBump = fleshBump.clone(); wallBump.repeat.copy(wallTex.repeat); wallBump.offset.copy(wallTex.offset);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.userData.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; dirty = true; }; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- melon ----------
const RY = 1.31;
const rindMat = new THREE.MeshPhysicalMaterial({ map: rindTex, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
const fleshMat = new THREE.MeshPhysicalMaterial({ map: fleshTex, color: 0xd6bcbc, bumpMap: fleshBump, bumpScale: 1.3, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.18 });
const wallMat = new THREE.MeshPhysicalMaterial({ map: wallTex, color: 0xa07070, bumpMap: wallBump, bumpScale: 1.5, roughness: 0.5, specularIntensity: 0.5, envMapIntensity: 0.6, vertexColors: true, side: THREE.BackSide });
// cut face with a real carved slot where the can sat: an ellipse with a hole, and an open box sunk behind it
const CW = 0.19, CH = 0.34, DEPTH = 0.55;
const capGeo = (() => {
  const sh = new THREE.Shape(); sh.absellipse(0, 0, 1, 1, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.moveTo(-CW, -CH); h.lineTo(-CW, CH); h.lineTo(CW, CH); h.lineTo(CW, -CH); h.closePath(); sh.holes.push(h);
  const g = new THREE.ShapeGeometry(sh, 128), P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i) / 2 + 0.5, P.getY(i) / 2 + 0.5);
  return g;
})();
const slotGeo = (() => { // walls darken with depth, like light falling into a trench
  const g = new THREE.BoxGeometry(CW * 2, CH * 2, DEPTH, 1, 1, 6); g.translate(0, 0, -DEPTH / 2);
  const P = g.attributes.position, c = [];
  for (let i = 0; i < P.count; i++) { const k = Math.max(0.16, 1 - Math.max(0, -P.getZ(i) / DEPTH) ** 0.7 * 0.95); c.push(k, k * 0.92, k * 0.92); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
})();
function half(side) { // side -1 = left half (cut face looks +x), +1 = right half
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 80, side < 0 ? 1.5 * Math.PI : 0.5 * Math.PI, Math.PI), rindMat);
  shell.scale.set(1, RY, 1);
  const cap = new THREE.Mesh(capGeo, fleshMat);
  cap.scale.set(1, RY, 1); cap.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; cap.position.x = side * 0.004;
  cap.add(new THREE.Mesh(slotGeo, wallMat));
  g.add(shell, cap);
  return g;
}
const L = half(-1), R = half(1);
const melon = new THREE.Group(); melon.add(L, R); scene.add(melon);

// ---------- can ----------
const can = new THREE.Group(); scene.add(can);
const CR = 0.4, BODY0 = -0.83, BODY1 = 0.79;
const copper = new THREE.MeshPhysicalMaterial({ color: 0xd9a07e, metalness: 1, roughness: 0.26, clearcoat: 0.5 });
const lidMetal = new THREE.MeshPhysicalMaterial({ color: 0xe2ad8d, metalness: 1, roughness: 0.3 });
const gold = new THREE.MeshPhysicalMaterial({ color: 0xe6b14c, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
const GREEN = '#0c4733';
const label = canvasTex(2048, 1324, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e5039'); g.addColorStop(1, '#083322');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.018})`; x.fillRect(Math.random() * w, 0, 1 + Math.random() * 2, h); }
  const cu = x.createLinearGradient(0, 300, 0, 900); cu.addColorStop(0, '#f2c3a0'); cu.addColorStop(0.5, '#d28d68'); cu.addColorStop(1, '#f0c09c');
  x.fillStyle = cu; x.strokeStyle = cu;
  const cx = w / 2;
  // melon-slice mark
  x.beginPath(); x.moveTo(cx - 190, 360); x.lineTo(cx + 190, 360); x.arc(cx, 360, 190, 0, Math.PI); x.fill();
  x.globalCompositeOperation = 'destination-out';
  x.beginPath(); x.moveTo(cx - 150, 392); x.lineTo(cx + 150, 392); x.arc(cx, 392, 150, 0, Math.PI); x.fill();
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = cu; x.beginPath(); x.moveTo(cx - 128, 392); x.lineTo(cx + 128, 392); x.arc(cx, 392, 128, 0, Math.PI); x.fill();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = '500 210px "Playfair Display", Didot, serif';
  if ('letterSpacing' in x) x.letterSpacing = '34px';
  x.fillText('HALVE', cx + 17, 800);
  x.font = '600 40px Manrope, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '14px';
  x.fillText('SPARKLING WATERMELON', cx + 7, 890);
  x.font = '500 32px Manrope, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '8px';
  x.globalAlpha = 0.8; x.fillText('12 FL OZ · 355 ML', cx + 4, 1220); x.globalAlpha = 1;
});
const metalMap = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, w, h); }, false);
const drops = canvasTex(1024, 1024, (x, w, h) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const r = Math.random() < 0.85 ? 1 + Math.random() * 3 : 4 + Math.random() * 6, px = Math.random() * w, py = Math.random() * h;
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }
}, false);
drops.wrapS = drops.wrapT = THREE.RepeatWrapping; drops.repeat.set(2, 1.3);
const bodyMat = new THREE.MeshPhysicalMaterial({ map: label, metalness: 0.75, metalnessMap: metalMap, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, bumpMap: drops, bumpScale: 0 });
const body = new THREE.Mesh(new THREE.CylinderGeometry(CR, CR, BODY1 - BODY0, 128, 1, true, Math.PI, Math.PI * 2), bodyMat);
body.position.y = (BODY0 + BODY1) / 2; can.add(body);
const greenMetal = new THREE.MeshPhysicalMaterial({ color: GREEN, metalness: 0.8, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
const lathe = (pts, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 128), mat);
can.add(lathe([[CR, BODY1], [CR - 0.01, BODY1 + 0.05], [0.36, BODY1 + 0.11], [0.348, BODY1 + 0.135]], greenMetal));
can.add(lathe([[0.348, 0.925], [0.356, 0.94], [0.352, 0.952], [0.338, 0.956], [0.326, 0.947], [0.318, 0.925], [0.312, 0.905], [0.3, 0.9]], copper));
can.add(lathe([[0.001, -0.9], [0.2, -0.905], [0.3, -0.95], [0.34, -0.955], [0.37, -0.93], [CR, -0.87], [CR, BODY0]], copper));
// lid panel with a printed score line and rings
const lidTex = canvasTex(1024, 1024, (x, w, h) => {
  x.fillStyle = '#f3d2bd'; x.fillRect(0, 0, w, h);
  const c = w / 2;
  for (const [r, a] of [[492, 0.25], [470, 0.14], [210, 0.12], [70, 0.2]]) { x.strokeStyle = `rgba(90,40,20,${a})`; x.lineWidth = 6; x.beginPath(); x.arc(c, c, r, 0, Math.PI * 2); x.stroke(); }
  x.strokeStyle = 'rgba(90,40,20,.35)'; x.lineWidth = 5; x.beginPath(); x.ellipse(c, c + 250, 150, 120, 0, 0, Math.PI * 2); x.stroke();
  const g = x.createRadialGradient(c - 150, c - 200, 50, c, c, 520); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(120,60,40,.15)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
});
const lid = new THREE.Group(); lid.position.y = 0.9; lid.rotation.y = 0.45; can.add(lid);
const panel = new THREE.Mesh(new THREE.CircleGeometry(0.3, 96), new THREE.MeshPhysicalMaterial({ map: lidTex, metalness: 1, roughness: 0.32 }));
panel.rotation.x = -Math.PI / 2; lid.add(panel);
// opening (hole) and the pink liquid that spreads over the lid
const holeShape = new THREE.Shape(); holeShape.absellipse(0, 0, 0.088, 0.072, 0, Math.PI * 2);
const holeTex = canvasTex(256, 256, (x, w, h) => { // looking down the opening: dark middle, lit lip
  const g = x.createRadialGradient(w * 0.56, h * 0.56, 10, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#22030a'); g.addColorStop(0.7, '#4a0816'); g.addColorStop(0.92, '#7c1326'); g.addColorStop(1, '#c9a08a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,220,200,.55)'; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 5, Math.PI * 1.05, Math.PI * 1.6); x.stroke();
});
const holeMat = new THREE.MeshPhysicalMaterial({ map: holeTex, roughness: 0.15, clearcoat: 1 });
const holeGeo = new THREE.ShapeGeometry(holeShape, 48);
{ const P = holeGeo.attributes.position, U = holeGeo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, P.getX(i) / 0.176 + 0.5, P.getY(i) / 0.144 + 0.5); }
const hole = new THREE.Mesh(holeGeo, holeMat);
hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.003, 0.15); hole.scale.setScalar(0.001); lid.add(hole);
const foam = canvasTex(1024, 1024, (x, w, h) => {
  const g0 = x.createRadialGradient(w / 2, h * 0.62, 60, w / 2, h / 2, w * 0.52);
  g0.addColorStop(0, '#c81f45'); g0.addColorStop(0.6, '#e0506d'); g0.addColorStop(1, '#a3122f');
  x.fillStyle = g0; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { // fizz: tiny bright bubbles, a few bigger ones
    const r = 1 + Math.random() ** 5 * 12, px = Math.random() * w, py = Math.random() * h;
    x.fillStyle = `rgba(255,235,238,${0.25 + Math.random() * 0.45})`; x.beginPath(); x.arc(px, py, r * 0.35, 0, Math.PI * 2); x.fill();
    if (r > 4) { x.strokeStyle = 'rgba(255,225,230,.35)'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.stroke(); }
  }
  const g1 = x.createLinearGradient(0, 0, w, h); g1.addColorStop(0, 'rgba(255,255,255,.18)'); g1.addColorStop(0.45, 'rgba(255,255,255,0)');
  x.fillStyle = g1; x.fillRect(0, 0, w, h);
});
const spread = canvasTex(256, 256, (x, w, h) => { // grey = how early that spot gets covered
  const img = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w * 2 - 1, v = j / h * 2 - 1, d = Math.hypot(u, v - 0.5);
    const n = Math.sin(u * 9 + v * 4) * 0.05 + Math.sin(v * 13 - u * 6) * 0.04 + Math.sin((u + v) * 23) * 0.02;
    const val = Math.max(0, Math.min(250, (1 - (d + n) / 1.75) * 255)), k = (j * w + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = val; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
}, false);
const liquidMat = new THREE.MeshPhysicalMaterial({ map: foam, alphaMap: spread, alphaTest: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.78, depthWrite: false });
const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.312, 96), liquidMat);
liquid.rotation.x = -Math.PI / 2; liquid.position.y = 0.002; lid.add(liquid);
// rivet + tab
const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 32), lidMetal); rivet.position.y = 0.006; lid.add(rivet);
const tabShape = new THREE.Shape();
(function () { const s = tabShape, w = 0.085, nose = 0.07, back = -0.2;
  s.moveTo(-w * 0.75, nose); s.quadraticCurveTo(0, nose + 0.05, w * 0.75, nose); s.lineTo(w, back + 0.06); s.quadraticCurveTo(w, back, 0, back - 0.01); s.quadraticCurveTo(-w, back, -w, back + 0.06); s.closePath();
  const big = new THREE.Path(); big.absellipse(0, -0.11, 0.055, 0.06, 0, Math.PI * 2, true); s.holes.push(big);
  const small = new THREE.Path(); small.absellipse(0, 0.025, 0.028, 0.022, 0, Math.PI * 2, true); s.holes.push(small); })();
const tabGeo = new THREE.ExtrudeGeometry(tabShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 3, curveSegments: 32 });
const tabMesh = new THREE.Mesh(tabGeo, gold); tabMesh.rotation.x = Math.PI / 2; // shape +y -> world -z
const tab = new THREE.Group(); tab.position.y = 0.017; tab.add(tabMesh); lid.add(tab);
tabMesh.position.z = 0; // pivot at the rivet

// ---------- juice ribbons ----------
const juiceMat = new THREE.MeshPhysicalMaterial({
  color: 0xff5a74, transmission: 0.92, thickness: 0.3, ior: 1.34, roughness: 0.04,
  attenuationColor: new THREE.Color(0xc0142f), attenuationDistance: 0.38,
  clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1,
  transparent: true, vertexColors: true, side: THREE.DoubleSide, depthWrite: false,
});
function ribbon(pts, width, turns, seed) { // a curled sheet of liquid with rippled, uneven edges
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const N = 320, M = 9, pos = [], col = [], idx = [];
  const frames = curve.computeFrenetFrames(N, false);
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), T = frames.tangents[i];
    const a = turns * Math.PI * 2 * t + seed;
    const side = new THREE.Vector3(0, 1, 0).addScaledVector(T, -T.y).normalize().applyAxisAngle(T, a);
    const nrm = new THREE.Vector3().crossVectors(T, side);
    const w = width * Math.sin(Math.PI * Math.min(1, t * 1.06)) ** 0.6 * (0.78 + 0.22 * Math.sin(t * 13 + seed));
    const curl = 0.32 * Math.sin(t * 7 + seed * 2);
    const fade = Math.min(1, t * 7, (1 - t) * 5);
    for (let j = 0; j < M; j++) {
      const u = j / (M - 1) * 2 - 1;
      const edge = 1 + (Math.abs(u) > 0.99 ? 0.13 * Math.sin(t * 61 + seed * 5 + u) + 0.07 * Math.sin(t * 143 + u * 3) : 0);
      const q = p.clone().addScaledVector(side, u * w / 2 * edge).addScaledVector(nrm, curl * w * (1 - u * u) + 0.04 * Math.sin(t * 40 + u * 4) * w);
      pos.push(q.x, q.y, q.z);
      col.push(1, 1, 1, fade * (0.62 + 0.3 * (1 - Math.abs(u) ** 3)));
      if (i < N && j < M - 1) { const k = i * M + j; idx.push(k, k + M, k + 1, k + 1, k + M, k + M + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, juiceMat); m.renderOrder = 2; m.userData = { curve, N, M, width };
  juice.add(m); return m;
}
const juice = new THREE.Group(); scene.add(juice);
const ribbons = [
  ribbon([[-5.2, -1.1, 0.4], [-3.0, -0.75, 1.2], [-1.5, -0.35, 0.9], [-0.3, -0.15, -0.75], [1.1, 0.05, -0.6], [2.0, 0.15, 1.3], [3.4, 0.6, 0.9], [5.4, 1.1, 0.2]], 0.62, 1.2, 0.3),
  ribbon([[-5.0, -0.3, -0.6], [-2.6, 0.2, -0.3], [-1.2, 0.5, 1.0], [0.3, 0.35, 1.05], [1.6, -0.1, 0.4], [3.0, -0.5, 1.2], [5.2, -0.2, 0.6]], 0.34, 0.9, 1.7),
];
// droplets thrown off the ribbons
const DROPS = 140, dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0xff4d66, transmission: 0.75, thickness: 0.05, ior: 1.34, attenuationColor: new THREE.Color(0xa30a26), attenuationDistance: 0.05, roughness: 0.04, clearcoat: 1 }), DROPS);
const dropData = []; { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < DROPS; i++) { const r = ribbons[i % 2], t = 0.08 + rnd() * 0.84, p = r.userData.curve.getPointAt(t);
    dropData.push({ r: i % 2, t, p: p.add(new THREE.Vector3((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, (rnd() - 0.3) * 0.7)), s: 0.012 + rnd() ** 2 * 0.045 }); } }
dropMesh.renderOrder = 3; juice.add(dropMesh);

// ---------- timeline ----------
const CAM = [ // progress, camera position, look-at target
  [0.00, [0, 0.0, 6.5], [0, 0.0, 0]],
  [0.40, [0, 0.1, 6.9], [0, 0.05, 0]],
  [0.62, [0, 3.0, 3.7], [0, 0.55, 0]],
  [0.78, [0.02, 2.75, 1.22], [0, 0.88, 0]],
  [1.00, [0.02, 2.65, 1.12], [0, 0.9, 0]],
];
const panels = [...document.querySelectorAll('.panel')], hint = document.getElementById('hint');
const SHOW = [[-1, 0.06], [0.25, 0.42], [0.47, 0.66], [0.69, 2]];
const mobile = () => innerWidth < 760;
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3();

let P = PACK ? 0.33 : 0, lastP = -1;

function pose(p) {
  const open = ss(0.065, 0.25, p), more = ss(0.2, 0.42, p);
  const fly = ss(0.42, 0.66, p);
  const ang = lerp(0, 0.6, open) + 0.06 * more, sp = lerp(0, 1.2, open) + 0.55 * more, tilt = 0.3 * open;
  L.position.set(-sp - 0.45 * fly, -2.3 * fly, -0.2 * open + 0.3 * fly); L.rotation.set(0.06 * open + 0.5 * fly, -ang, tilt + 0.25 * fly);
  R.position.set(sp + 0.5 * fly, -0.5 * fly, -0.2 * open - 0.2 * fly); R.rotation.set(0.06 * open + 0.4 * fly, ang + 0.15 * fly, -tilt);
  can.visible = open > 0.03;
  juice.position.set(0, -0.55 * fly, 0.2 * fly);
  can.position.y = lerp(-0.05, 0, open);
  can.rotation.y = lerp(-0.25, 0.12, ss(0.05, 0.6, p));
  bodyMat.bumpScale = ss(0.45, 0.62, p) * 1.2;
  const rv = ss(0.16, 0.44, p);
  ribbons.forEach((r, i) => { const k = Math.max(0, Math.min(1, rv * 1.15 - i * 0.12)); r.geometry.setDrawRange(0, Math.floor(k * r.userData.N) * (r.userData.M - 1) * 6); r.visible = k > 0; });
  dropData.forEach((d, i) => {
    const k = Math.max(0, Math.min(1, rv * 1.15 - d.r * 0.12)), on = k > d.t ? Math.min(1, (k - d.t) * 8) : 0;
    v3.copy(d.p); v3.y += (1 - on) * 0.15; m4.compose(v3, q4, one.setScalar(d.s * on + 1e-5)); dropMesh.setMatrixAt(i, m4);
  });
  dropMesh.instanceMatrix.needsUpdate = true;
  // crack: tab lifts, hole opens, pink spreads over the lid
  const lift = ss(0.7, 0.79, p) - 0.75 * ss(0.8, 0.88, p);
  tab.rotation.x = 1.05 * lift;
  const open2 = ss(0.73, 0.8, p);
  hole.scale.setScalar(Math.max(0.001, open2));
  const fill = ss(0.8, 0.94, p);
  liquidMat.alphaTest = 1 - fill * 0.99 + (fill > 0 ? 0 : 0.01);
  holeMat.color.setRGB(1, lerp(1, 0.75, fill), lerp(1, 0.8, fill));
  // camera
  let i = 0; while (i < CAM.length - 2 && p > CAM[i + 1][0]) i++;
  const [a, pa, ta] = CAM[i], [b, pb, tb] = CAM[i + 1], t = ss(a, b, p);
  const mob = mobile(), k = mob ? 1.5 : 1;
  camera.position.set(lerp(pa[0], pb[0], t), lerp(pa[1], pb[1], t), lerp(pa[2], pb[2], t));
  const target = new THREE.Vector3(lerp(ta[0], tb[0], t), lerp(ta[1], tb[1], t), lerp(ta[2], tb[2], t));
  camera.position.sub(target).multiplyScalar(k * (PACK ? 0.8 : 1)).add(target);
  camera.lookAt(target);
  if (!PACK) {
    panels.forEach((el, n) => el.classList.toggle('on', p > SHOW[n][0] && p < SHOW[n][1]));
    hint.style.opacity = p < 0.03 ? 1 : 0;
  }
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (mobile() && !PACK) camera.setViewOffset(w, h, 0, -h * 0.19, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix(); dirty = true;
}
function progress() { const r = story.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); }
function loop() {
  if (!PACK) P = progress();
  if (P !== lastP || dirty) { pose(P); renderer.render(scene, camera); lastP = P; dirty = false; }
  requestAnimationFrame(loop);
}
if (PACK) { document.body.classList.add('packshot'); }
new ResizeObserver(resize).observe(canvas);
Promise.all([document.fonts.load('500 210px "Playfair Display"'), document.fonts.load('600 40px Manrope')]).then(() => label.userData.redraw(), () => {});
resize(); loop();
window.__scene = { setP: v => { P = v; dirty = true; } };
