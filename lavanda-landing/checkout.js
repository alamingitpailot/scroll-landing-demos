/* Lavanda bag and three-step demo checkout: bag, delivery, payment.
   Demo only: nothing is sent anywhere, and the card fields take only the test card
   ("Use the test card"), so no real card number can be typed in. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const money = n => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(n);

const SHIPPING = [
  {id: 'std', label: 'Standard', note: '3 to 5 business days', price: 0},
  {id: 'exp', label: 'Express', note: 'Next business day', price: 12}
];
const SAMPLE = {email: 'alex@example.com', name: 'Alex Morgan', address: '24 Lavender Lane', city: 'Portland', zip: '97205', country: 'US',
  card: '4242 4242 4242 4242', exp: '12/29', cvc: '123'};
const NOTE = 'Ships in 1 to 2 business days. Free returns within 30 days.';

const I = {
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 21s-7-6.3-7-11.5a7 7 0 0 1 14 0C19 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  flip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
  nfc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 7.5a6 6 0 0 1 0 9M11.5 5a10 10 0 0 1 0 14M15 3a14 14 0 0 1 0 18"/></svg>'
};
const thumb = '<svg viewBox="-150 -560 300 590" aria-hidden="true"><use href="#mini"/></svg>';

// products come from the shop cards
const PRODUCTS = {};
$$('.item[data-sku]').forEach(el => {
  PRODUCTS[el.dataset.sku] = {name: el.dataset.name, price: +el.dataset.price, note: el.dataset.note};
});

let bag = [], shipId = 'std';
const count = () => bag.reduce((s, l) => s + l.qty, 0);
const subtotal = () => bag.reduce((s, l) => s + PRODUCTS[l.sku].price * l.qty, 0);
const shipCost = () => (SHIPPING.find(s => s.id === shipId) || SHIPPING[0]).price;

/* ---------- markup ---------- */
const bagBtn = $('#bagbtn');
const scrim = document.createElement('div');
scrim.className = 'co-scrim';
const bagEl = document.createElement('aside');
bagEl.className = 'co-bag';
bagEl.setAttribute('aria-label', 'Your bag');
bagEl.inert = true;
bagEl.innerHTML = `<header><h2>Your bag<small class="co-n"></small></h2><button type="button" class="co-x" aria-label="Close bag">${I.x}</button></header>
  <div class="co-lines"></div>
  <footer><div class="co-row"><span>Subtotal</span><strong class="co-sub-t"></strong></div>
    <div class="co-row"><span>Delivery</span><span>Complimentary</span></div>
    <button type="button" class="co-cta co-go">Checkout ${I.arrow}</button></footer>`;
const co = document.createElement('div');
co.className = 'co';
co.setAttribute('role', 'dialog');
co.setAttribute('aria-modal', 'true');
co.setAttribute('aria-label', 'Checkout');
co.inert = true;
co.innerHTML = `<div class="co-panel">
  <div class="co-top">
    <div class="co-brand"><b>lavanda</b><em>Secure checkout</em></div>
    <div style="display:flex;align-items:center">
      <ol class="co-steps">
        <li class="done"><i>${I.tick}</i><span>Bag</span></li>
        <li><i>2</i><span>Delivery</span></li>
        <li><i>3</i><span>Payment</span></li>
      </ol>
      <button type="button" class="co-x co-close" aria-label="Close checkout">${I.x}</button>
    </div>
  </div>
  <div class="co-body">
    <section class="co-view" data-v="delivery" hidden>
      <div>
        <h2 class="co-h">Your order</h2><p class="co-sub">${NOTE}</p>
        <div class="co-summary"><div class="co-sumlines"></div>
          <div class="co-row"><span>Subtotal</span><strong class="co-sum-sub"></strong></div>
          <div class="co-row"><span>Delivery</span><strong class="co-sum-ship"></strong></div>
          <div class="co-row total"><span>Total</span><strong class="co-sum-tot"></strong></div>
        </div>
      </div>
      <form class="co-form" novalidate data-f="delivery">
        <div class="co-f"><h2 class="co-h">Delivery</h2><p class="co-sub" style="margin-bottom:.2rem">Where should we send it?</p></div>
        <div class="co-f"><label for="co-email">Email</label><div class="co-in">${I.mail}<input id="co-email" type="email" inputmode="email" placeholder="you@example.com" autocomplete="email"></div><span class="co-err"></span></div>
        <div class="co-f"><label for="co-name">Full name</label><div class="co-in">${I.user}<input id="co-name" type="text" placeholder="First and last name" autocomplete="name"></div><span class="co-err"></span></div>
        <div class="co-f"><label for="co-addr">Address</label><div class="co-in">${I.pin}<input id="co-addr" type="text" placeholder="Street and number" autocomplete="street-address"></div><span class="co-err"></span></div>
        <div class="co-f half"><label for="co-city">City</label><div class="co-in"><input id="co-city" type="text" placeholder="City" autocomplete="address-level2"></div><span class="co-err"></span></div>
        <div class="co-f half"><label for="co-zip">Postcode</label><div class="co-in"><input id="co-zip" type="text" placeholder="Postcode" autocomplete="postal-code"></div><span class="co-err"></span></div>
        <div class="co-f"><label for="co-country">Country</label><div class="co-in"><select id="co-country" autocomplete="country">
          <option value="US">United States</option><option value="GB">United Kingdom</option><option value="CA">Canada</option>
          <option value="AU">Australia</option><option value="FR">France</option><option value="DE">Germany</option>
          <option value="ES">Spain</option><option value="IT">Italy</option><option value="AE">United Arab Emirates</option>
          <option value="JP">Japan</option></select></div></div>
        <div class="co-ship">${SHIPPING.map((s, i) => `<label class="co-opt"><input type="radio" name="co-ship" id="co-ship-${s.id}" value="${s.id}"${i ? '' : ' checked'}>
          <span>${s.label}<small>${s.note}</small></span><b>${s.price ? money(s.price) : 'Free'}</b></label>`).join('')}</div>
        <div class="co-actions"><button type="submit" class="co-cta">Continue to payment ${I.arrow}</button>
          <p class="co-demo" style="margin:.9rem auto 0">Demo store: <button type="button" class="co-fill-d">fill in sample details</button></p></div>
      </form>
    </section>
    <section class="co-view" data-v="payment" hidden>
      <div class="co-cardside">
        <div class="co-stage">
          <div class="co-halo"><i></i><s></s></div><div class="co-glow"></div><div class="co-ring"><i></i><s></s></div>
          <div class="co-tilt"><div class="co-card">
            <div class="co-face co-front"><div class="okfill"></div>
              <div class="r1"><span class="co-chip"></span><span class="nfc">${I.nfc}</span><span class="tier">LAVANDA</span></div>
              <div class="co-num" aria-hidden="true"></div>
              <div class="r3"><div><small>Card holder</small><div class="c-name">Your name</div></div>
                <div><small>Expires</small><div class="c-exp">MM/YY</div></div><span class="net"></span></div>
            </div>
            <div class="co-face co-rear"><div class="okfill"></div><div class="stripe"></div>
              <div class="sig"><i></i><b class="c-cvc">•••</b></div>
              <p>This card is used only to demonstrate the checkout. No payment is taken and nothing leaves this page.</p>
            </div>
          </div></div>
        </div>
        <button type="button" class="co-flipbtn">${I.flip}<span>Flip to CVC</span></button>
        <div class="co-safe"><span>${I.shield}256-bit encryption</span><span>${I.lock}PCI DSS compliant processor</span></div>
      </div>
      <form class="co-form" novalidate data-f="payment">
        <div class="co-f"><h2 class="co-h">Payment</h2><p class="co-sub" style="margin-bottom:.2rem">All transactions are secure and encrypted.</p></div>
        <div class="co-f"><label for="co-cname">Name on card</label><div class="co-in">${I.user}<input id="co-cname" type="text" placeholder="As printed on the card" autocomplete="off" spellcheck="false"></div><span class="co-err"></span></div>
        <div class="co-f"><label for="co-cnum">Card number</label><div class="co-in">${I.card}<input id="co-cnum" class="mono" type="text" placeholder="1234 5678 9012 3456" autocomplete="off" readonly><span class="brandtag"></span></div><span class="co-err"></span></div>
        <div class="co-f half"><label for="co-cexp">Expiry</label><div class="co-in">${I.cal}<input id="co-cexp" class="mono" type="text" placeholder="MM/YY" autocomplete="off" readonly></div><span class="co-err"></span></div>
        <div class="co-f half"><label for="co-ccvc">CVC</label><div class="co-in">${I.lock}<input id="co-ccvc" class="mono" type="password" placeholder="•••" autocomplete="off" readonly><button type="button" class="eye" aria-label="Show CVC">${I.eye}</button></div><span class="co-err"></span></div>
        <div class="co-total"><span>Total to pay</span><strong class="co-pay-tot"></strong></div>
        <div class="co-actions"><button type="submit" class="co-cta co-pay"></button>
          <button type="button" class="co-back">${I.back}Back to delivery</button>
          <p class="co-demo" style="margin:1rem auto 0">Demo checkout: no card is charged and nothing is sent.
            <button type="button" class="co-fill-p">Use the test card</button></p></div>
      </form>
    </section>
    <div class="co-finale" hidden><div class="co-slot"></div><div class="msg" role="status"></div></div>
  </div>
</div>`;
document.body.append(scrim, bagEl, co);

/* ---------- bag ---------- */
let bagOpen = false, coOpen = false, busy = false, openCount = 0;
function lock(on) {
  openCount = Math.max(0, openCount + (on ? 1 : -1));
  document.documentElement.style.overflow = openCount ? 'hidden' : '';
}
function openBag() {
  if (bagOpen) return;
  bagOpen = true;
  renderBag();
  scrim.classList.add('on');
  bagEl.classList.add('on');
  bagEl.inert = false;
  lock(true);
  setTimeout(() => $('.co-x', bagEl).focus({preventScroll: true}), 60);
}
function closeBag(keepScrim) {
  if (!bagOpen) return;
  bagOpen = false;
  bagEl.classList.remove('on');
  bagEl.inert = true;
  if (!keepScrim && !coOpen) scrim.classList.remove('on');
  lock(false);
  if (!keepScrim) bagBtn.focus({preventScroll: true});
}
scrim.addEventListener('click', () => { if (busy) return; if (coOpen) closeCo(); else closeBag(); });
$('.co-x', bagEl).addEventListener('click', () => closeBag());
$('.co-go', bagEl).addEventListener('click', () => { if (!bag.length) return; closeBag(true); openCo(); });
bagBtn.addEventListener('click', openBag);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !busy) { if (coOpen) closeCo(); else if (bagOpen) closeBag(); }
  if (e.key === 'Tab' && coOpen) {
    const f = $$('button,input,select,[href]', co).filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
});

function add(sku) {
  if (!PRODUCTS[sku]) return;
  const l = bag.find(x => x.sku === sku);
  l ? l.qty++ : bag.push({sku, qty: 1});
  badge(true);
  setTimeout(openBag, RM ? 0 : 260);
}
$$('[data-co-add]').forEach(b => b.addEventListener('click', () => add(b.closest('[data-sku]').dataset.sku)));

function badge(bump) {
  const n = count();
  $('b', bagBtn).textContent = n;
  bagBtn.setAttribute('aria-label', `Open bag, ${n} item${n === 1 ? '' : 's'}`);
  bagBtn.classList.toggle('has', n > 0);
  if (bump) { bagBtn.classList.remove('bump'); void bagBtn.offsetWidth; bagBtn.classList.add('bump'); }
}
function lineHTML(l, editable) {
  const p = PRODUCTS[l.sku];
  return `<div class="co-line" data-l="${esc(l.sku)}"><div class="th">${thumb}</div>
    <div><h3>${esc(p.name)}</h3><p>${esc(p.note)}</p>
    ${editable ? `<div class="co-qty"><button type="button" data-q="-1" aria-label="One less">−</button><span>${l.qty}</span><button type="button" data-q="1" aria-label="One more">+</button></div>` : `<p>Qty ${l.qty}</p>`}</div>
    <div class="amt">${money(p.price * l.qty)}${editable ? '<button type="button" class="rm">Remove</button>' : ''}</div></div>`;
}
function renderBag() {
  const n = count();
  $('.co-n', bagEl).textContent = n ? `${n} item${n > 1 ? 's' : ''}` : '';
  $('.co-lines', bagEl).innerHTML = bag.length ? bag.map(l => lineHTML(l, true)).join('') : '<p class="co-empty">Your bag is empty.</p>';
  $('.co-sub-t', bagEl).textContent = money(subtotal());
  $('.co-go', bagEl).disabled = !bag.length;
}
$('.co-lines', bagEl).addEventListener('click', e => {
  const row = e.target.closest('.co-line');
  if (!row) return;
  const l = bag.find(x => x.sku === row.dataset.l);
  if (!l) return;
  if (e.target.closest('.rm')) bag = bag.filter(x => x !== l);
  else {
    const q = e.target.closest('[data-q]');
    if (!q) return;
    l.qty += +q.dataset.q;
    if (l.qty < 1) bag = bag.filter(x => x !== l);
  }
  badge(false);
  renderBag();
});

/* ---------- checkout ---------- */
const body = $('.co-body', co), finale = $('.co-finale', co), msg = $('.msg', finale);
function step(name) {
  $$('.co-view', co).forEach(v => {
    const on = v.dataset.v === name;
    v.hidden = !on;
    if (on) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  });
  const order = ['bag', 'delivery', 'payment'], k = order.indexOf(name);
  $$('.co-steps li', co).forEach((li, i) => {
    li.classList.toggle('done', i < k);
    li.classList.toggle('now', i === k);
    $('i', li).innerHTML = i < k ? I.tick : String(i + 1);
  });
  body.scrollTop = 0;
  const first = $(`.co-view[data-v="${name}"] input`, co);
  if (first && !matchMedia('(pointer:coarse)').matches) setTimeout(() => first.focus({preventScroll: true}), 350);
}
function totals() {
  const sub = subtotal(), sh = shipCost();
  $('.co-sumlines', co).innerHTML = bag.map(l => lineHTML(l, false)).join('');
  $('.co-sum-sub', co).textContent = money(sub);
  $('.co-sum-ship', co).textContent = sh ? money(sh) : 'Free';
  $('.co-sum-tot', co).textContent = money(sub + sh);
  $('.co-pay-tot', co).textContent = money(sub + sh);
  $('.co-pay', co).innerHTML = `Pay ${money(sub + sh)} now ${I.arrow}`;
}
function openCo() {
  if (coOpen) return;
  coOpen = true;
  reset();
  totals();
  step('delivery');
  scrim.classList.add('on');
  co.classList.add('on');
  co.inert = false;
  lock(true);
}
function closeCo() {
  if (!coOpen || busy) return;
  coOpen = false;
  co.classList.remove('on');
  co.inert = true;
  scrim.classList.remove('on');
  lock(false);
  bagBtn.focus({preventScroll: true});
}
$('.co-close', co).addEventListener('click', closeCo);
$$('input[name="co-ship"]', co).forEach(r => r.addEventListener('change', () => { shipId = r.value; totals(); }));

function mark(input, text) {
  const f = input.closest('.co-f'), box = input.closest('.co-in'), er = f && $('.co-err', f);
  box && box.classList.toggle('bad', !!text);
  if (er) er.textContent = text || '';
  return !text;
}
$$('.co-in input', co).forEach(i => i.addEventListener('input', () => mark(i, '')));
const val = id => $('#' + id, co).value.trim();
$('[data-f="delivery"]', co).addEventListener('submit', e => {
  e.preventDefault();
  const ok = [
    mark($('#co-email', co), /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('co-email')) ? '' : 'Enter a valid email'),
    mark($('#co-name', co), val('co-name').length > 1 ? '' : 'Enter your name'),
    mark($('#co-addr', co), val('co-addr').length > 3 ? '' : 'Enter your address'),
    mark($('#co-city', co), val('co-city') ? '' : 'Required'),
    mark($('#co-zip', co), val('co-zip') ? '' : 'Required')
  ].every(Boolean);
  if (!ok) return;
  const cn = $('#co-cname', co);
  if (!cn.value) { cn.value = val('co-name'); cn.dispatchEvent(new Event('input')); }
  step('payment');
});
$('.co-back', co).addEventListener('click', () => step('delivery'));

const stage = $('.co-stage', co), tilt = $('.co-tilt', co), card = $('.co-card', co);
const numEl = $('.co-num', co), netEl = $('.net', co), tagEl = $('.brandtag', co);
const cnum = $('#co-cnum', co), cexp = $('#co-cexp', co), ccvc = $('#co-ccvc', co), cname = $('#co-cname', co);
let shownDigits = '';
function paintNumber(d) {
  let html = [], i = 0;
  [4, 4, 4, 4].forEach(n => {
    let chunk = '';
    for (let k = 0; k < n; k++, i++) {
      const ch = d[i], isNew = ch && shownDigits[i] !== ch;
      chunk += `<span${isNew ? ' class="pop"' : ''}>${ch || '•'}</span>`;
    }
    html.push(chunk);
  });
  numEl.innerHTML = html.join('<span>&nbsp;</span>');
  shownDigits = d;
  const visa = /^4/.test(d);
  netEl.textContent = visa ? 'VISA' : '';
  tagEl.textContent = visa ? 'VISA' : '';
}
cnum.addEventListener('input', () => paintNumber(cnum.value.replace(/\D/g, '').slice(0, 16)));
cexp.addEventListener('input', () => { $('.c-exp', co).textContent = cexp.value || 'MM/YY'; });
cname.addEventListener('input', () => { $('.c-name', co).textContent = cname.value.trim() || 'Your name'; });
ccvc.addEventListener('input', () => { $('.c-cvc', co).textContent = ccvc.value ? '•'.repeat(ccvc.value.length) : '•••'; });
$('.eye', co).addEventListener('click', () => { ccvc.type = ccvc.type === 'password' ? 'text' : 'password'; });
let flipped = false, pinned = false;
function setFlip(v) {
  flipped = v;
  card.classList.toggle('flip', v);
  $('.co-flipbtn span', co).textContent = v ? 'Show front' : 'Flip to CVC';
}
ccvc.addEventListener('focus', () => setFlip(true));
ccvc.addEventListener('blur', () => { if (!pinned) setFlip(false); });
$('.co-flipbtn', co).addEventListener('click', () => { pinned = !flipped; setFlip(!flipped); });
// the card fields are read-only: pressing on one points to the test card
[cnum, cexp, ccvc].forEach(i => i.addEventListener('click', () => {
  if (!i.value) mark(i, 'Use the test card below');
}));
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !RM) {
  let raf = 0, tx = 0, ty = 0;
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - .5) * 2;
    ty = ((e.clientY - r.top) / r.height - .5) * 2;
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      tilt.style.transform = `rotateY(${tx * 9}deg) rotateX(${-ty * 7}deg)`;
      stage.style.setProperty('--sheen', `${tx * 40}%`);
    });
  }, {passive: true});
  stage.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
}
function validCard() {
  const ok = cnum.value === SAMPLE.card && cexp.value === SAMPLE.exp && ccvc.value === SAMPLE.cvc;
  return [
    mark(cname, cname.value.trim().length > 1 ? '' : 'Enter the name on the card'),
    mark(cnum, ok ? '' : 'Use the test card below'),
    mark(cexp, ok ? '' : ' '),
    mark(ccvc, ok ? '' : ' ')
  ].every(Boolean);
}
$('[data-f="payment"]', co).addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || !validCard()) return;
  busy = true;
  pinned = false;
  setFlip(false);
  tilt.style.transform = '';
  const total = subtotal() + shipCost(), orderNo = 'LAV-' + String(Math.floor(1e3 + Math.random() * 9e3));
  if (document.activeElement) document.activeElement.blur();
  body.scrollTop = 0;
  body.classList.add('leaving');
  await wait(RM ? 0 : 380);
  const r0 = stage.getBoundingClientRect();
  body.style.minHeight = body.offsetHeight + 'px';
  finale.hidden = false;
  $('.co-slot', finale).appendChild(stage);
  $$('.co-view', co).forEach(v => v.hidden = true);
  const r1 = stage.getBoundingClientRect();
  const sx = r0.width / r1.width, dx = r0.left - r1.left, dy = r0.top - r1.top;
  stage.style.transformOrigin = '0 0';
  stage.style.transform = `translate(${dx}px,${dy}px) scale(${sx})`;
  void stage.offsetWidth;
  stage.style.transition = RM ? 'none' : 'transform .95s cubic-bezier(.16,1,.3,1)';
  stage.style.transform = '';
  await wait(RM ? 0 : 700);
  stage.classList.add('busy');
  msg.innerHTML = '<div class="co-spin"></div><h3>Processing secure transaction…</h3><p>Please keep this window open.</p>';
  msg.classList.add('on');
  await wait(RM ? 600 : 2300);
  stage.classList.add('ok');
  $$('.co-steps li', co).forEach(li => { li.classList.add('done'); li.classList.remove('now'); $('i', li).innerHTML = I.tick; });
  msg.classList.remove('on');
  await wait(RM ? 0 : 260);
  msg.innerHTML = `<svg class="co-check" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><path d="M15 24.5l6 6L33 18"/></svg>
    <h3>Payment successful</h3>
    <p>Order <strong>${orderNo}</strong> for <strong>${money(total)}</strong> is confirmed.<br>A receipt is on its way to ${esc(val('co-email') || 'your inbox')}.</p>
    <p>Demo only: nothing was charged or sent.</p>
    <button type="button" class="co-cta co-done">Continue exploring ${I.arrow}</button>`;
  msg.classList.add('on');
  bag = [];
  badge(false);
  $('.co-done', msg).addEventListener('click', () => { busy = false; closeCo(); });
  setTimeout(() => { const d = $('.co-done', msg); d && d.focus({preventScroll: true}); }, 900);
  busy = false;
  stage.classList.remove('busy');
});
function reset() {
  body.classList.remove('leaving');
  body.style.minHeight = '';
  msg.classList.remove('on');
  msg.innerHTML = '';
  finale.hidden = true;
  stage.classList.remove('busy', 'ok');
  stage.style.transform = '';
  stage.style.transition = '';
  stage.style.transformOrigin = '';
  $('.co-cardside', co).prepend(stage);
  [cnum, cexp, ccvc].forEach(i => { i.value = ''; mark(i, ''); });
  ccvc.type = 'password';
  paintNumber('');
  $('.c-exp', co).textContent = 'MM/YY';
  $('.c-cvc', co).textContent = '•••';
  setFlip(false);
  pinned = false;
}
async function type(input, text, ms) {
  input.focus({preventScroll: true});
  input.value = '';
  for (const ch of text) { input.value += ch; input.dispatchEvent(new Event('input')); await wait(RM ? 0 : ms); }
}
async function fillDelivery() {
  const S = SAMPLE, t = 26;
  await type($('#co-email', co), S.email, t);
  await type($('#co-name', co), S.name, t);
  await type($('#co-addr', co), S.address, t);
  await type($('#co-city', co), S.city, t);
  await type($('#co-zip', co), S.zip, t);
  $('#co-country', co).value = S.country;
}
async function fillPayment() {
  if (!cname.value) { cname.value = val('co-name') || SAMPLE.name; cname.dispatchEvent(new Event('input')); }
  await type(cnum, SAMPLE.card, 55);
  await type(cexp, SAMPLE.exp, 90);
  await type(ccvc, SAMPLE.cvc, 140);
  await wait(RM ? 0 : 500);
  ccvc.blur();
}
$('.co-fill-d', co).addEventListener('click', fillDelivery);
$('.co-fill-p', co).addEventListener('click', fillPayment);

/* ---------- keep the bag and the delivery fields through a page update ---------- */
const FIELDS = ['co-email', 'co-name', 'co-addr', 'co-city', 'co-zip', 'co-country'];
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({bag, shipId, d: Object.fromEntries(FIELDS.map(id => [id, $('#' + id, co).value]))}));
const boot = d => {
  d = d || {};
  bag = Array.isArray(d.bag) ? d.bag.filter(l => l && PRODUCTS[l.sku] && l.qty > 0).map(l => ({sku: l.sku, qty: Math.min(99, l.qty | 0)})) : [];
  shipId = SHIPPING.some(s => s.id === d.shipId) ? d.shipId : 'std';
  $('#co-ship-' + shipId, co).checked = true;
  if (d.d) FIELDS.forEach(id => { if (typeof d.d[id] === 'string') $('#' + id, co).value = d.d[id]; });
  badge(false);
  renderBag();
};
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
