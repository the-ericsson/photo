// The opening: the name on a white wall, the glass sweeps across it and finds the i, then name and glass
// go down to their places on the wall together while the line fades in around them.
// The page arrives with html.loading and an inert #main (set inline, see index.astro); window.__introEnd lifts both.
// The magnifier's zoom, set once as --zoom in line.css and shared with the glass on the line.
export const K = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--zoom'));

// Where the dot of the i in el's text sits, in viewport px. Read from the font's own pixels at this size, not a fixed
// ratio (a 3-digit ratio is already 1.5px out at 300px type), so the intro and the glass on the line always agree.
const dots = new Map();
export function iDot(el) {
  const t = el.firstChild, k = Math.max(0, t.data.indexOf('i')), rg = document.createRange();
  rg.setStart(t, k); rg.setEnd(t, k + 1);
  const g = rg.getBoundingClientRect(), cs = getComputedStyle(el), F = parseFloat(cs.fontSize);
  const font = `${cs.fontWeight} ${F}px ${cs.fontFamily}`, key = font + (document.fonts?.check(font) ? '' : ' (fallback)');
  let d = dots.get(key);
  if (!d) {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    x.font = font;
    const m = x.measureText('i'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent, B = Math.ceil(A), pad = Math.ceil(F * 0.25);
    c.width = Math.ceil(m.width) + 2 * pad; c.height = B + Math.ceil(D);
    x.font = font;
    x.fillText('i', pad, B);
    const px = x.getImageData(0, 0, c.width, c.height).data;
    // The dot is the first run of inked rows from the top; its ink-weighted centre.
    let sx = 0, sy = 0, sw = 0, inked = false;
    for (let y = 0; y < c.height; y++) {
      let row = 0;
      for (let i = 0; i < c.width; i++) { const a = px[(y * c.width + i) * 4 + 3] / 255; row += a; sx += (i + 0.5) * a; sy += (y + 0.5) * a; }
      if (row) inked = true; else if (inked) break;
      sw += row;
    }
    // x from the glyph's origin, y from its baseline. No ink to read (a canvas that will not draw): the old ratio, near enough.
    d = sw ? { x: sx / sw - pad, y: sy / sw - B, h: A + D, A } : { x: m.width / 2, y: (A + D) * 0.284 - A, h: A + D, A };
    dots.set(key, d);
  }
  const s = g.height / d.h; // the element may be scaled
  // The page draws text on a baseline snapped to a whole pixel, as the canvas did; measuring from there keeps it sub-pixel.
  return { x: g.left + d.x * s, y: Math.round(g.top + d.A * s) + d.y * s };
}
const SWEEP = 1300, HOLD = 400, SETTLE = 850;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const out = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const cl = (t) => Math.max(0, Math.min(1, t));

/** target(): where the name and glass end up ({ name: DOMRect, size, x, y, d, onStage }); swing(): set the prints moving;
 *  plain: the name's font did not arrive in time, so fade without the animation rather than swap fonts mid-flight. */
export function intro({ count, target, swing, plain, done = () => {} }) {
  const c = document.documentElement.classList, el = document.getElementById('intro');
  if (!c.contains('loading') || !el) return done(); // the fail-safe already showed the page
  try { sessionStorage.setItem('intro', '1'); } catch {}
  // Ending early (fail-safe, skip, resize) fades the loader out through its CSS transition; the step loop sees it and stops.
  let over = false;
  const end = () => { window.__introEnd?.(); off(); if (!over) { over = true; done(); } };
  const skips = ['pointerdown', 'keydown', 'wheel', 'resize'];
  const off = () => skips.forEach((t) => removeEventListener(t, end));
  const T = target();
  // Seen this session, opened on a print, scrolled past the wall, or the font is late: just fade the page in.
  if (plain || c.contains('seen') || location.hash.length > 1 || !T.onStage || document.hidden) return end();
  skips.forEach((t) => addEventListener(t, end, { passive: true }));
  const cnt = el.querySelector('.intro-count');
  // Reduced motion: the title card as CSS placed it, with its "74 prints", then a plain fade.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cnt.style.opacity = 1; return setTimeout(end, 700); }

  const name = el.querySelector('.intro-name'), red = el.querySelector('.intro-mag .intro-name');
  const mag = el.querySelector('.intro-mag'), glass = el.querySelector('.intro-glass');
  // The title card is already up, placed by CSS. Read where it is, then take it over with a transform from the top left.
  const card = name.getBoundingClientRect(), F = parseFloat(getComputedStyle(name).fontSize);
  for (const n of [name, red]) Object.assign(n.style, { left: '0', top: '0', translate: 'none', scale: 'none', transformOrigin: '0 0' });
  const nb = name.getBoundingClientRect(), w0 = nb.width, h0 = nb.height;
  const dot = iDot(name), ix = dot.x - nb.left, iy = dot.y - nb.top;

  const H = innerHeight;
  const s0 = card.width / w0, x0 = card.left, y0 = card.top, hs = h0 * s0;
  const d0 = hs * 1.25;
  const iStart = [x0 + ix * s0, y0 + iy * s0];
  // The sweep: in from off the left edge, across to the tail of the name, then back to the i.
  const A = [-d0, H * 0.75], B = [x0 + w0 * s0 - d0 * 0.35, y0 + hs * 0.55];

  const draw = (x, y, s, gx, gy, d) => {
    const tf = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)})`;
    name.style.transform = red.style.transform = tf;
    mag.style.clipPath = `circle(${(d / 2 / K).toFixed(2)}px at ${gx.toFixed(2)}px ${gy.toFixed(2)}px)`;
    mag.style.transformOrigin = `${gx.toFixed(2)}px ${gy.toFixed(2)}px`;
    glass.style.setProperty('--d', `${d.toFixed(1)}px`);
    glass.style.transform = `translate(${(gx - d / 2).toFixed(1)}px, ${(gy - d / 2).toFixed(1)}px)`;
  };
  draw(x0, y0, s0, A[0], A[1], d0);
  cnt.style.top = `${(y0 + hs * 1.7).toFixed(1)}px`; // clear of the glass's handle
  const tally = (u) => { cnt.textContent = `${String(Math.round(count * out(cl(u)))).padStart(String(count).length, '0')} / ${count}`; };
  tally(0);
  cnt.style.opacity = 1;

  // The fail-safe now waits for this animation, plus a second.
  clearTimeout(window.__fs);
  window.__fs = setTimeout(end, SWEEP + HOLD + SETTLE + 1000);

  // Our own clock: a long frame (a stall while the page settles) slows the glass instead of making it jump.
  let clock = 0, last = 0, calm = 0, handed = false, T1 = null;
  const step = (now) => {
    if (!c.contains(handed ? 'handoff' : 'loading')) return end();
    // Wait for two frames in a row under 34ms before starting.
    if (calm < 2) { calm = last && now - last < 34 ? calm + 1 : 0; last = now; return requestAnimationFrame(step); }
    clock += Math.min(now - last, 34); last = now;
    const e = clock;
    if (e < SWEEP + HOLD) {
      const u = e / SWEEP;
      let p;
      // Sine ease on the long entry from off screen: a gentler top speed than the cubic.
      if (u < 0.56) { const v = (1 - Math.cos((Math.PI * u) / 0.56)) / 2; p = [lerp(A[0], B[0], v), lerp(A[1], B[1], v) - Math.sin(Math.PI * v) * d0 * 0.25]; }
      else { const v = out(cl((u - 0.56) / 0.44)); p = [lerp(B[0], iStart[0], v), lerp(B[1], iStart[1], v) + Math.sin(Math.PI * v) * d0 * 0.12]; }
      // Found it: the glass leans in, a 4% swell and back.
      const pulse = e > SWEEP ? 1 + 0.04 * Math.sin(Math.PI * ((e - SWEEP) / HOLD)) : 1;
      draw(x0, y0, s0, p[0], p[1], d0 * pulse);
      tally(u);
      return requestAnimationFrame(step);
    }
    if (!handed) {
      // Hand over: the wall fades in under the moving name; the real name and glass stay hidden until they land.
      handed = true; T1 = target();
      c.add('handoff'); c.remove('loading');
      cnt.style.opacity = 0;
      swing();
    }
    const v = inOut(cl((e - SWEEP - HOLD) / SETTLE));
    draw(lerp(x0, T1.name.left, v), lerp(y0, T1.name.top, v), lerp(s0, (T1.size / F), v), lerp(iStart[0], T1.x, v), lerp(iStart[1], T1.y, v), lerp(d0, T1.d, v));
    if (v < 1) return requestAnimationFrame(step);
    // Landed on the real name and glass, pixel for pixel: cut, don't fade.
    el.hidden = true;
    end();
  };
  requestAnimationFrame(step);
}
