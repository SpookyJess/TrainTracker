// Dev tool: draws the README images (docs/readme/*.png) with headless Edge.
//
//   node scripts/readme/images.js
//
// - hero.png: the app name and the dark-theme screens of the design canvas.
// - icons.png: a strip of exercise pictograms, drawn from the same data the app uses.
// Needs Node >= 22.18 (TypeScript type stripping) and Microsoft Edge.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

process.removeAllListeners('warning');
process.on('warning', (w) => {
  if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(w);
});

const root = path.join(__dirname, '..', '..');
const out = path.join(root, 'docs', 'readme');
const canvas = path.join(root, 'docs', 'design', 'canvas');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-readme-'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FONT =
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">';
fs.mkdirSync(out, { recursive: true });

const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const fileUrl = (p) => `file:///${p.replace(/\\/g, '/')}`;

function shot(html, name, width, height) {
  const htmlPath = path.join(tmp, `${name}.html`);
  fs.writeFileSync(htmlPath, html);
  execFileSync(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--force-device-scale-factor=2',
      `--window-size=${width},${height}`,
      '--virtual-time-budget=6000',
      `--screenshot=${path.join(out, `${name}.png`)}`,
      fileUrl(htmlPath),
    ],
    { stdio: 'ignore' },
  );
  console.log('ok', name);
}

// --- Canvas boards to static HTML (only what the mockups use: {{path}} holes and <sc-for>). ---
const lookup = (scope, p) =>
  p
    .trim()
    .split('.')
    .reduce((v, k) => (v == null ? v : v[k]), scope);
const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function render(tpl, scope) {
  const open = tpl.indexOf('<sc-for');
  if (open === -1) return tpl.replace(/\{\{([^}]+)\}\}/g, (_, p) => esc(lookup(scope, p)));
  const tagEnd = tpl.indexOf('>', open);
  const attrs = tpl.slice(open, tagEnd);
  const list = lookup(scope, /list="\{\{([^}]+)\}\}"/.exec(attrs)[1]) || [];
  const as = /as="([^"]+)"/.exec(attrs)[1];
  let depth = 1;
  const re = /<sc-for\b|<\/sc-for>/g;
  re.lastIndex = tagEnd + 1;
  let m;
  while ((m = re.exec(tpl))) {
    depth += m[0] === '</sc-for>' ? -1 : 1;
    if (depth === 0) break;
  }
  const inner = tpl.slice(tagEnd + 1, m.index);
  const rest = tpl.slice(m.index + '</sc-for>'.length);
  const body = list.map((item, i) => render(inner, { ...scope, [as]: item, $index: i })).join('');
  return render(tpl.slice(0, open), scope) + body + render(rest, scope);
}

class DCLogic {
  constructor() {
    this.props = {};
    this.state = {};
  }
}

function board(name) {
  const src = fs.readFileSync(path.join(canvas, `${name}.dc.html`), 'utf8');
  const script = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(src)[1];
  const Component = new Function('DCLogic', `${script}\nreturn Component;`)(DCLogic);
  const xdc = /<x-dc>([\s\S]*?)<\/x-dc>/.exec(src)[1];
  const helmet = (/<helmet>([\s\S]*?)<\/helmet>/.exec(xdc) || [, ''])[1];
  const body = render(xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, ''), new Component().renderVals());
  const file = path.join(tmp, `board-${name}.html`);
  fs.writeFileSync(
    file,
    `<!doctype html><html><head><meta charset="utf-8">${helmet}</head><body>${body}</body></html>`,
  );
  return fileUrl(file);
}

// The dark phone of each board sits at x 470, 390 × 844; its top depends on the board's
// description (one line: y 152, two lines: y 174).
function phone(name, scale, top = 152) {
  const w = 390 * scale;
  const h = 844 * scale;
  return `<div class="phone" style="width:${w}px;height:${h}px"><iframe src="${board(name)}" style="left:${-470 * scale}px;top:${-top * scale}px;transform:scale(${scale})"></iframe></div>`;
}

function hero() {
  const scale = 0.62;
  const html = `<!doctype html><html><head><meta charset="utf-8">${FONT}<style>
body{margin:0;width:1280px;height:640px;overflow:hidden;font-family:Inter,sans-serif;background:#0E0E0F;color:#F2F2F0}
.wrap{display:flex;align-items:center;height:100%;padding:0 56px;box-sizing:border-box;gap:40px;
  background:radial-gradient(900px 500px at 85% 40%,rgba(200,240,49,.16),transparent 60%)}
.text{flex:1;display:flex;flex-direction:column;gap:18px}
.badge{align-self:flex-start;padding:6px 12px;border-radius:999px;background:#C8F031;color:#111;font-weight:700;font-size:14px}
h1{margin:0;font-size:64px;font-weight:800;letter-spacing:-2px;line-height:1}
p{margin:0;font-size:21px;line-height:1.45;color:#A1A19C;max-width:400px}
.phones{display:flex;gap:18px;align-items:center}
.phone{position:relative;overflow:hidden;border-radius:${44 * scale}px;box-shadow:0 24px 60px rgba(0,0,0,.6);flex:none}
.phone:nth-child(2){transform:translateY(-22px)}
.phone iframe{position:absolute;width:900px;height:1060px;border:0;transform-origin:0 0}
</style></head><body><div class="wrap"><div class="text">
<span class="badge">Android · iPhone · 100% local</span>
<h1>TrainTracker</h1>
<p>Apunta tu entreno del gimnasio a toques, sin teclear. Rápido, sin cuentas y sin anuncios.</p>
</div><div class="phones">${phone('Inicio', scale)}${phone('Historial', scale, 174)}${phone('Estadisticas', scale)}</div></div></body></html>`;
  shot(html, 'hero', 1280, 640);
}

async function icons() {
  const { drawRecipe } = await load('src/ui/icons/vocabulary.ts');
  const { iconRecipe } = await load('src/ui/icons/exerciseIcons.ts');
  const { COLORS } = await load('src/ui/theme/tokens.ts');
  const exercises = JSON.parse(
    fs.readFileSync(path.join(root, 'src/library/exercises.json'), 'utf8'),
  );
  const ids = [
    1, 6, 13, 17, 30, 33, 41, 46, 55, 64, 75, 84, 97, 100, 124, 129, 148, 161, 163, 165, 179, 196,
    207, 213, 227, 236,
  ];
  const c = COLORS.dark;
  const paint = (p) => (p === 'ink' ? c.text : p === 'accent' ? c.accent : c.surface2);
  const tiles = ids
    .map((id) => exercises.find((e) => e.id === id))
    .filter(Boolean)
    .map((ex) => {
      const body = drawRecipe(iconRecipe(ex))
        .map((s) => {
          const stroke = s.stroke ? ` stroke="${paint(s.stroke)}" stroke-width="${s.width}"` : '';
          return `<path d="${s.d}" fill="${s.fill ? paint(s.fill) : 'none'}"${stroke}/>`;
        })
        .join('');
      return `<span class="tile"><svg width="62" height="62" viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
    })
    .join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;width:1280px;height:200px;background:#0E0E0F;display:flex;align-items:center;justify-content:center}
.grid{display:grid;grid-template-columns:repeat(13,72px);gap:14px}
.tile{width:72px;height:72px;border-radius:16px;background:${c.surface2};display:flex;align-items:center;justify-content:center}
</style></head><body><div class="grid">${tiles}</div></body></html>`;
  shot(html, 'icons', 1280, 200);
}

hero();
icons().catch((e) => {
  console.error(e);
  process.exit(1);
});
