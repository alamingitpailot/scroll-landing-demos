/* Ten sneakers built in code: a lofted upper and sole, painted side panels,
   laces, a padded collar and, for some pairs, air pods or trail lugs.
   Every shoe is 1 unit long, heel at -x, toe at +x, standing on y = 0. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const spow = (x, e) => Math.sign(x) * Math.abs(x) ** e;

/* Smooth 1D curve through [u, y] keys. */
function keys(points) {
  const n = points.length;
  return u => {
    if (u <= points[0][0]) return points[0][1];
    if (u >= points[n - 1][0]) return points[n - 1][1];
    let i = 0; while (u > points[i + 1][0]) i++;
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(n - 1, i + 2)];
    const h = p2[0] - p1[0], t = (u - p1[0]) / h;
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}

/* A closed tube along x whose cross-section is a rounded box.
   ring(u) -> { x, hw, yb, yt, cap, capY, eTop, eBot, taper } */
function loft(ring, segU = 120, segV = 64) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * i / segU);
    const r = ring(u);
    const hh0 = (r.yt - r.yb) / 2, yc0 = (r.yb + r.yt) / 2;
    const hw = r.hw * r.cap, hh = hh0 * r.cap, yc = lerp(r.capY ?? yc0, yc0, r.cap);
    for (let j = 0; j <= segV; j++) {
      const p = TAU * j / segV, s = Math.sin(p), c = -Math.cos(p);
      const e = c < 0 ? r.eBot : r.eTop;
      const z = hw * spow(s, e) * (1 - (r.taper || 0) * Math.max(0, c));
      const y = yc + hh * spow(c, e);
      pos.push(r.x, y, z);
      uv.push(u, p <= Math.PI ? p / Math.PI : (TAU - p) / Math.PI);
    }
  }
  const row = segV + 1;
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
    const a = i * row + j, b = (i + 1) * row + j, c = b + 1, d = a + 1;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- painting the side panels ---------- */
const TW = 1024, TH = 512;
function canvas(w = TW, h = TH) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function painter(ctx, bump) {
  const X = u => u * TW, Y = v => (1 - v) * TH;
  const path = (g, pts, smoothPath = true) => {
    g.beginPath();
    if (!smoothPath) { pts.forEach(([u, v], i) => i ? g.lineTo(X(u), Y(v)) : g.moveTo(X(u), Y(v))); g.closePath(); return; }
    const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    g.moveTo(X(m0[0]), Y(m0[1]));
    for (let i = 0; i < n; i++) { const p = pts[i], m = mid(p, pts[(i + 1) % n]); g.quadraticCurveTo(X(p[0]), Y(p[1]), X(m[0]), Y(m[1])); }
    g.closePath();
  };
  const api = {
    X, Y,
    fill(color) { ctx.fillStyle = color; ctx.fillRect(0, 0, TW, TH); },
    panel(pts, color, { raise = 1, stitch = true, sharp = false, shade = true } = {}) {
      path(ctx, pts, !sharp); ctx.fillStyle = color; ctx.fill();
      if (shade) { ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 7; path(ctx, pts, !sharp); ctx.stroke(); ctx.restore(); }
      if (stitch) { ctx.save(); path(ctx, pts, !sharp); ctx.clip(); ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6; ctx.lineDashOffset = 2; ctx.translate(0, 0); ctx.scale(1, 1); ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); ctx.setLineDash([]); }
      const g = 128 + raise * 26;
      path(bump, pts, !sharp); bump.fillStyle = `rgb(${g},${g},${g})`; bump.fill();
      bump.strokeStyle = 'rgb(70,70,70)'; bump.lineWidth = 3; bump.stroke();
      if (stitch) { bump.save(); path(bump, pts, !sharp); bump.clip(); bump.setLineDash([7, 6]); bump.strokeStyle = 'rgb(90,90,90)'; bump.lineWidth = 9; bump.stroke(); bump.restore(); bump.setLineDash([]); }
    },
    line(pts, color, width, bumpShade = 90) {
      ctx.beginPath(); pts.forEach(([u, v], i) => i ? ctx.lineTo(X(u), Y(v)) : ctx.moveTo(X(u), Y(v)));
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      bump.beginPath(); pts.forEach(([u, v], i) => i ? bump.lineTo(X(u), Y(v)) : bump.moveTo(X(u), Y(v)));
      bump.strokeStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`; bump.lineWidth = width; bump.lineCap = 'round'; bump.stroke();
    },
    dot(u, v, r, color, bumpShade = 60) {
      ctx.beginPath(); ctx.ellipse(X(u), Y(v), r, r * 1.3, 0, 0, TAU); ctx.fillStyle = color; ctx.fill();
      bump.beginPath(); bump.ellipse(X(u), Y(v), r, r * 1.3, 0, 0, TAU); bump.fillStyle = `rgb(${bumpShade},${bumpShade},${bumpShade})`; bump.fill();
    },
    gradient(stops, u0 = 0, u1 = 1) {
      const g = ctx.createLinearGradient(X(u0), 0, X(u1), 0);
      stops.forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, TW, TH);
    },
    grain(kind) {
      const img = bump.getImageData(0, 0, TW, TH), d = img.data;
      for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
        const i = (y * TW + x) * 4;
        let n = 0;
        if (kind === 'leather') n = (Math.random() - 0.5) * 34 + Math.sin(x * 0.9 + Math.sin(y * 0.7) * 3) * 6;
        else if (kind === 'suede') n = (Math.random() - 0.5) * 22;
        else if (kind === 'knit') n = Math.sin(y * 0.95) * 26 + Math.sin(x * 0.55 + (y % 4) * 1.2) * 12 + (Math.random() - 0.5) * 10;
        else if (kind === 'mesh') n = ((x % 9 < 4) !== (y % 9 < 4) ? 18 : -18) + (Math.random() - 0.5) * 8;
        else n = (Math.random() - 0.5) * 12;
        d[i] = d[i + 1] = d[i + 2] = clamp(d[i] + n, 0, 255);
      }
      bump.putImageData(img, 0, 0);
      if (kind === 'knit' || kind === 'suede' || kind === 'mesh') {
        const c = ctx.getImageData(0, 0, TW, TH), e = c.data;
        for (let i = 0; i < e.length; i += 4) {
          const k = kind === 'knit' ? (Math.sin((Math.floor(i / 4 / TW)) * 0.95) * 0.06) : (Math.random() - 0.5) * 0.05;
          e[i] = clamp(e[i] * (1 + k), 0, 255); e[i + 1] = clamp(e[i + 1] * (1 + k), 0, 255); e[i + 2] = clamp(e[i + 2] * (1 + k), 0, 255);
        }
        ctx.putImageData(c, 0, 0);
      }
    },
    eyelets(from, to, n, color = 'rgba(20,20,20,.75)') {
      for (let k = 0; k < n; k++) { const u = lerp(from, to, k / (n - 1)); api.dot(u, 0.86, 5, color, 50); }
    },
  };
  return api;
}

function texturesFor(spec) {
  const c = canvas(), b = canvas(), m = spec.metalPaint ? canvas(256, 128) : null;
  const ctx = c.getContext('2d', { willReadFrequently: true }), bump = b.getContext('2d', { willReadFrequently: true });
  bump.fillStyle = 'rgb(128,128,128)'; bump.fillRect(0, 0, TW, TH);
  const p = painter(ctx, bump);
  spec.paint(p, ctx);
  p.grain(spec.grain || 'leather');
  if (m) { const mc = m.getContext('2d'); mc.fillStyle = '#000'; mc.fillRect(0, 0, 256, 128); spec.metalPaint(mc, 256, 128); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  const metalnessMap = m ? new THREE.CanvasTexture(m) : null;
  return { map, bumpMap, metalnessMap, canvas: c };
}

function soleTexture(spec) {
  const c = canvas(1024, 128), b = canvas(1024, 128);
  const ctx = c.getContext('2d'), bump = b.getContext('2d');
  ctx.fillStyle = spec.sole.color; ctx.fillRect(0, 0, 1024, 128);
  bump.fillStyle = 'rgb(128,128,128)'; bump.fillRect(0, 0, 1024, 128);
  const s = spec.sole;
  if (s.stripe) { ctx.fillStyle = s.stripe; ctx.fillRect(0, 40, 1024, 10); bump.fillStyle = '#5a5a5a'; bump.fillRect(0, 40, 1024, 4); }
  if (s.stitch) { ctx.setLineDash([8, 7]); ctx.strokeStyle = s.stitch; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(1024, 24); ctx.stroke(); bump.setLineDash([8, 7]); bump.strokeStyle = '#444'; bump.lineWidth = 4; bump.beginPath(); bump.moveTo(0, 24); bump.lineTo(1024, 24); bump.stroke(); }
  if (s.speckle) for (let k = 0; k < 900; k++) { ctx.fillStyle = s.speckle; ctx.globalAlpha = 0.5 + Math.random() * 0.5; ctx.fillRect(Math.random() * 1024, Math.random() * 128, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  ctx.globalAlpha = 1;
  if (s.grooves) for (let x = 20; x < 1024; x += 44) {
    bump.strokeStyle = '#303030'; bump.lineWidth = 12; bump.beginPath(); bump.moveTo(x, 128); bump.quadraticCurveTo(x - 18, 64, x + 6, 18); bump.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, 128); ctx.quadraticCurveTo(x - 18, 64, x + 6, 18); ctx.stroke();
  }
  if (s.waves) { ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); for (let x = 0; x <= 1024; x += 8) ctx.lineTo(x, 70 + k * 16 + Math.sin(x / 60 + k) * 7); ctx.stroke(); } }
  if (s.tread) for (let x = 0; x < 1024; x += 16) { bump.fillStyle = '#3a3a3a'; bump.fillRect(x, 92, 8, 36); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, 96, 8, 32); }
  const g = ctx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(0.85, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 128);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: new THREE.CanvasTexture(b) };
}

/* ---------- the catalog ---------- */
const LOW = [[0, 0.34], [0.07, 0.38], [0.2, 0.345], [0.32, 0.33], [0.44, 0.34], [0.56, 0.3], [0.72, 0.255], [0.86, 0.23], [0.95, 0.2], [1, 0.165]];
const MID = [[0, 0.42], [0.08, 0.47], [0.22, 0.44], [0.34, 0.42], [0.44, 0.4], [0.56, 0.33], [0.72, 0.27], [0.86, 0.24], [0.95, 0.205], [1, 0.17]];
const HIGH = [[0, 0.6], [0.1, 0.65], [0.24, 0.62], [0.34, 0.6], [0.42, 0.52], [0.56, 0.36], [0.72, 0.27], [0.86, 0.24], [0.95, 0.205], [1, 0.17]];
const SLIP = [[0, 0.3], [0.08, 0.325], [0.25, 0.29], [0.42, 0.28], [0.56, 0.27], [0.72, 0.235], [0.86, 0.21], [0.95, 0.18], [1, 0.15]];
const SOCK = [[0, 0.44], [0.08, 0.48], [0.22, 0.47], [0.34, 0.45], [0.44, 0.38], [0.58, 0.3], [0.72, 0.26], [0.86, 0.23], [0.95, 0.2], [1, 0.165]];

export const SHOES = [
  {
    id: 1, name: 'DRIFT 01', color: 'Ember / Amber', price: 168,
    description: 'Layered ripples over a clear amber air sole.',
    details: 'A tonal ripple upper, a heel pull loop and five visible air pods.',
    top: LOW, collar: [0.05, 0.4], lace: { from: 0.44, to: 0.72, n: 6, color: '#e9845c' }, grain: 'suede',
    sole: { color: '#f4a978', heel: 0.06, toe: 0.045, pods: { color: '#ffae5e', n: 5, h: 0.065 } },
    paint(p) {
      p.gradient([[0, '#e2603b'], [0.6, '#ec7a4c'], [1, '#f08e5c']]);
      for (let k = 0; k < 7; k++) {
        const v0 = 0.14 + k * 0.11;
        const pts = []; for (let u = 0.02; u <= 0.98; u += 0.02) pts.push([u, v0 + Math.sin(u * 7 + k * 0.5) * 0.03 + (u > 0.75 ? (u - 0.75) * 0.25 : 0)]);
        p.line(pts, 'rgba(120,30,10,.35)', 6, 85);
        p.line(pts.map(([u, v]) => [u, v + 0.018]), 'rgba(255,190,150,.35)', 3, 170);
      }
      p.panel([[0, 0], [0.16, 0], [0.18, 0.5], [0.1, 0.8], [0, 0.8]], '#c84f2e', { raise: 1 });
      p.eyelets(0.45, 0.71, 6, 'rgba(150,50,20,.8)');
    },
  },
  {
    id: 2, name: 'COURT 02', color: 'Navy / Cream', price: 155,
    description: 'A high court collar, closed with a single strap.',
    details: 'Cream leather quarters, navy overlays, a padded collar and a cupsole.',
    top: HIGH, collar: [0.05, 0.36], lace: { from: 0.4, to: 0.72, n: 6, color: '#f1ece0' }, strap: { u: 0.33, color: '#1f2d4f' }, grain: 'leather',
    sole: { color: '#f1ede4', heel: 0.085, toe: 0.075, flat: true, stitch: 'rgba(60,50,40,.55)' },
    paint(p) {
      p.fill('#ebe5d6');
      p.panel([[0.78, 0], [1, 0], [1, 0.62], [0.88, 0.6], [0.8, 0.45]], '#1f2d4f');
      p.panel([[0.38, 1.02], [0.38, 0.78], [0.55, 0.62], [0.78, 0.7], [0.8, 1.02]], '#1f2d4f');
      p.panel([[0, 0], [0.26, 0], [0.3, 0.35], [0.22, 0.62], [0, 0.66]], '#1f2d4f');
      p.panel([[0, 0.8], [0.4, 0.8], [0.4, 1.02], [0, 1.02]], '#2a3a62', { sharp: true });
      p.eyelets(0.41, 0.71, 6, 'rgba(230,225,210,.9)');
    },
  },
  {
    id: 3, name: 'PULSE 03', color: 'Graphite / Volt', price: 182,
    description: 'Padded pods across a graphite mesh body.',
    details: 'Volt cushion pods, graphite mesh and a smoked air heel.',
    top: LOW, collar: [0.05, 0.4], lace: { from: 0.44, to: 0.72, n: 6, color: '#c9f040' }, grain: 'mesh',
    sole: { color: '#eef0ea', heel: 0.075, toe: 0.05, pods: { color: '#9fb2c2', n: 3, h: 0.07, heelOnly: true } },
    paint(p) {
      p.fill('#33373b');
      const pods = [[0.15, 0.3, 0.07], [0.27, 0.25, 0.06], [0.37, 0.4, 0.07], [0.5, 0.3, 0.07], [0.62, 0.45, 0.06], [0.73, 0.3, 0.06], [0.24, 0.55, 0.06], [0.86, 0.28, 0.05]];
      for (const [u, v, r] of pods) {
        const pts = []; for (let a = 0; a < TAU; a += TAU / 10) pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r * 2.1]);
        p.panel(pts, '#c7ec3a', { raise: 2.6 });
      }
      p.panel([[0.86, 0], [1, 0], [1, 0.4], [0.9, 0.4]], '#c7ec3a', { raise: 1.5 });
      p.eyelets(0.45, 0.71, 6, 'rgba(10,10,10,.9)');
    },
  },
  {
    id: 4, name: 'MESA 04', color: 'Sage / Sand', price: 172,
    description: 'Stacked suede layers on a sculpted base.',
    details: 'A mid-cut collar, overlapping sage panels and twin pull tabs.',
    top: MID, collar: [0.05, 0.39], tabs: 2, lace: { from: 0.42, to: 0.72, n: 6, color: '#efe6d2' }, grain: 'suede', chunky: true,
    sole: { color: '#ddcfb3', heel: 0.11, toe: 0.07, waves: true },
    paint(p) {
      p.fill('#d9c8a7');
      p.panel([[0.02, 0.05], [0.3, 0.02], [0.44, 0.3], [0.3, 0.62], [0.05, 0.7]], '#8ea488', { raise: 2 });
      p.panel([[0.4, 0.06], [0.66, 0.04], [0.74, 0.34], [0.58, 0.58], [0.42, 0.42]], '#8ea488', { raise: 2 });
      p.panel([[0.72, 0.04], [0.98, 0.04], [0.98, 0.5], [0.82, 0.5]], '#a7b8a0', { raise: 1.4 });
      p.panel([[0.4, 1.02], [0.4, 0.8], [0.75, 0.74], [0.76, 1.02]], '#c7b48f');
      p.eyelets(0.43, 0.71, 6, 'rgba(70,60,40,.7)');
    },
  },
  {
    id: 5, name: 'RIDGE 05', color: 'Rust / Charcoal', price: 159,
    description: 'A trail build with a bumper toe and deep lugs.',
    details: 'Rust mesh, a charcoal cage, teal laces and a lugged outsole.',
    top: MID, collar: [0.05, 0.39], lace: { from: 0.42, to: 0.74, n: 7, color: '#2bb3a3' }, grain: 'mesh',
    sole: { color: '#2b2b2c', heel: 0.09, toe: 0.07, lugs: true, tread: true },
    paint(p) {
      p.fill('#a3502f');
      p.panel([[0.78, 0], [1, 0], [1, 0.5], [0.86, 0.42], [0.8, 0.28]], '#2a2a2b', { raise: 2 });
      p.panel([[0, 0], [0.22, 0], [0.24, 0.5], [0.12, 0.62], [0, 0.6]], '#2a2a2b', { raise: 2 });
      for (let k = 0; k < 5; k++) p.line([[0.28 + k * 0.09, 0.08], [0.36 + k * 0.08, 0.84]], '#2a2a2b', 14, 175);
      p.panel([[0.4, 1.02], [0.4, 0.8], [0.76, 0.78], [0.78, 1.02]], '#2f2f30');
      p.eyelets(0.43, 0.73, 7, 'rgba(43,179,163,.95)');
    },
  },
  {
    id: 6, name: 'TEMPO 06', color: 'Cream / Forest', price: 129,
    description: 'A seventies runner with twin forest stripes.',
    details: 'Cream suede, forest nylon stripes and a ridged gum sole.',
    top: LOW, collar: [0.05, 0.4], lace: { from: 0.44, to: 0.73, n: 6, color: '#f3ecdc' }, grain: 'suede',
    sole: { color: '#b87a40', heel: 0.06, toe: 0.04, tread: true },
    paint(p) {
      p.fill('#ede3cd');
      p.panel([[0.3, 0.06], [0.4, 0.06], [0.66, 0.82], [0.58, 0.84]], '#2f5d45', { sharp: true });
      p.panel([[0.44, 0.06], [0.53, 0.06], [0.76, 0.76], [0.7, 0.78]], '#2f5d45', { sharp: true });
      p.panel([[0.82, 0], [1, 0], [1, 0.55], [0.9, 0.52]], '#e0d2b4');
      p.panel([[0, 0], [0.16, 0], [0.17, 0.62], [0, 0.66]], '#2f5d45');
      p.eyelets(0.45, 0.72, 6, 'rgba(60,50,30,.7)');
    },
  },
  {
    id: 7, name: 'VAULT 07', color: 'Onyx / Signal red', price: 176,
    description: 'An oversized padded collar in black leather.',
    details: 'A puffed high collar, a signal-red rand and a bright white sole.',
    top: HIGH, collar: [0.05, 0.36], puffy: true, lace: { from: 0.42, to: 0.72, n: 6, color: '#202022' }, grain: 'leather',
    sole: { color: '#f2f0ea', heel: 0.09, toe: 0.08, flat: true },
    paint(p) {
      p.fill('#1f1f21');
      p.panel([[0, 0], [1, 0], [1, 0.13], [0, 0.13]], '#c8322f', { sharp: true, raise: 1.6 });
      p.panel([[0.36, 1.02], [0.36, 0.8], [0.6, 0.6], [0.78, 0.7], [0.8, 1.02]], '#2a2a2c');
      p.panel([[0, 0.13], [0.3, 0.13], [0.34, 0.5], [0, 0.58]], '#28282a');
      p.eyelets(0.43, 0.71, 6, 'rgba(160,160,160,.6)');
    },
  },
  {
    id: 8, name: 'HALO 08', color: 'Ice / Chrome', price: 164,
    description: 'A laceless slip-on with a chrome heel.',
    details: 'Smooth ice-blue upper, a mirror heel cup and a clear sole.',
    top: SLIP, collar: [0.08, 0.42], lace: null, grain: 'plain', slim: true,
    sole: { color: '#dde9f2', heel: 0.06, toe: 0.045, clear: true },
    paint(p) {
      p.gradient([[0, '#d9e6ef'], [1, '#e6eef4']]);
      p.panel([[0, 0], [0.2, 0], [0.24, 0.45], [0.16, 0.8], [0, 0.82]], '#c8ccd2', { stitch: false });
      p.line([[0.42, 0.9], [0.62, 0.72], [0.9, 0.62]], 'rgba(150,170,190,.5)', 3, 100);
    },
    metalPaint(mc, w, h) { mc.fillStyle = '#fff'; mc.beginPath(); mc.moveTo(0, h); mc.lineTo(0.2 * w, h); mc.quadraticCurveTo(0.26 * w, 0.5 * h, 0.16 * w, 0.2 * h); mc.lineTo(0, 0.18 * h); mc.closePath(); mc.fill(); },
  },
  {
    id: 9, name: 'CLAY 09', color: 'Chalk / Cobalt', price: 119,
    description: 'Clean lines, anchored by a cobalt heel.',
    details: 'A low court shape, chalk-white leather, perforated toe and a stitched cupsole.',
    top: LOW, collar: [0.05, 0.4], lace: { from: 0.44, to: 0.73, n: 6, color: '#f6f4ee' }, grain: 'leather',
    sole: { color: '#f4f2ec', heel: 0.075, toe: 0.07, flat: true, stitch: 'rgba(80,70,60,.45)' },
    paint(p) {
      p.fill('#f2efe8');
      p.panel([[0, 0], [0.22, 0], [0.26, 0.4], [0.2, 0.82], [0, 0.84]], '#2a4fc9');
      p.panel([[0.8, 0], [1, 0], [1, 0.6], [0.86, 0.58]], '#ebe7dd');
      for (let u = 0.86; u < 0.98; u += 0.025) for (let v = 0.25; v < 0.5; v += 0.06) p.dot(u, v, 2.2, 'rgba(90,85,75,.45)', 70);
      p.eyelets(0.45, 0.72, 6, 'rgba(120,110,100,.5)');
    },
  },
  {
    id: 10, name: 'PRISM 10', color: 'Lilac / Peach / Mint', price: 148,
    description: 'A knit sock on a deeply grooved base.',
    details: 'A stretch knit collar, a lilac-to-peach fade and a sculpted mint sole.',
    top: SOCK, collar: [0.08, 0.38], sock: true, lace: null, grain: 'knit',
    sole: { color: '#9fe0bd', heel: 0.085, toe: 0.06, grooves: true },
    paint(p) {
      p.gradient([[0, '#a998e3'], [0.45, '#c9a6d8'], [0.8, '#f2b29a'], [1, '#f5b89c']]);
      p.panel([[0, 0.78], [0.42, 0.78], [0.44, 1.02], [0, 1.02]], '#9787d6', { sharp: true, stitch: false, raise: 1.5 });
    },
  },
];

/* ---------- building one shoe ---------- */
export function buildShoe(spec, env) {
  const group = new THREE.Group();
  group.name = spec.name;
  const top = keys(spec.top);
  const W = spec.chunky ? 0.205 : 0.19;
  const s = spec.sole;
  const podH = s.pods && !s.pods.heelOnly ? s.pods.h : 0;

  const bottomX = x => podH + 0.065 * smooth(0.24, 0.53, x) ** 1.6 + 0.012 * smooth(-0.4, -0.53, x);
  const thickX = x => lerp(s.heel, s.toe, smooth(-0.35, 0.4, x)) * (s.flat ? 1 : 1);
  const soleTopX = x => bottomX(x) + thickX(x);
  const plan = u => W * (0.76 + 0.26 * gauss(u, 0.7, 0.24) + 0.05 * gauss(u, 0.12, 0.12) - 0.07 * gauss(u, 0.43, 0.11));
  const capEnds = (u, rh, rt) => {
    if (u < rh) return Math.sqrt(Math.max(0, 1 - ((rh - u) / rh) ** 2));
    if (u > 1 - rt) return Math.max(0, 1 - ((u - (1 - rt)) / rt) ** 2.4) ** 0.42;
    return 1;
  };

  /* sole */
  const SL = 1.045, SX = -0.008;
  const soleGeo = loft(u => {
    const x = (u - 0.5) * SL + SX;
    const yb = bottomX(x), yt = soleTopX(x);
    return { x, hw: plan(u) * 1.09 + 0.012, yb, yt, cap: capEnds(u, 0.05, 0.11), capY: (yb + yt) / 2, eTop: 0.22, eBot: 0.3, taper: 0 };
  }, 110, 48);
  const st = soleTexture(spec);
  const soleMat = s.clear
    ? new THREE.MeshPhysicalMaterial({ color: s.color, transmission: 0.85, thickness: 0.15, roughness: 0.12, ior: 1.45, map: st.map })
    : new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: st.map, bumpMap: st.bumpMap, bumpScale: 1.2, roughness: 0.62, clearcoat: s.flat ? 0.15 : 0.05 });
  const sole = new THREE.Mesh(soleGeo, soleMat); sole.castShadow = sole.receiveShadow = true;
  group.add(sole);

  /* air pods */
  if (s.pods) {
    const podMat = new THREE.MeshPhysicalMaterial({ color: s.pods.color, transmission: 0.55, thickness: 0.08, roughness: 0.06, ior: 1.4, clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: new THREE.Color(s.pods.color), attenuationDistance: 0.25, transparent: false });
    const list = s.pods.heelOnly ? [[-0.38, 0.07], [-0.28, 0.06], [-0.19, 0.05]] : [[-0.38, 0.085], [-0.22, 0.075], [-0.06, 0.07], [0.12, 0.07], [0.3, 0.065]];
    for (const [x, r] of list) {
      const u = (x - SX) / SL + 0.5;
      const pod = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), podMat);
      const hw = plan(u) * 1.05;
      if (s.pods.heelOnly) {
        const y = bottomX(x) + thickX(x) * 0.45;
        pod.scale.set(r, thickX(x) * 0.36, hw * 0.98); pod.position.set(x, y, 0);
      } else {
        const lift = bottomX(x) - podH;
        pod.scale.set(r, podH * 0.62, hw * 0.94); pod.position.set(x, lift + podH * 0.58, 0);
      }
      pod.castShadow = true; group.add(pod);
    }
  }

  /* lugs */
  if (s.lugs) {
    const lugMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1d, roughness: 0.85 });
    const lugGeo = new THREE.BoxGeometry(0.045, 0.028, 0.06);
    for (let x = -0.46; x <= 0.44; x += 0.068) for (const side of [-1, 1]) {
      const u = (x - SX) / SL + 0.5;
      const lug = new THREE.Mesh(lugGeo, lugMat);
      lug.position.set(x, bottomX(x) + 0.004, side * plan(u) * 0.95);
      lug.rotation.z = 0.15 * side; lug.castShadow = true; group.add(lug);
    }
  }

  /* upper */
  const tex = texturesFor(spec);
  const upperGeo = loft(u => {
    const x = u - 0.5;
    const yb = soleTopX(x) - 0.018, yt = Math.max(yb + 0.02, top(u));
    return { x, hw: plan(u), yb, yt, cap: capEnds(u, 0.035, 0.2), capY: lerp(yb, yt, 0.46), eTop: spec.sock ? 0.8 : 0.7, eBot: 0.4, taper: spec.slim ? 0.3 : 0.24 };
  });
  const kind = spec.grain;
  const upperMat = new THREE.MeshPhysicalMaterial({
    map: tex.map, bumpMap: tex.bumpMap, bumpScale: kind === 'knit' ? 2.2 : kind === 'mesh' ? 1.4 : 1,
    roughness: kind === 'leather' ? 0.48 : kind === 'plain' ? 0.32 : 0.82,
    clearcoat: kind === 'leather' ? 0.25 : kind === 'plain' ? 0.5 : 0,
    clearcoatRoughness: 0.35,
    sheen: kind === 'suede' || kind === 'knit' ? 0.6 : 0, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff),
  });
  if (tex.metalnessMap) { upperMat.metalness = 1; upperMat.metalnessMap = tex.metalnessMap; upperMat.envMapIntensity = 1.4; }
  const upper = new THREE.Mesh(upperGeo, upperMat); upper.castShadow = upper.receiveShadow = true;
  group.add(upper);

  /* where the upper's surface is, at u and angle p (0 = bottom, PI = top) */
  const surface = (u, p, grow = 1) => {
    const x = u - 0.5, yb = soleTopX(x) - 0.018, yt = Math.max(yb + 0.02, top(u));
    const hh = (yt - yb) / 2, yc = (yb + yt) / 2, hw = plan(u);
    const sn = Math.sin(p), c = -Math.cos(p), e = c < 0 ? 0.4 : (spec.sock ? 0.8 : 0.7);
    return new THREE.Vector3(x, yc + hh * spow(c, e) * grow, hw * spow(sn, e) * (1 - (spec.slim ? 0.3 : 0.24) * Math.max(0, c)) * grow);
  };

  /* collar: a padded rim that follows the opening, a dark lining and the tongue */
  const [c0, c1] = spec.collar;
  const tube = spec.puffy ? 0.055 : spec.sock ? 0.014 : spec.slim ? 0.01 : 0.024;
  const side = spec.puffy ? 0.62 : 0.5, steps = 18, rim = [];
  for (let k = 0; k <= steps; k++) { const u = lerp(c0, c1, k / steps); rim.push(surface(u, Math.PI - side * (1 - 0.35 * (k / steps) ** 2), 1.0)); }
  for (let k = steps; k >= 0; k--) { const u = lerp(c0, c1, k / steps); rim.push(surface(u, Math.PI + side * (1 - 0.35 * (k / steps) ** 2), 1.0)); }
  const lift = tube * 0.55;
  rim.forEach(p => { p.y += lift; });
  const rimMat = new THREE.MeshPhysicalMaterial({ color: spec.collarColor || sampleColor(tex.canvas, c0 + 0.06, 0.93), roughness: spec.puffy ? 0.42 : 0.7, sheen: 0.4, clearcoat: spec.puffy ? 0.35 : 0 });
  const rimMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true, 'centripetal'), 120, tube, 12, true), rimMat);
  rimMesh.castShadow = true; group.add(rimMesh);
  const centre = rim.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / rim.length);
  centre.y = Math.max(...rim.map(p => p.y)) - tube * 0.6;
  const fan = []; for (let k = 0; k < rim.length; k++) { const p = rim[k], q = rim[(k + 1) % rim.length]; fan.push(centre.x, centre.y, centre.z, q.x, q.y + tube * 0.2, q.z, p.x, p.y + tube * 0.2, p.z); }
  const fanGeo = new THREE.BufferGeometry(); fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3)); fanGeo.computeVertexNormals();
  group.add(new THREE.Mesh(fanGeo, new THREE.MeshStandardMaterial({ color: spec.liningColor || 0x1a1816, roughness: 1, side: THREE.DoubleSide })));
  if (!spec.sock && !spec.slim) {
    const tongueColor = spec.tongueColor || sampleColor(tex.canvas, 0.62, 0.97);
    const tongue = new THREE.Mesh(roundedSlab(0.1, spec.puffy ? 0.15 : 0.12, 0.02), new THREE.MeshPhysicalMaterial({ color: tongueColor, roughness: 0.78, sheen: 0.35 }));
    const tp = surface(c1 + 0.01, Math.PI);
    tongue.rotation.y = Math.PI / 2;
    const lean = new THREE.Group(); lean.position.set(tp.x - 0.01, tp.y + 0.025, 0); lean.rotation.z = 0.38; lean.add(tongue); group.add(lean);
    tongue.castShadow = true;
  }

  /* heel pull tab(s) */
  const tabs = spec.tabs || (spec.slim ? 0 : 1);
  for (let k = 0; k < tabs; k++) {
    const tab = new THREE.Mesh(ellipseTorus(0.03, 0.006, 0.008), new THREE.MeshStandardMaterial({ color: spec.tabColor || sampleColor(tex.canvas, 0.03, 0.7), roughness: 0.6 }));
    const pt = surface(0.035, Math.PI * 0.92);
    tab.position.set(pt.x - 0.012, top(0.02) + 0.018, (tabs > 1 ? (k ? 1 : -1) * 0.035 : 0));
    tab.rotation.set(0, Math.PI / 2, 0.25); tab.castShadow = true;
    group.add(tab);
  }

  /* laces */
  if (spec.lace) {
    const lm = new THREE.MeshStandardMaterial({ color: spec.lace.color, roughness: 0.8 });
    for (let k = 0; k < spec.lace.n; k++) {
      const u = lerp(spec.lace.from, spec.lace.to, k / (spec.lace.n - 1));
      const pts = []; for (let a = -0.62; a <= 0.62001; a += 0.124) pts.push(surface(u + a * 0.025, Math.PI + a, 1.045));
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0075, 8, false);
      const lace = new THREE.Mesh(geo, lm); lace.castShadow = true; group.add(lace);
      if (k < spec.lace.n - 1) {
        const u2 = lerp(spec.lace.from, spec.lace.to, (k + 0.5) / (spec.lace.n - 1));
        const cross = []; for (let a = -0.5; a <= 0.5001; a += 0.125) cross.push(surface(u2 - a * 0.04, Math.PI + a, 1.05));
        const cg = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cross), 20, 0.0065, 8, false), lm);
        cg.castShadow = true; group.add(cg);
      }
    }
  }

  /* strap with buckle */
  if (spec.strap) {
    const u = spec.strap.u, pts = [];
    for (let a = -1.25; a <= 1.2501; a += 0.125) pts.push(surface(u - a * 0.01, Math.PI + a, 1.03));
    const strapMat = new THREE.MeshPhysicalMaterial({ color: spec.strap.color, roughness: 0.5, clearcoat: 0.3 });
    const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 6, false), strapMat);
    band.scale.set(1, 1, 1); band.castShadow = true; group.add(band);
    const flat = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(new THREE.Vector3(0.022, 0, 0)))), 40, 0.012, 6, false), strapMat);
    flat.castShadow = true; group.add(flat);
    const b = surface(u + 0.01, Math.PI * 0.62, 1.06);
    const buckle = new THREE.Mesh(roundedSlab(0.07, 0.06, 0.012), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.22 }));
    buckle.position.copy(b); buckle.rotation.x = -0.25; buckle.castShadow = true; group.add(buckle);
  }

  /* drop the shoe onto y = 0 */
  const box = new THREE.Box3().setFromObject(group);
  group.children.forEach(o => { o.position.y -= box.min.y; });
  group.userData.height = box.max.y - box.min.y;
  return group;
}

/* An elliptical torus: radii rx, rz in the XY plane before rotation, round tube. */
function ellipseTorus(rx, rz, tube, seg = 72, tubeSeg = 14) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = TAU * i / seg, cx = Math.cos(a) * rx, cy = Math.sin(a) * rz;
    const nx = Math.cos(a) / rx, ny = Math.sin(a) / rz, nl = Math.hypot(nx, ny);
    for (let j = 0; j <= tubeSeg; j++) {
      const b = TAU * j / tubeSeg, cb = Math.cos(b), sb = Math.sin(b);
      pos.push(cx + (nx / nl) * cb * tube, cy + (ny / nl) * cb * tube, sb * tube);
    }
  }
  const row = tubeSeg + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < tubeSeg; j++) {
    const a = i * row + j, b = (i + 1) * row + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function roundedSlab(w, h, d) {
  const shape = new THREE.Shape(), r = Math.min(w, h) * 0.35;
  shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: d * 0.4, bevelSize: d * 0.4, bevelSegments: 3 });
  g.translate(0, 0, -d / 2); return g;
}

function sampleColor(c, u, v) {
  const d = c.getContext('2d').getImageData(Math.floor(clamp(u) * (c.width - 1)), Math.floor((1 - clamp(v)) * (c.height - 1)), 1, 1).data;
  return new THREE.Color(`rgb(${d[0]},${d[1]},${d[2]})`);
}
