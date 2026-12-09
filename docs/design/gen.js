// Generates the three style-direction artboards for the TrainTracker canvas.
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, 'canvas');
fs.mkdirSync(out, { recursive: true });

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=Barlow+Condensed:wght@500;600;700&display=swap';

const directions = [
  {
    file: 'Main.dc.html',
    title: 'A · Grafito y lima',
    desc: 'Neutro y casi monocromo. Un único acento lima solo para lo que importa: la serie activa y lo completado. Inter en todo.',
    head: "'Inter', sans-serif",
    num: "'Inter', sans-serif",
    body: "'Inter', sans-serif",
    r: '14px',
    rBtn: '12px',
    light: { bg: '#F4F4F2', surface: '#FFFFFF', surface2: '#ECECE8', text: '#111111', muted: '#5C5C58', border: '#E2E2DD', accent: '#C8F031', onAccent: '#111111', tint: '#EEF9C8' },
    dark: { bg: '#0E0E0F', surface: '#19191B', surface2: '#232326', text: '#F2F2F0', muted: '#A1A19C', border: '#2C2C30', accent: '#C8F031', onAccent: '#111111', tint: '#2A3312' },
  },
  {
    file: 'DireccionB.dc.html',
    title: 'B · Azul pizarra',
    desc: 'Fríos y ordenados, como una herramienta de precisión. Azul de acento, esquinas más redondas y títulos en Space Grotesk.',
    head: "'Space Grotesk', sans-serif",
    num: "'Space Grotesk', sans-serif",
    body: "'Inter', sans-serif",
    r: '20px',
    rBtn: '999px',
    light: { bg: '#F5F7FA', surface: '#FFFFFF', surface2: '#EEF2F7', text: '#0F172A', muted: '#526075', border: '#DFE5EE', accent: '#2563EB', onAccent: '#FFFFFF', tint: '#E3ECFF' },
    dark: { bg: '#0B1120', surface: '#131C2E', surface2: '#1B2639', text: '#E8EDF5', muted: '#9AA8BD', border: '#243149', accent: '#5B8CFF', onAccent: '#0B1120', tint: '#1A2A4D' },
  },
  {
    file: 'DireccionC.dc.html',
    title: 'C · Naranja deportivo',
    desc: 'Cálido y con energía. Números grandes en letra condensada, esquinas más rectas y un naranja de acento.',
    head: "'Barlow Condensed', sans-serif",
    num: "'Barlow Condensed', sans-serif",
    body: "'Inter', sans-serif",
    r: '10px',
    rBtn: '8px',
    light: { bg: '#FAF8F5', surface: '#FFFFFF', surface2: '#F1EEE9', text: '#1A1714', muted: '#6B645C', border: '#E7E2DA', accent: '#F26A1B', onAccent: '#1A1714', tint: '#FDE7D8' },
    dark: { bg: '#121110', surface: '#1C1A18', surface2: '#262321', text: '#F5F1EB', muted: '#A8A097', border: '#312D29', accent: '#FF7A2E', onAccent: '#121110', tint: '#3A2416' },
  },
];

const check = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const chevron = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>`;
const up = `<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`;

function page(d) {
  const cfg = JSON.stringify({ head: d.head, num: d.num, body: d.body, r: d.r, rBtn: d.rBtn, light: d.light, dark: d.dark });
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${d.title} — Entreno en curso</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONTS}">
<style>
body{margin:0}
button{cursor:pointer}
a{color:#666}a:hover{color:#333}
</style>
</helmet>
<div style="width: 900px; box-sizing: border-box; padding: 40px; background: #FFFFFF; font-family: 'Inter', sans-serif; color: #111111; display: flex; flex-direction: column; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<h1 style="margin: 0; font-family: ${d.head.replace(/'/g, "'")}; font-size: 30px; font-weight: 700">${d.title}</h1>
<p style="margin: 0; font-size: 15px; line-height: 1.45; color: #55554F; max-width: 760px">${d.desc}</p>
</div>
<div style="display: flex; gap: 40px">
<sc-for list="{{themes}}" as="t" hint-placeholder-count="2">
<div style="display: flex; flex-direction: column; gap: 8px">
<span style="font-size: 13px; font-weight: 600; color: #55554F">{{t.name}}</span>
<div style="width: 390px; height: 844px; box-sizing: border-box; border-radius: 44px; overflow: hidden; border: 1px solid {{t.border}}; background: {{t.bg}}; color: {{t.text}}; font-family: {{t.body}}; display: flex; flex-direction: column">
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 28px 20px 12px">
<div style="display: flex; flex-direction: column; gap: 2px">
<span style="font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: {{t.muted}}">Entreno en curso · 24:13</span>
<h2 style="margin: 0; font-family: {{t.head}}; font-size: 26px; font-weight: 700; line-height: 1.15">Pecho y tríceps</h2>
</div>
<button style="height: 44px; padding: 0 18px; border: 0; border-radius: {{t.rBtn}}; background: {{t.accent}}; color: {{t.onAccent}}; font-family: {{t.body}}; font-size: 15px; font-weight: 600">Terminar</button>
</div>
<div style="margin: 4px 16px 12px; padding: 6px 6px 6px 16px; border-radius: {{t.r}}; background: {{t.surface2}}; display: flex; align-items: center; gap: 12px">
<span style="font-size: 13px; color: {{t.muted}}">Descanso</span>
<span style="font-family: {{t.num}}; font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums">1:12</span>
<div style="flex: 1; height: 6px; border-radius: 3px; background: {{t.border}}; overflow: hidden"><div style="width: 40%; height: 100%; background: {{t.accent}}"></div></div>
<button style="height: 44px; min-width: 56px; padding: 0 10px; border: 0; border-radius: {{t.rBtn}}; background: transparent; color: {{t.text}}; font-family: {{t.body}}; font-size: 14px; font-weight: 600">+15 s</button>
</div>
<div style="margin: 0 16px; padding: 16px; border-radius: {{t.r}}; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 10px">
<div style="display: flex; flex-direction: column; gap: 2px">
<h3 style="margin: 0; font-family: {{t.head}}; font-size: 20px; font-weight: 700">Press de banca</h3>
<span style="font-size: 13px; color: {{t.muted}}">Barra · Pecho · objetivo 8–12</span>
</div>
<div style="align-self: flex-start; display: flex; align-items: center; gap: 6px; padding: 6px 10px; border-radius: 999px; background: {{t.tint}}; color: {{t.text}}; font-size: 13px; font-weight: 600">${up}Sugerencia: sube a 62,5 kg × 8</div>
<div style="display: grid; grid-template-columns: 44px minmax(0, 1fr) 64px 52px 44px; gap: 6px; padding: 0 0 2px; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: {{t.muted}}">
<span style="text-align: center">Serie</span><span>Anterior</span><span style="text-align: center">kg</span><span style="text-align: center">Reps</span><span></span>
</div>
<div style="display: flex; flex-direction: column; gap: 4px">
<sc-for list="{{t.rows}}" as="row" hint-placeholder-count="4">
<div style="display: grid; grid-template-columns: 44px minmax(0, 1fr) 64px 52px 44px; gap: 6px; align-items: center; height: 48px; border-radius: {{t.rBtn}}; background: {{row.bg}}; outline: {{row.outline}}">
<span style="text-align: center; font-size: 14px; font-weight: 700; color: {{row.labelColor}}">{{row.label}}</span>
<span style="font-size: 14px; color: {{t.muted}}; font-variant-numeric: tabular-nums">{{row.prev}}</span>
<span style="text-align: center; font-family: {{t.num}}; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums">{{row.kg}}</span>
<span style="text-align: center; font-family: {{t.num}}; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums">{{row.reps}}</span>
<button aria-label="{{row.aria}}" style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; padding: 0; border: 2px solid {{row.checkBorder}}; border-radius: {{t.rBtn}}; background: {{row.checkBg}}; color: {{row.checkColor}}">${check}</button>
</div>
</sc-for>
</div>
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">
<div style="display: flex; align-items: center; justify-content: space-between; padding: 4px; border-radius: {{t.rBtn}}; background: {{t.surface2}}">
<button aria-label="Restar peso" style="width: 44px; height: 44px; border: 0; border-radius: {{t.rBtn}}; background: {{t.surface}}; color: {{t.text}}; font-size: 22px; font-weight: 600">−</button>
<span style="font-family: {{t.num}}; font-size: 15px; font-weight: 700; white-space: nowrap">62,5 kg</span>
<button aria-label="Sumar peso" style="width: 44px; height: 44px; border: 0; border-radius: {{t.rBtn}}; background: {{t.surface}}; color: {{t.text}}; font-size: 22px; font-weight: 600">+</button>
</div>
<div style="display: flex; align-items: center; justify-content: space-between; padding: 4px; border-radius: {{t.rBtn}}; background: {{t.surface2}}">
<button aria-label="Restar repeticiones" style="width: 44px; height: 44px; border: 0; border-radius: {{t.rBtn}}; background: {{t.surface}}; color: {{t.text}}; font-size: 22px; font-weight: 600">−</button>
<span style="font-family: {{t.num}}; font-size: 15px; font-weight: 700; white-space: nowrap">8 reps</span>
<button aria-label="Sumar repeticiones" style="width: 44px; height: 44px; border: 0; border-radius: {{t.rBtn}}; background: {{t.surface}}; color: {{t.text}}; font-size: 22px; font-weight: 600">+</button>
</div>
</div>
<button style="height: 44px; border: 1px dashed {{t.border}}; border-radius: {{t.rBtn}}; background: transparent; color: {{t.muted}}; font-family: {{t.body}}; font-size: 14px; font-weight: 600">+ Añadir serie</button>
</div>
<div style="margin: 16px 16px 0; display: flex; flex-direction: column; gap: 8px">
<span style="font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: {{t.muted}}">Siguiente</span>
<button style="height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; border: 1px solid {{t.border}}; border-radius: {{t.r}}; background: {{t.surface}}; color: {{t.text}}; font-family: {{t.body}}; text-align: left">
<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 600">Fondos en paralelas</span><span style="font-size: 13px; color: {{t.muted}}">3 × 8–12 · Peso corporal</span></span>
<span style="color: {{t.muted}}">${chevron}</span>
</button>
<button style="height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; border: 1px solid {{t.border}}; border-radius: {{t.r}}; background: {{t.surface}}; color: {{t.text}}; font-family: {{t.body}}; text-align: left">
<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 600">Extensión de tríceps en polea</span><span style="font-size: 13px; color: {{t.muted}}">3 × 10–15 · Superserie</span></span>
<span style="color: {{t.muted}}">${chevron}</span>
</button>
</div>
</div>
</div>
</sc-for>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":900,"height":1060}}'>
class Component extends DCLogic {
renderVals() {
const cfg = ${cfg};
const sets = [
{ label: 'C', prev: '40 × 10', kg: '40', reps: '10', state: 'warm' },
{ label: '1', prev: '60 × 12', kg: '62,5', reps: '8', state: 'done' },
{ label: '2', prev: '60 × 12', kg: '62,5', reps: '8', state: 'active' },
{ label: '3', prev: '60 × 11', kg: '62,5', reps: '8', state: 'todo' }
];
const make = (name, p) => ({
name, head: cfg.head, num: cfg.num, body: cfg.body, r: cfg.r, rBtn: cfg.rBtn, ...p,
rows: sets.map((s) => {
const done = s.state === 'done' || s.state === 'warm';
return {
...s,
aria: done ? 'Serie ' + s.label + ' completada' : 'Marcar serie ' + s.label + ' como hecha',
bg: done ? p.tint : 'transparent',
outline: s.state === 'active' ? '2px solid ' + p.accent : 'none',
labelColor: s.state === 'warm' ? p.muted : p.text,
checkBg: done ? p.accent : 'transparent',
checkBorder: done ? p.accent : p.border,
checkColor: done ? p.onAccent : p.muted
};
})
});
return { themes: [make('Claro', cfg.light), make('Oscuro', cfg.dark)] };
}
}
</script>
</body>
</html>
`;
}

for (const d of directions) fs.writeFileSync(path.join(out, d.file), page(d));

const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const boards = {};
directions.forEach((d, i) => {
  boards[d.file] = { x: i * 980, y: 0, w: 900, h: 1060, title: d.title };
});
const canvas = {
  v: 3,
  createdOnFiles: { v: 1, at: now },
  title: 'TrainTracker — Direcciones de estilo',
  launch: { view: 'canvas' },
  pages: [],
  boards,
  order: directions.map((d) => d.file),
  notes: {
    t1: { x: 0, y: -300, text: 'TrainTracker · 3 estilos para el entreno en curso', kind: 'title1', maxW: 2860 },
  },
  designSystems: [],
};
if (!fs.existsSync(path.join(out, 'canvas.json'))) fs.writeFileSync(path.join(out, 'canvas.json'), JSON.stringify(canvas, null, 2));
console.log('ok');
