// Shared by build (folder photos) and browser (dropped photos): format names and roll grouping.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Mount format from pixel size: what slide mount or sleeve this frame would sit in. */
export function format(w, h) {
  const r = Math.max(w, h) / Math.min(w, h);
  // Named like film formats: 135 is 35mm film (3:2).
  if (r >= 2.2) return 'PANO';
  if (r < 1.08) return '6X6';
  if (r < 1.22) return '6X7';
  if (r < 1.3) return '4X5';
  if (r < 1.62) return '135';
  return '16:9';
}

/** Round GPS for publishing. places=false hides it. */
export function roundGps(gps, places) {
  if (!gps || places === false) return null;
  const f = (x, p, n) => `${Math.abs(x).toFixed(places)}°${x >= 0 ? p : n}`;
  const lat = +gps.lat.toFixed(places), lon = +gps.lon.toFixed(places);
  return { lat, lon, label: `${f(lat, 'N', 'S')} ${f(lon, 'E', 'W')}` };
}

/** Group frames into rolls by capture month, newest roll first, newest frame first. Rolls are numbered oldest = 01. */
export function toRolls(frames, names = {}) {
  const by = new Map();
  for (const f of frames) {
    const key = f.exif.date ? `${f.exif.date.y}-${f.exif.date.mo}` : 'undated';
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(f);
  }
  const keys = [...by.keys()].filter((k) => k !== 'undated').sort();
  if (by.has('undated')) keys.unshift('undated');
  const rolls = keys.map((key, i) => {
    const list = by.get(key).sort((a, b) => (b.exif.date?.iso || '').localeCompare(a.exif.date?.iso || '') || a.id.localeCompare(b.id));
    const [y, mo] = key.split('-');
    // Frame numbers count up in shooting order, like a film roll.
    list.slice().reverse().forEach((f, n) => { f.frame = n + 1; f.of = list.length; });
    return {
      key,
      no: String(i + (by.has('undated') ? 0 : 1)).padStart(2, '0'),
      month: key === 'undated' ? 'Undated' : `${MONTHS[+mo - 1]} ${y}`,
      name: names[key] || null,
      frames: list,
    };
  });
  return rolls.reverse();
}
