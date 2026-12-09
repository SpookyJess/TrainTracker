// Renders each canvas artboard (docs/design/canvas/*.dc.html) to a static HTML page
// and screenshots it with a headless Chromium browser (Edge or Chrome).
//
// Usage: node docs/design/render-screenshots.js
// Output: docs/design/screenshots/<Name>.png
//
// It only supports what these mockups use: {{dotted.path}} holes and <sc-for>.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const dir = path.join(__dirname, 'canvas');
const shots = path.join(__dirname, 'screenshots');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-shots-'));
fs.mkdirSync(shots, { recursive: true });

const browsers = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
const browser = browsers.find((b) => fs.existsSync(b));
if (!browser) throw new Error('No Chromium-based browser found');

const lookup = (scope, p) => p.trim().split('.').reduce((v, k) => (v == null ? v : v[k]), scope);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render(tpl, scope) {
  // Expand the first top-level <sc-for>, then recurse on the rest.
  const open = tpl.indexOf('<sc-for');
  if (open !== -1) {
    const tagEnd = tpl.indexOf('>', open);
    const attrs = tpl.slice(open, tagEnd);
    const list = lookup(scope, /list="\{\{([^}]+)\}\}"/.exec(attrs)[1]) || [];
    const as = /as="([^"]+)"/.exec(attrs)[1];
    let depth = 1;
    let i = tagEnd + 1;
    const re = /<sc-for\b|<\/sc-for>/g;
    re.lastIndex = i;
    let m;
    while ((m = re.exec(tpl))) {
      depth += m[0] === '</sc-for>' ? -1 : 1;
      if (depth === 0) break;
    }
    const inner = tpl.slice(tagEnd + 1, m.index);
    const rest = tpl.slice(m.index + '</sc-for>'.length);
    const body = list.map((item, idx) => render(inner, { ...scope, [as]: item, $index: idx })).join('');
    return render(tpl.slice(0, open), scope) + body + render(rest, scope);
  }
  return tpl.replace(/\{\{([^}]+)\}\}/g, (_, p) => esc(lookup(scope, p)));
}

class DCLogic {
  constructor() {
    this.props = {};
    this.state = {};
  }
}

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.dc.html'))) {
  const src = fs.readFileSync(path.join(dir, file), 'utf8');
  const script = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(src)[1];
  const Component = new Function('DCLogic', `${script}\nreturn Component;`)(DCLogic);
  const vals = new Component().renderVals();
  const xdc = /<x-dc>([\s\S]*?)<\/x-dc>/.exec(src)[1];
  const helmet = (/<helmet>([\s\S]*?)<\/helmet>/.exec(xdc) || [, ''])[1];
  const body = render(xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, ''), vals);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">${helmet}</head><body>${body}</body></html>`;
  const name = file.replace('.dc.html', '');
  const htmlPath = path.join(tmp, `${name}.html`);
  fs.writeFileSync(htmlPath, html);
  const out = path.join(shots, `${name}.png`);
  execFileSync(browser, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=900,1060',
    '--virtual-time-budget=5000',
    `--screenshot=${out}`,
    `file:///${htmlPath.replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' });
  console.log('ok', name);
}
