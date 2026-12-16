// Build time: every JPEG in src/photos becomes a frame with its EXIF read from the file.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getImage } from 'astro:assets';
import { readExif, describe, edgeLine } from './exif.js';
import { format, roundGps, toRolls } from './rolls.js';
import config from '../site.config.js';

const files = import.meta.glob('/src/photos/*.{jpg,jpeg,JPG,JPEG}', { eager: true });

export async function loadRolls() {
  const frames = await Promise.all(
    Object.entries(files).map(async ([path, mod]) => {
      const img = mod.default;
      const name = path.split('/').pop();
      const raw = readExif(readFileSync(join(process.cwd(), path)));
      const exif = describe(raw);
      exif.gps = roundGps(exif.gps, config.gps);
      const sizes = await Promise.all([480, 960, 1600, 2400].filter((w, i) => i === 0 || w <= img.width * 1.1).map((w) => getImage({ src: img, width: Math.min(w, img.width), format: 'webp', quality: 82 })));
      const id = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      return {
        id,
        file: name,
        title: config.titles[name] || raw.description || null,
        w: img.width,
        h: img.height,
        fmt: format(img.width, img.height),
        src: sizes[0].src,
        srcset: sizes.map((s) => `${s.src} ${s.options.width}w`).join(', '),
        big: sizes[sizes.length - 1].src,
        edge: edgeLine(exif) || 'NO DATA',
        exif,
        placeholder: /^placeholder-/i.test(name),
      };
    }),
  );
  return toRolls(frames, config.rollNames);
}

/** Rolls plus one flat list; every frame is numbered in shooting order across the archive (1 is the oldest). */
export async function loadArchive() {
  const rolls = await loadRolls();
  const all = rolls.flatMap((r) => r.frames);
  all.forEach((f, i) => { f.n = all.length - i; });
  const frames = rolls.flatMap((r) => r.frames.map((f) => ({ ...f, roll: r.no, month: r.month, rollKey: r.key })));
  return { rolls, frames };
}
