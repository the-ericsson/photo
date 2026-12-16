// Your own prints: JPEGs you drop on the line are kept in this browser (IndexedDB) and never uploaded.
import { readExif, describe, edgeLine } from '../lib/exif.js';
import { format, roundGps } from '../lib/rolls.js';

const DB = new Promise((res) => {
  try {
    const rq = indexedDB.open('drying-line', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('frames', { keyPath: 'key' });
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => res(null);
  } catch { res(null); }
});
async function db(mode, fn) {
  const d = await DB;
  if (!d) return null;
  return new Promise((res, rej) => {
    const t = d.transaction('frames', mode), rq = fn(t.objectStore('frames'));
    t.oncomplete = () => res(rq?.result);
    t.onerror = () => rej(t.error);
  });
}
const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

export function toFrame(r) {
  return {
    id: `yours-${hash(r.key)}`, key: r.key, file: r.name, title: r.title, w: r.w, h: r.h, fmt: format(r.w, r.h),
    src: URL.createObjectURL(r.thumb), srcset: '', big: URL.createObjectURL(r.file),
    edge: edgeLine(r.exif) || 'NO DATA', exif: r.exif, local: true, added: r.added,
  };
}

export async function prepare(file, key) {
  const raw = readExif(new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer()));
  const exif = describe(raw);
  exif.gps = roundGps(exif.gps, 2);
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width: w, height: h } = bmp, s = Math.min(1, 900 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const thumb = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  return { key, name: file.name, title: raw.description || file.name.replace(/\.[^.]+$/, ''), added: Date.now(), w, h, exif, file, thumb };
}

export const save = (rec) => db('readwrite', (s) => s.put(rec));

/** Kept prints, newest first, numbered like a roll. */
export async function loadLocal() {
  const recs = await db('readonly', (s) => s.getAll()).catch(() => null);
  const list = (recs || []).sort((a, b) => b.added - a.added).map(toFrame);
  number(list);
  return list;
}
export const number = (list) => list.forEach((f, i) => { f.frame = list.length - i; f.of = list.length; });
