// Markup shared by Astro (build time) and the browser (dropped photos): prints, roll tags, index rows.

import { MONTHS } from './rolls.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const day = (d) => (d ? `${+d.d} ${MONTHS[+d.mo - 1]} ${d.y}` : null);

/** Spoken name of a frame: title or number, date, settings. */
export function label(f) {
  const what = f.title || `Print ${f.n ?? f.frame}`;
  return [what, day(f.exif.date) || f.month, f.edge !== 'NO DATA' ? f.edge.toLowerCase().replace(/\s{2,}/g, ', ') : 'no camera data'].filter(Boolean).join(', ');
}

/** Settings in reading order, missing ones left out. */
export const settings = (e) => [e.focal, e.aperture, e.shutter, e.iso].filter(Boolean).join('  ');

// A red darkroom clip, drawn as geometry.
export const CLIP = '<svg class="clip" viewBox="0 0 20 46" aria-hidden="true"><path d="M5 1h10a2.5 2.5 0 0 1 2.5 2.5V29L14 45H6L2.5 29V3.5A2.5 2.5 0 0 1 5 1z" fill="#d7261e"/><path d="M10 2v42" stroke="#a51d16" stroke-width="1.2"/><rect x="1.5" y="14.5" width="17" height="4.5" rx="1.2" fill="#b3211a"/><circle cx="10" cy="16.75" r="4.6" fill="none" stroke="#7d8287" stroke-width="1.7"/></svg>';

export function printHTML(f, eager = false) {
  return `<li class="item"><button class="print" type="button" data-id="${esc(f.id)}" style="--ar:${(f.w / f.h).toFixed(4)}" aria-label="Take down ${esc(label(f))}">${CLIP}<span class="paper"><img src="${esc(f.src)}"${f.srcset ? ` srcset="${esc(f.srcset)}"` : ''} sizes="320px" width="${f.w}" height="${f.h}" alt="${esc(f.title || '')}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" draggable="false"></span></button></li>`;
}

export function tagHTML(roll) {
  const n = roll.frames.length;
  return `<li class="item tag-item" aria-hidden="true"><span class="tag" data-month="${esc(roll.month)}">${CLIP}<span class="card"><b>${esc(roll.local ? 'Yours' : `Roll ${roll.no}`)}</b><span>${esc(roll.name || roll.month)}</span><span>${n} ${n === 1 ? 'print' : 'prints'}</span></span></span></li>`;
}

export function rowHTML(f) {
  const e = f.exif;
  return `<li><button type="button" class="row" data-open="${esc(f.id)}"><span class="thumb"><img src="${esc(f.src)}" alt="" width="${f.w}" height="${f.h}" loading="lazy" decoding="async"></span><span class="no">${esc(f.n ?? f.frame)}</span><span class="when">${day(e.date) ? esc(day(e.date)) : '&mdash;'}</span><span class="cam">${e.camera ? esc(e.camera) : '&mdash;'}</span><span class="set">${esc(settings(e) || 'No camera data')}</span><span class="where">${esc(e.gps?.label || '')}</span></button></li>`;
}

// How to use the line, on a card at its head; readable text, not a print.
const HINT =`<li class="item hint-item"><span class="tag hint">${CLIP}<span class="card"><span>Scroll to walk the line.</span><span>Drag the glass to look closer.</span></span></span></li>`;

/** Everything on the line, newest first: the hint card, then a tag at the head of each roll and its prints. */
export function lineHTML(rolls) {
  let first = true;
  return HINT + rolls.map((r) => tagHTML(r) + r.frames.map((f) => { const h = printHTML(f, first); first = false; return h; }).join('')).join('');
}

export function indexHTML(rolls) {
  return rolls.map((r) => `<section class="roll" aria-labelledby="ix-${esc(r.key)}"><h3 id="ix-${esc(r.key)}">${esc(r.local ? 'Yours, kept in this browser' : `Roll ${r.no}, ${r.name || r.month}`)}</h3><ol class="rows">${r.frames.map(rowHTML).join('')}</ol></section>`).join('');
}

/** A frame on the contact sheet: the print at its true shape in a square cell, its number and settings under it. */
export function cellHTML(f) {
  return `<li><button type="button" class="cell" data-open="${esc(f.id)}" aria-label="Open ${esc(label(f))}"><span class="ph"><img src="${esc(f.src)}"${f.srcset ? ` srcset="${esc(f.srcset)}"` : ''} sizes="(max-width: 700px) 30vw, 14vw" width="${f.w}" height="${f.h}" alt="" loading="lazy" decoding="async" draggable="false"></span><span class="cap"><b>${esc(f.n ?? f.frame)}</b><span>${esc(settings(f.exif) || 'No camera data')}</span></span></button></li>`;
}

export function sheetHTML(rolls) {
  return rolls.map((r) => `<section class="sroll${r.local ? ' yours' : ''}" aria-labelledby="cs-${esc(r.key)}"><h2 id="cs-${esc(r.key)}"><span>${esc(r.local ? 'Yours' : `Roll ${r.no}`)}</span><span>${esc(r.local ? 'Kept in this browser' : r.name || r.month)}</span><span>${r.frames.length} ${r.frames.length === 1 ? 'print' : 'prints'}</span></h2><ol class="cs">${r.frames.map(cellHTML).join('')}</ol></section>`).join('');
}
