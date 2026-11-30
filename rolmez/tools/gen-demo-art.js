#!/usr/bin/env node
/* Genera las ilustraciones de demostración (assets/demo/*.svg).
   Son imágenes de ejemplo: la clienta las reemplaza por fotos reales desde la planilla. */
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, '..', 'assets', 'demo');
fs.mkdirSync(OUT, { recursive: true });

const P = {
  rosa:    { bg: '#FFE3EE', soft: '#FFF2F7', main: '#FFB1CE', dark: '#F083AF', deep: '#B46490' },
  malva:   { bg: '#F1DCE8', soft: '#F9EDF4', main: '#B46490', dark: '#8E4A70', deep: '#5E2F49' },
  lila:    { bg: '#EBE3FA', soft: '#F6F1FD', main: '#C9B5F2', dark: '#A48BE0', deep: '#6B54A8' },
  menta:   { bg: '#DDF3EA', soft: '#EFFAF5', main: '#A9DFC8', dark: '#7CC7A8', deep: '#3F8F70' },
  durazno: { bg: '#FFE8D9', soft: '#FFF4EC', main: '#FFC9A6', dark: '#F5A273', deep: '#B8683C' },
  celeste: { bg: '#DDEEFB', soft: '#EFF7FD', main: '#A9D3F2', dark: '#7BB6E3', deep: '#3F7DAE' },
  manteca: { bg: '#FCF1CF', soft: '#FEF9E8', main: '#F9DE8C', dark: '#EBC455', deep: '#A8842A' },
};
const W = '#FFFFFF';

const heart = (cx, cy, s, fill, rot = 0) =>
  `<path transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s / 40})" fill="${fill}" d="M0 17C-15 6-19-1-19-7.5c0-6 4.600000000000001-10.5 10.2-10.5 3.6 0 6.800000000000001 1.8 8.8 4.800000000000001C2-16.2 5.2-18 8.8-18 14.4-18 19-13.5 19-7.5 19-1 15 6 0 17z"/>`;
const star = (cx, cy, r, fill, rot = 0) => {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.32 : r;
    d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1);
  }
  return `<path transform="translate(${cx} ${cy}) rotate(${rot})" fill="${fill}" d="${d}Z"/>`;
};
const flower = (cx, cy, r, fill, center) => {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = ((Math.PI * 2) / 5) * i - Math.PI / 2;
    s += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${r * 0.72}" fill="${fill}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="${center}"/>`;
};
const shadow = (cx, cy, rx, ry = 22) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#3A2233" opacity=".09"/>`;

/* ---------- Productos (pensados para un lienzo de 800 x 1000) ---------- */
const art = {
  cuaderno(c, a) {
    let rings = '';
    for (let i = 0; i < 11; i++) rings += `<rect x="186" y="${292 + i * 44}" width="62" height="16" rx="8" fill="${c.deep}"/>`;
    let dots = '';
    for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) dots += `<circle cx="${292 + x * 58 + (y % 2) * 29}" cy="${296 + y * 56}" r="7" fill="${W}" opacity=".55"/>`;
    return `${shadow(410, 810, 230)}
      <rect x="222" y="262" width="396" height="536" rx="22" fill="${c.dark}"/>
      <rect x="212" y="250" width="396" height="536" rx="22" fill="${c.main}"/>
      <g>${dots}</g>
      <rect x="212" y="250" width="50" height="536" rx="22" fill="${c.dark}" opacity=".55"/>
      ${rings}
      <rect x="318" y="420" width="236" height="150" rx="18" fill="${W}"/>
      <rect x="346" y="456" width="180" height="12" rx="6" fill="${c.dark}" opacity=".7"/>
      <rect x="346" y="486" width="120" height="12" rx="6" fill="${c.dark}" opacity=".35"/>
      ${heart(436, 532, 34, a.main)}`;
  },
  libreta(c, a) {
    return `${shadow(400, 800, 200)}
      <rect x="250" y="282" width="320" height="500" rx="30" fill="${c.dark}"/>
      <rect x="236" y="270" width="320" height="500" rx="30" fill="${c.main}"/>
      <rect x="486" y="270" width="26" height="500" fill="${c.deep}" opacity=".8"/>
      <path d="M300 770v70l22-20 22 20v-70z" fill="${a.dark}"/>
      <circle cx="372" cy="470" r="76" fill="${W}" opacity=".92"/>
      ${flower(372, 470, 26, a.main, c.dark)}
      <rect x="296" y="600" width="150" height="12" rx="6" fill="${W}" opacity=".7"/>
      <rect x="296" y="630" width="96" height="12" rx="6" fill="${W}" opacity=".45"/>`;
  },
  taza(c, a) {
    return `${shadow(400, 760, 210)}
      <path d="M330 300c-18-26 18-40 0-66M400 290c-18-26 18-40 0-66M470 300c-18-26 18-40 0-66" fill="none" stroke="${c.dark}" stroke-width="12" stroke-linecap="round" opacity=".55"/>
      <path d="M540 450h34a70 70 0 0 1 0 140h-34" fill="none" stroke="${c.dark}" stroke-width="34" stroke-linecap="round"/>
      <path d="M240 360h320v290a100 100 0 0 1-100 100H340a100 100 0 0 1-100-100z" fill="${c.main}"/>
      <rect x="240" y="360" width="320" height="34" rx="17" fill="${c.dark}" opacity=".55"/>
      <path d="M280 430v200a70 70 0 0 0 30 56" fill="none" stroke="${W}" stroke-width="16" stroke-linecap="round" opacity=".5"/>
      ${heart(410, 566, 110, W)}
      ${heart(410, 566, 62, a.main)}`;
  },
  cartuchera(c, a) {
    let teeth = '';
    for (let i = 0; i < 20; i++) teeth += `<rect x="${212 + i * 19.5}" y="474" width="9" height="14" rx="3" fill="${W}" opacity=".85"/>`;
    return `${shadow(400, 740, 250)}
      <rect x="160" y="412" width="500" height="320" rx="92" fill="${c.dark}"/>
      <rect x="148" y="400" width="500" height="320" rx="92" fill="${c.main}"/>
      <rect x="196" y="470" width="404" height="22" rx="11" fill="${c.deep}" opacity=".75"/>
      ${teeth}
      <rect x="560" y="454" width="30" height="54" rx="10" fill="${a.dark}"/>
      <path d="M575 508v52" stroke="${a.dark}" stroke-width="10" stroke-linecap="round"/>
      ${heart(575, 580, 44, a.main)}
      ${star(260, 600, 30, W)}${star(350, 640, 18, W)}${star(450, 590, 24, W)}`;
  },
  planner(c, a) {
    let rows = '';
    for (let i = 0; i < 6; i++) {
      const y = 428 + i * 58;
      rows += `<rect x="252" y="${y}" width="30" height="30" rx="8" fill="none" stroke="${c.dark}" stroke-width="6"/>
        <rect x="304" y="${y + 9}" width="${[220, 170, 240, 130, 200, 160][i]}" height="12" rx="6" fill="${c.deep}" opacity=".28"/>`;
    }
    return `${shadow(400, 826, 240)}
      <rect x="208" y="232" width="404" height="590" rx="24" fill="${c.dark}"/>
      <rect x="196" y="220" width="404" height="590" rx="24" fill="${W}"/>
      <path d="M196 244a24 24 0 0 1 24-24h356a24 24 0 0 1 24 24v126H196z" fill="${c.main}"/>
      <rect x="236" y="264" width="170" height="20" rx="10" fill="${W}"/>
      <rect x="236" y="304" width="110" height="14" rx="7" fill="${W}" opacity=".7"/>
      ${heart(540, 296, 54, W)}
      ${rows}
      <path d="M256 440l9 10 16-20" fill="none" stroke="${a.dark}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M256 556l9 10 16-20" fill="none" stroke="${a.dark}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
  resaltadores(c, a, b) {
    const m = (x, rot, col) => `<g transform="translate(${x} 520) rotate(${rot})">
      <rect x="-42" y="-230" width="84" height="430" rx="30" fill="${col.main}"/>
      <rect x="-42" y="-230" width="84" height="150" rx="30" fill="${col.dark}"/>
      <rect x="-42" y="-110" width="84" height="20" fill="${col.deep}" opacity=".35"/>
      <rect x="-24" y="-50" width="48" height="150" rx="14" fill="${W}" opacity=".6"/>
      <path d="M-22 200h44l-8 46h-28z" fill="${col.deep}"/></g>`;
    return `${shadow(400, 790, 260)}${m(270, -14, c)}${m(400, 0, a)}${m(530, 14, b || c)}`;
  },
  lapiceras(c, a, b) {
    const p = (x, rot, col) => `<g transform="translate(${x} 520) rotate(${rot})">
      <rect x="-20" y="-270" width="40" height="470" rx="18" fill="${col.main}"/>
      <rect x="-20" y="-270" width="40" height="120" rx="18" fill="${col.dark}"/>
      <rect x="14" y="-250" width="12" height="130" rx="6" fill="${col.deep}"/>
      <path d="M-20 196h40l-14 60a6 6 0 0 1-12 0z" fill="${col.deep}"/>
      <circle cx="0" cy="-290" r="26" fill="${col.dark}"/>${heart(0, -290, 26, W)}</g>`;
    return `${shadow(400, 800, 240)}${p(280, -18, c)}${p(400, 0, a)}${p(520, 18, b || c)}`;
  },
  stickers(c, a, b) {
    const d = b || c;
    return `${shadow(400, 810, 240)}
      <rect x="196" y="226" width="424" height="580" rx="26" fill="${c.dark}" opacity=".5"/>
      <rect x="184" y="214" width="424" height="580" rx="26" fill="${W}"/>
      <circle cx="290" cy="320" r="58" fill="${c.soft}"/>${heart(290, 324, 70, c.main)}
      <circle cx="430" cy="320" r="58" fill="${a.soft}"/>${star(430, 320, 46, a.main)}
      <circle cx="540" cy="330" r="34" fill="${d.main}"/>
      <rect x="232" y="420" width="150" height="74" rx="37" fill="${a.main}"/>
      <rect x="258" y="450" width="98" height="14" rx="7" fill="${W}"/>
      <circle cx="486" cy="462" r="62" fill="${d.soft}"/>${flower(486, 462, 24, d.main, a.main)}
      <circle cx="286" cy="610" r="62" fill="${d.soft}"/>${flower(286, 610, 24, c.main, d.dark)}
      <path d="M392 560h170v100a20 20 0 0 1-20 20H412a20 20 0 0 1-20-20z" fill="${c.main}"/>
      ${heart(477, 622, 46, W)}
      ${star(250, 730, 26, a.dark)}${heart(350, 728, 40, d.dark)}${star(450, 730, 26, c.dark)}${heart(545, 728, 40, a.dark)}`;
  },
  portalapices(c, a, b) {
    const d = b || a;
    const pen = (x, h, col, rot) => `<g transform="translate(${x} 520) rotate(${rot})">
      <rect x="-17" y="${-h}" width="34" height="${h}" rx="8" fill="${col.main}"/>
      <path d="M-17 ${-h}h34l-17-46z" fill="${col.soft}"/><path d="M-6 ${-h - 28}h12l-6-18z" fill="${col.deep}"/></g>`;
    return `${shadow(400, 800, 220)}
      ${pen(320, 280, a, -12)}${pen(380, 330, d, -3)}${pen(440, 300, c, 6)}${pen(494, 250, a, 14)}
      <path d="M250 470h300l-26 300a26 26 0 0 1-26 24H302a26 26 0 0 1-26-24z" fill="${c.main}"/>
      <rect x="240" y="452" width="320" height="42" rx="21" fill="${c.dark}"/>
      <circle cx="400" cy="640" r="70" fill="${W}" opacity=".9"/>${heart(400, 646, 80, a.main)}`;
  },
  botella(c, a) {
    return `${shadow(400, 836, 150)}
      <rect x="356" y="170" width="88" height="70" rx="16" fill="${c.deep}"/>
      <path d="M344 150a56 56 0 0 1 112 0" fill="none" stroke="${c.deep}" stroke-width="16" stroke-linecap="round"/>
      <path d="M330 290a50 50 0 0 1 50-50h40a50 50 0 0 1 50 50v20a40 40 0 0 0 12 28 60 60 0 0 1 18 42v390a60 60 0 0 1-60 60H360a60 60 0 0 1-60-60V380a60 60 0 0 1 18-42 40 40 0 0 0 12-28z" fill="${c.main}"/>
      <rect x="300" y="470" width="200" height="190" fill="${W}" opacity=".85"/>
      ${flower(400, 565, 30, a.main, c.dark)}
      <path d="M330 400v330" stroke="${W}" stroke-width="14" stroke-linecap="round" opacity=".45"/>`;
  },
  tote(c, a) {
    return `${shadow(400, 836, 230)}
      <path d="M310 400V300a90 90 0 0 1 180 0v100" fill="none" stroke="${c.dark}" stroke-width="26" stroke-linecap="round"/>
      <path d="M214 372h372l34 420a28 28 0 0 1-28 30H208a28 28 0 0 1-28-30z" fill="${c.main}"/>
      <path d="M214 372h372l4 46H210z" fill="${c.dark}" opacity=".5"/>
      ${heart(400, 610, 190, W)}${heart(400, 610, 110, a.main)}
      ${star(270, 480, 22, W)}${star(540, 740, 22, W)}`;
  },
  washi(c, a, b) {
    const d = b || c;
    const roll = (cx, cy, r, col, pat) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col.main}"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col.dark}" stroke-width="${r * 0.2}" stroke-dasharray="${pat}" opacity=".7"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.52}" fill="${W}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.38}" fill="${col.soft}"/>`;
    return `${shadow(400, 800, 270)}
      ${roll(290, 400, 130, c, '18 18')}${roll(520, 470, 110, a, '6 16')}${roll(360, 640, 150, d, '30 14')}
      <path d="M470 760l150-30v44l-150 30z" fill="${d.main}" opacity=".9"/>`;
  },
  lamina(c, a, b) {
    const d = b || a;
    return `${shadow(400, 846, 230)}
      <rect x="196" y="186" width="408" height="640" rx="10" fill="${c.deep}"/>
      <rect x="220" y="210" width="360" height="592" fill="${W}"/>
      <rect x="252" y="242" width="296" height="528" fill="${c.soft}"/>
      <path d="M252 600c60-80 120-80 170-20s90 50 126-10v200H252z" fill="${c.main}"/>
      <path d="M252 680c70-50 130-40 180 0s80 30 116 0v90H252z" fill="${d.main}"/>
      <circle cx="450" cy="370" r="74" fill="${a.main}"/>
      ${star(320, 320, 22, d.dark)}${star(500, 500, 16, c.dark)}`;
  },
  vela(c, a) {
    return `${shadow(400, 800, 200)}
      <path d="M400 250c-34 40-44 66-44 90a44 44 0 0 0 88 0c0-24-10-50-44-90z" fill="${a.main}"/>
      <path d="M400 310c-14 18-18 28-18 38a18 18 0 0 0 36 0c0-10-4-20-18-38z" fill="${W}"/>
      <rect x="394" y="376" width="12" height="60" rx="6" fill="${c.deep}"/>
      <rect x="250" y="430" width="300" height="360" rx="40" fill="${c.main}"/>
      <rect x="250" y="430" width="300" height="60" rx="30" fill="${c.soft}"/>
      <rect x="296" y="540" width="208" height="170" rx="18" fill="${W}"/>
      <rect x="326" y="576" width="148" height="12" rx="6" fill="${c.dark}"/>
      <rect x="350" y="604" width="100" height="10" rx="5" fill="${c.dark}" opacity=".45"/>
      ${heart(400, 664, 40, a.main)}`;
  },
};

function frame(w, h, bg, soft, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${soft}${inner}</svg>\n`;
}
function product(name, kind, pal, accent, third, variant = 0) {
  const c = P[pal], a = P[accent], b = third ? P[third] : null;
  const deco = [
    `<circle cx="400" cy="520" r="330" fill="${c.soft}"/>${star(120, 170, 26, W)}${star(690, 250, 18, W)}${heart(680, 860, 44, W, 14)}`,
    `<path d="M0 640c160-110 300-70 430 0s260 60 370-30v390H0z" fill="${c.soft}"/>${star(680, 150, 28, W)}${heart(110, 240, 40, W, -14)}`,
    `<rect x="110" y="150" width="580" height="760" rx="290" fill="${c.soft}"/>${star(110, 860, 24, W)}${star(700, 130, 20, W)}`,
  ][variant % 3];
  fs.writeFileSync(path.join(OUT, name + '.svg'), frame(800, 1000, c.bg, deco, art[kind](c, a, b)));
}

/* nombre de archivo, tipo, color, acento, tercer color, fondo */
[
  ['cuaderno-rosa', 'cuaderno', 'rosa', 'malva', null, 0],
  ['cuaderno-lila', 'cuaderno', 'lila', 'rosa', null, 1],
  ['cuaderno-menta', 'cuaderno', 'menta', 'durazno', null, 2],
  ['libreta-durazno', 'libreta', 'durazno', 'rosa', null, 1],
  ['libreta-malva', 'libreta', 'malva', 'rosa', null, 0],
  ['planner-semanal', 'planner', 'rosa', 'malva', null, 2],
  ['planner-diario', 'planner', 'lila', 'malva', null, 0],
  ['cartuchera-rosa', 'cartuchera', 'rosa', 'malva', null, 1],
  ['cartuchera-celeste', 'cartuchera', 'celeste', 'rosa', null, 0],
  ['cartuchera-manteca', 'cartuchera', 'manteca', 'malva', null, 2],
  ['resaltadores-pastel', 'resaltadores', 'rosa', 'lila', 'menta', 0],
  ['resaltadores-candy', 'resaltadores', 'manteca', 'durazno', 'rosa', 1],
  ['lapiceras-corazon', 'lapiceras', 'rosa', 'malva', 'lila', 2],
  ['lapiceras-gel', 'lapiceras', 'celeste', 'menta', 'lila', 1],
  ['stickers-love', 'stickers', 'rosa', 'malva', 'lila', 1],
  ['stickers-flores', 'stickers', 'menta', 'durazno', 'manteca', 0],
  ['washi-pastel', 'washi', 'rosa', 'lila', 'menta', 2],
  ['portalapices-lila', 'portalapices', 'lila', 'rosa', 'menta', 0],
  ['taza-corazon', 'taza', 'rosa', 'malva', null, 2],
  ['taza-malva', 'taza', 'malva', 'rosa', null, 1],
  ['botella-menta', 'botella', 'menta', 'rosa', null, 0],
  ['botella-durazno', 'botella', 'durazno', 'malva', null, 2],
  ['tote-rosa', 'tote', 'rosa', 'malva', null, 0],
  ['lamina-atardecer', 'lamina', 'malva', 'rosa', 'durazno', 1],
  ['vela-vainilla', 'vela', 'manteca', 'durazno', null, 2],
].forEach((r) => product(...r));

/* ---------- Composiciones para banners ---------- */
const place = (kind, c, a, b, x, y, s, rot) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s}) translate(-400 -520)">${art[kind](P[c], P[a], b ? P[b] : null)}</g>`;

function banner(name, w, h, bg, blob, items) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), frame(w, h, bg, blob, items.join('')));
}
banner('hero-1', 1200, 1200, P.rosa.bg,
  `<circle cx="600" cy="620" r="470" fill="${P.rosa.soft}"/>${star(140, 190, 34, W)}${star(1060, 300, 24, W)}${heart(1040, 1020, 60, W, 12)}${heart(170, 980, 44, P.rosa.main, -12)}`,
  [place('planner', 'rosa', 'malva', null, 420, 610, 1.05, -8), place('taza', 'malva', 'rosa', null, 840, 760, 0.82, 6), place('lapiceras', 'rosa', 'lila', 'menta', 860, 380, 0.6, 16)]);
banner('hero-2', 1200, 1200, P.lila.bg,
  `<rect x="170" y="150" width="860" height="940" rx="430" fill="${P.lila.soft}"/>${star(150, 260, 30, W)}${star(1070, 900, 30, W)}${heart(1030, 220, 56, P.rosa.main, 14)}`,
  [place('cuaderno', 'lila', 'rosa', null, 440, 600, 1.02, -7), place('cartuchera', 'rosa', 'malva', null, 800, 850, 0.78, 5), place('resaltadores', 'rosa', 'manteca', 'menta', 850, 400, 0.55, 12)]);
banner('hero-3', 1200, 1200, P.durazno.bg,
  `<path d="M0 760c240-170 450-110 640 0s390 90 560-40v480H0z" fill="${P.durazno.soft}"/><circle cx="600" cy="520" r="380" fill="${P.durazno.soft}"/>${star(160, 200, 30, W)}${heart(1040, 240, 56, W, 12)}`,
  [place('tote', 'rosa', 'malva', null, 430, 640, 1.0, -6), place('botella', 'menta', 'rosa', null, 830, 660, 0.82, 7), place('vela', 'manteca', 'durazno', null, 700, 930, 0.5, 0)]);
banner('promo-escritorio', 1200, 900, P.menta.bg,
  `<circle cx="820" cy="470" r="380" fill="${P.menta.soft}"/>${star(120, 140, 26, W)}`,
  [place('portalapices', 'lila', 'rosa', 'menta', 700, 500, 0.82, -4), place('washi', 'rosa', 'lila', 'menta', 990, 600, 0.56, 8)]);
banner('promo-regalos', 1200, 900, P.malva.bg,
  `<circle cx="820" cy="470" r="380" fill="${P.malva.soft}"/>${heart(140, 150, 50, W, -10)}`,
  [place('taza', 'rosa', 'malva', null, 720, 500, 0.86, -5), place('vela', 'manteca', 'durazno', null, 1000, 560, 0.6, 6)]);
banner('promo-clases', 1200, 900, P.celeste.bg,
  `<circle cx="820" cy="470" r="380" fill="${P.celeste.soft}"/>${star(140, 150, 28, W)}`,
  [place('cartuchera', 'celeste', 'rosa', null, 760, 540, 0.84, -6), place('lapiceras', 'rosa', 'malva', 'lila', 1010, 420, 0.52, 14)]);
banner('nosotros', 1000, 1200, P.rosa.bg,
  `<rect x="90" y="110" width="820" height="980" rx="410" fill="${P.rosa.soft}"/>${star(130, 200, 28, W)}${heart(870, 1060, 50, P.rosa.main, 12)}`,
  [place('lamina', 'malva', 'rosa', 'durazno', 400, 560, 0.86, -5), place('stickers', 'rosa', 'malva', 'lila', 700, 780, 0.6, 8), place('washi', 'rosa', 'lila', 'menta', 300, 960, 0.4, 0)]);

console.log('Ilustraciones generadas en', OUT, '→', fs.readdirSync(OUT).length, 'archivos');
