// The drying line: scroll walks it, the walk swings the prints, and an acrylic magnifier rides over it.
import { printHTML, tagHTML } from '../lib/prints.js';
import { viewer, guide } from './viewer.js';
import { intro, iDot, K } from './intro.js';
import { loadLocal, prepare, save, toFrame, number } from './local.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const frames = JSON.parse($('#frames').textContent);
let local = [];
const all = () => [...local, ...frames];
const byId = (id) => all().find((f) => f.id === id);
const walk = $('#prints'), stage = $('#stage'), line = $('#line'), wirePath = $('#wire path'), nameEl = $('#name'), meta = $('#meta'), count = $('#count'), hd = $('#hd');
const loupe = $('#loupe'), lensView = $('#lensView'), tcap = $('#tcap');
const printEl = (id) => line.querySelector(`.print[data-id="${CSS.escape(id)}"]`);
const itemOf = (id) => items.find((i) => i.el === printEl(id));

/* ---------- Hanging: every size and place comes from the viewport ---------- */
let items = [], W = 0, H = 0, Y0 = 0, S0 = 0, travel = 0, walkTop = 0;

function collect() {
  const old = new Map(items.map((it) => [it.el, it]));
  items = [...line.children].map((li) => {
    const el = li.firstElementChild;
    const f = el.classList.contains('print') ? byId(el.dataset.id) : null;
    // A fresh print arrives with a little swing, so the line reads as hung, not printed.
    return old.get(el) || { li, el, f, th: 0, om: reduce.matches ? 0 : (Math.random() - 0.5) * 0.7, x: 0, w: 0, h: 0, L: 1, drag: null };
  });
}

function hang() {
  W = innerWidth; H = stage.clientHeight;
  const mobile = W < 700;
  // The name first: fitted edge to edge, never taller than about a third of the wall.
  nameEl.style.fontSize = '100px';
  const size = Math.min((100 * (W - (mobile ? 16 : 32))) / nameEl.offsetWidth, (H * 0.34) / 0.86);
  nameEl.style.fontSize = `${size.toFixed(1)}px`;
  const nameTop = H - nameEl.offsetHeight;
  const gapMeta = mobile ? 8 : 16;
  meta.style.bottom = `${H - nameTop + gapMeta}px`;
  const metaTop = nameTop - gapMeta - meta.offsetHeight;
  const hdBottom = hd.offsetTop + hd.offsetHeight;
  Y0 = mobile ? hdBottom + 52 : Math.max(hdBottom + 46, H * 0.15);
  S0 = mobile ? 14 : 26;
  const budget = clamp(metaTop - Y0 - 60, 150, mobile ? H * 0.46 : Math.min(430, H * 0.5));
  const maxW = mobile ? W * 0.84 : W * 0.36;
  const gap = mobile ? 30 : 60;
  let x = mobile ? 24 : Math.round(W * 0.06);
  for (const it of items) {
    if (it.f) {
      const r = it.f.w / it.f.h;
      // The paper's white border is 3% a side and 4% at the foot, so its height is image plus border.
      let h = budget * (r >= 2 ? 0.42 : r >= 1.2 ? 0.66 : r > 0.9 ? 0.8 : 1);
      let w = h / (0.94 / r + 0.07);
      if (w > maxW) { w = maxW; h = w * (0.94 / r + 0.07); }
      it.w = w; it.h = h; it.L = h * 0.56;
      it.el.querySelector('.paper').style.width = `${w.toFixed(1)}px`;
      it.el.querySelector('img').sizes = `${Math.ceil(w)}px`;
    } else {
      it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; it.L = it.h * 0.7;
    }
    it.x = x + it.w / 2;
    x += it.w + gap;
  }
  // When the prints come out shorter than the room allows (landscapes on a phone), lower the line into the gap.
  const tallest = Math.max(...items.map((it) => it.h));
  Y0 += Math.max(0, (metaTop - Y0 - 60 - tallest) * 0.45);
  travel = Math.max(0, x - gap + (mobile ? 24 : W * 0.06) - W);
  walk.style.height = `${H + travel}px`;
  walkTop = walk.getBoundingClientRect().top + scrollY;
  // The magnifier keeps its place as a share of the wall; until the visitor moves it, it rests on the dot of the i in the name.
  lens.d = mobile ? 118 : clamp(W * 0.13, 150, 230);
  loupe.style.setProperty('--d', `${lens.d}px`);
  lens.top = hdBottom + lens.d / 2 + 8;
  const sb = stage.getBoundingClientRect(), nb = nameEl.getBoundingClientRect();
  lens.name = { l: nb.left - sb.left, t: nb.top - sb.top, r: nb.right - sb.left, b: nb.bottom - sb.top };
  if (!lens.moved) restOnI();
  lensBuild();
}
// The glass's resting place: on the dot of the i in the name, as a share of the wall.
function restOnI() {
  const sb = stage.getBoundingClientRect(), dot = iDot(nameEl);
  lens.fx = (dot.x - sb.left) / W;
  lens.fy = (dot.y - sb.top) / H;
}

/* ---------- The magnifier: a live copy of the wall at K (--zoom in line.css), inside a thick acrylic lens ---------- */
const lens = { d: 200, fx: 0, fy: 0, top: 0, x: 0, y: 0, els: [], wire: null, name: null, moved: false };
// Copies are made in a document with no window, where images never fetch; each copied image then shows the file its
// wall image already has, so the glass downloads nothing of its own (a plain clone would fetch every print at once).
const inert = document.implementation.createHTMLDocument('');
const imgs = (n) => (n.nodeType !== 1 ? [] : n.tagName === 'IMG' ? [n] : [...n.querySelectorAll('img')]);
const reuse = (img, c) => { if (img.complete && img.currentSrc) c.src = img.currentSrc; else c.removeAttribute('src'); };
const copy = (el) => {
  const c = inert.importNode(el, true);
  if (c.nodeType === 1) { c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); }
  const real = imgs(el);
  imgs(c).forEach((img, i) => { img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.alt = ''; reuse(real[i], img); });
  return c;
};
// Each wall element and its copy in the glass; changes to the wall are mirrored into the copy as they happen.
const twins = new Map();
function twinOf(node) {
  const path = [];
  while (node && !twins.has(node)) { const p = node.parentNode; if (!p) return null; path.push([...p.childNodes].indexOf(node)); node = p; }
  let c = node && twins.get(node);
  for (let i = path.length; c && i--;) c = c.childNodes[path[i]];
  return c;
}
const mirror = new MutationObserver((muts) => {
  for (const m of muts) {
    // Prints added or removed: the glass needs a fresh copy of the line.
    if (m.type === 'childList' && line.contains(m.target)) return lensBuild();
    const c = twinOf(m.target);
    if (!c) continue;
    if (m.type === 'characterData') c.data = m.target.data;
    else if (m.type === 'childList') c.replaceChildren(...[...m.target.childNodes].map(copy));
    else if (m.target.hasAttribute(m.attributeName)) c.setAttribute(m.attributeName, m.target.getAttribute(m.attributeName));
    else c.removeAttribute(m.attributeName);
  }
});
// Inline styles and the wire's path are written to both every frame, so only text, nodes and classes are watched.
for (const el of [$('#wire'), line, meta, nameEl]) mirror.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] });
function lensBuild() {
  mirror.takeRecords();
  const src = [$('#wire'), line, meta, nameEl];
  const copies = src.map(copy), [w, l, m] = copies;
  // The name's copy is a plain div, so the page keeps a single h1.
  const n = copies[3] = Object.assign(document.createElement('div'), { className: nameEl.className });
  n.style.cssText = nameEl.style.cssText;
  n.append(...copy(nameEl).childNodes);
  twins.clear();
  src.forEach((s, i) => twins.set(s, copies[i]));
  l.removeAttribute('aria-label');
  l.querySelectorAll('button').forEach((b) => { b.tabIndex = -1; b.removeAttribute('aria-label'); });
  lensView.replaceChildren(w, l, m, n);
  lensView.style.width = `${W}px`;
  lensView.style.height = `${H}px`;
  lens.wire = w.querySelector('path');
  lens.els = [...l.children].map((li) => li.firstElementChild);
  placeLens();
}
// A wall print finishing its load (or switching file on resize) hands that file to its copy.
line.addEventListener('load', (e) => { const c = e.target.tagName === 'IMG' && twinOf(e.target); if (c) reuse(e.target, c); }, true);
function placeLens() {
  const r = lens.d / 2;
  lens.x = clamp(lens.fx * W, r, W - r);
  lens.y = clamp(lens.fy * H, lens.top, H - r * 0.6);
  loupe.style.transform = `translate3d(${(lens.x - r).toFixed(1)}px, ${(lens.y - r).toFixed(1)}px, 0)`;
  lensView.style.transform = `translate3d(${(r - lens.x * K).toFixed(1)}px, ${(r - lens.y * K).toFixed(1)}px, 0) scale(${K})`;
  // Over the name, the name in the glass turns red.
  const n = lens.name;
  loupe.classList.toggle('on-name', Math.hypot(lens.x - clamp(lens.x, n.l, n.r), lens.y - clamp(lens.y, n.t, n.b)) < r);
}
function moveLens(x, y) { lens.moved = true; lens.fx = x / W; lens.fy = y / H; placeLens(); }
// Whatever the lens shows at a point is the print hanging under it.
function openUnder(cx, cy) {
  const hit = document.elementsFromPoint(cx, cy).find((n) => n.closest?.('#lensView .print'));
  const id = hit?.closest('.print').dataset.id;
  if (id) v.open(id, printEl(id));
}
let held = null;
loupe.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  e.preventDefault();
  held = { x: e.clientX, y: e.clientY, lx: lens.x, ly: lens.y, moved: false, id: e.pointerId };
  loupe.setPointerCapture(e.pointerId);
  loupe.classList.add('held');
});
loupe.addEventListener('pointermove', (e) => {
  if (!held || e.pointerId !== held.id) return;
  const dx = e.clientX - held.x, dy = e.clientY - held.y;
  if (!held.moved && Math.hypot(dx, dy) < 4) return;
  held.moved = true;
  moveLens(held.lx + dx, held.ly + dy);
});
const drop = (e) => {
  if (!held) return;
  const tapped = !held.moved && e.type === 'pointerup';
  held = null;
  loupe.classList.remove('held');
  if (tapped) openUnder(e.clientX, e.clientY);
};
loupe.addEventListener('pointerup', drop);
loupe.addEventListener('pointercancel', drop);
loupe.addEventListener('keydown', (e) => {
  const d = e.shiftKey ? 48 : 16, k = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
  if (k) { e.preventDefault(); moveLens(lens.x + k[0], lens.y + k[1]); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = stage.getBoundingClientRect(); openUnder(r.left + lens.x, r.top + lens.y); }
});

/* ---------- Physics: scroll walks the line, and the walk swings the prints ---------- */
let o = 0, ov = 0, b = 0, bv = 0, raf = 0, last = 0, counted = '';
// Pull is capped: a fling of the scroll wheel should sway the line, not throw prints sideways.
const G = 3400, COUPLE = 0.4, DAMP = 1.1, PULL = 2600;
const target = () => clamp(scrollY - walkTop, 0, travel);
// The wire is one quadratic curve; a clip sits on it wherever its print is.
const wireY = (px) => { const t = clamp((px + 40) / (W + 80), 0, 1); return Y0 + 4 * (S0 + b) * t * (1 - t); };

function frame(now) {
  raf = 0;
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000)); last = now;
  const still = reduce.matches, tg = target();
  // At the end of the walk, the text above the name steps back and leaves the line and the name.
  stage.classList.toggle('end', travel > 0 && tg >= travel - 1);
  let a = 0;
  if (still) { o = tg; ov = 0; b = 0; bv = 0; }
  else {
    // Critically damped follow of the scroll: smooth travel, and an acceleration worth swinging on.
    const w0 = 7;
    a = w0 * w0 * (tg - o) - 2 * w0 * ov;
    ov += a * dt; o += ov * dt;
    // Pulling the line drags the wire down a little; it springs back when the pull stops.
    bv += (-80 * b - 8 * bv + Math.min(PULL, Math.abs(a)) * 0.06) * dt; b += bv * dt;
  }
  const wire = `M -40 ${Y0.toFixed(1)} Q ${(W / 2).toFixed(1)} ${(Y0 + 2 * (S0 + b)).toFixed(1)} ${W + 40} ${Y0.toFixed(1)}`;
  wirePath.setAttribute('d', wire);
  lens.wire?.setAttribute('d', wire);
  let energy = Math.abs(ov) * 0.05 + Math.abs(tg - o) + Math.abs(bv) + Math.abs(b) * 0.2;
  const seen = [];
  items.forEach((it, k) => {
    const px = it.x - o;
    if (it.drag) it.om += (90 * (it.drag.target - it.th) - 15 * it.om) * dt;
    else if (still) { it.th = 0; it.om = 0; }
    // A pendulum hung from a moving clip: gravity pulls it back, the clip's acceleration pushes it the other way.
    else it.om += (-(G / it.L) * Math.sin(it.th) - ((COUPLE * clamp(a, -PULL, PULL)) / it.L) * Math.cos(it.th) - DAMP * it.om) * dt;
    it.th = clamp(it.th + it.om * dt, -0.8, 0.8);
    energy += Math.abs(it.om) + Math.abs(it.th) * 0.5;
    const ry = clamp(it.om * 9, -26, 26);
    const tf = `translate3d(${(px - it.w / 2).toFixed(1)}px, ${(wireY(px) + 13).toFixed(1)}px, 0) perspective(1000px) rotate(${it.th.toFixed(4)}rad) rotateY(${ry.toFixed(2)}deg)`;
    it.el.style.transform = tf;
    const c = lens.els[k];
    if (c) c.style.transform = tf;
    if (it.f && px > 0 && px < W) seen.push(it.f);
    // Native lazy loading misses absolutely placed prints; load each one once the line brings it within a screen of view.
    if (it.f && !it.loaded && px + it.w / 2 > -W && px - it.w / 2 < W * 2) {
      it.loaded = true;
      it.el.querySelector('img').loading = 'eager';
    }
  });
  if (seen.length) {
    const f = seen[0], z = seen[seen.length - 1];
    const n = (x) => (x.local ? 'yours' : x.n);
    const text = `${f.local ? 'Yours' : f.month}, ${seen.length > 1 ? `prints ${n(f)} to ${n(z)}` : `print ${n(f)}`} of ${all().length}`;
    if (text !== counted) count.textContent = counted = text;
  }
  if (energy > 0.003 || items.some((it) => it.drag)) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
addEventListener('scroll', kick, { passive: true });

/* ---------- Hands on the line: brush past a print, or grab and swing it ---------- */
let brush = null;
stage.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || reduce.matches || grab || held || loupe.contains(e.target)) { brush = null; return; }
  const t = performance.now();
  if (brush) {
    const vx = clamp(((e.clientX - brush.x) / Math.max(8, t - brush.t)) * 1000, -2500, 2500);
    for (const it of items) {
      const px = it.x - o, py = wireY(px) + 13;
      if (e.clientX < px - it.w / 2 - 8 || e.clientX > px + it.w / 2 + 8 || e.clientY < py || e.clientY > py + it.h + 12) continue;
      // Brushing low on a print swings it harder than brushing near the clip.
      it.om -= vx * 0.00016 * clamp((e.clientY - py) / it.h, 0.2, 1);
      kick();
    }
  }
  brush = { x: e.clientX, t };
});
stage.addEventListener('pointerleave', () => { brush = null; });

let press = null, grab = null, dragged = false;
line.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.print, .tag');
  const it = el && items.find((i) => i.el === el);
  if (!it || e.button > 0) return;
  press = { x: e.clientX, y: e.clientY, it, id: e.pointerId };
  dragged = false;
});
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!grab) {
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) < 6) return;
    // On touch any swipe walks the line (vertical natively, sideways below); a pen swinging sideways grabs.
    if (e.pointerType === 'touch' || (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx))) { press = null; return; }
    grab = press.it; dragged = true;
    grab.drag = { target: grab.th };
    grab.el.classList.add('drag');
    try { grab.el.setPointerCapture(e.pointerId); } catch {}
  }
  const px = grab.x - o, py = wireY(px) + 13;
  grab.drag.target = clamp(-Math.atan2(e.clientX - px, Math.max(30, e.clientY - py)), -1.1, 1.1);
  kick();
});
const letGo = () => { if (grab) { grab.drag = null; grab.el.classList.remove('drag'); grab = null; kick(); } press = null; };
addEventListener('pointerup', letGo);
addEventListener('pointercancel', letGo);
// A sideways swipe walks the line too: the stage only lets the browser pan vertically, so sideways moves arrive here.
let swipe = null;
stage.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !loupe.contains(e.target)) swipe = { x: e.clientX, x0: e.clientX, id: e.pointerId }; });
addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  scrollBy(0, swipe.x - e.clientX);
  swipe.x = e.clientX;
  if (Math.abs(e.clientX - swipe.x0) > 6) dragged = true;
});
const endSwipe = (e) => { if (swipe?.id === e.pointerId) swipe = null; };
addEventListener('pointerup', endSwipe);
addEventListener('pointercancel', endSwipe);
line.addEventListener('click', (e) => {
  const el = e.target.closest('.print');
  if (!el) return;
  if (dragged) { dragged = false; return; }
  v.open(el.dataset.id, el);
});
// Tabbing to a print walks the line to it.
line.addEventListener('focusin', (e) => {
  const it = items.find((i) => i.el === e.target);
  if (!it) return;
  const px = it.x - target();
  if (px - it.w / 2 < 0 || px + it.w / 2 > W) scrollTo({ top: walkTop + clamp(it.x - W / 2, 0, travel), behavior: reduce.matches ? 'auto' : 'smooth' });
});

/* ---------- Taken down: the acrylic view ---------- */
const v = viewer({
  list: all,
  source: (id) => printEl(id)?.querySelector('img'),
  angle: (id) => itemOf(id)?.th || 0,
  shown(id, stepped) {
    line.querySelectorAll('.item.taken').forEach((li) => li.classList.remove('taken'));
    const it = itemOf(id);
    if (!it) return;
    it.li.classList.add('taken');
    // Stepping through the view walks the line behind it, so each print goes back to a clip you can see.
    if (stepped) { scrollTo(0, walkTop + clamp(it.x - W / 2, 0, travel)); o = target(); ov = 0; kick(); }
  },
  hidden(id, onScreen) {
    line.querySelectorAll('.item.taken').forEach((li) => li.classList.remove('taken'));
    const it = itemOf(id);
    // Hung back on its clip, it swings.
    if (it && onScreen && !reduce.matches) { it.om += Math.random() > 0.5 ? 1.1 : -1.1; kick(); }
  },
});

/* ---------- Your own prints: drop or pick JPEGs; this browser keeps them ---------- */
const toastEl = $('#toast');
let toastT;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('on'), 4200);
}
function hangLocal() {
  line.querySelectorAll('.item.yours').forEach((li) => li.remove());
  if (local.length) {
    number(local);
    const roll = { key: 'yours', local: true, month: 'Kept in this browser', frames: local };
    line.insertAdjacentHTML('afterbegin', (tagHTML(roll) + local.map((f) => printHTML(f, true)).join('')).replace(/class="item/g, 'class="item yours'));
  }
  collect();
  hang();
  kick();
}
async function ingest(list) {
  const jpgs = list.filter((f) => /jpe?g$/i.test(f.type) || /\.jpe?g$/i.test(f.name));
  const skipped = list.length - jpgs.length;
  if (!jpgs.length) return toast(skipped ? 'JPEG only for now. HEIC, PNG and RAW files were skipped.' : 'Nothing to hang.');
  navigator.storage?.persist?.().catch(() => {});
  let added = 0;
  for (const file of jpgs) {
    const key = `${file.name}:${file.size}:${file.lastModified}`;
    if (local.some((f) => f.key === key)) continue;
    try {
      const rec = await prepare(file, key);
      await save(rec).catch(() => toast('This browser is out of room, so that photo will not be kept.'));
      local.unshift(toFrame(rec));
      added++;
    } catch { toast(`Could not read ${file.name}. Is it a complete JPEG?`); }
  }
  hangLocal();
  if (added) {
    toast(`${added} ${added === 1 ? 'print' : 'prints'} hung at the front of the line${skipped ? `, ${skipped} skipped (JPEG only)` : ''}. Only this browser keeps them.`);
    scrollTo({ top: walkTop, behavior: reduce.matches ? 'auto' : 'smooth' });
  }
}
const file = $('#file');
$('#add').addEventListener('click', () => file.click());
file.addEventListener('change', () => { ingest([...file.files]); file.value = ''; });
const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
let depth = 0;
addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; document.body.classList.add('drag'); } });
addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; document.body.classList.remove('drag'); } });
addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  depth = 0;
  document.body.classList.remove('drag');
  ingest([...e.dataTransfer.files]);
});

/* ---------- First visit: the glass itself shows the way round, then goes back to its i ---------- */
const openedOnPrint = location.hash.length > 1;
function tour() {
  if (openedOnPrint || !$('#view').hidden || stage.getBoundingClientRect().bottom < innerHeight / 2) return;
  // Home is the i, measured afresh at the end, or wherever the visitor had already put the glass.
  const saved = lens.moved && { fx: lens.fx, fy: lens.fy }, touch = matchMedia('(hover: none)').matches;
  const home = () => { if (saved) Object.assign(lens, saved); else restOnI(); return [lens.fx * W, lens.fy * H]; };
  // The middle of each picture in view, left to right.
  const prints = () => items.filter((it) => it.f).map((it) => { const px = it.x - o; return [px, wireY(px) + 13 + it.h * 0.45]; }).filter(([x]) => x > lens.d / 2 && x < W - lens.d / 2);
  const nth = (k) => { const p = prints(); return p.length ? p[k < 0 ? p.length - 1 : Math.min(k, p.length - 1)] : [W / 2, H / 2]; };
  const x0 = W * 0.3, run = W * 0.3;
  guide({
    key: 'line-tour-done', cap: tcap, r: () => lens.d / 2,
    from: () => [lens.x, lens.y],
    stops: [
      // Along the wire, as a walk would carry it.
      { text: touch ? 'Swipe to walk the line' : 'Scroll or swipe to walk the line', at: () => [x0, wireY(x0) + lens.d * 0.4], during: (u) => { const v = (1 - Math.cos(Math.PI * u)) / 2; return [run * v, wireY(x0 + run * v) - wireY(x0)]; } },
      // A little circle, as if in a hand.
      { text: 'Drag me to look closer', at: () => nth(-1), during: (u) => [Math.sin(u * Math.PI * 4) * 14, (Math.cos(u * Math.PI * 4) - 1) * 8] },
      { text: `${touch ? 'Tap' : 'Click'} a print to take it down`, at: () => nth(0) },
    ],
    back: home,
    // The same path the glass always takes, so the view inside it stays true while it travels.
    move: (x, y) => { lens.fx = x / W; lens.fy = y / H; placeLens(); return [lens.x, lens.y]; },
    end: () => { home(); placeLens(); },
    still: () => [lens.x, lens.y],
  });
}

/* ---------- Start ---------- */
collect();
hang();
kick();
loadLocal().then((l) => { if (l.length) { local = l; hangLocal(); } v.fromHash(); });
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { hang(); kick(); }, 80); });
const fontsIn = document.fonts?.ready || Promise.resolve();
fontsIn.then(() => { hang(); kick(); });
// The opening waits for the name's font, but not for long.
// fontsIn above has already re-hung the line if the font won; if the timer won, nothing has moved since the first hang.
Promise.race([fontsIn, new Promise((r) => setTimeout(r, 1500))]).then(() => {
  intro({
    count: all().length,
    // The name's font lost the race: fade in plainly rather than swap fonts mid-animation.
    plain: !document.fonts?.check('100px "Rozha One"'),
    target: () => {
      const sb = stage.getBoundingClientRect();
      return { name: nameEl.getBoundingClientRect(), size: parseFloat(nameEl.style.fontSize), x: sb.left + lens.x, y: sb.top + lens.y, d: lens.d, onStage: sb.bottom > innerHeight / 2 };
    },
    // The line fades in already swaying, as if just hung.
    swing: () => { if (!reduce.matches) { items.forEach((it) => { it.om += (Math.random() - 0.5) * 1.4; }); kick(); } },
    // Once the loader has faded and the caption is in.
    done: () => setTimeout(tour, 900),
  });
});
