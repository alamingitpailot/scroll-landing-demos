/* Drawn film for the page, driven by the frame number (0 to 870).
   Sequence: sunset lavender field with a stone water basin and the bottle (0-120),
   camera moves in while the dropper lifts out (120-260), the dropper over the sunset
   lets drops fall (260-420), pull back to the basin and a drop hits the water (420-480),
   top-down view of the water where the serum spreads (480-600), and liquid lettering
   forms on the water (600-870).
   When media/<mode>/index.json exists, lavanda.js shows real frames and hides this. */
window.LavScene = (() => {
  const VX = 800, HZ = 360;            // centre x of the world, horizon y
  const BX = 800, BY = 766;            // bottle base, standing in the basin

  /* ---------- the bottle, shared with the shop (<use href="#mini">) ---------- */
  const DEFS = `
  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="glass" x1="0" x2="1">
      <stop offset="0" stop-color="#e9dcf3" stop-opacity=".75"/><stop offset=".18" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".5" stop-color="#f6effa" stop-opacity=".12"/><stop offset=".85" stop-color="#e5d6f1" stop-opacity=".35"/><stop offset="1" stop-color="#c9b2e0" stop-opacity=".8"/>
    </linearGradient>
    <linearGradient id="liquid" x1="0" x2="1">
      <stop offset="0" stop-color="#9a74c9"/><stop offset=".25" stop-color="#c3a6ea"/><stop offset=".5" stop-color="#dccaf5"/><stop offset=".8" stop-color="#b694e0"/><stop offset="1" stop-color="#8e67c0"/>
    </linearGradient>
    <linearGradient id="silver" x1="0" x2="1">
      <stop offset="0" stop-color="#7f7a86"/><stop offset=".22" stop-color="#e9e6ee"/><stop offset=".45" stop-color="#a8a3b0"/><stop offset=".7" stop-color="#f4f2f7"/><stop offset="1" stop-color="#77727f"/>
    </linearGradient>
    <linearGradient id="bulb" x1="0" x2="1">
      <stop offset="0" stop-color="#9a80d6"/><stop offset=".35" stop-color="#cdbaf6"/><stop offset=".6" stop-color="#b9a1ee"/><stop offset="1" stop-color="#8268c4"/>
    </linearGradient>
    <linearGradient id="tube" x1="0" x2="1">
      <stop offset="0" stop-color="#e8def6" stop-opacity=".6"/><stop offset=".35" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#d7c7ef" stop-opacity=".6"/>
    </linearGradient>
    <g id="bBody">
      <path d="M-58,0 C-66,0 -66,-8 -66,-14 L-66,-196 C-66,-234 -24,-244 -22,-262 L-22,-286 L22,-286 L22,-262 C24,-244 66,-234 66,-196 L66,-14 C66,-8 66,0 58,0 Z" fill="url(#glass)" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>
      <path d="M-58,-5 C-60,-5 -60,-9 -60,-12 L-60,-188 L60,-188 L60,-12 C60,-9 60,-5 58,-5 Z" fill="url(#liquid)" opacity=".88"/>
      <path d="M-60,-188 L60,-188 L60,-182 L-60,-182 Z" fill="#fff" opacity=".45"/>
      <path d="M-22,-270 H22 M-22,-276 H22 M-22,-282 H22" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>
      <rect x="-56" y="-226" width="8" height="210" rx="4" fill="#fff" opacity=".55"/>
      <rect x="46" y="-210" width="4" height="190" rx="2" fill="#fff" opacity=".4"/>
      <rect x="-15" y="-176" width="30" height="148" rx="1.5" fill="#f6eff6"/>
      <text transform="translate(5,-102) rotate(-90)" text-anchor="middle" font-family="Cormorant, Georgia, serif" font-size="17" letter-spacing="3.5" fill="#5a4565">LAVANDA</text>
      <ellipse cx="0" cy="-3" rx="58" ry="5" fill="#fff" opacity=".35"/>
    </g>
    <g id="bCap">
      <rect x="-25" y="-334" width="50" height="52" rx="4" fill="url(#silver)"/>
      <path d="M-25,-322 H25" stroke="#fff" stroke-opacity=".5"/>
      <path d="M-18,-332 C-21,-362 -22,-394 0,-404 C22,-394 21,-362 18,-332 Z" fill="url(#bulb)"/>
      <path d="M-10,-342 C-12,-368 -11,-386 -2,-394" stroke="#fff" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/>
    </g>
    <g id="bPip">
      <path d="M-6,-334 L6,-334 L6,-118 L2.5,-100 L-2.5,-100 L-6,-118 Z" fill="url(#tube)"/>
      <path d="M-3.5,-240 L3.5,-240 L3.5,-118 L1.5,-104 L-1.5,-104 L-3.5,-118 Z" fill="#b48ae6" opacity=".8"/>
    </g>
    <g id="mini"><use href="#bBody"/><use href="#bCap"/></g>
  </defs></svg>`;

  // Header text turns white over these frames, as on the reference page.
  const TONES = innerWidth / innerHeight >= 1
    ? {tl: [434, 530], tn: [434, 501], tp: [434, 520]}
    : {tl: [449, 525], tn: [449, 514], tp: [449, 514]};

  // Side-view camera: world point (x, y) at the screen centre, scale s. [wide, tall]
  const CAM = [
    {f: 0,   x: 800, y: [585, 610], s: [1.36, 1.05]},
    {f: 120, x: 800, y: [560, 590], s: [1.6, 1.2]},
    {f: 220, x: 800, y: [420, 440], s: [1.6, 1.5]},
    {f: 290, x: 800, y: [355, 380], s: [2.2, 2.0]},
    {f: 415, x: 800, y: [355, 380], s: [2.2, 2.0]},
    {f: 455, x: 730, y: [600, 610], s: [1.5, 1.3]},
    {f: 520, x: 760, y: [700, 700], s: [2.2, 2.0]}
  ];

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
  function key(list, f, m) {
    let i = 0;
    while (i < list.length - 2 && f >= list[i + 1].f) i++;
    const A = list[i], B = list[i + 1], e = smooth(A.f, B.f, f), o = {};
    for (const n in A) if (n !== 'f') o[n] = Array.isArray(A[n]) ? lerp(A[n][m], B[n][m], e) : lerp(A[n], B[n], e);
    return o;
  }

  let svg, E = {}, vx0 = 0, vw = 1600;

  function mount(el) {
    svg = el;
    document.body.insertAdjacentHTML('afterbegin', DEFS);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // lavender rows converge on the horizon
    let rows = '', bush = '', tips = '';
    for (let i = -64; i <= 64; i++) {
      const xt = VX + i * 5, xb = VX + i * 300;
      rows += `<polygon points="${xt - 1.8},${HZ} ${xt + 1.8},${HZ} ${xb + 105},1700 ${xb - 105},1700"/>`;
    }
    for (let i = -34; i <= 34; i++) for (let k = 1; k <= 16; k++) {
      const t = (k / 16) ** 1.8, y = HZ + t * (1300 - HZ);
      const x = VX + i * (5 + t * 295) + (rnd() - .5) * t * 60;
      const rx = 1.2 + t * 34, ry = .8 + t * 18;
      bush += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/>`;
      if (t > .08) tips += `<ellipse cx="${(x + (rnd() - .5) * rx).toFixed(1)}" cy="${(y - ry * .7).toFixed(1)}" rx="${(rx * .45).toFixed(1)}" ry="${(ry * .35).toFixed(1)}"/>`;
    }
    let clouds = '';
    [[150, 70, 520, 46], [900, 40, 620, 54], [620, 150, 420, 26], [1450, 110, 520, 40], [-300, 130, 560, 36], [1900, 70, 520, 44], [1150, 200, 380, 18], [300, 230, 300, 14]]
      .forEach(([x, y, rx, ry]) => { clouds += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/><ellipse cx="${x + 30}" cy="${y + ry * .5}" rx="${rx * .8}" ry="${ry * .45}" fill="url(#cloudLit)"/>`; });
    let trees = '';
    [[1180, 9], [1215, 13], [1250, 10], [1300, 15], [1340, 11], [1390, 12], [260, 10], [300, 13], [340, 9], [1700, 12], [1740, 9], [-150, 12]]
      .forEach(([x, r]) => { trees += `<circle cx="${x}" cy="${HZ - r * .6}" r="${r}"/>`; });
    let stalks = '';
    for (let s = 0; s < 16; s++) {
      const x = 360 + rnd() * 160 + (s > 9 ? 760 : 0), h = 120 + rnd() * 140, lean = (rnd() - .5) * 40;
      stalks += `<path d="M${x.toFixed(1)},1000 q${(lean / 2).toFixed(1)},${(-h / 2).toFixed(1)} ${lean.toFixed(1)},${(-h).toFixed(1)}" stroke="#4d5a3a" stroke-width="2.5" fill="none"/>`;
      for (let b = 0; b < 9; b++) stalks += `<ellipse cx="${(x + lean * (1 - b * .03)).toFixed(1)}" cy="${(1000 - h + b * 7).toFixed(1)}" rx="${(3.5 + b * .2).toFixed(1)}" ry="5" fill="${b % 2 ? '#8457b0' : '#a77bd2'}"/>`;
    }

    svg.innerHTML = `
    <defs>
      <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="-300" x2="0" y2="${HZ + 20}">
        <stop id="sk0" offset="0"/><stop id="sk1" offset=".55"/><stop id="sk2" offset=".9"/><stop id="sk3" offset="1"/>
      </linearGradient>
      <radialGradient id="sunGlow"><stop offset="0" stop-color="#ffe2c2" stop-opacity=".95"/><stop offset=".3" stop-color="#ffcfa8" stop-opacity=".5"/><stop offset="1" stop-color="#ffc79f" stop-opacity="0"/></radialGradient>
      <linearGradient id="cloudLit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6cdb9" stop-opacity="0"/><stop offset="1" stop-color="#f8d2bc" stop-opacity=".55"/></linearGradient>
      <linearGradient id="rowG" gradientUnits="userSpaceOnUse" x1="0" y1="${HZ}" x2="0" y2="1300">
        <stop offset="0" stop-color="#a685ab"/><stop offset=".08" stop-color="#8a5c9a"/><stop offset=".35" stop-color="#6c3a86"/><stop offset="1" stop-color="#4f2266"/>
      </linearGradient>
      <linearGradient id="soilG" gradientUnits="userSpaceOnUse" x1="0" y1="${HZ}" x2="0" y2="1300">
        <stop offset="0" stop-color="#a88a99"/><stop offset=".1" stop-color="#7a5465"/><stop offset="1" stop-color="#3a2230"/>
      </linearGradient>
      <linearGradient id="bushG" gradientUnits="userSpaceOnUse" x1="0" y1="${HZ}" x2="0" y2="1300">
        <stop offset="0" stop-color="#a985b8"/><stop offset=".15" stop-color="#8450ad"/><stop offset="1" stop-color="#5a2488"/>
      </linearGradient>
      <linearGradient id="tipG" gradientUnits="userSpaceOnUse" x1="0" y1="${HZ}" x2="0" y2="1300">
        <stop offset="0" stop-color="#ecc6d2"/><stop offset=".2" stop-color="#cf9fe8"/><stop offset="1" stop-color="#b47ee2"/>
      </linearGradient>
      <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5c9b4" stop-opacity=".55"/><stop offset="1" stop-color="#f5c9b4" stop-opacity="0"/></linearGradient>
      <linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9ddd6"/><stop offset=".5" stop-color="#cdbdb6"/><stop offset="1" stop-color="#a6948f"/></linearGradient>
      <linearGradient id="stoneSide" x1="0" x2="1"><stop offset="0" stop-color="#9c8a88"/><stop offset=".35" stop-color="#cdbcb4"/><stop offset=".7" stop-color="#b6a39d"/><stop offset="1" stop-color="#7f6d6d"/></linearGradient>
      <radialGradient id="water" cx=".5" cy=".4"><stop offset="0" stop-color="#f7ece9"/><stop offset=".7" stop-color="#e4d3df"/><stop offset="1" stop-color="#bba5bf"/></radialGradient>
      <clipPath id="waterClip"><ellipse cx="${BX}" cy="${BY + 4}" rx="352" ry="72"/></clipPath>
      <radialGradient id="pool" cx=".45" cy=".5" r=".75"><stop offset="0" stop-color="#d9c6ea"/><stop offset=".55" stop-color="#c9b1dd"/><stop offset="1" stop-color="#e8c3cc"/></radialGradient>
      <radialGradient id="ink"><stop offset="0" stop-color="#7d2fc0" stop-opacity=".95"/><stop offset=".45" stop-color="#9d55d8" stop-opacity=".6"/><stop offset="1" stop-color="#b98ae6" stop-opacity="0"/></radialGradient>
      <radialGradient id="warm" cx=".8" cy=".2" r=".9"><stop offset="0" stop-color="#ffd7c0" stop-opacity=".55"/><stop offset="1" stop-color="#ffd7c0" stop-opacity="0"/></radialGradient>
      <linearGradient id="letter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a3f2"/><stop offset=".45" stop-color="#a476e0"/><stop offset="1" stop-color="#7e48c4"/></linearGradient>
      <linearGradient id="rimG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6d6d0"/><stop offset=".5" stop-color="#cdb8b4"/><stop offset="1" stop-color="#b19c9c"/></linearGradient>
      <clipPath id="wclip"><rect id="wrect" x="0" y="0" width="0" height="2000"/></clipPath>
    </defs>

    <g id="side">
      <g id="cam">
        <rect x="-3000" y="-1500" width="7600" height="${HZ + 1520}" fill="url(#sky)"/>
        <circle cx="980" cy="${HZ - 20}" r="620" fill="url(#sunGlow)"/>
        <g fill="#b796a6" opacity=".55">${clouds}</g>
        <path d="M-3000,${HZ + 4} L-3000,${HZ - 22} C-2000,${HZ - 40} -1200,${HZ - 18} -500,${HZ - 30} C0,${HZ - 40} 400,${HZ - 14} 800,${HZ - 26} C1200,${HZ - 36} 1700,${HZ - 12} 2300,${HZ - 28} C3000,${HZ - 40} 3800,${HZ - 20} 4600,${HZ - 24} L4600,${HZ + 4} Z" fill="#b99aaa" opacity=".8"/>
        <path d="M-3000,${HZ + 4} L-3000,${HZ - 8} C-1600,${HZ - 16} -400,${HZ - 4} 600,${HZ - 12} C1500,${HZ - 18} 2600,${HZ - 4} 4600,${HZ - 10} L4600,${HZ + 4} Z" fill="#a17f95"/>
        <g fill="#6a4a5b">${trees}</g>
        <rect x="-3000" y="${HZ}" width="7600" height="1400" fill="url(#soilG)"/>
        <g fill="url(#rowG)">${rows}</g>
        <g fill="url(#bushG)">${bush}</g>
        <g fill="url(#tipG)" opacity=".85">${tips}</g>
        <rect x="-3000" y="${HZ - 30}" width="7600" height="140" fill="url(#haze)"/>
        <rect id="warmth" x="-3000" y="-1500" width="7600" height="3200" fill="#ffc9a8" opacity="0"/>

        <g>
          <ellipse cx="${BX}" cy="${BY + 180}" rx="450" ry="46" fill="#2a1530" opacity=".35"/>
          <path d="M${BX - 402},${BY + 4} L${BX - 396},${BY + 130} C${BX - 360},${BY + 196} ${BX + 360},${BY + 196} ${BX + 396},${BY + 130} L${BX + 402},${BY + 4} Z" fill="url(#stoneSide)"/>
          <ellipse cx="${BX}" cy="${BY + 4}" rx="402" ry="98" fill="url(#stone)"/>
          <ellipse cx="${BX}" cy="${BY + 2}" rx="362" ry="80" fill="#a7958f"/>
          <ellipse cx="${BX}" cy="${BY + 4}" rx="358" ry="76" fill="none" stroke="#f3ebe6" stroke-opacity=".6" stroke-width="3"/>
          <ellipse cx="${BX}" cy="${BY + 8}" rx="352" ry="72" fill="url(#water)"/>
          <path d="M${BX - 350},${BY + 4} A352,72 0 0 1 ${BX + 350},${BY + 4}" fill="none" stroke="#8c7a78" stroke-opacity=".35" stroke-width="10"/>
          <g clip-path="url(#waterClip)">
            <use id="refl" href="#bBody" opacity=".25"/>
            <g id="ripS" fill="none" stroke="#fff" stroke-width="2"></g>
          </g>
        </g>
        <g id="bottle"><use href="#bBody"/></g>
        <g id="drop">
          <use id="dpip" href="#bPip"/>
          <use href="#bCap"/>
          <path id="dd" d="M0,-12 C5,-3 8,2 8,6 A8,8 0 1 1 -8,6 C-8,2 -5,-3 0,-12Z" fill="#c9a9f0" stroke="#fff" stroke-opacity=".8"/>
        </g>
        <g>${stalks}</g>
      </g>
    </g>

    <g id="top" opacity="0">
      <rect x="-3000" y="-200" width="7600" height="1400" fill="url(#pool)"/>
      <rect x="-3000" y="-200" width="7600" height="1400" fill="url(#warm)"/>
      <g id="tRip" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"></g>
      <circle id="inkC" r="0" fill="url(#ink)"/>
      <g id="words" clip-path="url(#wclip)" font-family="Cormorant, Georgia, serif" font-style="italic" font-weight="500" text-anchor="middle">
        <g fill="#6a3a9e" opacity=".35" transform="translate(5,9)"><text>Softer</text><text>&amp; calmer</text><text>skin</text></g>
        <g fill="url(#letter)" stroke="#f6eeff" stroke-width="2.5"><text>Softer</text><text>&amp; calmer</text><text>skin</text></g>
        <g fill="#fff" opacity=".35" transform="translate(-2,-4)"><text>Softer</text><text>&amp; calmer</text><text>skin</text></g>
      </g>
      <g id="tBottle">
        <circle r="128" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>
        <circle r="112" fill="#b392dc" opacity=".45"/>
        <circle r="70" fill="none" stroke="#e6dcef" stroke-width="16" opacity=".9"/>
        <circle r="70" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>
        <circle r="56" fill="#8f63c8" opacity=".75"/>
        <circle r="40" fill="#b896e6" opacity=".8"/>
        <path d="M-96,-60 A112,112 0 0 1 40,-104" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".7"/>
      </g>
      <g id="tDrop"><use href="#bPip" transform="scale(1.4)"/><use href="#bCap" transform="scale(1.4)"/></g>
      <ellipse id="rim" fill="none" stroke="url(#rimG)" stroke-width="260"/>
      <ellipse id="rim2" fill="none" stroke="#9c8391" stroke-opacity=".55" stroke-width="14"/>
    </g>`;

    const q = id => svg.querySelector('#' + id);
    for (const id of ['sk0', 'sk1', 'sk2', 'sk3', 'cam', 'bottle', 'refl', 'drop', 'dpip', 'dd', 'ripS', 'warmth', 'side', 'top', 'tRip',
      'inkC', 'words', 'wrect', 'tBottle', 'tDrop', 'rim', 'rim2']) E[id] = q(id);
    E.ripS.innerHTML = [0, 1, 2, 3].map(() => '<ellipse/>').join('');
    E.tRip.innerHTML = Array.from({length: 7}, () => '<circle/>').join('');
  }

  function fit() {
    vw = 1000 * innerWidth / innerHeight;
    vx0 = VX - vw / 2;
    svg.setAttribute('viewBox', `${vx0.toFixed(1)} 0 ${vw.toFixed(1)} 1000`);
  }

  function draw(f, tall) {
    const m = tall ? 1 : 0;

    /* ----- side view ----- */
    const c = key(CAM, f, m);
    E.cam.setAttribute('transform', `translate(${VX},500) scale(${c.s.toFixed(4)}) translate(${(-c.x).toFixed(1)},${(-c.y).toFixed(1)})`);

    const glow = smooth(240, 300, f) * (1 - smooth(410, 450, f));
    E.sk0.setAttribute('stop-color', mixc('#8f7c92', '#e2a9a5', glow));
    E.sk1.setAttribute('stop-color', mixc('#c99ca7', '#f6bda9', glow));
    E.sk2.setAttribute('stop-color', mixc('#f0bfa5', '#fdd2b5', glow));
    E.sk3.setAttribute('stop-color', mixc('#f8d1b4', '#ffe0c4', glow));
    E.warmth.setAttribute('opacity', (glow * .12).toFixed(3));

    // dropper lifts out (140-235), bottle slides away (250-300), dropper comes down over the water (420-462)
    const lift = smooth(140, 235, f) * 208 - smooth(420, 462, f) * 150;
    const bx = BX - smooth(250, 300, f) * 230 + smooth(415, 455, f) * 30;
    E.bottle.setAttribute('transform', `translate(${bx.toFixed(1)},${BY})`);
    E.refl.setAttribute('transform', `translate(${bx.toFixed(1)},${BY + 8}) scale(1,-.42)`);
    E.drop.setAttribute('transform', `translate(${BX},${(BY - lift).toFixed(1)})`);
    E.dpip.setAttribute('opacity', lift > 4 ? 1 : 0);

    // drops form at the tip and fall (298-340, 344-386); one lands in the water (440-460)
    let dy = 0, dop = 0, ds = 0;
    for (const a of [298, 344]) if (f >= a && f < a + 42) {
      const g = clamp((f - a) / 28), fall = clamp((f - a - 28) / 14);
      ds = .3 + g * .7; dop = 1; dy = fall * fall * 700;
    }
    if (f >= 440 && f < 462) {
      const fall = clamp((f - 448) / 12);
      ds = .6 + clamp((f - 440) / 8) * .4; dop = fall < 1 ? 1 : 0; dy = fall * fall * 150;
    }
    E.dd.setAttribute('transform', `translate(0,${(-92 + dy).toFixed(1)}) scale(${ds.toFixed(3)})`);
    E.dd.setAttribute('opacity', dop);

    // ripples: slow ones round the bottle, then rings where the drop lands
    [...E.ripS.children].forEach((r, i) => {
      const hit = f >= 460 ? clamp((f - 460 - i * 6) / 40) : -1;
      const t = hit >= 0 ? hit : (f / 60 + i / 4) % 1;
      r.setAttribute('cx', (hit >= 0 ? BX : bx).toFixed(1));
      r.setAttribute('cy', BY + 2);
      r.setAttribute('rx', (40 + t * 220).toFixed(1));
      r.setAttribute('ry', (8 + t * 46).toFixed(1));
      r.setAttribute('opacity', ((1 - t) * (hit >= 0 ? .9 : .45)).toFixed(3));
    });

    /* ----- crossfade to the top-down water view ----- */
    const td = smooth(456, 494, f);
    E.side.setAttribute('opacity', (1 - td).toFixed(3));
    E.top.setAttribute('opacity', td.toFixed(3));
    E.side.style.display = td >= 1 ? 'none' : '';
    E.top.style.display = td <= 0 ? 'none' : '';
    if (td <= 0) return;

    const cx = vx0 + vw / 2;
    const zoom = 1 + smooth(480, 870, f) * .12;
    E.top.setAttribute('transform', `translate(${cx.toFixed(1)},500) scale(${zoom.toFixed(4)}) translate(${(-cx).toFixed(1)},-500)`);
    const tbx = tall ? cx : vx0 + vw * .2, tby = tall ? 190 : 500;
    E.tBottle.setAttribute('transform', `translate(${tbx.toFixed(1)},${tby}) scale(${tall ? .9 : 1.15})`);

    // the dropper comes in from the top, lets a drop go, then leaves
    const px = tall ? cx : vx0 + vw * .55, py = tall ? 560 : 520;
    const dIn = smooth(470, 505, f) * (1 - smooth(560, 600, f));
    E.tDrop.setAttribute('transform', `translate(${px.toFixed(1)},${(py - 150 - (1 - dIn) * 500).toFixed(1)})`);
    E.tDrop.setAttribute('opacity', dIn.toFixed(3));
    const spread = smooth(540, 640, f);
    E.inkC.setAttribute('cx', px.toFixed(1));
    E.inkC.setAttribute('cy', py);
    E.inkC.setAttribute('r', (spread * (tall ? 160 : 230)).toFixed(1));
    E.inkC.setAttribute('opacity', (1 - smooth(680, 760, f) * .7).toFixed(3));
    [...E.tRip.children].forEach((r, i) => {
      const t = (((f - 520) / 90 + i / 7) % 1 + 1) % 1;
      r.setAttribute('cx', px.toFixed(1));
      r.setAttribute('cy', py);
      r.setAttribute('r', (20 + t * (tall ? 420 : 620)).toFixed(1));
      r.setAttribute('opacity', (f < 520 ? 0 : (1 - t) * .55).toFixed(3));
    });

    // liquid lettering writes itself across the water
    const size = tall ? 104 : 190, lx = tall ? cx : vx0 + vw * .63, ly = tall ? 520 : 320, gap = tall ? 112 : 175;
    E.words.querySelectorAll('text').forEach((w, j) => {
      const i = j % 3;
      w.setAttribute('x', (lx + (i === 2 ? size * .6 : i === 0 ? -size * .2 : 0)).toFixed(1));
      w.setAttribute('y', (ly + i * gap).toFixed(1));
      w.setAttribute('font-size', size);
    });
    E.wrect.setAttribute('x', (lx - size * 3).toFixed(1));
    E.wrect.setAttribute('width', (smooth(640, 800, f) * size * 6).toFixed(1));
    E.words.setAttribute('opacity', smooth(640, 670, f).toFixed(3));

    for (const [el, rx, ry] of [[E.rim, vw * .5 + 260, 760], [E.rim2, vw * .5 + 132, 632]]) {
      el.setAttribute('cx', cx.toFixed(1)); el.setAttribute('cy', 500);
      el.setAttribute('rx', rx.toFixed(1)); el.setAttribute('ry', ry);
    }
  }

  return {mount, fit, draw, TONES, DEFS};
})();
