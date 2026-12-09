// Generates the remaining TrainTracker screens in direction A (Grafito y lima), light + dark.
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, 'canvas');

const FONTS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
const LIGHT = { name: 'Claro', bg: '#F4F4F2', surface: '#FFFFFF', surface2: '#ECECE8', text: '#111111', muted: '#5C5C58', border: '#E2E2DD', accent: '#C8F031', onAccent: '#111111', tint: '#EEF9C8' };
const DARK = { name: 'Oscuro', bg: '#0E0E0F', surface: '#19191B', surface2: '#232326', text: '#F2F2F0', muted: '#A1A19C', border: '#2C2C30', accent: '#C8F031', onAccent: '#111111', tint: '#2A3312' };

// ---------- small markup helpers ----------
const svg = (d, size = 22, sw = 2) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  home: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  grip: '<path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  dumbbell: '<path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12"/>',
};
const label = (txt) =>
  `<span style="font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: {{t.muted}}">${txt}</span>`;
const iconBtn = (icon, aria, extra = '') =>
  `<button aria-label="${aria}" style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 12px; background: transparent; color: {{t.text}}${extra}">${svg(I[icon])}</button>`;
const primary = (txt, extra = '') =>
  `<button style="height: 52px; border: 0; border-radius: 12px; background: {{t.accent}}; color: {{t.onAccent}}; font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 700${extra}">${txt}</button>`;
const ghost = (txt, extra = '') =>
  `<button style="height: 48px; border: 1px solid {{t.border}}; border-radius: 12px; background: transparent; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 600${extra}">${txt}</button>`;
const card = (inner, extra = '') =>
  `<div style="padding: 16px; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 10px${extra}">${inner}</div>`;
const rowBtn = (title, sub, right = svg(I.chev, 20)) =>
  `<button style="min-height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border: 1px solid {{t.border}}; border-radius: 14px; background: {{t.surface}}; color: {{t.text}}; font-family: 'Inter', sans-serif; text-align: left">
<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 600">${title}</span><span style="font-size: 13px; color: {{t.muted}}">${sub}</span></span>
<span style="color: {{t.muted}}; display: flex">${right}</span>
</button>`;
const stepper = (value, aria) =>
  `<div style="display: flex; align-items: center; gap: 2px; padding: 2px; border-radius: 12px; background: {{t.surface2}}">
<button aria-label="Restar ${aria}" style="width: 44px; height: 44px; border: 0; border-radius: 10px; background: {{t.surface}}; color: {{t.text}}; font-size: 20px; font-weight: 600">−</button>
<span style="min-width: 52px; text-align: center; font-size: 15px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums">${value}</span>
<button aria-label="Sumar ${aria}" style="width: 44px; height: 44px; border: 0; border-radius: 10px; background: {{t.surface}}; color: {{t.text}}; font-size: 20px; font-weight: 600">+</button>
</div>`;
const header = (sub, title, right = '') =>
  `<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 28px 20px 8px">
<div style="display: flex; flex-direction: column; gap: 2px">${sub ? `<span style="font-size: 13px; color: {{t.muted}}">${sub}</span>` : ''}<h2 style="margin: 0; font-size: 28px; font-weight: 700; line-height: 1.15">${title}</h2></div>${right}
</div>`;
const topBar = (title, left, right = '<span style="width: 44px"></span>') =>
  `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 20px 8px 4px">${left}<h2 style="margin: 0; font-size: 17px; font-weight: 700; text-align: center; flex: 1">${title}</h2>${right}</div>`;
const tabBar = (active) => {
  const tabs = [['home', 'Inicio'], ['list', 'Rutinas'], ['cal', 'Historial'], ['user', 'Perfil']];
  return `<nav aria-label="Navegación principal" style="margin-top: auto; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 8px 8px 22px; border-top: 1px solid {{t.border}}; background: {{t.surface}}">
${tabs
  .map(([ic, l]) => {
    const on = l === active;
    return `<button ${on ? 'aria-current="page" ' : ''}style="height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border: 0; background: transparent; color: ${on ? '{{t.text}}' : '{{t.muted}}'}; font-family: 'Inter', sans-serif; font-size: 12px; font-weight: ${on ? 700 : 500}"><span style="display: flex; padding: 3px 14px; border-radius: 999px; background: ${on ? '{{t.accent}}' : 'transparent'}; color: ${on ? '{{t.onAccent}}' : 'inherit'}">${svg(I[ic], 20)}</span>${l}</button>`;
  })
  .join('\n')}
</nav>`;
};

// ---------- screens ----------
const screens = [];

screens.push({
  file: 'Inicio.dc.html',
  title: 'Inicio',
  desc: 'Abrir la app y empezar a entrenar en un toque: la rutina que toca hoy, arriba y en grande.',
  body: `${header('Miércoles, 9 de diciembre', 'Inicio')}
<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 12px">
${card(`${label('Hoy toca')}
<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 24px; font-weight: 700">Pecho y tríceps</span><span style="font-size: 14px; color: {{t.muted}}">6 ejercicios · unos 55 min · última vez hace 7 días</span></div>
${primary(`<span style="display: inline-flex; align-items: center; gap: 8px">${svg(I.play, 18)}Empezar entreno</span>`)}
${ghost('Entreno libre')}`)}
${card(`<div style="display: flex; justify-content: space-between; align-items: center">${label('Esta semana')}<span style="font-size: 13px; color: {{t.muted}}">3 de 4 entrenos</span></div>
<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px">
<sc-for list="{{t.week}}" as="d" hint-placeholder-count="7">
<div style="display: flex; flex-direction: column; align-items: center; gap: 6px"><span style="font-size: 12px; color: {{t.muted}}">{{d.l}}</span><span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; background: {{d.bg}}; color: {{d.fg}}; outline: {{d.ring}}">{{d.n}}</span></div>
</sc-for>
</div>`)}
<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px">
${label('Otras rutinas')}
${rowBtn('Espalda y bíceps', '7 ejercicios · hace 5 días')}
${rowBtn('Pierna', '6 ejercicios · hace 1 día')}
${rowBtn('Hombro y core', '5 ejercicios · hace 3 días')}
</div>
</div>
${tabBar('Inicio')}`,
});

screens.push({
  file: 'Rutinas.dc.html',
  title: 'Rutinas',
  desc: 'Tus rutinas guardadas. El botón de cada una empieza el entreno directamente.',
  body: `${header('', 'Rutinas', `<button style="height: 44px; padding: 0 14px; display: flex; align-items: center; gap: 6px; border: 1px solid {{t.border}}; border-radius: 12px; background: {{t.surface}}; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600">${svg(I.plus, 18)}Nueva</button>`)}
<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: 10px">
<sc-for list="{{t.routines}}" as="r" hint-placeholder-count="4">
<div style="display: flex; align-items: center; gap: 12px; padding: 14px 12px 14px 16px; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}">
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px"><span style="font-size: 17px; font-weight: 700">{{r.name}}</span><span style="font-size: 13px; color: {{t.muted}}">{{r.meta}}</span><span style="font-size: 13px; color: {{t.muted}}">{{r.last}}</span></div>
<button aria-label="Empezar {{r.name}}" style="width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 999px; background: {{t.accent}}; color: {{t.onAccent}}">${svg(I.play, 20)}</button>
</div>
</sc-for>
</div>
${tabBar('Rutinas')}`,
});

const exItem = (name, sub, sets, reps) => `<div style="display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 12px; background: {{t.surface}}; border: 1px solid {{t.border}}">
<div style="display: flex; align-items: center; gap: 8px"><span style="color: {{t.muted}}; display: flex">${svg(I.grip, 20)}</span><span style="flex: 1; display: flex; flex-direction: column; gap: 1px"><span style="font-size: 15px; font-weight: 600">${name}</span><span style="font-size: 12px; color: {{t.muted}}">${sub}</span></span></div>
<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px">${stepper(sets, 'series')}<button style="height: 44px; padding: 0 12px; border: 0; border-radius: 12px; background: {{t.surface2}}; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 700">${reps}</button></div>
</div>`;

screens.push({
  file: 'EditarRutina.dc.html',
  title: 'Editar rutina',
  desc: 'Crear o cambiar una rutina sin escribir: los ejercicios salen de la biblioteca, las series se ajustan con − y +, y las repeticiones se eligen en una rueda.',
  body: `${topBar('Editar rutina', `<button style="height: 44px; padding: 0 12px; border: 0; background: transparent; color: {{t.muted}}; font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 600">Cancelar</button>`, `<button style="height: 40px; padding: 0 16px; border: 0; border-radius: 12px; background: {{t.accent}}; color: {{t.onAccent}}; font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 700">Guardar</button>`)}
<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: 10px">
<label style="display: flex; flex-direction: column; gap: 6px">${label('Nombre')}<input value="Pecho y tríceps" style="height: 48px; box-sizing: border-box; padding: 0 14px; border: 1px solid {{t.border}}; border-radius: 12px; background: {{t.surface}}; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 16px; font-weight: 600"></label>
${label('Ejercicios')}
${exItem('Press de banca', 'Barra · Pecho', '3 series', '8–12 reps')}
${exItem('Press inclinado con mancuernas', 'Mancuernas · Pecho', '3 series', '10–12 reps')}
<div style="display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 14px; background: {{t.tint}}">
<span style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: {{t.text}}">Superserie · alternados</span>
${exItem('Fondos en paralelas', 'Peso corporal · Tríceps', '3 series', '8–12 reps')}
${exItem('Extensión de tríceps en polea', 'Polea · Tríceps', '3 series', '10–15 reps')}
</div>
${ghost(`<span style="display: inline-flex; align-items: center; gap: 6px">${svg(I.plus, 18)}Añadir ejercicio</span>`, '; border-style: dashed')}
</div>`,
});

screens.push({
  file: 'ElegirEjercicio.dc.html',
  title: 'Elegir ejercicios',
  desc: 'Se elige por grupo muscular con toques. La búsqueda está, pero es opcional. Se pueden marcar varios a la vez.',
  body: `${topBar('Añadir ejercicios', iconBtn('x', 'Cerrar'))}
<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 12px">
<label style="display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 12px; border-radius: 12px; background: {{t.surface2}}; color: {{t.muted}}"><span style="display: flex">${svg(I.search, 18)}</span><input aria-label="Buscar ejercicio" placeholder="Buscar (opcional)" style="flex: 1; min-width: 0; border: 0; background: transparent; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 15px"></label>
<div style="display: flex; flex-wrap: wrap; gap: 8px">
<sc-for list="{{t.muscles}}" as="m" hint-placeholder-count="8">
<button style="height: 36px; padding: 0 14px; border: 1px solid {{m.border}}; border-radius: 999px; background: {{m.bg}}; color: {{m.fg}}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600">{{m.l}}</button>
</sc-for>
</div>
<div style="display: flex; flex-direction: column; gap: 6px">
<sc-for list="{{t.exercises}}" as="e" hint-placeholder-count="6">
<button style="display: flex; align-items: center; gap: 12px; padding: 8px 10px 8px 8px; border: 1px solid {{e.border}}; border-radius: 14px; background: {{t.surface}}; color: {{t.text}}; font-family: 'Inter', sans-serif; text-align: left">
<span style="width: 52px; height: 52px; flex: none; border-radius: 10px; background: {{t.surface2}}; color: {{t.muted}}; display: flex; align-items: center; justify-content: center">${svg(I.dumbbell, 24)}</span>
<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 600">{{e.name}}</span><span style="font-size: 13px; color: {{t.muted}}">{{e.sub}}</span></span>
<span style="width: 28px; height: 28px; flex: none; border-radius: 999px; display: flex; align-items: center; justify-content: center; border: 2px solid {{e.checkBorder}}; background: {{e.checkBg}}; color: {{t.onAccent}}">${svg(I.check, 16, 3)}</span>
</button>
</sc-for>
</div>
</div>
<div style="margin-top: auto; padding: 12px 16px 24px; border-top: 1px solid {{t.border}}; background: {{t.surface}}; display: flex; flex-direction: column">${primary('Añadir 2 ejercicios')}</div>`,
});

screens.push({
  file: 'Historial.dc.html',
  title: 'Historial',
  desc: 'El calendario marca los días entrenados. Al tocar un día o una sesión se abre el entreno completo y se puede corregir.',
  body: `${header('', 'Historial')}
<div style="padding: 4px 16px 0; display: flex; flex-direction: column; gap: 12px">
${card(`<div style="display: flex; align-items: center; justify-content: space-between">${iconBtn('back', 'Mes anterior')}<span style="font-size: 16px; font-weight: 700">Diciembre 2026</span>${iconBtn('chev', 'Mes siguiente')}</div>
<div style="display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; text-align: center">
<sc-for list="{{t.weekdays}}" as="w" hint-placeholder-count="7"><span style="font-size: 12px; font-weight: 600; color: {{t.muted}}">{{w}}</span></sc-for>
<sc-for list="{{t.days}}" as="d" hint-placeholder-count="35"><span style="height: 38px; display: flex; align-items: center; justify-content: center"><span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: {{d.weight}}; background: {{d.bg}}; color: {{d.fg}}; outline: {{d.ring}}">{{d.n}}</span></span></sc-for>
</div>
<span style="font-size: 13px; color: {{t.muted}}">5 entrenos en diciembre</span>`, '; padding: 8px 12px 14px; gap: 6px')}
${label('Sesiones')}
${rowBtn('Pecho y tríceps', 'Mié 9 · 58 min · 6 ejercicios')}
${rowBtn('Pierna', 'Mar 8 · 52 min · 6 ejercicios')}
${rowBtn('Espalda y bíceps', 'Sáb 5 · 61 min · 7 ejercicios')}
</div>
${tabBar('Historial')}`,
});

screens.push({
  file: 'Estadisticas.dc.html',
  title: 'Estadísticas de un ejercicio',
  desc: 'Evolución de un ejercicio, récords personales y 1RM estimado. Los calentamientos no cuentan.',
  body: `${topBar('Press de banca', iconBtn('back', 'Volver'))}
<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 14px">
<div role="tablist" aria-label="Métrica" style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 3px; border-radius: 12px; background: {{t.surface2}}">
<button role="tab" aria-selected="true" style="height: 40px; border: 0; border-radius: 10px; background: {{t.surface}}; color: {{t.text}}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 700">1RM</button>
<button role="tab" aria-selected="false" style="height: 40px; border: 0; border-radius: 10px; background: transparent; color: {{t.muted}}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600">Peso máx.</button>
<button role="tab" aria-selected="false" style="height: 40px; border: 0; border-radius: 10px; background: transparent; color: {{t.muted}}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600">Volumen</button>
</div>
<div style="display: flex; flex-direction: column; gap: 4px">
<span style="font-size: 13px; color: {{t.muted}}">1RM estimado</span>
<span style="font-size: 40px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums">101,3 kg</span>
<span style="align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; padding: 4px 10px; border-radius: 999px; background: {{t.tint}}; font-size: 13px; font-weight: 600">${svg(I.up, 14, 2.4)}+6,1 kg en 8 semanas</span>
</div>
<div style="height: 170px; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}; padding: 12px; box-sizing: border-box; color: {{t.text}}">
<svg role="img" aria-label="Gráfica del 1RM estimado subiendo de 95 a 101 kg en 8 semanas" width="100%" height="100%" viewBox="0 0 320 140" preserveAspectRatio="none">
<path d="M0 35H320M0 70H320M0 105H320" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/>
<polyline points="10,118 52,110 94,104 136,106 178,84 220,72 262,60 306,30" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="306" cy="30" r="7" fill="${'{{t.accent}}'}" stroke="currentColor" stroke-width="2.5"/>
</svg>
</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px">
<sc-for list="{{t.records}}" as="r" hint-placeholder-count="3">
<div style="padding: 12px; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}; display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; color: {{t.muted}}">{{r.l}}</span><span style="font-size: 17px; font-weight: 700; white-space: nowrap">{{r.v}}</span></div>
</sc-for>
</div>
${label('Últimas sesiones')}
<div style="display: flex; flex-direction: column; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}">
<sc-for list="{{t.sessions}}" as="s" hint-placeholder-count="3">
<div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-top: {{s.sep}}"><span style="font-size: 14px; color: {{t.muted}}">{{s.d}}</span><span style="font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums">{{s.v}}</span></div>
</sc-for>
</div>
</div>`,
});

screens.push({
  file: 'FichaEjercicio.dc.html',
  title: 'Ficha de ejercicio',
  desc: 'Cómo se hace el ejercicio: fotos de inicio y final (de la biblioteca libre), músculos, pasos y rangos de repeticiones según el objetivo.',
  body: `${topBar('Press de banca', iconBtn('back', 'Volver'))}
<div style="padding: 8px 16px 0; display: flex; flex-direction: column; gap: 14px">
<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px">
<div style="aspect-ratio: 1 / 1; border-radius: 14px; background: {{t.surface2}}; color: {{t.muted}}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; font-size: 13px">${svg(I.dumbbell, 28)}Posición inicial</div>
<div style="aspect-ratio: 1 / 1; border-radius: 14px; background: {{t.surface2}}; color: {{t.muted}}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; font-size: 13px">${svg(I.dumbbell, 28)}Posición final</div>
</div>
<div style="display: flex; flex-wrap: wrap; gap: 6px">
<span style="padding: 6px 12px; border-radius: 999px; background: {{t.accent}}; color: {{t.onAccent}}; font-size: 13px; font-weight: 700">Pecho · principal</span>
<span style="padding: 6px 12px; border-radius: 999px; background: {{t.surface2}}; font-size: 13px; font-weight: 600">Tríceps</span>
<span style="padding: 6px 12px; border-radius: 999px; background: {{t.surface2}}; font-size: 13px; font-weight: 600">Hombro anterior</span>
</div>
${label('Cómo se hace')}
<ol style="margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; line-height: 1.45">
<li>Túmbate en el banco con los ojos bajo la barra y los pies firmes en el suelo.</li>
<li>Agarra la barra algo más abierto que los hombros y sácala del soporte.</li>
<li>Bájala controlada hasta rozar la parte baja del pecho.</li>
<li>Empuja hasta estirar los brazos sin despegar la espalda del banco.</li>
</ol>
${label('Rangos de repeticiones')}
<div style="display: flex; flex-direction: column; border-radius: 14px; background: {{t.surface}}; border: 1px solid {{t.border}}">
<sc-for list="{{t.ranges}}" as="g" hint-placeholder-count="3">
<div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 16px; border-top: {{g.sep}}"><span style="font-size: 14px; font-weight: 600">{{g.l}}</span><span style="font-size: 14px; color: {{t.muted}}">{{g.v}}</span></div>
</sc-for>
</div>
</div>`,
});

// ---------- per-theme data (renderVals) ----------
const dataJs = `
const p = t;
const week = [['L',7,1],['M',8,1],['X',9,2],['J',10,0],['V',11,0],['S',12,0],['D',13,0]].map(([l,n,s]) => ({ l, n,
  bg: s === 1 ? p.accent : 'transparent', fg: s === 1 ? p.onAccent : p.text, ring: s === 2 ? '2px solid ' + p.text : 'none' }));
const routines = [
  { name: 'Pecho y tríceps', meta: '6 ejercicios · Pecho, tríceps', last: 'Hoy' },
  { name: 'Espalda y bíceps', meta: '7 ejercicios · Espalda, bíceps', last: 'Hace 4 días' },
  { name: 'Pierna', meta: '6 ejercicios · Cuádriceps, femoral, glúteo', last: 'Ayer' },
  { name: 'Hombro y core', meta: '5 ejercicios · Hombro, abdomen', last: 'Hace 6 días' }
];
const muscles = ['Pecho','Espalda','Pierna','Hombro','Bíceps','Tríceps','Core','Cardio'].map((l) => ({ l,
  bg: l === 'Pecho' ? p.text : p.surface, fg: l === 'Pecho' ? p.bg : p.text, border: l === 'Pecho' ? p.text : p.border }));
const exercises = [
  ['Press de banca','Barra',true],['Press inclinado con mancuernas','Mancuernas',true],['Aperturas en polea','Polea',false],
  ['Fondos en paralelas','Peso corporal',false],['Press declinado','Barra',false],['Flexiones','Peso corporal',false]
].map(([name, sub, on]) => ({ name, sub, border: on ? p.text : p.border, checkBg: on ? p.accent : 'transparent', checkBorder: on ? p.accent : p.border }));
const trained = [1, 3, 5, 8, 9];
const days = [];
for (let i = 0; i < 1; i++) days.push({ n: '', bg: 'transparent', fg: p.text, ring: 'none', weight: 500 });
for (let n = 1; n <= 31; n++) {
  const on = trained.includes(n);
  days.push({ n: String(n), bg: on ? p.accent : 'transparent', fg: on ? p.onAccent : (n > 9 ? p.muted : p.text),
    ring: n === 9 ? '2px solid ' + p.text : 'none', weight: on ? 700 : 500 });
}
while (days.length < 35) days.push({ n: '', bg: 'transparent', fg: p.text, ring: 'none', weight: 500 });
const records = [{ l: 'Peso máx.', v: '85 kg' }, { l: 'Mejor serie', v: '80 × 8' }, { l: 'Volumen', v: '2.010 kg' }];
const sessions = [['Mié 9 dic','62,5 × 8 · 8 · 7'],['Mié 2 dic','60 × 12 · 12 · 11'],['Jue 26 nov','60 × 11 · 10 · 10']]
  .map(([d, v], i) => ({ d, v, sep: i ? '1px solid ' + p.border : '0' }));
const ranges = [['Fuerza','1–5 reps'],['Hipertrofia','6–12 reps'],['Resistencia','12 o más']]
  .map(([l, v], i) => ({ l, v, sep: i ? '1px solid ' + p.border : '0' }));
return { ...p, week, routines, muscles, exercises, weekdays: ['L','M','X','J','V','S','D'], days, records, sessions, ranges };`;

function page(s) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>${s.title} — TrainTracker</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="${FONTS}">
<style>
body{margin:0}
button{cursor:pointer}
input::placeholder{color:inherit;opacity:1}
a{color:#666}a:hover{color:#333}
</style>
</helmet>
<div style="width: 900px; box-sizing: border-box; padding: 40px; background: #FFFFFF; font-family: 'Inter', sans-serif; color: #111111; display: flex; flex-direction: column; gap: 24px">
<div style="display: flex; flex-direction: column; gap: 6px">
<h1 style="margin: 0; font-size: 30px; font-weight: 700">${s.title}</h1>
<p style="margin: 0; font-size: 15px; line-height: 1.45; color: #55554F; max-width: 760px">${s.desc}</p>
</div>
<div style="display: flex; gap: 40px">
<sc-for list="{{themes}}" as="t" hint-placeholder-count="2">
<div style="display: flex; flex-direction: column; gap: 8px">
<span style="font-size: 13px; font-weight: 600; color: #55554F">{{t.name}}</span>
<div style="width: 390px; height: 844px; box-sizing: border-box; border-radius: 44px; overflow: hidden; border: 1px solid {{t.border}}; background: {{t.bg}}; color: {{t.text}}; font-family: 'Inter', sans-serif; display: flex; flex-direction: column">
${s.body}
</div>
</div>
</sc-for>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":900,"height":1060}}'>
class Component extends DCLogic {
renderVals() {
const make = (t) => {${dataJs}
};
return { themes: [make(${JSON.stringify(LIGHT)}), make(${JSON.stringify(DARK)})] };
}
}
</script>
</body>
</html>
`;
}

for (const s of screens) fs.writeFileSync(path.join(out, s.file), page(s));

console.log(screens.map((s) => s.file).join('\n'));
