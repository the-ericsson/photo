// The drying line: scroll walks it, the walk swings the prints, and an acrylic magnifier rides over it.
import { printHTML, tagHTML } from '../lib/prints.js';
import { viewer } from './viewer.js';
import { loadLocal, prepare, save, toFrame, number } from './local.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const frames = JSON.parse($('#frames').textContent);
let local = [];
const all = () => [...local, ...frames];
const byId = (id) => all().find((f) => f.id === id);
const walk = $('#prints'), stage = $('#stage'), line = $('#line'), wirePath = $('#wire path'), nameEl = $('#name'), meta = $('#meta'), count = $('#count'), hd = $('#hd');
const loupe = $('#loupe'), lensView = $('#lensView');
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
  if (!lens.moved) {
    const t = nameEl.firstChild, k = Math.max(0, t.data.indexOf('i')), rg = document.createRange();
    rg.setStart(t, k); rg.setEnd(t, k + 1);
    const g = rg.getBoundingClientRect(), ls = parseFloat(getComputedStyle(nameEl).letterSpacing) || 0;
    // The range's width already has the negative letter-spacing taken off; add it back to centre on the glyph itself.
    lens.fx = (g.left + (g.width - ls) / 2 - sb.left) / W;
    lens.fy = (g.top + g.height * TITTLE - sb.top) / H;
  }
  lensBuild();
}

/* ---------- The magnifier: a live copy of the wall at 1.9x, inside a thick acrylic lens ---------- */
const K = 1.9;
// Height of the i's dot in Rozha One, as a share of the glyph's box from its top (measured from the rendered glyph).
const TITTLE = 0.284;
const lens = { d: 200, fx: 0, fy: 0, top: 0, x: 0, y: 0, els: [], wire: null, name: null, moved: false };
function lensBuild() {
  const copy = (el) => { const c = el.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); return c; };
  const w = copy($('#wire')), l = copy(line), m = copy(meta), n = copy(nameEl);
  l.removeAttribute('aria-label');
  l.querySelectorAll('button').forEach((b) => { b.tabIndex = -1; b.removeAttribute('aria-label'); });
  // Sharper files for the magnified copy.
  l.querySelectorAll('img').forEach((img) => { img.sizes = `${Math.ceil(parseFloat(img.sizes) * K)}px`; });
  lensView.replaceChildren(w, l, m, n);
  lensView.style.width = `${W}px`;
  lensView.style.height = `${H}px`;
  lens.wire = w.querySelector('path');
  lens.els = [...l.children].map((li) => li.firstElementChild);
  placeLens();
}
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
    // Native lazy loading misses absolutely placed prints; load each one as the line brings it near.
    if (it.f && !it.loaded && px < W * 2) {
      it.loaded = true;
      it.el.querySelector('img').loading = 'eager';
      const ci = c?.querySelector('img');
      if (ci) ci.loading = 'eager';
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
    if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { press = null; return; } // a vertical swipe is a scroll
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
    line.querySelector('.hint-item').insertAdjacentHTML('afterend', (tagHTML(roll) + local.map((f) => printHTML(f, true)).join('')).replace(/class="item/g, 'class="item yours'));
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

/* ---------- Start ---------- */
collect();
hang();
kick();
loadLocal().then((l) => { if (l.length) { local = l; hangLocal(); } v.fromHash(); });
let resizeT;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { hang(); kick(); }, 80); });
document.fonts?.ready.then(() => { hang(); kick(); });
