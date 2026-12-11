// Dev tool: draws the README images (docs/readme/*.png) with headless Edge.
//
//   node scripts/readme/images.js
//
// - hero.png / hero-en.png: the app name next to three real screenshots
//   (docs/readme/screens/*.png in Spanish, docs/readme/screens-en/*.png in English).
// - icons.png: a strip of exercise pictograms, drawn from the same data and colors the app uses.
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-readme-'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
fs.mkdirSync(out, { recursive: true });

const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const fileUrl = (p) => `file:///${p.replace(/\\/g, '/')}`;
const font = (family, file) =>
  `@font-face{font-family:'${family}';src:url('${fileUrl(path.join(root, 'node_modules/@expo-google-fonts', file))}')}`;
const FONTS = `<style>${font('Barlow', 'barlow/400Regular/Barlow_400Regular.ttf')}${font(
  'BarlowCondensed',
  'barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf',
)}</style>`;

function shot(html, name, width, height, scale) {
  const htmlPath = path.join(tmp, `${name}.html`);
  fs.writeFileSync(htmlPath, html);
  execFileSync(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      `--force-device-scale-factor=${scale}`,
      `--window-size=${width},${height}`,
      '--virtual-time-budget=6000',
      `--screenshot=${path.join(out, `${name}.png`)}`,
      fileUrl(htmlPath),
    ],
    { stdio: 'ignore' },
  );
  console.log('ok', name);
}

const TAGLINE = {
  es: 'Tu entreno del gimnasio, apuntado a toques. <b>Sin cuentas, sin anuncios y todo en tu móvil.</b>',
  en: 'Log your gym workouts in a few taps. <b>No accounts, no ads, everything on your phone.</b>',
};

async function hero(lang) {
  const { COLORS } = await load('src/ui/theme/tokens.ts');
  const c = COLORS.dark;
  const screen = (name) =>
    `<img class="phone" src="${fileUrl(path.join(out, lang === 'en' ? 'screens-en' : 'screens', `${name}.png`))}">`;
  // Screenshots are 366 px wide; at 1:1 they stay sharp.
  const html = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>
body{margin:0;width:1600px;height:800px;overflow:hidden;background:${c.bg};color:${c.ink};font-family:Barlow,sans-serif}
.wrap{display:flex;align-items:center;height:100%;padding:0 64px;box-sizing:border-box;gap:48px}
.text{flex:1;display:flex;flex-direction:column;gap:22px}
.plates{display:flex;gap:8px}
.plates i{width:14px;height:56px;border-radius:5px}
h1{margin:0;font-family:BarlowCondensed;font-size:104px;line-height:.9;letter-spacing:-1px}
p{margin:0;font-size:27px;line-height:1.4;color:${c.muted};max-width:470px}
p b{color:${c.ink};font-weight:400}
.phones{display:flex;gap:22px;align-items:center}
.phone{width:276px;border-radius:30px;border:2px solid ${c.line};box-shadow:0 30px 70px rgba(0,0,0,.55);flex:none}
.phone:nth-child(2){transform:translateY(-26px)}
</style></head><body><div class="wrap"><div class="text">
<div class="plates"><i style="background:${c.push}"></i><i style="background:${c.pull}"></i><i style="background:${c.legs}"></i><i style="background:${c.core}"></i></div>
<h1>TrainTracker</h1>
<p>${TAGLINE[lang]}</p>
</div><div class="phones">${screen('inicio')}${screen('historial')}${screen('entreno')}</div></div></body></html>`;
  shot(html, lang === 'en' ? 'hero-en' : 'hero', 1600, 800, 1);
}

async function icons() {
  const { drawRecipe } = await load('src/ui/icons/vocabulary.ts');
  const { iconRecipe } = await load('src/ui/icons/exerciseIcons.ts');
  const { groupFamily } = await load('src/domain/families.ts');
  const { COLORS } = await load('src/ui/theme/tokens.ts');
  const exercises = JSON.parse(
    fs.readFileSync(path.join(root, 'src/library/exercises.json'), 'utf8'),
  );
  const ids = [
    1, 6, 13, 17, 30, 33, 41, 46, 55, 64, 75, 84, 97, 100, 124, 129, 148, 161, 163, 165, 179, 196,
    207, 213, 227, 236,
  ];
  const c = COLORS.dark;
  const tiles = ids
    .map((id) => exercises.find((e) => e.id === id))
    .filter(Boolean)
    .map((ex) => {
      const family = groupFamily(ex.muscleGroup);
      const accent = family ? c[family] : c.chrome;
      const paint = (p) =>
        p === 'ink' ? c.ink : p === 'accent' ? accent : p === 'tile' ? c.sunk : 'none';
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
body{margin:0;width:1280px;height:200px;background:${c.bg};display:flex;align-items:center;justify-content:center}
.grid{display:grid;grid-template-columns:repeat(13,72px);gap:14px}
.tile{width:72px;height:72px;border-radius:16px;background:${c.sunk};display:flex;align-items:center;justify-content:center}
</style></head><body><div class="grid">${tiles}</div></body></html>`;
  shot(html, 'icons', 1280, 200, 2);
}

Promise.all([hero('es'), hero('en'), icons()]).catch((e) => {
  console.error(e);
  process.exit(1);
});
