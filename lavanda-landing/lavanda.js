/* Lavanda: scroll-scrubbed film, timed text beats, shop and bag. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const body = document.body;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DESK = innerWidth / innerHeight >= 1;
const MODE = DESK ? 'desktop' : 'portrait';
const T = 870;                       // the timeline runs from frame 0 to frame 870
const catalog = $('#shop');

/* ---------- film: the scroll-scrubbed video, cut into frames under media/<mode>/ ---------- */
const cv = $('#film'), cx = cv.getContext('2d', {alpha: false});
document.body.insertAdjacentHTML('afterbegin', LavScene.DEFS);   // bottle symbol for the shop
const META = DESK
  ? {"count":871,"per":4,"width":1600,"height":900}
  : {"count":871,"per":4,"width":720,"height":1280};
// header turns white over these frames (logo, nav, bag), as on the reference
const TONES = DESK ? {tl: [434, 530], tn: [434, 501], tp: [434, 520]} : {tl: [449, 525], tn: [449, 514], tp: [449, 514]};
let frames = null;                   // {count, sheets[], bmps (decoded, near the current frame), decoding}

// Frames come as media/<mode>/s_000.webp ...: sheets of `per` frames stacked top to bottom.
// index.json gives the count, frames per sheet and header tones. Sheets are fetched nearest the
// scroll position first; a sheet is decoded once and cut into its frames; only frames near the
// current one are kept decoded.
const MOBILE = /iPhone|iPad|Android/.test(navigator.userAgent);
const MAXBMP = MOBILE ? 16 : 40;
function loadFrames(meta) {
  const n = meta.count, per = meta.per || 4, sheets = Math.ceil(n / per), base = `media/${MODE}/`;
  const state = new Uint8Array(sheets);
  frames = {count: n, per, sheets: new Array(sheets), bmps: new Map(), decoding: new Set()};
  let inflight = 0, loaded = 0;
  const pump = () => {
    while (inflight < 4) {
      const c = Math.floor(target() * (n - 1) / T / per);
      let g = state[0] ? -1 : 0;
      for (let d = 0; g < 0 && d < sheets; d++) for (const k of [c + d, c - d]) if (g < 0 && k >= 0 && k < sheets && !state[k]) g = k;
      if (g < 0) return;
      state[g] = 1; inflight++;
      getSheet(`${base}s_${String(g).padStart(3, '0')}.webp`).then(b => {
        frames.sheets[g] = b;
        loaded++;
        $('#loadbar').style.transform = `scaleX(${Math.min(1, loaded / 12)})`;
        if (g === 0) want(0, true);
      }).catch(() => { state[g] = 0; }).finally(() => { inflight--; setTimeout(pump, 0); });
    }
  };
  frames.pump = pump;
  pump();
}
// A sheet as a blob; if fetch is refused, the same file through an <img>.
const getSheet = url => fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).catch(() => new Promise((ok, no) => {
  const im = new Image();
  im.onload = () => im.decode().then(() => ok(im), () => ok(im));
  im.onerror = no;
  im.src = url;
}));
function want(i, first) {
  const F = frames;
  if (i < 0 || i >= F.count) return;
  const g = Math.floor(i / F.per), blob = F.sheets[g];
  if (!blob || F.bmps.has(i) || F.decoding.has(g) || F.decoding.size >= 3) return;
  F.decoding.add(g);
  createImageBitmap(blob).then(async sheet => {
    const cnt = Math.min(F.per, F.count - g * F.per), h = sheet.height / cnt;
    for (let j = 0; j < cnt; j++) if (!F.bmps.has(g * F.per + j)) F.bmps.set(g * F.per + j, await createImageBitmap(sheet, 0, j * h, sheet.width, h));
    sheet.close?.();
    if (first) { body.classList.add('frames'); lastDrawn = -1; start(); }
    if (F.bmps.size > MAXBMP) {
      const c = Math.round(cur * (F.count - 1) / T);
      [...F.bmps.keys()].sort((a, b) => Math.abs(b - c) - Math.abs(a - c)).slice(0, F.bmps.size - MAXBMP)
        .forEach(k => { F.bmps.get(k).close?.(); F.bmps.delete(k); });
    }
  }).catch(() => {}).finally(() => F.decoding.delete(g));
}

let W = 0, H = 0, lastDrawn = -1;
function resize() {
  const dpr = Math.min(2.5, devicePixelRatio || 1);
  W = cv.width = Math.round(innerWidth * dpr);
  H = cv.height = Math.round(innerHeight * dpr);
  lastDrawn = -1;
}
function paint(t) {
  if (!frames) return;
  const F = frames, n = F.count;
  let k = Math.round(t * (n - 1) / T);
  const dir = Math.sign(target() - t) || 1;
  for (let j = 0; j <= (MOBILE ? 8 : 16); j++) { want(k + dir * j); if (j < 5) want(k - dir * j); }
  if (!F.bmps.has(k)) {             // nearest decoded frame
    let best = -1;
    for (let d = 1; d < n && best < 0; d++) { if (F.bmps.has(k - d)) best = k - d; else if (F.bmps.has(k + d)) best = k + d; }
    if (best < 0) return;
    k = best;
  }
  if (k === lastDrawn) return;
  const im = F.bmps.get(k), s = Math.max(W / im.width, H / im.height);
  const w = im.width * s, h = im.height * s;
  cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  lastDrawn = k;
}

/* ---------- scroll position <-> frame ---------- */
let scrollEnd = 1;
const measure = () => { scrollEnd = Math.max(1, catalog.offsetTop - innerHeight); };
const target = () => T * Math.min(1, Math.max(0, scrollY / scrollEnd));
const yAt = f => Math.max(0, f / T * scrollEnd);

/* ---------- headlines rise in word by word ---------- */
$$('[data-split]').forEach(el => {
  let i = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(node => {
    const frag = document.createDocumentFragment();
    node.textContent.split(/(\s+)/).forEach(word => {
      if (!word.trim()) { frag.append(document.createTextNode(word)); return; }
      const wrap = document.createElement('span'), inner = document.createElement('span');
      wrap.className = 'w';
      wrap.style.setProperty('--i', i++);
      inner.textContent = word;
      wrap.append(inner);
      frag.append(wrap);
    });
    node.replaceWith(frag);
  });
});

const range = el => (DESK ? el.dataset.f : el.dataset.fp || el.dataset.f).split(' ').map(Number);
const beats = $$('.txt[data-f]').map(el => { const [a, b] = range(el); return {el, a, b, on: false, words: $$('.w>span', el)}; });
const nav = $$('.header nav a');
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const span = (t, a, b) => ease((t - a) / (b - a));
let introT0 = 0, tone = '';
const introWord = i => reduced ? 1 : ease((performance.now() - introT0 - 250 - i * 90) / 700);

function overlays(f) {
  let live = null;
  for (const t of beats) {
    const on = t.a >= 0 && f >= t.a && f <= t.b;
    if (on !== t.on) { t.on = on; t.el.classList.toggle('on', on); t.el.inert = !on; }
    if (!on) { t.el.style.opacity = 0; continue; }
    live = t;
    const enter = t.a === 0 ? 1 : span(f, t.a, t.a + 8);
    const leave = span(f, t.b - 7, t.b);
    t.el.style.opacity = reduced ? 1 : enter * (1 - leave);
    t.el.style.transform = reduced ? 'none' : `translate3d(0,${(1 - enter) * 28 - leave * 22}px,0)`;
    t.words.forEach((w, i) => {
      const r = reduced || t.a === 0 ? introWord(i) : span(f, t.a + i * .9, t.a + 9 + i * .9);
      w.style.transform = `translateY(${(1 - r) * 105}%)`;
    });
  }
  // a tone is one [from, to] range or a list of them
  const inTone = r => (Array.isArray(r[0]) ? r : [r]).some(([a, b]) => f >= a && f <= b);
  const nt = Object.entries(TONES).map(([k, r]) => k + (inTone(r) ? 'd' : 'l')).join();
  if (nt !== tone) {
    tone = nt;
    for (const [k, r] of Object.entries(TONES)) body.dataset[k] = inTone(r) ? 'dark' : 'light';
  }
  // the shade behind the text: left on wide screens for the hero and the dark beat, bottom on phones for the top beat
  const el = live && live.el;
  body.classList.toggle('v-left', DESK && !!el && (el.classList.contains('hero') || el.classList.contains('on-dark')));
  body.classList.toggle('v-bottom', !DESK && !!el && el.classList.contains('top'));
  const sec = f < 140 ? -1 : f < 272 ? 0 : f < 455 ? 1 : f < 700 ? 2 : -1;
  nav.forEach((a, i) => a.classList.toggle('on', i === sec));
}

/* ---------- the loop: the frame eases toward the scroll position ---------- */
let cur = 0, prev = 0, started = false;
function start() {
  if (started) return;
  started = true;
  body.classList.remove('loading');
  introT0 = performance.now();
  cur = target();
}
function tick(now) {
  const dt = Math.min(50, now - (prev || now - 16.67));
  prev = now;
  if (started) {
    const goal = target(), d = goal - cur, r = dt / 16.67;
    let step = reduced ? d : d * (1 - Math.pow(.6, r));
    const cap = (Math.abs(d) > 90 ? Math.abs(d) / 6 : Math.max(2, Math.abs(d) / 12)) * Math.min(1.5, r);
    if (!reduced) step = Math.max(-cap, Math.min(cap, step));
    cur = Math.abs(d) < .02 ? goal : cur + step;
    if (frames) frames.pump();
    paint(cur);
    overlays(cur);
  }
  body.classList.toggle('in-shop', scrollY > scrollEnd + innerHeight * .45);
  requestAnimationFrame(tick);
}

/* ---------- in-page links ---------- */
$('#logo').addEventListener('click', e => {
  e.preventDefault();
  scrollTo({top: 0, behavior: 'instant'});
  introT0 = performance.now();
});
$$('a[href^="#"]').forEach(a => {
  if (a.id === 'logo') return;
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    let y = null;
    if (a.dataset.go) y = yAt(+a.dataset.go);
    else if (href === '#shop') y = catalog.offsetTop - innerHeight * .08;
    else if (href === '#top') y = 0;
    if (y === null) return;
    e.preventDefault();
    scrollTo({top: y, behavior: reduced ? 'instant' : 'smooth'});
  });
});

/* ---------- shop ---------- */
const P = [
  {id: 'lavanda-15', name: 'First bottle', size: '15 ml', meta: '15 ml', price: 42, cls: 'small', alt: 'Lavanda face serum, 15 ml'},
  {id: 'lavanda-30', name: 'The daily', size: '30 ml', meta: '30 ml', price: 68, cls: '', alt: 'Lavanda face serum, 30 ml'},
  {id: 'lavanda-duo', name: 'The duo', size: '2 × 30 ml', meta: '2 × 30 ml · save $16', price: 120, cls: 'duo', alt: 'Two Lavanda face serums'}
];
const bottle = alt => `<svg viewBox="-150 -560 300 590" role="img" aria-label="${alt}"><use href="#mini"/></svg>`;
const deco = '<svg viewBox="-150 -560 300 590" aria-hidden="true"><use href="#mini"/></svg>';
$('#items').innerHTML = P.map(p => `
  <article class="item" data-sku="${p.id}" data-name="Lavanda Face Serum · ${p.size}" data-price="${p.price}" data-note="${p.size}" data-cls="${p.cls}">
    <div class="piece ${p.cls}"><i class="halo" aria-hidden="true"></i>${p.cls === 'duo' ? deco : ''}${bottle(p.alt)}</div>
    <h3>${p.name}</h3><p class="meta">${p.meta}</p>
    <div class="row"><span class="price">$${p.price}</span><button class="add" type="button" data-co-add>Add to bag <b aria-hidden="true">+</b></button></div>
  </article>`).join('');

const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
}), {threshold: .25});
$$('.item').forEach(it => seen.observe(it));
const nearby = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('near-view', e.isIntersecting)), {rootMargin: '200px'});
nearby.observe(catalog);
nearby.observe($('.site-footer'));
if (matchMedia('(hover: hover)').matches) $$('.item').forEach(it => {
  const p = $('.piece', it);
  it.addEventListener('pointermove', e => {
    const r = it.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    p.style.setProperty('--ry', (x * 16).toFixed(2) + 'deg');
    p.style.setProperty('--rx', (-y * 10).toFixed(2) + 'deg');
  });
  it.addEventListener('pointerleave', () => { p.style.setProperty('--ry', '0deg'); p.style.setProperty('--rx', '0deg'); });
});

/* ---------- start ---------- */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);
addEventListener('resize', () => { resize(); measure(); });
addEventListener('load', measure);
beats.forEach(t => t.el.inert = true);
resize();
measure();
requestAnimationFrame(tick);

loadFrames(META);
// the poster frame shows until the first sheet is in; never hold the page longer than this
setTimeout(start, 2500);

/* ---------- demo mode, for filming the page: ?demo (or ?demo=16 for a 16 s run) ----------
   Space or a click starts a slow scroll from the top to the shop; Space again pauses it,
   R goes back to the top, F toggles full screen. No cursor and no scrollbar on screen. */
const DEMO = new URLSearchParams(location.search).get('demo');
if (DEMO !== null) {
  const secs = Math.min(120, Math.max(4, +DEMO || 12));
  document.head.insertAdjacentHTML('beforeend', `<style>
    html.demo,html.demo *{cursor:none!important}
    html.demo{scrollbar-width:none}html.demo::-webkit-scrollbar{display:none}
    .demo-tip{position:fixed;left:50%;bottom:28px;z-index:9999;transform:translateX(-50%);padding:10px 18px;border-radius:99px;
      font:600 13px/1 var(--sans);letter-spacing:.04em;color:#fff;background:rgba(42,18,56,.72);backdrop-filter:blur(8px);
      transition:opacity .5s;pointer-events:none}
    .demo-tip.off{opacity:0}</style>`);
  document.documentElement.classList.add('demo');
  const tip = document.createElement('div');
  tip.className = 'demo-tip';
  tip.textContent = 'Demo: press Space to start · R back to top · F full screen';
  body.append(tip);
  let run = null;                       // {t0, paused, at}
  const shopY = () => catalog.offsetTop - innerHeight * .08;
  const ease = p => .5 - .5 * Math.cos(Math.PI * p);
  function step(now) {
    if (!run || run.paused) return;
    const p = Math.min(1, (now - run.t0) / 1000 / secs);
    scrollTo(0, shopY() * ease(p));
    if (p < 1) requestAnimationFrame(step);
    else { run = null; tip.textContent = 'Done · R back to top, then Space'; tip.classList.remove('off'); }
  }
  function go() {
    if (run && !run.paused) { run.paused = true; run.at = performance.now(); return; }
    if (run && run.paused) { run.t0 += performance.now() - run.at; run.paused = false; requestAnimationFrame(step); return; }
    if (scrollY > 10) return;
    tip.classList.add('off');
    run = {t0: performance.now(), paused: false};
    requestAnimationFrame(step);
  }
  function top() {
    run = null;
    scrollTo({top: 0, behavior: 'instant'});
    tip.textContent = 'Demo: press Space to start · R back to top · F full screen';
    tip.classList.remove('off');
  }
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    if (e.code === 'Space') { e.preventDefault(); go(); }
    else if (e.key === 'r' || e.key === 'R') top();
    else if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  });
  addEventListener('pointerdown', e => { if (!run && scrollY < 10 && !e.target.closest('a,button,input')) go(); });
}
}
