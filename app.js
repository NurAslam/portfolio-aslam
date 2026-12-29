(() => {
const Q = new URLSearchParams(location.search);
const STATIC = Q.has('static') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
gsap.registerPlugin(ScrollTrigger, SplitText, Draggable, InertiaPlugin, Flip, ScrambleTextPlugin);

/* ---------- theme toggle (Morning / Evening) ---------- */
const tg = $('#theme'), knob = tg.querySelector('i'), labels = tg.querySelectorAll('span');
tg.addEventListener('click', () => {
  const m = document.documentElement.classList.toggle('morning');
  gsap.to(knob, { xPercent: m ? 100 : 0, duration: .45, ease: 'expo.out' });
  labels[0].classList.toggle('on', !m); labels[1].classList.toggle('on', m);
});

/* ---------- ID card: real pendulum physics, grab to swing, tap to flip ---------- */
const lan = $('#lanyard'), card = $('#card'), strap = $('#strap'), clip = $('.clip'), stage = $('#stage');
if (innerWidth < 560) gsap.set(lan, { scale: Math.min(1, (innerWidth - 30) / 360), transformOrigin: '50% 0' });
gsap.set(lan, { transformOrigin: '50% 0' });
gsap.set(card, { transformPerspective: 1400 });
const setRot = gsap.quickSetter(lan, 'rotation', 'deg');
const setCardY = gsap.quickSetter([clip, card], 'y', 'px');
const setStrap = gsap.quickSetter(strap, 'scaleY');
const setRY = gsap.quickSetter(card, 'rotationY', 'deg'), setRX = gsap.quickSetter(card, 'rotationX', 'deg');
const S = { ang: 0, vel: 0, stretch: 0, flip: Q.has('flipped') ? 180 : 0, tx: 0, ty: 0, tiltX: 0, tiltY: 0 };
const K = 38, DAMP = 1.6, MAXA = 75, MAXS = 70;
let grab = null, sleeping = false;
const pivot = () => { const r = stage.getBoundingClientRect(); return { x: r.left + lan.offsetLeft + lan.offsetWidth / 2, y: r.top + lan.offsetTop + gsap.getProperty(lan, 'y') }; };
const angleAt = (x, y, p) => -Math.atan2(x - p.x, Math.max(1, y - p.y)) * 180 / Math.PI;
function render() {
  setRot(S.ang); setCardY(S.stretch); setStrap(1 + S.stretch / 180);
  setRY(S.flip + S.tiltY); setRX(S.tiltX);
}
function tick(_, dt) {
  dt = Math.min(dt, 40) / 1000;
  if (!grab) {
    S.vel += (-K * S.ang - DAMP * S.vel) * dt;
    S.ang += S.vel * dt;
    S.stretch += (0 - S.stretch) * Math.min(1, dt * 14);
  }
  S.tiltX += (S.tx - S.tiltX) * Math.min(1, dt * 10);
  S.tiltY += (S.ty - S.tiltY) * Math.min(1, dt * 10);
  render();
  if (!grab && Math.abs(S.ang) < .02 && Math.abs(S.vel) < .02 && Math.abs(S.stretch) < .05 && Math.abs(S.tiltX - S.tx) < .02 && Math.abs(S.tiltY - S.ty) < .02) { S.ang = S.vel = S.stretch = 0; render(); gsap.ticker.remove(tick); sleeping = true; }
}
const wake = () => { if (sleeping || !wake.on) { gsap.ticker.add(tick); sleeping = false; wake.on = true; } };
// angular velocity in deg/s; K in 1/s^2 applied to the angle in degrees (small-angle pendulum)
S.vel = 0;
function flip() {
  gsap.to(S, { flip: S.flip >= 90 ? 0 : 180, duration: .9, ease: 'back.out(1.5)', onUpdate: () => { wake(); } });
}
card.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('a,button')) return;
  const p = pivot();
  grab = { id: e.pointerId, p, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false,
    off: angleAt(e.clientX, e.clientY, p) - S.ang, len: Math.hypot(e.clientX - p.x, e.clientY - p.y),
    lastA: S.ang, lastT: performance.now() };
  card.setPointerCapture(e.pointerId); S.vel = 0; S.tx = S.ty = 0; wake();
});
card.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) {
    if (!grab && e.pointerType === 'mouse') { const r = card.getBoundingClientRect(); S.ty = ((e.clientX - r.left) / r.width - .5) * 16; S.tx = -((e.clientY - r.top) / r.height - .5) * 12; wake(); }
    return;
  }
  if (!grab.moved && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) < 6) return;
  grab.moved = true; card.style.cursor = 'grabbing';
  const a = gsap.utils.clamp(-MAXA, MAXA, angleAt(e.clientX, e.clientY, grab.p) - grab.off);
  const now = performance.now(), dt = Math.max(8, now - grab.lastT);
  S.vel = S.vel * .5 + ((a - grab.lastA) / dt * 1000) * .5;
  grab.lastA = a; grab.lastT = now; S.ang = a;
  const pull = Math.hypot(e.clientX - grab.p.x, e.clientY - grab.p.y) - grab.len;
  S.stretch = pull > 0 ? MAXS * (1 - Math.exp(-pull / 120)) : 0;
});
function release(e) {
  if (!grab || (e && e.pointerId !== grab.id)) return;
  const tap = !grab.moved && performance.now() - grab.t0 < 400;
  if (performance.now() - grab.lastT > 80) S.vel *= .2; // held still before letting go
  S.vel = gsap.utils.clamp(-900, 900, S.vel);
  grab = null; card.style.cursor = ''; wake();
  if (tap && e && e.type === 'pointerup') flip();
}
card.addEventListener('pointerup', release);
card.addEventListener('pointercancel', release);
card.addEventListener('lostpointercapture', release);
card.addEventListener('pointerleave', () => { S.tx = S.ty = 0; wake(); });
card.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
  if (e.key === 'ArrowLeft') { S.vel -= 160; wake(); }
  if (e.key === 'ArrowRight') { S.vel += 160; wake(); }
});
card.querySelectorAll('img').forEach(i => i.draggable = false);
render(); wake();
window.__card = S;

/* ---------- work carousel: drag + inertia + snap, Flip-style expand ---------- */
const vp = $('#viewport'), wt = $('#wtrack'), cards = $$('.pcard'), cnt = $('#count'), bar = $('#wbar');
let step = 0, maxX = 0, cur = 0, moved = false;
const measure = () => { step = cards[1].offsetLeft - cards[0].offsetLeft; maxX = -(step * (cards.length - 1)); };
measure(); addEventListener('resize', () => { measure(); go(cur, 0); });
const setActive = x => {
  const i = gsap.utils.clamp(0, cards.length - 1, Math.round(-x / step));
  if (i !== cur || !cnt.dataset.init) { cur = i; cnt.dataset.init = 1; cnt.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> / ${String(cards.length).padStart(2, '0')}`; }
  gsap.set(bar, { scaleX: (1 + (-x / step)) / cards.length });
};
const drag = Draggable.create(wt, {
  type: 'x', trigger: vp, inertia: true, edgeResistance: .85, bounds: { minX: maxX, maxX: 0 }, minimumMovement: 6,
  snap: { x: v => Math.round(v / step) * step },
  onDrag() { setActive(this.x); tilt(this.getDirection('velocity')); }, onThrowUpdate() { setActive(this.x); },
  onThrowComplete() { gsap.to(cards, { rotation: 0, duration: .6, ease: 'power3.out' }); },
  onRelease() { gsap.to(cards, { rotation: 0, duration: .6, ease: 'power3.out' }); },
  onPress() { moved = false; }, onDragStart() { moved = true; }
})[0];
wt.addEventListener('click', e => { const c = e.target.closest('.pcard'); if (c && !moved) openItem(+c.dataset.i, c); });
function tilt(dir) { gsap.to(cards, { rotation: dir === 'left' ? 1.5 : dir === 'right' ? -1.5 : 0, duration: .3, overwrite: 'auto' }); }
function go(i, d = .8) { i = gsap.utils.clamp(0, cards.length - 1, i); gsap.to(wt, { x: -i * step, duration: d, ease: 'expo.out', onUpdate: () => { drag.update(); setActive(gsap.getProperty(wt, 'x')); } }); }
$('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => go(cur + 1);
vp.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); if (e.key === 'Enter' && e.target.classList.contains('pcard')) openItem(+e.target.dataset.i, e.target); });
setActive(0);
cards.forEach(c => {
  const o = c.querySelector('.open');
  c.addEventListener('pointerenter', () => gsap.to(o, { scale: 1, opacity: 1, duration: .3, ease: 'back.out(2)' }));
  c.addEventListener('pointerleave', () => gsap.to(o, { scale: .9, opacity: 0, duration: .2 }));
});

const det = $('#detail'), din = $('#din'); let from = null;
/* one click: a card with a case study expands into its colour and becomes the case-study page */
function openItem(i, el) { const p = window.P_DATA[i]; if (p.url) goCase(p, el); else open(i, el); }
function goCase(p, el) {
  const colour = getComputedStyle(el).backgroundColor;
  try { sessionStorage.setItem('cover', colour); } catch (e) {}
  if (STATIC) { location.href = p.url; return; }
  det.className = 'detail ' + p.c; din.innerHTML = ''; gsap.set('#dx', { opacity: 0 });
  det.style.display = 'block'; document.body.style.overflow = 'hidden';
  gsap.set(det, { clearProps: 'transform,borderRadius' });
  Flip.fit(det, el, { scale: true }); gsap.set(det, { borderRadius: 28 });
  gsap.to(det, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 0, duration: .6, ease: 'expo.inOut', onComplete: () => { location.href = p.url; } });
}
/* coming back with the browser Back button restores this page from cache: put the carousel back */
addEventListener('pageshow', e => { if (e.persisted) { det.style.display = 'none'; document.body.style.overflow = ''; gsap.set(det, { clearProps: 'transform,borderRadius' }); gsap.set('#dx', { opacity: 1 }); } });
function open(i, el) {
  const p = window.P_DATA[i]; from = el;
  det.className = 'detail ' + p.c;
  din.innerHTML = `<div class="yr">${p.yr}</div><h3>${p.t}</h3><p class="sum">${p.sum}</p><div class="flow">${p.flow.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('')}</div><div class="tags">${p.tags.map(t => `<span>${t}</span>`).join('')}</div>${p.url ? `<a class="btn" href="${p.url}" style="margin-top:30px;background:#0e100f;color:#fffce1">Read the full case study →</a>` : `<p class="soon">Full case study with architecture diagram coming soon. Shown with public or dummy details only.</p>`}`;
  det.style.display = 'block'; document.body.style.overflow = 'hidden';
  gsap.set(det, { clearProps: 'transform,borderRadius' });
  Flip.fit(det, el, { scale: true }); gsap.set(det, { borderRadius: 28 });
  gsap.set([din, '#dx'], { opacity: 0 });
  gsap.timeline()
    .to(det, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 0, duration: .75, ease: 'expo.inOut' })
    .to([din, '#dx'], { opacity: 1, duration: .3 }, '-=.15')
    .from(din.children, { y: 40, opacity: 0, stagger: .05, duration: .5, ease: 'power3.out' }, '<');
  $('#dx').focus();
}
function close() {
  if (!from) return;
  gsap.timeline({ onComplete: () => { det.style.display = 'none'; document.body.style.overflow = ''; from.focus(); from = null; } })
    .to([din, '#dx'], { opacity: 0, duration: .2 })
    .add(Flip.fit(det, from, { scale: true, duration: .65, ease: 'expo.inOut' }))
    .to(det, { borderRadius: 28, duration: .3 }, '<');
}
$('#dx').onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

/* ---------- copy email with ScrambleText ---------- */
const mail = $('#mail');
mail.addEventListener('click', () => {
  navigator.clipboard && navigator.clipboard.writeText(mail.dataset.mail);
  gsap.timeline().to(mail, { duration: .6, scrambleText: { text: 'copied to clipboard', chars: 'lowerCase', speed: .6 } })
    .to(mail, { duration: .7, delay: 1.2, scrambleText: { text: mail.dataset.mail, chars: 'lowerCase', speed: .6 } });
});

if (STATIC) return;

/* ---------- hero: rotating scramble words ---------- */
const words = ['trust.', 'verify.', 'afford.', 'rely on.'];
let w = 0; const rot = $('#rot');
gsap.from(rot, { duration: 1.1, scrambleText: { text: words[0], chars: 'lowerCase', revealDelay: .3, speed: .5 } });
gsap.delayedCall(2.6, function next() { w = (w + 1) % words.length; gsap.to(rot, { duration: 1, scrambleText: { text: words[w], chars: 'lowerCase', speed: .6 } }); gsap.delayedCall(2.6, next); });
const split = SplitText.create('#h1a', { type: 'words', wordsClass: 'hw' });
gsap.from(split.words, { yPercent: 100, opacity: 0, stagger: .06, duration: .8, ease: 'power4.out' });
gsap.from('.status,.lede,.ctas,.drag-hint', { y: 24, opacity: 0, stagger: .08, duration: .7, ease: 'power3.out', delay: .25 });
gsap.from(lan, { y: -520, duration: 1, delay: .2, ease: 'bounce.out', onComplete: () => { S.vel += 70; wake(); } });

/* ---------- marquee reacts to scroll velocity ---------- */
const track = $('#track'); track.innerHTML += track.innerHTML;
const mq = gsap.to(track, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 });
ScrollTrigger.create({ onUpdate: s => { const v = s.getVelocity(); gsap.timeline().to(mq, { timeScale: (v < 0 ? -1 : 1) * (1 + Math.min(Math.abs(v) / 250, 8)), duration: .2, overwrite: true }).to(mq, { timeScale: v < 0 ? -1 : 1, duration: 1.2 }); } });

/* ---------- scroll reveals, counters, timeline rail ---------- */
ScrollTrigger.batch('.stat,.rv,.tl', { start: 'top 90%', once: true, onEnter: b => gsap.from(b, { y: 50, opacity: 0, stagger: .08, duration: .8, ease: 'power3.out' }) });
gsap.from(cards, { x: 160, opacity: 0, stagger: .07, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: vp, start: 'top 85%', once: true } });
$$('.num[data-to]').forEach(el => { const o = { v: 0 }, to = +el.dataset.to, suf = el.dataset.suffix || '';
  gsap.to(o, { v: to, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true }, onUpdate: () => el.textContent = Math.round(o.v) + suf }); });
gsap.to('#rail', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#tline', start: 'top 70%', end: 'bottom 60%', scrub: .5 } });

/* ---------- contact: letters lift toward the cursor ---------- */
const big = $('#bigtext'); const bs = SplitText.create(big, { type: 'chars', charsClass: 'ch' });
gsap.from(bs.chars, { yPercent: 120, opacity: 0, stagger: .015, duration: .7, ease: 'power4.out', scrollTrigger: { trigger: big, start: 'top 85%', once: true } });
const lifts = bs.chars.map(c => gsap.quickTo(c, 'y', { duration: .5, ease: 'power3.out' }));
let rects = []; const cache = () => rects = bs.chars.map(c => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2 + scrollX, r.top + r.height / 2 + scrollY]; });
big.addEventListener('pointerenter', cache);
big.addEventListener('pointermove', e => { const x = e.pageX, y = e.pageY; rects.forEach(([cx, cy], i) => { const d = Math.hypot(cx - x, cy - y); lifts[i](d < 180 ? -(1 - d / 180) * 38 : 0); }); });
big.addEventListener('pointerleave', () => lifts.forEach(f => f(0)));
})();
