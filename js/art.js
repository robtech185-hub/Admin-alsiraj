/* رسوم إسلامية مدمجة (SVG) — مساجد ومصاحف وقلوب — ضعه في js/art.js */
let uid = 0;
const nid = p => p + (++uid);

/* هلال بواسطة قناع (mask) ليبقى شفافًا فوق أي خلفية */
const crescent = (cx, cy, r) => {
  const id = nid("cr");
  return `<mask id="${id}"><rect x="${cx - 2 * r}" y="${cy - 2 * r}" width="${4 * r}" height="${4 * r}" fill="#fff"/><circle cx="${cx + r * .5}" cy="${cy - r * .15}" r="${r * .82}" fill="#000"/></mask><circle cx="${cx}" cy="${cy}" r="${r}" mask="url(#${id})"/>`;
};
const dome = (cx, baseY, rw, rh) =>
  `<path d="M${cx - rw} ${baseY} C${cx - rw} ${baseY - rh * .62} ${cx - rw * .55} ${baseY - rh} ${cx} ${baseY - rh} C${cx + rw * .55} ${baseY - rh} ${cx + rw} ${baseY - rh * .62} ${cx + rw} ${baseY} Z"/>` +
  `<rect x="${cx - 1.5}" y="${baseY - rh - 14}" width="3" height="14"/>` + crescent(cx, baseY - rh - 21, 7);
const minaret = (cx, baseY, h, w) => {
  const x = cx - w / 2, top = baseY - h, tip = top - w * 1.8;
  return `<rect x="${x}" y="${top}" width="${w}" height="${h}"/>` +
    `<rect x="${x - 5}" y="${top + h * .26}" width="${w + 10}" height="5" rx="2"/>` +
    `<path d="M${x - 3} ${top} L${cx} ${tip} L${x + w + 3} ${top} Z"/>` +
    `<rect x="${cx - 1.2}" y="${tip - 14}" width="2.4" height="14"/>` + crescent(cx, tip - 20, 6);
};

/* أفق مسجد عريض (للبانر) */
export const mosqueSkyline = () => `<svg class="art art-sky" viewBox="0 0 1200 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true" fill="currentColor">
  <rect x="0" y="170" width="1200" height="20"/>
  ${minaret(110, 190, 105, 12)}${minaret(1090, 190, 105, 12)}
  <rect x="230" y="150" width="140" height="40"/>${dome(300, 150, 70, 46)}
  <rect x="830" y="150" width="140" height="40"/>${dome(900, 150, 70, 46)}
  ${minaret(395, 190, 140, 18)}${minaret(805, 190, 140, 18)}
  <rect x="470" y="112" width="260" height="78"/>
  ${dome(600, 112, 100, 76)}${dome(500, 114, 24, 26)}${dome(700, 114, 24, 26)}
  <g fill="#000" opacity=".25">
    <path d="M570 190 V152 a30 30 0 0 1 60 0 V190Z"/>
    <path d="M492 190 V160 a8 8 0 0 1 16 0 V190Z"/><path d="M692 190 V160 a8 8 0 0 1 16 0 V190Z"/>
    <path d="M280 190 V166 a8 8 0 0 1 16 0 V190Z"/><path d="M304 190 V166 a8 8 0 0 1 16 0 V190Z"/>
    <path d="M880 190 V166 a8 8 0 0 1 16 0 V190Z"/><path d="M904 190 V166 a8 8 0 0 1 16 0 V190Z"/>
  </g>
</svg>`;

/* مصحف مفتوح على حامل (رحل) */
export const mushafArt = () => `<svg class="art art-mushaf" viewBox="0 0 140 112" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M42 106 L98 70"/><path d="M98 106 L42 70"/></g>
  <path d="M70 38 C55 28 32 28 12 36 V72 C32 64 55 64 70 76 Z" style="fill:#fff8e3;stroke:var(--gold,#c9a34e)" stroke-width="3" stroke-linejoin="round"/>
  <path d="M70 38 C85 28 108 28 128 36 V72 C108 64 85 64 70 76 Z" style="fill:#fff8e3;stroke:var(--gold,#c9a34e)" stroke-width="3" stroke-linejoin="round"/>
  <g fill="none" stroke="var(--gold-d,#a17c1f)" stroke-width="1.8" stroke-linecap="round" opacity=".8">
    <path d="M22 44 C34 40 48 40 60 46"/><path d="M22 52 C34 48 48 48 60 54"/><path d="M22 60 C34 56 48 56 60 62"/>
    <path d="M80 46 C92 40 106 40 118 44"/><path d="M80 54 C92 48 106 48 118 52"/><path d="M80 62 C92 56 106 56 118 60"/>
  </g>
</svg>`;

/* قلب ذهبي بداخله هلال ونجمة */
export const heartArt = () => {
  const g = nid("hg");
  return `<svg class="art art-heart" viewBox="0 0 100 92" aria-hidden="true">
  <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--gold2,#f0d38a)"/><stop offset="1" style="stop-color:var(--gold,#d6a947)"/></linearGradient></defs>
  <path d="M50 88C12 58 2 38 2 24 2 10 13 2 26 2c10 0 18 5 24 13C56 7 64 2 74 2c13 0 24 8 24 22 0 14-10 34-48 64Z" fill="url(#${g})"/>
  <g fill="#fff8e3">${crescent(44, 40, 15)}<path d="M64 26 l2.4 5.4 5.8.6-4.4 3.9 1.3 5.7-5.1-3-5.1 3 1.3-5.7-4.4-3.9 5.8-.6z"/></g>
</svg>`;
};

/* أيقونة مسجد صغيرة */
export const mosqueMini = () => `<svg class="art art-mini" viewBox="0 0 64 56" fill="currentColor" aria-hidden="true">
  <rect x="20" y="30" width="24" height="24"/><path d="M20 30 C20 18 26 12 32 12 C38 12 44 18 44 30Z"/><rect x="31" y="4" width="2" height="8"/>
  <rect x="8" y="22" width="6" height="32"/><path d="M7 22 L11 9 L15 22Z"/><rect x="50" y="22" width="6" height="32"/><path d="M49 22 L53 9 L57 22Z"/>
  <path d="M28 54V42a4 4 0 0 1 8 0V54Z" fill="#000" opacity=".25"/>
</svg>`;

export const art = { sky: mosqueSkyline, mushaf: mushafArt, heart: heartArt, mini: mosqueMini };
