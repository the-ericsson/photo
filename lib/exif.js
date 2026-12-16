// Minimal JPEG EXIF reader. Same code runs at build time (Node) and in the browser (dropped files).
// shortcut: JPEG only (no HEIC/RAW/PNG eXIf); upgrade to exifr if those formats are needed.

const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

const IFD0 = { 0x010e: 'description', 0x010f: 'make', 0x0110: 'model', 0x0112: 'orientation', 0x0131: 'software', 0x013b: 'artist', 0x8298: 'copyright', 0x8769: 'exifPtr', 0x8825: 'gpsPtr' };
const EXIF = {
  0x829a: 'exposure', 0x829d: 'fnumber', 0x8822: 'program', 0x8827: 'iso', 0x9003: 'date', 0x9011: 'offset',
  0x9204: 'bias', 0x9207: 'metering', 0x9209: 'flash', 0x920a: 'focal', 0xa002: 'width', 0xa003: 'height',
  0xa405: 'focal35', 0xa433: 'lensMake', 0xa434: 'lens', 0xa403: 'whiteBalance',
};
const GPS = { 1: 'latRef', 2: 'lat', 3: 'lonRef', 4: 'lon', 5: 'altRef', 6: 'alt' };

/** Parse EXIF from a JPEG ArrayBuffer/Uint8Array. Returns raw tag values keyed by name, or {} if none. */
export function readExif(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return {};
  let p = 2;
  while (p + 4 <= v.byteLength) {
    if (v.getUint8(p) !== 0xff) return {};
    const marker = v.getUint8(p + 1);
    if (marker === 0xda || marker === 0xd9) return {}; // image data started: no EXIF
    const len = v.getUint16(p + 2);
    // APP1 starting with "Exif\0\0"
    if (marker === 0xe1 && v.getUint32(p + 4) === 0x45786966 && v.getUint16(p + 8) === 0) {
      return parseTiff(v, p + 10, Math.min(p + 2 + len, v.byteLength));
    }
    p += 2 + len;
  }
  return {};
}

function parseTiff(v, start, end) {
  const le = v.getUint16(start) === 0x4949;
  if (v.getUint16(start + 2, le) !== 42) return {};
  const out = {};
  const ifd = (off, names) => {
    const at = start + off;
    if (off <= 0 || at + 2 > end) return;
    const n = v.getUint16(at, le);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12;
      if (e + 12 > end) return;
      const name = names[v.getUint16(e, le)];
      if (!name) continue;
      const val = value(v, start, end, e, le);
      if (val !== undefined) out[name] = val;
    }
  };
  ifd(v.getUint32(start + 4, le), IFD0);
  if (out.exifPtr) ifd(out.exifPtr, EXIF);
  const gps = {};
  if (out.gpsPtr) { const keep = { ...out }; ifd(out.gpsPtr, GPS); for (const k of Object.values(GPS)) if (k in out) { gps[k] = out[k]; delete out[k]; } Object.assign(out, keep); }
  delete out.exifPtr; delete out.gpsPtr;
  if (Object.keys(gps).length) out.gps = gps;
  return out;
}

function value(v, start, end, e, le) {
  const type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le), size = SIZE[type];
  if (!size) return undefined;
  const total = size * count;
  const at = total <= 4 ? e + 8 : start + v.getUint32(e + 8, le);
  if (at + total > end) return undefined;
  const read = (i) => {
    const o = at + i * size;
    switch (type) {
      case 1: case 7: return v.getUint8(o);
      case 3: return v.getUint16(o, le);
      case 4: return v.getUint32(o, le);
      case 9: return v.getInt32(o, le);
      case 5: { const d = v.getUint32(o + 4, le); return d ? v.getUint32(o, le) / d : 0; }
      case 10: { const d = v.getInt32(o + 4, le); return d ? v.getInt32(o, le) / d : 0; }
    }
  };
  if (type === 2) {
    let s = '';
    for (let i = 0; i < count; i++) { const c = v.getUint8(at + i); if (!c) break; s += String.fromCharCode(c); }
    return s.trim() || undefined;
  }
  if (count === 1) return read(0);
  return Array.from({ length: Math.min(count, 64) }, (_, i) => read(i));
}

const num = (x) => (Array.isArray(x) ? x[0] : x);
const trimZero = (n) => String(Math.round(n * 10) / 10);

/** Turn raw tags into display strings. Missing fields are null, never guessed. */
export function describe(raw = {}) {
  const make = raw.make?.replace(/\s+(corporation|corp\.?|co\.,? ?ltd\.?|imaging|company)$/i, '') || null;
  let camera = raw.model || null;
  if (camera && make && !camera.toLowerCase().startsWith(make.split(' ')[0].toLowerCase())) camera = `${make} ${camera}`;
  const t = num(raw.exposure);
  const f = num(raw.fnumber);
  const fl = num(raw.focal);
  const iso = num(raw.iso);
  return {
    camera,
    lens: raw.lens || null,
    focal: fl ? `${trimZero(fl)}mm` : null,
    focal35: raw.focal35 && Math.round(raw.focal35) !== Math.round(fl || 0) ? `${Math.round(raw.focal35)}mm eq.` : null,
    aperture: f ? `f/${trimZero(f)}` : null,
    shutter: t ? (t >= 0.3 ? `${trimZero(t)}s` : `1/${Math.round(1 / t)}`) : null,
    iso: iso ? `ISO ${iso}` : null,
    bias: typeof raw.bias === 'number' && raw.bias !== 0 ? `${raw.bias > 0 ? '+' : ''}${trimZero(raw.bias)} EV` : null,
    flash: typeof raw.flash === 'number' ? (raw.flash & 1 ? 'Fired' : 'Off') : null,
    date: parseDate(raw.date),
    gps: gpsDecimal(raw.gps),
    width: raw.width || null,
    height: raw.height || null,
    artist: raw.artist || null,
  };
}

// EXIF dates are local wall-clock "YYYY:MM:DD HH:MM:SS"; keep them as written, no timezone shifting.
function parseDate(s) {
  const m = typeof s === 'string' && s.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? { iso: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`, y: m[1], mo: m[2], d: m[3], hm: `${m[4]}:${m[5]}` } : null;
}

function gpsDecimal(g) {
  if (!g || !Array.isArray(g.lat) || !Array.isArray(g.lon)) return null;
  const dec = ([d = 0, m = 0, s = 0]) => d + m / 60 + s / 3600;
  const lat = dec(g.lat) * (g.latRef === 'S' ? -1 : 1);
  const lon = dec(g.lon) * (g.lonRef === 'W' ? -1 : 1);
  if (!lat && !lon) return null;
  const fmt = (x, pos, neg) => `${Math.abs(x).toFixed(4)}°${x >= 0 ? pos : neg}`;
  return { lat, lon, label: `${fmt(lat, 'N', 'S')} ${fmt(lon, 'E', 'W')}`, alt: typeof g.alt === 'number' ? Math.round(g.alt) : null };
}

/** The film-edge line: the short form printed along each frame's rebate. */
export function edgeLine(d) {
  return [d.aperture, d.shutter, d.iso?.replace(' ', ''), d.focal].filter(Boolean).join('  ').toUpperCase();
}
