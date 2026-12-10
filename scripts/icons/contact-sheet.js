// Dev tool: renders every library exercise's pictogram to HTML contact sheets (52 px tiles in a
// list-row mock, light and dark themes, 40 per page) and screenshots them with headless Edge.
//
//   node scripts/icons/contact-sheet.js [outDir] [--no-shots]
//
// Reads the same data the app uses (src/ui/icons/*.ts, through Node's TypeScript type
// stripping, Node >= 22.18) and the theme tokens, so the sheets show exactly what ships.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

// The .ts modules have no package "type"; Node reparses them as ES modules and says so. Expected.
process.removeAllListeners('warning');
process.on('warning', (w) => {
  if (w.code !== 'MODULE_TYPELESS_PACKAGE_JSON') console.warn(w);
});

const root = path.join(__dirname, '..', '..');
const args = process.argv.slice(2);
const outDir = path.resolve(
  args.find((a) => !a.startsWith('--')) ?? path.join(root, 'docs/design/screenshots/icons'),
);
const shots = !args.includes('--no-shots');
const PER_PAGE = 40;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function svg(shapes, c, size, family) {
  // Weights take the exercise's family plate color, as in ExerciseIcon (chrome when unknown).
  const accent = family ? c[family] : c.chrome;
  const paint = (p) => (p === 'ink' ? c.ink : p === 'accent' ? accent : c.sunk);
  const body = shapes
    .map((s) => {
      const fill = s.fill ? paint(s.fill) : 'none';
      const stroke = s.stroke ? ` stroke="${paint(s.stroke)}" stroke-width="${s.width}"` : '';
      return `<path d="${s.d}" fill="${fill}"${stroke}/>`;
    })
    .join('');
  const inner = Math.round(size * 0.86);
  return `<span class="tile" style="width:${size}px;height:${size}px;border-radius:${size >= 48 ? 12 : 10}px;background:${c.sunk}"><svg width="${inner}" height="${inner}" viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
}

function panel(items, c, name) {
  const rows = items
    .map(
      ({ ex, shapes, pose, family }) =>
        `<div class="row" style="background:${c.surface};border-color:${c.line}">${svg(shapes, c, 52, family)}<span class="txt"><span class="name" style="color:${c.ink}">${esc(ex.nameEs)}</span><span class="sub" style="color:${c.muted}">#${ex.id}, ${esc(pose)}</span></span></div>`,
    )
    .join('');
  return `<div class="panel" style="background:${c.bg};border-color:${c.line}"><div class="ptitle" style="color:${c.muted}">${name}</div><div class="grid">${rows}</div></div>`;
}

async function main() {
  const { drawRecipe } = await load('src/ui/icons/vocabulary.ts');
  const { iconRecipe } = await load('src/ui/icons/exerciseIcons.ts');
  const { COLORS } = await load('src/ui/theme/tokens.ts');
  const { groupFamily } = await load('src/domain/families.ts');
  const exercises = JSON.parse(
    fs.readFileSync(path.join(root, 'src/library/exercises.json'), 'utf8'),
  );
  const items = exercises.map((ex) => {
    const recipe = iconRecipe(ex);
    return {
      ex,
      pose: recipe.pose,
      shapes: drawRecipe(recipe),
      family: groupFamily(ex.muscleGroup),
    };
  });
  fs.mkdirSync(outDir, { recursive: true });
  const pages = Math.ceil(items.length / PER_PAGE);
  for (let p = 0; p < pages; p++) {
    const slice = items.slice(p * PER_PAGE, (p + 1) * PER_PAGE);
    const first = slice[0].ex.id;
    const last = slice[slice.length - 1].ex.id;
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Iconos ${p + 1}/${pages}</title><style>
body{margin:0;padding:20px;background:#fff;font-family:Barlow,'Segoe UI',sans-serif}
h1{margin:0 0 14px;font-size:20px;color:#111}
.wrap{display:flex;gap:16px}
.panel{flex:1;border:1px solid;border-radius:18px;padding:12px}
.ptitle{font-size:12px;font-weight:600;margin:0 0 8px 4px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.row{display:flex;align-items:center;gap:12px;padding:6px 10px 6px 6px;border:1px solid;border-radius:14px;min-width:0}
.tile{display:flex;align-items:center;justify-content:center;flex:none}
.txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.name{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{font-size:11px}
</style></head><body><h1>Iconos de ejercicio, ${first}–${last} (${p + 1}/${pages})</h1><div class="wrap">${panel(slice, COLORS.light, 'Claro')}${panel(slice, COLORS.dark, 'Oscuro')}</div></body></html>`;
    const base = `icons-${String(p + 1).padStart(2, '0')}`;
    const file = path.join(outDir, `${base}.html`);
    fs.writeFileSync(file, html);
    if (shots) {
      const png = path.join(outDir, `${base}.png`);
      const rows = Math.ceil(slice.length / 2);
      execFileSync(EDGE, [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        `--screenshot=${png}`,
        `--window-size=1400,${150 + rows * 74}`,
        '--force-device-scale-factor=2',
        pathToFileURL(file).href,
      ]);
      fs.rmSync(file);
      // Shrink the screenshot (sharp is a dev dependency): a 256-colour palette is plenty here.
      const sharp = require('sharp');
      const buf = await sharp(png).png({ palette: true, compressionLevel: 9 }).toBuffer();
      fs.writeFileSync(png, buf);
    }
    console.log(`${base}: ${first}-${last}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
