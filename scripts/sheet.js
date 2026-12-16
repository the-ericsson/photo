// The index: a contact sheet bent like a print on a drum (or a list of records), marked up with a red pencil.
import { indexHTML, sheetHTML } from '../lib/prints.js';
import { viewer } from './viewer.js';
import { loadLocal } from './local.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frames = JSON.parse($('#frames').textContent);
let local = [];
const all = () => [...local, ...frames];
const grid = $('#grid'), list = $('#list');
let mode = 'grid';
const opener = (id) => $(`#${mode} [data-open="${CSS.escape(id)}"]`);

const v = viewer({
  list: all,
  source: (id) => opener(id)?.querySelector('img'),
  shown(id, stepped) { if (stepped) opener(id)?.closest('li').scrollIntoView({ block: 'center' }); },
});

/* ---------- Grid or list ---------- */
function setMode(m, remember = true) {
  mode = m === 'list' ? 'list' : 'grid';
  grid.hidden = mode !== 'grid';
  list.hidden = mode !== 'list';
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === mode));
  if (remember) {
    try { localStorage.setItem('index-view', mode); } catch {}
    const u = new URL(location.href);
    if (mode === 'list') u.searchParams.set('view', 'list'); else u.searchParams.delete('view');
    history.replaceState(null, '', u);
  }
  measure();
  kick();
}
$('.switch').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setMode(b.dataset.view); });

/* ---------- Each frame wipes up into its hairline square once its file has loaded ---------- */
function arm(root) {
  root.querySelectorAll('.cell').forEach((c, k) => {
    const img = c.querySelector('img'), done = () => c.classList.add('in');
    img.style.transitionDelay = `${(k % 6) * 45}ms`;
    if (img.complete && img.naturalWidth) requestAnimationFrame(done);
    else img.addEventListener('load', done, { once: true });
  });
}

/* ---------- The drum: the sheet curves away top and bottom, more while it moves ---------- */
let cells = [], vel = 0, lastY = scrollY, bend = 0, raf = 0;
const born = performance.now();
function measure() {
  cells = grid.hidden || reduce.matches ? [] : [...grid.querySelectorAll('.cs > li')].map((li) => {
    const r = li.getBoundingClientRect();
    return { el: li.firstElementChild, x: r.left + r.width / 2, y: r.top + scrollY + r.height / 2 };
  });
}
function frame(now) {
  raf = 0;
  if (!cells.length) return;
  const H = innerHeight, W = innerWidth, dy = scrollY - lastY;
  lastY = scrollY;
  vel += (dy - vel) * 0.25;
  // Curvature in units of one screen height: gentle at rest, deeper with speed, and deepest as the page first opens.
  const intro = Math.max(0, 1 - (now - born) / 1600);
  const want = 0.5 + Math.min(1, Math.abs(vel) / 45) * 0.75 + intro ** 3 * 1.8;
  bend += (want - bend) * (want > bend ? 0.2 : 0.08);
  const R = H / bend, Rx = W * 2.4;
  for (const c of cells) {
    const s = c.y - scrollY - H / 2;
    if (Math.abs(s) > H * 1.3) continue;
    const t = c.x - W / 2, a = clamp(s / R, -1.3, 1.3), b = t / Rx;
    const yy = R * Math.sin(a) - s, xx = Rx * Math.sin(b) - t, z = R * (Math.cos(a) - 1) + Rx * (Math.cos(b) - 1);
    c.el.style.transform = `perspective(1100px) translate3d(${xx.toFixed(1)}px, ${yy.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${(-a).toFixed(4)}rad) rotateY(${b.toFixed(4)}rad)`;
  }
  if (Math.abs(vel) > 0.05 || Math.abs(want - bend) > 0.001 || intro > 0) raf = requestAnimationFrame(frame);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
addEventListener('scroll', kick, { passive: true });

/* ---------- The red pencil: a cursor, the line it leaves, and a loop around the print you are on ---------- */
if (matchMedia('(pointer: fine)').matches && !reduce.matches) {
  const cv = $('#trail'), g = cv.getContext('2d'), pen = $('#pencil'), LIFE = 650;
  document.documentElement.classList.add('pen');
  let pts = [], dpr = 1, praf = 0;
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  fit();
  addEventListener('resize', fit);
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pen.style.transform = `translate3d(${e.clientX - 1}px, ${e.clientY - 1}px, 0)`;
    pen.classList.remove('out');
    pen.classList.toggle('on', !!e.target.closest?.('.cell, .row, a, button'));
    const l = pts[pts.length - 1];
    if (!l || Math.hypot(e.clientX - l.x, e.clientY - l.y) > 2) pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (!praf) praf = requestAnimationFrame(draw);
  });
  document.documentElement.addEventListener('pointerleave', () => pen.classList.add('out'));
  function draw(now) {
    praf = 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    pts = pts.filter((p) => now - p.t < LIFE);
    g.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], k = 1 - (now - b.t) / LIFE;
      // Coloured pencil: a firm core, and a fainter edge just off it where the lead skips on the paper.
      g.strokeStyle = `rgba(215, 38, 30, ${(k * 0.85).toFixed(3)})`;
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = `rgba(215, 38, 30, ${(k * 0.3).toFixed(3)})`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(a.x + 0.9, a.y + 0.6); g.lineTo(b.x + 0.9, b.y + 0.6); g.stroke();
    }
    if (pts.length) praf = requestAnimationFrame(draw);
  }
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function mark(cell) {
  if (cell.querySelector('.mark')) return;
  const ph = cell.querySelector('.ph'), img = ph.querySelector('img');
  // The print sits at its true shape inside the square, so loop the picture, not the square.
  const box = ph.offsetWidth, r = img.getAttribute('width') / img.getAttribute('height');
  const w = r >= 1 ? box : box * r, h = r >= 1 ? box / r : box;
  const cx = ph.offsetLeft + box / 2, cy = ph.offsetTop + ph.offsetHeight / 2;
  const rx = w / 2 + 9, ry = h / 2 + 9, a0 = -2.4 + rnd() * 0.6, turns = 1.1 + rnd() * 0.08, wob = rnd() * 6;
  let d = '';
  for (let i = 0; i <= 56; i++) {
    const u = i / 56, a = a0 + u * turns * Math.PI * 2;
    // A hand loop, never a true ellipse: it wobbles, and comes round a little wider than it started.
    const k = 1 + Math.sin(a * 2 + wob) * 0.03 + u * 0.05;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`;
  }
  cell.insertAdjacentHTML('beforeend', `<svg class="mark" width="${cell.offsetWidth}" height="${cell.offsetHeight}" aria-hidden="true"><path pathLength="1" style="stroke-dashoffset:1" d="${d}"/></svg>`);
  const p = cell.lastElementChild.firstElementChild;
  requestAnimationFrame(() => requestAnimationFrame(() => p.style.removeProperty('stroke-dashoffset')));
}
grid.addEventListener('pointerover', (e) => { const c = e.target.closest('.cell'); if (c) mark(c); });
grid.addEventListener('focusin', (e) => { const c = e.target.closest('.cell'); if (c) mark(c); });

/* ---------- Start ---------- */
arm(grid);
let saved = null;
try { saved = localStorage.getItem('index-view'); } catch {}
setMode(new URLSearchParams(location.search).get('view') || saved || 'grid', false);
loadLocal().then((l) => {
  if (l.length) {
    local = l;
    const roll = { key: 'yours', local: true, month: 'Kept in this browser', frames: local };
    grid.insertAdjacentHTML('afterbegin', sheetHTML([roll]));
    list.insertAdjacentHTML('afterbegin', indexHTML([roll]).replace('class="roll"', 'class="roll yours"'));
    arm(grid.querySelector('.sroll.yours'));
    measure();
    kick();
  }
  v.fromHash();
});
let resizeT;
addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { grid.querySelectorAll('.mark').forEach((m) => m.remove()); measure(); kick(); }, 80);
});
document.fonts?.ready.then(() => { measure(); kick(); });
