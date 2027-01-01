import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const cfg = JSON.parse(await readFile('profile/config.json', 'utf8'));
const font = await readFile('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2');
let data, sample = false;
try { data = JSON.parse(await readFile('profile/data/github.json', 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw e; sample = true; data = sampleData(); }

// All public repos once fetched. A config entry with the same link overrides the text.
const key = p => p.link.toLowerCase().replace(/\/$/, '');
const own = new Map(cfg.projects.map(p => [key(p), p]));
const projects = data?.projects
  ? [...data.projects.map(p => own.get(key(p)) ?? p), ...cfg.projects.filter(p => !p.link.startsWith('https://github.com/'))]
  : cfg.projects;

function seeded(s = 7) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function sampleData() {
  const r = seeded(11), day = 864e5, start = Date.UTC(2025, 11, 28);
  const weeks = Array.from({ length: 52 }, (_, w) => Array.from({ length: 7 }, (_, d) => ({
    date: new Date(start + (w * 7 + d) * day).toISOString().slice(0, 10), weekday: d,
    contributionCount: r() < 0.4 ? 0 : Math.floor(r() * 9) })));
  return { commits: 420, prs: 24, issues: 12, stars: 8, repos: 15, followers: 10, weeks,
    total: weeks.flat().reduce((s, d) => s + d.contributionCount, 0),
    languages: { Python: 62, TypeScript: 25, CSS: 8, JavaScript: 5 } };
}

// Colours. To change the accent, replace the reds below.
const themes = {
  light: { card:'#F6F3FC', border:'#DDD3F0', text:'#14092B', dim:'#6B5E85', sq:['#EBE3FA','#D3C2F8','#B185F0','#8B3FE0','#4C1D95'] },
  dark:  { card:'#000000', border:'#262626', text:'#F5F5F5', dim:'#9A9A9A', sq:['#160D1F','#3B1466','#6D28D9','#9D4EDD','#D8B4FE'] }
};
const mix = (a, b, t) => '#' + [1,3,5].map(i => Math.round(parseInt(a.substr(i,2),16)*(1-t) + parseInt(b.substr(i,2),16)*t).toString(16).padStart(2,'0')).join('');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
const n = v => +v.toFixed(2);
const sq = (x, y, s, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(s)}" height="${n(s)}" rx="${n(s*0.2)}" fill="${fill}" ${extra}/>`;
const anim = (cls, d) => `class="${cls}" style="animation-delay:${n(d)}s"`;

const css = `
.flow{stroke-dasharray:5 19;animation:flow 1.2s linear infinite}
.scan{opacity:0;animation:scan 12s linear infinite}
@keyframes flow{to{stroke-dashoffset:-24}}
@keyframes scan{0%{opacity:0;transform:none}8%,11%{opacity:1;transform:none}45%{opacity:1;transform:translateX(980px)}50%,100%{opacity:0;transform:translateX(980px)}}
.first{animation:first 12s linear infinite both}.second{opacity:0;animation:second 12s linear infinite both}
@keyframes first{0%,44%{opacity:1}49%,94%{opacity:0}99%,100%{opacity:1}}
@keyframes second{0%,44%{opacity:0}49%,94%{opacity:1}99%,100%{opacity:0}}
.pop,.drop,.flip{transform-box:fill-box;transform-origin:center;animation:12s ease-out infinite both}
.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}
.cover{opacity:0;animation:cover 12s linear infinite both}
.draw{stroke-dasharray:1;animation:draw 12s linear infinite both}
.sweep{opacity:0;animation:sweep 12s linear infinite}
@keyframes pop{0%{opacity:0;transform:scale(0)}5%,90%{opacity:1;transform:scale(1)}94%,100%{opacity:0;transform:scale(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}6%,90%{opacity:1;transform:none}94%,100%{opacity:0}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}6%,90%{opacity:1;transform:none}94%,100%{opacity:0;transform:scaleX(0)}}
@keyframes cover{0%{opacity:1}6%,92%{opacity:0}96%,100%{opacity:1}}
@keyframes draw{0%{stroke-dashoffset:1}22%,90%{stroke-dashoffset:0}94%,100%{stroke-dashoffset:1}}
@keyframes sweep{0%,20%{opacity:0;transform:translateX(0)}22%{opacity:.35}38%{opacity:0;transform:translateX(760px)}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

async function card(t, w, h, body, label = false) {
  const text = (s, x, y, size = 20, fill = t.text, anchor = 'start') =>
    `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
  let inner = body(text);
  if (label) inner += text('Sample data', w - 20, 28, 15, t.dim, 'end');
  const chars = [...inner.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1].replace(/&(amp|lt|gt|quot);/g, '&<>"')).join('') || ' ';
  const sub = await subsetFont(font, chars, { targetFormat: 'woff2' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}text{font-family:M,monospace}${css}</style>
<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="16" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>${inner}</svg>`;
}

// Portrait: 40x40 cells, each a tone 0..6, or -1 for background.
async function portrait() {
  let img;
  try { img = sharp(await readFile(cfg.photo)).rotate(); }
  catch (e) {
    if (e.code !== 'ENOENT') throw e;
    return { placeholder: true, cells: Array.from({ length: N*N }, (_, i) => {
      const x = (i % N) * 40 / N - 19.5, y = Math.floor(i / N) * 40 / N;
      return (x*x + (y-15)**2 < 81 || (y > 26 && (x/15)**2 + ((y-40)/14)**2 < 1)) ? 3 : -1; }) };
  }
  if (cfg.crop) img = sharp(await img.extract(cfg.crop).toBuffer()); // {left,top,width,height}
  const raw = await img.resize(N, N, { fit: 'cover', position: sharp.strategy.attention })
    .flatten({ background: '#ffffff' }).toColourspace('srgb').raw().toBuffer();
  const px = i => [raw[i*3], raw[i*3+1], raw[i*3+2]];
  const bg = [0,1,2].map(c => [0, N-1, 2*N, 3*N-1].reduce((s, i) => s + px(i)[c], 0) / 4);
  const lum = Array.from({ length: N*N }, (_, i) => {
    const p = px(i);
    return Math.hypot(...p.map((v, c) => v - bg[c])) < 40 ? null : 0.299*p[0] + 0.587*p[1] + 0.114*p[2]; });
  const fg = lum.filter(v => v !== null), lo = Math.min(...fg), hi = Math.max(...fg);
  return { cells: lum.map(v => v === null ? -1 : Math.min(6, Math.floor((v - lo) / (hi - lo || 1) * 7))) };
}

const N = 64, P = 360 / N;
const face = await portrait();

const glyphs = Object.fromEntries(('A:ehhvhhh B:uhhuhhu C:ehggghe D:uhhhhhu E:vgguggv F:vgguggg G:ehgnhhf H:hhhvhhh I:e44444e J:72222ic K:hikoki' +
  'h L:ggggggv M:hrllhhh N:hhpljhh O:ehhhhhe P:uhhuggg Q:ehhhlid R:uhhukih S:fgge11u T:v444444 U:hhhhhhe V:hhhhha4 W:hhhllla X:hha4ahh Y:hha4444 Z:v1248gv ' +
  '0:ehjlphe 1:4c4444e 2:eh1248v 3:u11e11u 4:26aiv22 5:vgu11he 6:68guhhe 7:v124888 8:ehhehhe 9:ehhf12c')
  .split(' ').map(g => g.split(':')));

async function header(t, dark) {
  const tones = Array.from({ length: 7 }, (_, i) => i < 3 ? mix(t.sq[1], t.sq[3], i/3) : mix(t.sq[3], dark ? '#FFD9D6' : '#3A0305', (i-3)/3));
  return card(t, 1280, 420, text => {
    let s = '';
    face.cells.forEach((v, i) => {
      const x = 40 + (i%N)*P, y = 30 + Math.floor(i/N)*P;
      // Light theme: darker photo pixels get deeper colour. Dark theme: brighter pixels get lighter colour.
      s += v < 0 ? sq(x, y, P - 0.7, t.sq[0]) : sq(x, y, P - 0.7, tones[dark ? v : 6 - v], anim('pop', (i%N + Math.floor(i/N)) * 1.6 / N));
    });
    const names = [cfg.name.toUpperCase(), cfg.username.toUpperCase()];
    const width = Math.max(...names.map(x => x.length)) * 6 - 1;
    const p = Math.min(15, 800 / width);
    for (let c = 0; c < width; c++) for (let r = 0; r < 7; r++) s += sq(450 + c*p, 110 + r*p, p - 2, t.sq[0]);
    names.forEach((name, n) => [...name].forEach((ch, k) => {
      for (let c = 0; c < 5; c++) for (let r = 0; r < 7; r++)
        if (glyphs[ch] && (parseInt(glyphs[ch][r], 32) >> (4 - c)) & 1)
          s += sq(450 + (k*6 + c)*p, 110 + r*p, p - 2, t.sq[3], anim(n ? 'second' : 'first', (k*6 + c)*0.012));
    }));
    s += `<defs><linearGradient id="g"><stop offset="0" stop-color="${t.sq[4]}" stop-opacity="0"/><stop offset=".5" stop-color="${t.sq[4]}"/><stop offset="1" stop-color="${t.sq[4]}" stop-opacity="0"/></linearGradient></defs>`;
    s += `<rect class="sweep" x="420" y="104" width="90" height="${7*p + 10}" fill="url(#g)"/>`;
    s += text(cfg.role, 450, 250, 28) + text(cfg.location, 450, 294, 20, t.dim);
    if (face.placeholder) s += text('Placeholder portrait: add profile/photo.jpg', 450, 408, 13, t.dim);
    return s;
  });
}

const about = t => card(t, 1280, 90 + cfg.about.length*56, text => {
  let s = text('git log --graph', 40, 48, 22, t.dim);
  s += `<path class="draw" pathLength="1" d="M52 90V${90 + (cfg.about.length-1)*56}" stroke="${t.sq[2]}" stroke-width="4"/>`;
  cfg.about.forEach((c, i) => {
    const y = 90 + i*56, hash = createHash('sha1').update(c.message).digest('hex').slice(0, 7);
    s += `<g ${anim('pop', i*0.6)}>${sq(42, y-10, 20, t.sq[3])}${text(hash, 84, y+7, 20, t.sq[3])}${text((i ? '' : '(HEAD -> main) ') + c.message, 196, y+7)}${text(c.date, 1240, y+7, 18, t.dim, 'end')}</g>`;
  });
  return s;
});

function logo(slug, x, y, size, color) {
  const icon = slug && icons['si' + slug[0].toUpperCase() + slug.slice(1)];
  if (icon) return `<path transform="translate(${x} ${y}) scale(${size/24})" d="${icon.path}" fill="${color}"/>`;
  const d = slug === 'linkedin' ? 'M3 3h18v18H3zM8 11v6M8 7v.5M12 17v-6M12 13q4-4 4 0v4'
    : slug === 'email' ? 'M3 5h18v14H3zM3 6l9 7 9-7' : 'M8 6l-6 6 6 6M16 6l6 6-6 6';
  return `<path transform="translate(${x} ${y}) scale(${size/24})" d="${d}" fill="none" stroke="${color}" stroke-width="2"/>`;
}

const stack = t => card(t, 1280, 40 + Math.ceil(cfg.stack.length/8)*150, text =>
  cfg.stack.slice(0, 16).map(([name, slug], i) => {
    const x = 45 + (i%8)*150, y = 25 + Math.floor(i/8)*150;
    const mark = logo(slug, x+48, y+26, 44, t.sq[3]);
    return `<g ${anim('flip', i*0.14)}>${sq(x, y, 140, t.sq[0])}${mark}${text(name, x+70, y+112, 18, t.text, 'middle')}</g>`;
  }).join(''));

const stats = t => card(t, 630, 400, text => {
  const items = [['commits*', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const max = Math.max(1, ...items.map(i => i[1]));
  let s = text('Activity', 30, 44, 24);
  items.forEach(([label, v], i) => {
    const x = 50 + i*115, h = v ? Math.max(1, Math.round(Math.log(v+1) / Math.log(max+1) * 9)) : 0;
    for (let k = 0; k < h; k++) s += sq(x+12, 310 - k*24, 46, t.sq[Math.min(4, 1 + Math.floor(k/3))], anim('drop', i*0.3 + k*0.1)).replace('height="46"', 'height="20"');
    s += text(v, x+35, 320 - h*24, 22, t.text, 'middle') + text(label, x+35, 356, 17, t.dim, 'middle');
  });
  return s + text('* past year. Heights use a log scale.', 30, 384, 14, t.dim);
}, sample);

const langColors = t => [t.sq[3], t.sq[4], t.sq[2], t.sq[1], t.dim];
const languages = t => card(t, 630, 400, text => {
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const list = all.slice(0, 4);
  if (all.length > 4) list.push(['Other', all.slice(4).reduce((s, l) => s + l[1], 0)]);
  const total = list.reduce((s, l) => s + l[1], 0);
  let s = text('Languages', 30, 44, 24);
  if (!total) return s + text('No public code yet', 30, 100, 18, t.dim);
  const parts = list.map(([name, v]) => ({ name, n: Math.floor(v/total*100), rem: (v/total*100) % 1 }));
  let left = 100 - parts.reduce((a, p) => a + p.n, 0);
  [...parts].sort((a, b) => b.rem - a.rem).forEach(p => { if (left > 0) { p.n++; left--; } });
  const cells = parts.flatMap((p, i) => Array(p.n).fill(i));
  cells.forEach((c, i) => s += sq(30 + (i%10)*30, 70 + Math.floor(i/10)*30, 26, langColors(t)[c], anim('pop', i*0.03)));
  parts.forEach((p, i) => s += sq(360, 90 + i*44, 20, langColors(t)[i]) + text(p.name, 392, 107 + i*44, 18) + text(p.n + '%', 600, 107 + i*44, 18, t.dim, 'end'));
  return s;
}, sample);

function streaks(days) {
  let run = [], best = [];
  for (const d of days) { run = d.contributionCount ? [...run, d] : []; if (run.length > best.length) best = run; }
  let i = days.length - 1, current = [];
  if (days[i] && !days[i].contributionCount) i--; // today may still be empty
  while (i >= 0 && days[i].contributionCount) current.unshift(days[i--]);
  return { best, current };
}
const range = r => r.length ? `${r[0].date} to ${r.at(-1).date}` : 'none yet';
const streak = t => card(t, 1280, 250, text => {
  const days = data.weeks.flat(), { best, current } = streaks(days), inBest = new Set(best.map(d => d.date));
  const max = Math.max(1, ...days.map(d => d.contributionCount));
  // The snake goes down one week and up the next, eating the coloured squares.
  const N = data.weeks.length * 7, step = 0.05, T = N * step;
  const at = i => { const w = Math.floor(i/7), r = i % 7; return [30 + w*16, 70 + (w % 2 ? 6 - r : r)*16]; };
  const stops = [];
  for (let i = 0; i < N; i++) if (i % 7 === 0 || i % 7 === 6) stops.push(`${n(i/N*100)}%{opacity:1;transform:translate(${at(i)[0]}px,${at(i)[1]}px)}`);
  stops.push(`100%{opacity:1;transform:translate(${at(N-1)[0]}px,${at(N-1)[1]}px)}`);
  let s = `<style>.snake{opacity:0;animation:snake ${n(T)}s linear infinite}@keyframes snake{${stops.join('')}}
.eaten{animation:eaten ${n(T)}s linear infinite}@keyframes eaten{0%,45%{opacity:0}50%,100%{opacity:1}}</style>`;
  data.weeks.forEach((week, w) => week.forEach(d => {
    const x = 30 + w*16, y = 70 + d.weekday*16;
    const i = w*7 + (w % 2 ? 6 - d.weekday : d.weekday);
    s += sq(x, y, 13, t.sq[0]);
    if (d.contributionCount) s += sq(x, y, 13, t.sq[Math.ceil(d.contributionCount/max*4)], anim('eaten', i*step - T));
    if (inBest.has(d.date)) s += sq(x, y, 13, 'none', `stroke="${t.text}" stroke-width="2"`);
  }));
  for (let k = 7; k >= 0; k--) s += `<rect class="snake" width="13" height="13" rx="4" fill="${k ? t.sq[4] : t.text}" style="animation-delay:${n(k*step - T)}s"/>`;
  s += text('Past year, longest streak outlined', 30, 44, 20);
  [['Total contributions', data.total, 'past year'], ['Current streak', current.length + (current.length === 1 ? ' day' : ' days'), range(current)], ['Longest streak', best.length + ' days', range(best)]]
    .forEach(([a, b, c], i) => { const y = 42 + i*68; s += text(a, 930, y, 15, t.dim) + text(b, 930, y+28, 26) + text(c, 930, y+48, 13, t.dim); });
  return s;
}, sample);

const gaia = t => card(t, 1280, 480, text => {
  let lines = '', nodes = '';
  cfg.gaia.subordinates.forEach(([name, role, built], i) => {
    const side = i < 5 ? 0 : 1, x = side ? 950 : 80, y = 80 + (i%5)*76;
    lines += `<path class="draw" pathLength="1" d="M640 232H${side ? 820 : 460}V${y+28}H${side ? x : x+250}" fill="none" stroke="${t.sq[built ? 3 : 1]}" stroke-width="3"/>`;
    nodes += `<g ${anim('pop', 0.8 + i*0.2)}><rect x="${x}" y="${y}" width="250" height="56" rx="10" fill="${built ? t.sq[3] : t.card}" stroke="${t.sq[built ? 3 : 2]}" stroke-width="2" ${built ? '' : 'stroke-dasharray="6 4"'}/>${text(name, x+16, y+35, 20, built ? '#FBF3EC' : t.text)}${text(role, x+234, y+35, 14, built ? '#FBF3EC' : t.dim, 'end')}</g>`;
  });
  return text('GAIA core and its subordinates', 40, 44, 24) + lines + `<g ${anim('pop', 0.2)}>${sq(575, 167, 130, t.sq[4])}${text('CORE', 640, 240, 28, t.card, 'middle')}</g>` + nodes
    + text('Solid: implemented. Dashed: stub.', 640, 456, 16, t.dim, 'middle');
});

const nad = t => card(t, 1280, 500, text => {
  const rnd = seeded(23), X = l => 150 + l*196;
  const layers = [8, 8, 7, 7, 6, 4].map((count, l) => Array.from({ length: count }, (_, i) =>
    ({ x: X(l), y: 120 + i*30 + (8-count)*15, cut: l > 0 && l < 5 && rnd() < 0.35 })));
  let s = text(cfg.nad.title, 40, 48, 28) + text(cfg.nad.line, 40, 80, 18, t.dim);
  layers.slice(1).forEach((layer, l) => layers[l].forEach((a, i) => layer.forEach((b, j) => {
    if (Math.abs((a.y - b.y) / 30) > 1.2 && (i + j) % 5) return;
    const d = `M${a.x+11} ${a.y+11}L${b.x+11} ${b.y+11}`;
    if (a.cut || b.cut) s += `<path d="${d}" stroke="${t.sq[2]}" stroke-width="1" ${anim('cover', 1 + (b.cut ? l+1 : l)*0.8)}/>`;
    else s += `<path d="${d}" stroke="${t.sq[1]}" stroke-width="1.5"/>` + ((i + j) % 3 ? '' : `<path class="flow" d="${d}" stroke="${t.sq[4]}" stroke-width="2"/>`);
  })));
  layers.forEach((layer, l) => layer.forEach(n => {
    s += sq(n.x, n.y, 22, n.cut ? t.card : t.sq[3], n.cut ? `stroke="${t.sq[1]}" stroke-dasharray="3 3"` : '');
    if (n.cut) s += sq(n.x, n.y, 22, t.sq[4], anim('cover', 1 + l*0.8));
  }));
  s += `<g class="scan"><rect x="${X(0)-16}" y="106" width="54" height="262" rx="10" fill="${t.sq[3]}" fill-opacity=".12" stroke="${t.sq[4]}" stroke-width="2"/>${text('agent', X(0)+11, 388, 14, t.sq[4], 'middle')}</g>`;
  ['Trained network', 'DDPG agent prunes', 'Distillation recovers', 'Compact network'].forEach((label, i) => {
    const x = 40 + i*312;
    s += `<g ${anim('pop', 0.3 + i*0.5)}><rect x="${x}" y="420" width="264" height="48" rx="10" fill="${t.sq[0]}" stroke="${t.sq[2]}"/>${text(label, x+132, 450, 17, t.text, 'middle')}</g>`;
    if (i < 3) [0,1,2].forEach(k => s += sq(x + 272 + k*11, 440, 7, t.sq[3], anim('pop', 0.6 + i*0.5 + k*0.1)));
  });
  return s + text('Illustration, not experiment results', 1240, 48, 14, t.dim, 'end');
});

const heading = t => card(t, 1280, 90, text => [0,1,2,3].map(i => sq(36 + i*26, 35, 20, t.sq[i+1], anim('pop', i*0.2))).join('') + text('Projects', 156, 55, 28));

function wrap(s, max) {
  const out = [''];
  for (const word of s.split(' ')) {
    if ((out.at(-1) + ' ' + word).trim().length > max) out.push('');
    out[out.length-1] = (out.at(-1) + ' ' + word).trim();
  }
  return out;
}
const project = (t, p) => card(t, 630, 260, text => {
  const hash = createHash('sha1').update(p.name).digest();
  let s = text(p.name.length > 26 ? p.name.slice(0, 24) + '..' : p.name, 30, 52, 28);
  for (let i = 0; i < 15; i++) s += sq(500 + (i%5)*22, 24 + Math.floor(i/5)*22, 18, t.sq[hash[i] % 4], anim('pop', i*0.08));
  wrap(p.description, 52).slice(0, 3).forEach((l, i) => s += text(l, 30, 116 + i*26, 18, t.dim));
  s += sq(30, 214, 16, t.sq[3]) + text(p.language, 56, 228, 16);
  let x = 600;
  // Keep only the tags that fit beside the language name.
  for (const tag of [...p.tags].reverse()) {
    const w = tag.length*9 + 20;
    if (x - w < 220) continue;
    x -= w;
    s += `<rect x="${x}" y="206" width="${w}" height="32" rx="8" fill="${t.sq[0]}"/>` + text(tag, x + w/2, 227, 15, t.text, 'middle');
    x -= 8;
  }
  return s;
});

const link = (t, l) => card(t, 290, 90, text => `<g ${anim('pop', 0.2)}>${logo(l.icon, 56, 30, 30, t.sq[3])}</g>` + text(l.name, 102, 53, 22));

const footer = t => card(t, 1280, 160, text => {
  let s = text('$ git push origin main', 40, 50, 22);
  for (let i = 0; i < 48; i++) s += sq(40 + i*25, 72, 20, t.sq[1 + Math.floor(i/12)], anim('pop', 0.3 + i*0.08));
  return s + `<g ${anim('pop', 4.4)}>${text('Everything up-to-date', 40, 132, 20, t.dim)}</g>`;
});

await mkdir('profile/cards', { recursive: true });
const jobs = { header, about, gaia, nad, stack, stats, languages, streak, 'projects-heading': heading, footer };
projects.forEach((p, i) => jobs['project-' + p.name.replace(/[^\w-]/g, '_')] = t => project(t, p));
cfg.links.forEach((l, i) => jobs['link-' + i] = t => link(t, l));
for (const [name, make] of Object.entries(jobs))
  for (const [mode, t] of Object.entries(themes))
    await writeFile(`profile/cards/${name}-${mode}.svg`, await make(t, mode === 'dark'));

const pic = (name, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}"></picture>`;
const linked = (url, inner) => `<a href="${esc(url)}">${inner}</a>`;
const md = [
  pic('header', `${cfg.name}, ${cfg.role}, ${cfg.location}`, '100%'),
  pic('about', 'Commit log: ' + cfg.about.map(a => `${a.message} (${a.date})`).join('; '), '100%'),
  pic('gaia', 'GAIA core connected to: ' + cfg.gaia.subordinates.map(s => `${s[0]} (${s[1]}, ${s[2] ? 'implemented' : 'stub'})`).join(', '), '100%'),
  pic('nad', `${cfg.nad.title}: ${cfg.nad.line}. Illustration.`, '100%'),
  pic('stack', 'Tech stack: ' + cfg.stack.map(s => s[0]).join(', '), '100%'),
  `<p align="center">${pic('stats', 'GitHub activity statistics', '49%')} ${pic('languages', 'Languages used', '49%')}</p>`,
  pic('streak', 'Contribution graph and streaks', '100%'),
  pic('projects-heading', 'Projects', '100%'),
  `<p align="center">${projects.map((p, i) => linked(p.link, pic('project-' + p.name.replace(/[^\w-]/g, '_'), `${p.name}: ${p.description}`, '49%'))).join(' ')}</p>`,
  `<p align="center">${cfg.links.map((l, i) => linked(l.url, pic('link-' + i, l.name, '23%'))).join(' ')}</p>`,
  pic('footer', 'git push origin main: Everything up-to-date', '100%')
];
await writeFile('README.md', md.join('\n\n') + '\n');
console.log(`Rendered ${Object.keys(jobs).length * 2} cards${sample ? ' (sample data)' : ''}.`);
