// Redesign "Cuaderno de hierro": draws the proposal boards (Inicio, Entreno, Estadísticas) for
// the design canvas, plus PNG screenshots for review.
//
//   node docs/design/rediseno/gen.mjs
//
// Writes docs/design/canvas/R-*.dc.html and docs/design/rediseno/shots/*.png.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.removeAllListeners('warning');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const canvasDir = path.join(root, 'docs', 'design', 'canvas');
const shotsDir = path.join(here, 'shots');
fs.mkdirSync(shotsDir, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-rediseno-'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const { drawRecipe } = await import(pathToFileURL(path.join(root, 'src/ui/icons/vocabulary.ts')).href);
const { iconRecipe } = await import(pathToFileURL(path.join(root, 'src/ui/icons/exerciseIcons.ts')).href);
const exercises = JSON.parse(fs.readFileSync(path.join(root, 'src/library/exercises.json'), 'utf8'));

// ---------------------------------------------------------------- tokens
// Movement families take the colors of competition plates: empuje = rojo 25, tirón = azul 20,
// pierna = amarillo 15, core y cardio = verde 10.
const THEMES = {
  light: {
    name: 'Claro',
    bg: '#EDEFEE', // tiza
    surface: '#FFFFFF', // papel
    sunk: '#E2E6E6', // bandeja: controles y filas hundidas
    ink: '#1C2126', // hierro
    muted: '#58616A', // acero
    line: '#D3D9DB',
    action: '#1C2126', // botón principal: hierro
    onAction: '#FFFFFF',
    push: '#D3342F',
    pull: '#2457C5',
    legs: '#E3AE00',
    core: '#1E8E55',
    onPlate: { push: '#FFFFFF', pull: '#FFFFFF', legs: '#1C2126', core: '#FFFFFF' },
    up: '#1B7A49', // texto de progreso (contraste 4.8:1 sobre papel)
    chrome: '#AEB6BB',
  },
  dark: {
    name: 'Oscuro',
    bg: '#15191C',
    surface: '#1D2226',
    sunk: '#262C31',
    ink: '#ECEFEF',
    muted: '#9AA4AC',
    line: '#30373D',
    action: '#ECEFEF',
    onAction: '#15191C',
    push: '#F0544E',
    pull: '#5E8FEF',
    legs: '#F2BF1F',
    core: '#3CB879',
    onPlate: { push: '#15191C', pull: '#15191C', legs: '#15191C', core: '#15191C' },
    up: '#5FD394',
    chrome: '#7C878F',
  },
};

const FONTS =
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600;700&display=swap">';
const COND = "'Barlow Condensed', sans-serif";
const BODY = "'Barlow', sans-serif";

// ---------------------------------------------------------------- pieces
const svgIcon = (d, size = 22, sw = 2) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const ICON = {
  home: 'M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  cal: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  back: 'M15 5l-7 7 7 7',
  chev: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: 'M8 5v14l11-7z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

function exIcon(id, t, plate, size = 48) {
  const ex = exercises.find((e) => e.id === id);
  const paint = (p) => (p === 'ink' ? t.ink : p === 'accent' ? t[plate] : t.sunk);
  const body = drawRecipe(iconRecipe(ex))
    .map((s) => {
      const stroke = s.stroke ? ` stroke="${paint(s.stroke)}" stroke-width="${s.width}"` : '';
      return `<path d="${s.d}" fill="${s.fill ? paint(s.fill) : 'none'}"${stroke}/>`;
    })
    .join('');
  return `<span style="width:${size}px;height:${size}px;flex:none;border-radius:10px;background:${t.sunk};display:flex;align-items:center;justify-content:center"><svg width="${Math.round(size * 0.86)}" height="${Math.round(size * 0.86)}" viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
}

function tabBar(t, active) {
  const tabs = [
    ['home', 'Inicio'],
    ['list', 'Rutinas'],
    ['cal', 'Historial'],
    ['user', 'Perfil'],
  ];
  return `<div style="margin-top:auto;display:flex;border-top:1px solid ${t.line};background:${t.surface};padding:6px 8px 22px">${tabs
    .map(([i, l]) => {
      const on = l === active;
      return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding-top:6px;color:${on ? t.ink : t.muted};position:relative">${on ? `<span style="position:absolute;top:-7px;width:28px;height:3px;border-radius:0 0 3px 3px;background:${t.ink}"></span>` : ''}${svgIcon(ICON[i], 22, on ? 2.4 : 2)}<span style="font-family:${BODY};font-size:12px;font-weight:${on ? 700 : 500}">${l}</span></div>`;
    })
    .join('')}</div>`;
}

function phone(t, inner) {
  return `<div style="display:flex;flex-direction:column;gap:8px"><span style="font:600 13px ${BODY};color:#58616A">${t.name}</span><div style="width:390px;height:844px;box-sizing:border-box;border-radius:44px;overflow:hidden;border:1px solid ${t.line};background:${t.bg};color:${t.ink};font-family:${BODY};display:flex;flex-direction:column">${inner}</div></div>`;
}

const notch = (color, h = 'auto') =>
  `<span style="width:6px;align-self:stretch;min-height:${h};border-radius:3px;background:${color};flex:none"></span>`;

// ---------------------------------------------------------------- Inicio
function inicio(t) {
  const week = [
    ['L', 8, 'push'],
    ['M', 9, 'legs'],
    ['X', 10, 'today'],
    ['J', 11, null],
    ['V', 12, null],
    ['S', 13, null],
    ['D', 14, null],
  ];
  const days = week
    .map(([l, n, k]) => {
      const done = k && k !== 'today';
      const bar = done
        ? `<span style="width:30px;height:46px;border-radius:8px;background:${t[k]}"></span>`
        : k === 'today'
          ? `<span style="width:30px;height:46px;border-radius:8px;border:2px solid ${t.ink};box-sizing:border-box"></span>`
          : `<span style="width:30px;height:46px;border-radius:8px;background:${t.sunk}"></span>`;
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">${bar}<span style="font:600 13px ${BODY};color:${k === 'today' ? t.ink : t.muted}">${l} ${n}</span></div>`;
    })
    .join('');
  const routines = [
    ['pull', 'Espalda y bíceps', '7 ejercicios', 'hace 5 días'],
    ['legs', 'Pierna', '6 ejercicios', 'hace 2 días'],
    ['core', 'Hombro y core', '5 ejercicios', 'hace 3 días'],
  ]
    .map(
      ([k, n, a, b]) =>
        `<div style="display:flex;align-items:center;gap:12px;padding:12px 12px 12px 10px;background:${t.surface};border-radius:12px">${notch(t[k], '40px')}<div style="flex:1;display:flex;flex-direction:column;gap:1px"><span style="font:600 22px ${COND};letter-spacing:.2px">${n}</span><span style="font:500 14px ${BODY};color:${t.muted}">${a}, ${b}</span></div><span style="color:${t.muted}">${svgIcon(ICON.chev, 20)}</span></div>`,
    )
    .join('');
  return phone(
    t,
    `<div style="padding:58px 20px 0;display:flex;flex-direction:column;gap:22px;flex:1;overflow:hidden">
<div style="display:flex;flex-direction:column;gap:2px"><span style="font:500 15px ${BODY};color:${t.muted}">Miércoles 10 de diciembre</span><span style="font:700 40px/1 ${COND};letter-spacing:-.3px">Hoy toca pecho y tríceps</span></div>
<div style="display:flex;flex-direction:column;gap:14px;padding:16px;background:${t.surface};border-radius:16px;border-left:6px solid ${t.push}">
<div style="display:flex;gap:16px">${[1, 135, 129].map((id) => exIcon(id, t, 'push', 52)).join('')}<span style="align-self:center;font:600 15px ${BODY};color:${t.muted}">y 3 más</span></div>
<span style="font:500 15px/1.4 ${BODY};color:${t.muted}">6 ejercicios, unos 55 minutos. La última vez fue hace 7 días.</span>
<div style="display:flex;align-items:center;justify-content:center;gap:10px;height:54px;border-radius:12px;background:${t.action};color:${t.onAction};font:700 18px ${BODY}">${svgIcon(ICON.play, 18, 2.4)}Empezar entreno</div>
</div>
<div style="display:flex;flex-direction:column;gap:12px"><div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font:600 24px ${COND}">Esta semana</span><span style="font:600 15px ${BODY};color:${t.muted}">2 de 4 entrenos</span></div><div style="display:flex;justify-content:space-between">${days}</div></div>
<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font:600 24px ${COND}">Otras rutinas</span><span style="font:600 15px ${BODY};color:${t.muted}">Entreno libre</span></div>${routines}</div>
</div>${tabBar(t, 'Inicio')}`,
  );
}

// ---------------------------------------------------------------- Entreno
function plates(t) {
  // 82,5 kg: 20 kg bar + per side 25 + 5 + 1,25.
  const p = [
    [t.push, 64, 16, '25'],
    [t.surface === '#FFFFFF' ? '#FFFFFF' : '#D9DEE0', 40, 10, '5'],
    [t.chrome, 28, 7, '1,25'],
  ];
  const discs = p
    .map(
      ([c, h, w]) =>
        `<span style="width:${w}px;height:${h}px;border-radius:3px;background:${c};border:1.5px solid ${t.ink};box-sizing:border-box;flex:none"></span>`,
    )
    .join('<span style="width:2px"></span>');
  const legend = p
    .map(
      ([c, , , l]) =>
        `<span style="display:flex;align-items:center;gap:5px;font:600 14px ${BODY}"><span style="width:10px;height:10px;border-radius:5px;background:${c};border:1.5px solid ${t.ink};box-sizing:border-box"></span>${l}</span>`,
    )
    .join('');
  return `<div style="display:flex;align-items:center;gap:14px;padding:12px 14px;background:${t.sunk};border-radius:12px">
<div style="display:flex;align-items:center;height:64px"><span style="width:34px;height:8px;background:${t.chrome};border-radius:2px"></span><span style="width:6px;height:22px;background:${t.chrome};border-radius:2px"></span>${discs}<span style="width:26px;height:8px;background:${t.chrome};border-radius:0 2px 2px 0"></span></div>
<div style="display:flex;flex-direction:column;gap:6px"><span style="font:500 14px ${BODY};color:${t.muted}">Por lado, con barra de 20</span><div style="display:flex;gap:12px">${legend}</div></div></div>`;
}

function stepper(t, value, unit) {
  const btn = (c) =>
    `<span style="width:64px;height:56px;flex:none;border-radius:12px;background:${t.sunk};display:flex;align-items:center;justify-content:center;font:500 30px ${BODY}">${c}</span>`;
  return `<div style="display:flex;align-items:center;gap:8px">${btn('−')}<span style="flex:1;display:flex;align-items:baseline;justify-content:center;gap:6px"><span style="font:700 48px/1 ${COND};font-variant-numeric:tabular-nums">${value}</span><span style="font:500 16px ${BODY};color:${t.muted}">${unit}</span></span>${btn('+')}</div>`;
}

function entreno(t) {
  const segs = Array.from(
    { length: 6 },
    (_, i) =>
      `<span style="flex:1;height:5px;border-radius:3px;background:${i < 1 ? t.ink : i === 1 ? t.push : t.sunk}"></span>`,
  ).join('');
  const row = (n, w, r, state) => {
    const active = state === 'now';
    return `<div style="display:flex;align-items:center;height:${active ? 46 : 40}px;padding:0 12px;border-radius:10px;${active ? `background:${t.sunk};box-shadow:inset 4px 0 0 ${t.push};` : ''}">
<span style="width:56px;font:600 15px ${BODY};color:${t.muted}">Serie ${n}</span>
<span style="flex:1;font:${active ? 700 : 600} ${active ? 26 : 22}px ${COND};font-variant-numeric:tabular-nums;color:${state === 'todo' ? t.muted : t.ink}">${w} kg × ${r}</span>
${state === 'done' ? `<span style="color:${t.ink}">${svgIcon(ICON.check, 20, 2.6)}</span>` : state === 'now' ? `<span style="font:600 14px ${BODY}">Ahora</span>` : ''}</div>`;
  };
  return phone(
    t,
    `<div style="padding:54px 16px 0;display:flex;flex-direction:column;gap:14px;flex:1;overflow:hidden">
<div style="display:flex;align-items:center;justify-content:space-between"><span style="font:700 30px ${COND};font-variant-numeric:tabular-nums">24:10</span><span style="height:40px;padding:0 16px;border-radius:10px;border:1.5px solid ${t.line};display:flex;align-items:center;font:600 15px ${BODY}">Terminar</span></div>
<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;gap:4px">${segs}</div><span style="font:500 14px ${BODY};color:${t.muted}">Ejercicio 2 de 6</span></div>
<div style="display:flex;flex-direction:column;gap:14px;padding:16px;background:${t.surface};border-radius:16px">
<div style="display:flex;gap:12px;align-items:center">${exIcon(1, t, 'push', 56)}<div style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font:700 26px/1.05 ${COND}">Press de banca con barra</span><span style="font:500 14px ${BODY};color:${t.muted}">La última vez, 80 kg × 8, 8 y 7</span></div><span style="color:${t.muted}">${svgIcon(ICON.more, 22, 3)}</span></div>
<div style="display:flex;flex-direction:column;gap:2px">${row(1, 80, 8, 'done')}${row(2, 80, 8, 'done')}${row(3, '82,5', 8, 'now')}${row(4, '82,5', 8, 'todo')}</div>
<div style="display:flex;flex-direction:column;gap:8px">${stepper(t, '82,5', 'kg')}${stepper(t, '8', 'reps')}</div>
${plates(t)}
</div>
<div style="display:flex;gap:10px;margin-top:auto;padding-bottom:28px"><span style="flex:1;height:54px;border-radius:12px;border:1.5px solid ${t.line};display:flex;align-items:center;justify-content:center;font:600 16px ${BODY}">Añadir serie</span><span style="flex:1.6;height:54px;border-radius:12px;background:${t.action};color:${t.onAction};display:flex;align-items:center;justify-content:center;font:700 17px ${BODY}">Siguiente ejercicio</span></div>
</div>`,
  );
}

// ---------------------------------------------------------------- Estadísticas
function stats(t) {
  const pts = [92, 93.5, 93, 95.2, 96, 97.8, 99.5, 101.3];
  const W = 326;
  const H = 150;
  const min = 90;
  const max = 103;
  const xy = pts.map((v, i) => [12 + (i * (W - 24)) / (pts.length - 1), H - 14 - ((v - min) / (max - min)) * (H - 28)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  const grid = [0.25, 0.5, 0.75]
    .map((f) => `<path d="M0 ${H * f}H${W}" stroke="${t.line}" stroke-width="1"/>`)
    .join('');
  const seg = ['1RM', 'Peso máximo', 'Volumen']
    .map(
      (s, i) =>
        `<span style="flex:1;height:38px;border-radius:9px;display:flex;align-items:center;justify-content:center;font:${i ? 500 : 700} 15px ${BODY};${i ? `color:${t.muted}` : `background:${t.surface};color:${t.ink}`}">${s}</span>`,
    )
    .join('');
  const sessions = [
    ['Mié 9 dic', '82,5 kg × 8, 8 y 7'],
    ['Lun 2 dic', '80 kg × 8, 8 y 8'],
    ['Jue 26 nov', '80 kg × 8, 7 y 7'],
  ]
    .map(
      ([d, s], i) =>
        `<div style="display:flex;justify-content:space-between;align-items:center;height:44px;${i ? `border-top:1px solid ${t.line};` : ''}"><span style="font:500 15px ${BODY};color:${t.muted}">${d}</span><span style="font:600 19px ${COND};font-variant-numeric:tabular-nums">${s}</span></div>`,
    )
    .join('');
  return phone(
    t,
    `<div style="padding:50px 16px 0;display:flex;flex-direction:column;gap:16px;flex:1;overflow:hidden">
<div style="display:flex;align-items:center;gap:8px"><span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;margin-left:-10px">${svgIcon(ICON.back, 24)}</span><span style="font:600 16px ${BODY};color:${t.muted}">Estadísticas</span></div>
<div style="display:flex;gap:12px;align-items:center">${exIcon(1, t, 'push', 56)}<span style="font:700 32px/1 ${COND}">Press de banca con barra</span></div>
<div style="display:flex;padding:4px;background:${t.sunk};border-radius:12px">${seg}</div>
<div style="display:flex;flex-direction:column;gap:2px"><span style="font:500 15px ${BODY};color:${t.muted}">1RM estimado</span><span style="font:700 76px/0.95 ${COND};font-variant-numeric:tabular-nums;letter-spacing:-1px">101,3<span style="font-size:34px;letter-spacing:0"> kg</span></span><span style="font:600 15px ${BODY};color:${t.up}">6,1 kg más que hace 8 semanas</span></div>
<svg width="${W}" height="${H}" style="align-self:center;overflow:visible">${grid}<path d="${line}" fill="none" stroke="${t.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${lx}" cy="${ly}" r="7" fill="${t.push}" stroke="${t.bg}" stroke-width="3"/></svg>
<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;background:${t.surface};border-radius:12px"><span style="width:40px;height:40px;border-radius:20px;background:${t.legs};border:3px solid ${t.ink};box-sizing:border-box;flex:none"></span><div style="display:flex;flex-direction:column"><span style="font:500 14px ${BODY};color:${t.muted}">Tu mejor serie</span><span style="font:700 24px ${COND}">85 kg × 6</span></div></div>
<div style="display:flex;flex-direction:column;padding:4px 14px;background:${t.surface};border-radius:12px">${sessions}</div>
</div>`,
  );
}

// ---------------------------------------------------------------- boards
function boardHtml(title, intro, render, height) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${title} — Rediseño TrainTracker</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${FONTS}
<style>body{margin:0}</style>
</helmet>
<div style="width:900px;box-sizing:border-box;padding:40px;background:#FFFFFF;font-family:${BODY};color:#1C2126;display:flex;flex-direction:column;gap:24px">
<div style="display:flex;flex-direction:column;gap:6px"><h1 style="margin:0;font:700 36px ${COND}">${title}</h1><p style="margin:0;font:400 16px/1.45 ${BODY};color:#58616A;max-width:760px">${intro}</p></div>
<div style="display:flex;gap:40px">${render(THEMES.light)}${render(THEMES.dark)}</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":900,"height":${height}}}'>
class Component extends DCLogic {
renderVals() { return {}; }
}
</script>
</body>
</html>
`;
}

const BOARDS = [
  [
    'R-Inicio',
    'Inicio',
    'La rutina de hoy como titular, con sus primeros ejercicios. Cada rutina lleva el color de su familia de movimiento, como los discos de competición: rojo empuje, azul tirón, amarillo pierna, verde core. La semana se lee como un rack: un disco por día entrenado.',
  ],
  [
    'R-Entreno',
    'Entreno en curso',
    'Las series se leen como en un cuaderno: "80 kg × 8". La serie actual va marcada con el color del ejercicio, y debajo se ve qué discos cargar en cada lado de la barra.',
  ],
  [
    'R-Estadisticas',
    'Estadísticas de un ejercicio',
    'El número manda: cifras condensadas como las grabadas en los discos. El récord se marca con el disco amarillo, y la gráfica es de un solo trazo.',
  ],
];
const RENDER = { 'R-Inicio': inicio, 'R-Entreno': entreno, 'R-Estadisticas': stats };

for (const [file, title, intro] of BOARDS) {
  const height = 1100;
  const html = boardHtml(title, intro, RENDER[file], height);
  fs.writeFileSync(path.join(canvasDir, `${file}.dc.html`), html);
  const plain = html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<\/?x-dc>|<\/?helmet>/g, '');
  const htmlPath = path.join(tmp, `${file}.html`);
  fs.writeFileSync(htmlPath, plain);
  execFileSync(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=2',
      `--window-size=900,${height}`,
      '--virtual-time-budget=6000',
      `--screenshot=${path.join(shotsDir, `${file}.png`)}`,
      `file:///${htmlPath.replace(/\\/g, '/')}`,
    ],
    { stdio: 'ignore' },
  );
  console.log('ok', file);
}
