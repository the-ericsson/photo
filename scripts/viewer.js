// Taken down, a print becomes a face-mounted acrylic block: it tilts with the pointer, turns over to its
// aluminium back where its record is engraved, and a scroll turns it edge-on to bring up the next print.
import { esc, day } from '../lib/prints.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const pad = (n) => String(n).padStart(2, '0');

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/**
 * A first-visit tour, shown once per browser (localStorage key): a glass glides to each stop with a caption beside
 * it, then to back(). Any pointerdown, wheel, key or resize ends it at once. move(x, y) places the glass and may return
 * where it really went; end() puts everything back; under reduced motion one still caption sits by still().
 * Stops are { text, at(): [x, y], during?(u): [dx, dy] }. Returns a function that ends it.
 */
export function guide({ key, stops, from, back, move, end, cap, r, still }) {
  try { if (localStorage.getItem(key)) return () => {}; } catch {}
  const skips = ['pointerdown', 'wheel', 'keydown', 'resize'];
  let live = true, raf = 0, timer = 0;
  // Beside the glass: right if it fits, else left, else above or below.
  const place = ([x, y]) => {
    const R = r(), w = cap.offsetWidth, h = cap.offsetHeight, P = cap.offsetParent, W = P?.clientWidth || innerWidth, H = P?.clientHeight || innerHeight;
    let left = x + R + 12, top = y - h / 2;
    if (left + w > W - 12) left = x - R - 12 - w;
    if (left < 12) { left = Math.min(Math.max(12, x - w / 2), W - 12 - w); top = y + R + 10 + h > H - 12 ? y - R - 10 - h : y + R + 10; }
    cap.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(12, Math.min(top, H - h - 12)))}px)`;
  };
  const say = (text, at) => { if (text) { cap.textContent = text; place(at); } cap.classList.toggle('on', !!text); };
  const stop = () => {
    if (!live) return;
    live = false;
    cancelAnimationFrame(raf); clearTimeout(timer);
    skips.forEach((t) => removeEventListener(t, stop, true));
    try { localStorage.setItem(key, '1'); } catch {}
    say('');
    end();
  };
  skips.forEach((t) => addEventListener(t, stop, { capture: true, passive: true }));
  if (reduce.matches) { say(stops.map((s) => s.text).join('. ') + '.', still()); timer = setTimeout(stop, 6000); return stop; }
  const GLIDE = 750, STAY = 1150, plan = [...stops, { at: back }];
  let k = 0, said = -1, a = from(), b = plan[0].at(), t0 = performance.now();
  const step = (now) => {
    const e = now - t0, s = plan[k];
    let p;
    if (e < GLIDE) { const v = ease(e / GLIDE); p = [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; }
    else if (!s.text) return stop();
    else {
      const u = Math.min(1, (e - GLIDE) / STAY), d = s.during?.(u) || [0, 0];
      p = [b[0] + d[0], b[1] + d[1]];
      if (said !== k) { said = k; say(s.text, p); }
      if (e >= GLIDE + STAY) { k++; a = p; b = plan[k].at(); t0 = now; say(''); }
    }
    const q = move(...p) || p;
    if (cap.classList.contains('on')) place(q);
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return stop;
}

/**
 * list(): every print in order. source(id): the image on the page a print comes from and goes back to.
 * angle(id): its swing on the line. shown(id, stepped) and hidden(id, onScreen) let the page follow along.
 */
export function viewer({ list, source, angle = () => 0, shown = () => {}, hidden = () => {} }) {
  const view = $('#view'), bg = $('#vbg'), stage = $('#vstage'), box = $('#vbox'), block = $('#vblock'), shade = $('#vshade'), sheet = $('#sheet'), main = $('#main');
  const vturn = $('#vturn'), vclose = $('#vclose');
  let cur = null, opener = null, busy = false, over = false, closing = false;

  // The block fills the stage at the print's own shape; acrylic about 4.5% of its width thick.
  function size(f) {
    const r = f.w / f.h;
    const W = Math.min(stage.clientWidth * 0.9, stage.clientHeight * 0.84 * r, 1500);
    return [Math.round(W), Math.round(W / r), Math.round(Math.max(10, Math.min(30, W * 0.045)))];
  }

  function build(f) {
    const [W, H, T] = size(f), t = T / 2, s = esc(f.src), e = f.exif;
    const edge = (w, h, tf, more) => `<div class="face edge" style="width:${w}px;height:${h}px;transform:${tf};background-image:url('${s}');${more}"></div>`;
    box.style.width = `${W}px`;
    box.style.height = `${H}px`;
    Object.assign(shade.style, { width: `${W * 1.04}px`, height: `${Math.max(30, H * 0.16)}px`, marginLeft: `${-W * 0.52}px`, marginTop: `${H / 2 + 14}px` });
    const gps = e.gps ? `<a href="https://www.openstreetmap.org/?mlat=${e.gps.lat}&amp;mlon=${e.gps.lon}#map=13/${e.gps.lat}/${e.gps.lon}">${esc(e.gps.label)}</a>` : null;
    // The whole record, engraved on the back: the front shows the print alone.
    const rows = [
      ['Camera', esc(e.camera)], ['Lens', esc(e.lens)],
      ['Focal length', e.focal && esc(e.focal35 ? `${e.focal} (${e.focal35})` : e.focal)],
      ['Aperture', esc(e.aperture)], ['Shutter', esc(e.shutter)], ['ISO', esc(e.iso?.replace('ISO ', ''))],
      ['Exposure comp.', esc(e.bias)], ['Flash', esc(e.flash)],
      ['Date', esc(day(e.date))], ['Time', esc(e.date?.hm)], ['Location', gps],
      ['Size', `${f.w} &times; ${f.h} px, ${f.fmt}`], ['File', esc(f.file)],
    ].filter(([, v]) => v);
    block.innerHTML =
      `<div class="face photo" style="width:${W}px;height:${H}px;transform:translateZ(${-t + 1}px)"><img alt="${esc(f.title || '')}" width="${f.w}" height="${f.h}" draggable="false"></div>` +
      `<div class="face glass" style="width:${W}px;height:${H}px;transform:translateZ(${t}px)"></div>` +
      edge(T, H, `translateX(${W - t}px) rotateY(90deg)`, 'background-position:right center') +
      edge(T, H, `translateX(${-t}px) rotateY(-90deg)`, 'background-position:left center') +
      edge(W, T, `translateY(${-t}px) rotateX(90deg)`, 'background-size:100% 3000%;background-position:center top') +
      edge(W, T, `translateY(${H - t}px) rotateX(-90deg)`, 'background-size:100% 3000%;background-position:center bottom') +
      `<div class="face back" style="width:${W}px;height:${H}px;transform:rotateY(180deg) translateZ(${t}px)"><div class="bars" role="img" aria-label="Luminance histogram of this print"></div><strong>${f.local ? 'Yours' : pad(f.n)}</strong><dl class="record">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`;
    backSide();
    const img = block.querySelector('img');
    img.addEventListener('load', () => { if (cur === f) engrave(img); });
    // Start from the copy already on screen so the block never shows empty, then swap in the large file.
    img.src = source(f.id)?.currentSrc || f.src;
    const big = new Image();
    big.src = f.big;
    big.decode().then(() => { if (cur === f && img.isConnected) img.src = f.big; }).catch(() => {});
  }

  // A real luminance histogram from the pixels: 64 plain bars, engraved on the back.
  function engrave(img) {
    const w = 256, h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, w, h);
    let d;
    try { d = g.getImageData(0, 0, w, h).data; } catch { return; }
    const bins = new Uint32Array(64);
    for (let i = 0; i < d.length; i += 4) bins[((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) * 64) >> 8]++;
    const max = Math.max(...bins) || 1;
    const bars = Array.from(bins, (v) => `<i style="height:${((v / max) * 100).toFixed(1)}%"></i>`).join('');
    const back = block.querySelector('.bars');
    if (back) back.innerHTML = bars;
  }

  // Only the side facing you can be read, focused or clicked.
  function backSide() {
    const b = block.querySelector('.back');
    if (b) { b.inert = !over; b.setAttribute('aria-hidden', String(!over)); }
  }
  function setTurn() {
    vturn.textContent = over ? 'Turn back' : 'Turn over';
    backSide();
  }
  const turn = () => { over = !over; setTurn(); run(); };

  function render(f, stepped = false) {
    cur = f;
    // Only ever reached edge-on in the middle of a change, so the half turn back cannot be seen.
    if (over) { over = false; s.ry -= 180; setTurn(); }
    build(f);
    $('#vtitle').textContent = f.title || (f.local ? 'Your print' : `Print ${f.n}`);
    $('#vroll').textContent = f.local ? 'Kept in this browser only' : `Roll ${f.roll}, ${f.month}`;
    $('#vdate').textContent = day(f.exif.date) || f.month || '';
    const seq = list(), k = seq.indexOf(f);
    $('#vpos').textContent = `${pad(k + 1)} / ${pad(seq.length)}`;
    $('#vprev').disabled = k <= 0;
    $('#vnext').disabled = k >= seq.length - 1;
    history.replaceState(null, '', `#${f.id}`);
    shown(f.id, stepped);
  }

  /* ---------- Motion: a spring tilt toward the pointer, and a spin for each change ---------- */
  const s = { rx: 0, ry: 0, vx: 0, vy: 0 };
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)');
  let look = false;
  let mx = 0, my = 0, spin = 0, tSpin = 0, vSpin = 0, next = null, ready = false, raf = 0;
  const t0 = performance.now();
  function tick(now) {
    raf = 0;
    if (view.hidden) return;
    // Under the pointer, on a touch screen, or with reduced motion it faces you flat; the turn-over still adds its 180.
    const still = reduce.matches, rest = closing || still || look || !hoverable.matches;
    const idle = rest ? 0 : Math.sin((now - t0) / 2600) * 1.4;
    const tx = rest ? 0 : 5 - my * 9 + idle * 0.3;
    const ty = (rest ? 0 : -9 + mx * 16 + idle) + (over ? 180 : 0);
    if (still) { s.rx = tx; s.ry = ty; }
    else {
      s.vx = (s.vx + (tx - s.rx) * 0.06) * 0.8; s.vy = (s.vy + (ty - s.ry) * 0.06) * 0.8;
      s.rx += s.vx; s.ry += s.vy;
    }
    vSpin = (vSpin + (spin - tSpin) * 0.09) * 0.72;
    tSpin += vSpin;
    if (next && Math.abs(tSpin) > 84 && ready) {
      const d = Math.sign(spin);
      render(next, true);
      next = null; tSpin = -84 * d; spin = 0; vSpin = 0;
    }
    block.style.transform = `rotateX(${s.rx.toFixed(2)}deg) rotateY(${(s.ry + tSpin).toFixed(2)}deg)`;
    raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf && !view.hidden) raf = requestAnimationFrame(tick); };

  function change(d) {
    if (!cur || busy || next) return;
    const seq = list(), f = seq[seq.indexOf(cur) + d];
    if (!f) return;
    next = f;
    ready = false;
    // Load the next photo while the block turns edge-on, so it never comes round empty.
    const pre = new Image();
    pre.src = source(f.id)?.currentSrc || f.src;
    pre.decode().catch(() => {}).then(() => { ready = true; });
    if (reduce.matches) {
      const go = () => { if (!ready) return void setTimeout(go, 30); render(next, true); next = null; };
      go();
      return;
    }
    spin = 90 * d;
  }

  /* ---------- Taking it down and hanging it back ---------- */
  // offsetWidth ignores the swing on the line; the swing goes in as a rotation instead.
  function flip(el, id) {
    const a = el.getBoundingClientRect(), z = box.getBoundingClientRect();
    return `translate(${(a.left + a.width / 2 - (z.left + z.width / 2)).toFixed(1)}px, ${(a.top + a.height / 2 - (z.top + z.height / 2)).toFixed(1)}px) scale(${(el.offsetWidth / box.offsetWidth).toFixed(4)}) rotate(${(angle(id) || 0).toFixed(4)}rad)`;
  }

  async function open(id, from) {
    const f = list().find((x) => x.id === id);
    if (!f || busy || cur) return;
    busy = true; closing = false; over = false; next = null; downOut = false;
    opener = from || null;
    Object.assign(s, { rx: 0, ry: 0, vx: 0, vy: 0 });
    spin = tSpin = vSpin = 0;
    setTurn();
    view.hidden = false;
    main.inert = true;
    document.documentElement.style.overflow = 'hidden';
    render(f);
    run();
    const el = source(id);
    if (el && !reduce.matches) {
      // The print leaves the page flat and arrives as a block: glass and edges come in mid-flight.
      const start = flip(el, id);
      box.classList.add('flat'); view.classList.add('flat');
      requestAnimationFrame(() => requestAnimationFrame(() => { box.classList.remove('flat'); view.classList.remove('flat'); }));
      bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
      sheet.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: 200, easing: EASE_OUT, fill: 'backwards' });
      await box.animate([{ transform: start }, { transform: 'none' }], { duration: 620, easing: EASE_OUT }).finished.catch(() => {});
    } else {
      await view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }).finished.catch(() => {});
    }
    vclose.focus({ preventScroll: true });
    tour();
    busy = false;
  }

  async function close() {
    if (!cur || busy) return;
    busy = true; closing = true; next = null;
    untour();
    setLook(false);
    const f = cur, el = source(f.id);
    if (over) { over = false; s.ry -= 180; s.vy = 0; setTurn(); }
    const r = el?.getBoundingClientRect();
    const onScreen = !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (onScreen && !reduce.matches) {
      box.classList.add('flat'); view.classList.add('flat');
      sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 440, easing: 'ease-in', fill: 'forwards' });
      await box.animate([{ transform: 'none' }, { transform: flip(el, f.id) }], { duration: 440, easing: 'cubic-bezier(0.55, 0, 0.25, 1)', fill: 'forwards' }).finished.catch(() => {});
    } else {
      await view.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished.catch(() => {});
    }
    view.hidden = true;
    view.getAnimations({ subtree: true }).forEach((x) => x.cancel());
    box.classList.remove('flat'); view.classList.remove('flat');
    main.inert = false;
    document.documentElement.style.overflow = '';
    history.replaceState(null, '', location.pathname + location.search);
    cur = null; busy = false; closing = false;
    hidden(f.id, onScreen);
    (el?.closest('button, [tabindex]') || (opener?.isConnected ? opener : null))?.focus({ preventScroll: true });
  }

  /* ---------- First time: a glass points out the controls, then leaves ---------- */
  const vglass = $('#vglass'), vcap = $('#vcap'), GR = 46;
  const mid = (...els) => { const r = els.map((el) => el.getBoundingClientRect()); return [(r[0].left + r[r.length - 1].right) / 2, (r[0].top + r[0].bottom) / 2]; };
  let untour = () => {};
  const tour = () => {
    untour = guide({
      key: 'viewer-tour-done', cap: vcap, r: () => GR,
      from: () => [-GR * 2, innerHeight * 0.7],
      stops: [
        { text: 'Prev / Next or ← →', at: () => mid($('#vprev'), $('#vnext')) },
        { text: 'Turn it over', at: () => mid(vturn) },
        { text: 'X, Esc, or click outside to close', at: () => mid($('#vx')) },
      ],
      back: () => [innerWidth + GR * 2, -GR * 2],
      move: (x, y) => { vglass.style.transform = `translate(${(x - GR).toFixed(1)}px, ${(y - GR).toFixed(1)}px)`; },
      end: () => { vglass.style.transform = ''; },
      still: () => mid(vturn),
    });
  };

  /* ---------- Hands and keys ---------- */
  vturn.addEventListener('click', turn);
  vclose.addEventListener('click', close);
  $('#vx').addEventListener('click', close);
  // A click on anything but the print, a button or a link hangs it back; a drag that starts on the print does not.
  let downOut = false;
  view.addEventListener('pointerdown', (e) => { downOut = !e.target.closest('.vbox, button, a'); });
  view.addEventListener('click', (e) => { if (downOut && !e.target.closest('.vbox, button, a')) close(); });
  $('#vprev').addEventListener('click', () => change(-1));
  $('#vnext').addEventListener('click', () => change(1));
  // Hover is tested against the box, which never tilts, so the turn to flat cannot pull the print out from under the pointer.
  const setLook = (on) => { look = on; box.classList.toggle('look', on); };
  view.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    const r = box.getBoundingClientRect();
    setLook(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
  });
  view.addEventListener('pointerleave', () => setLook(false));
  let tap = null;
  box.addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY }; });
  box.addEventListener('pointerup', (e) => {
    if (!tap || e.target.closest('a')) return;
    const dx = e.clientX - tap.x, dy = e.clientY - tap.y;
    tap = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) change(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 8) turn();
  });
  // One print per scroll gesture: a trackpad's long tail of inertia keeps the lock closed until it stops.
  let lock = 0;
  view.addEventListener('wheel', (e) => {
    if (view.scrollHeight > view.clientHeight + 4 && !stage.contains(e.target)) return;
    e.preventDefault();
    const now = performance.now(), dv = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (now < lock) { lock = Math.max(lock, now + 160); return; }
    if (Math.abs(dv) < 4) return;
    lock = now + 650;
    change(dv > 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (view.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); change(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); change(-1); }
    else if (e.key === 'Tab') {
      // Keep focus inside the view.
      const f = [...view.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (t) open(t.dataset.open, t);
  });

  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && !cur && list().some((f) => f.id === id)) open(id, null);
  }
  addEventListener('resize', () => { if (cur && !busy) build(cur); });
  return { open, close, fromHash };
}
