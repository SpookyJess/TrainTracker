// Builds the bundled exercise library from a local copy of free-exercise-db
// (https://github.com/yuhonas/free-exercise-db, Unlicense / public domain).
//
// Usage: node scripts/build-library.js <path to free-exercise-db checkout>
//
// Inputs:  scripts/library/selection.txt (curated list with permanent ids and Spanish names)
// Outputs: src/library/exercises.json, src/library/images.ts, assets/library/images/<id>-<n>.webp
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const SELECTION = path.join(__dirname, 'library', 'selection.txt');
// English steps written for the few source entries that have none.
const OVERRIDES = path.join(__dirname, 'library', 'instructions-overrides.json');
// Short Spanish steps, keyed by library id (written for the app, not a literal translation).
const INSTRUCTIONS_ES = path.join(__dirname, 'library', 'instructions-es.json');
const OUT_JSON = path.join(ROOT, 'src', 'library', 'exercises.json');
const OUT_IMAGES_TS = path.join(ROOT, 'src', 'library', 'images.ts');
const OUT_IMG_DIR = path.join(ROOT, 'assets', 'library', 'images');

const MAX_LIBRARY_ID = 99999;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
const IMAGE_WIDTH = 480;
const WEBP_QUALITY = 60;

const GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core', 'cardio'];
const TYPES = { w: 'weight_reps', b: 'bodyweight', t: 'time', c: 'cardio' };
const EQUIPMENT = {
  'body only': 'bodyweight',
  'e-z curl bar': 'ez_bar',
  kettlebells: 'kettlebell',
  bands: 'band',
  'medicine ball': 'medicine_ball',
  'exercise ball': 'exercise_ball',
  'foam roll': 'foam_roll',
  barbell: 'barbell',
  dumbbell: 'dumbbell',
  cable: 'cable',
  machine: 'machine',
  other: 'other',
};

function fail(msg) {
  console.error(`build-library: ${msg}`);
  process.exit(1);
}

function readSelection() {
  const rows = [];
  let lastId = 0;
  const seenSource = new Set();
  for (const [i, raw] of fs.readFileSync(SELECTION, 'utf8').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|');
    if (parts.length !== 5) fail(`line ${i + 1}: expected 5 fields`);
    const [idText, source, nameEs, group, typeCode] = parts.map((p) => p.trim());
    const id = Number(idText);
    if (!Number.isInteger(id) || id <= lastId || id > MAX_LIBRARY_ID)
      fail(`line ${i + 1}: ids must be increasing integers in 1..${MAX_LIBRARY_ID}`);
    if (seenSource.has(source)) fail(`line ${i + 1}: duplicate source ${source}`);
    if (!GROUPS.includes(group)) fail(`line ${i + 1}: unknown group ${group}`);
    if (!TYPES[typeCode]) fail(`line ${i + 1}: unknown type ${typeCode}`);
    if (!nameEs) fail(`line ${i + 1}: missing Spanish name`);
    lastId = id;
    seenSource.add(source);
    rows.push({ id, source, nameEs, group, type: TYPES[typeCode] });
  }
  return rows;
}

const muscleKey = (m) => m.trim().replace(/\s+/g, '_');

async function main() {
  const repo = process.argv[2];
  if (!repo) fail('usage: node scripts/build-library.js <path to free-exercise-db>');
  const all = JSON.parse(fs.readFileSync(path.join(repo, 'dist', 'exercises.json'), 'utf8'));
  const byId = new Map(all.map((e) => [e.id, e]));
  const selection = readSelection();
  const overrides = JSON.parse(fs.readFileSync(OVERRIDES, 'utf8'));
  const stepsEs = JSON.parse(fs.readFileSync(INSTRUCTIONS_ES, 'utf8'));

  // Build into a temporary folder and swap it in only when everything succeeded.
  const tmpDir = `${OUT_IMG_DIR}.tmp`;
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const out = [];
  let total = 0;
  for (const s of selection) {
    const src = byId.get(s.source);
    if (!src) fail(`unknown free-exercise-db id ${s.source}`);
    const sourceImages = src.images || []; // a few entries (e.g. Burpees) have no photos: the UI shows the icon
    if (src.equipment !== null && !(src.equipment in EQUIPMENT))
      fail(`${s.source}: unmapped equipment ${src.equipment}`);
    const images = [];
    for (let n = 0; n < Math.min(2, sourceImages.length); n++) {
      const key = `${s.id}-${n}`;
      const file = path.join(tmpDir, `${key}.webp`);
      await sharp(path.join(repo, 'exercises', sourceImages[n]))
        .resize({ width: IMAGE_WIDTH, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toFile(file);
      total += fs.statSync(file).size;
      images.push(key);
    }
    out.push({
      id: s.id,
      slug: src.id,
      nameEs: s.nameEs,
      nameEn: src.name,
      type: s.type,
      muscleGroup: s.group,
      equipment: src.equipment === null ? null : EQUIPMENT[src.equipment],
      primaryMuscles: src.primaryMuscles.map(muscleKey),
      secondaryMuscles: src.secondaryMuscles.map(muscleKey),
      instructionsEn: src.instructions.length > 0 ? src.instructions : overrides[src.id] || [],
      instructionsEs: stepsEs[String(s.id)] || null,
      images,
    });
  }
  const noSteps = out.filter((e) => e.instructionsEn.length === 0).map((e) => e.slug);
  if (noSteps.length > 0)
    fail(`no instructions for ${noSteps.join(', ')}; add them to the overrides`);
  if (total > MAX_TOTAL_BYTES) fail(`images total ${total} bytes, over ${MAX_TOTAL_BYTES}`);
  const noEs = out.filter((e) => !e.instructionsEs).map((e) => e.id);
  if (noEs.length > 0) fail(`no Spanish instructions for ids ${noEs.join(', ')}`);
  fs.rmSync(OUT_IMG_DIR, { recursive: true, force: true });
  fs.renameSync(tmpDir, OUT_IMG_DIR);

  fs.writeFileSync(OUT_JSON, JSON.stringify(out, null, 1) + '\n');
  const lines = out.flatMap((e) =>
    e.images.map((k) => `  '${k}': require('../../assets/library/images/${k}.webp'),`),
  );
  fs.writeFileSync(
    OUT_IMAGES_TS,
    [
      '// Generated by scripts/build-library.js. Do not edit by hand.',
      '// UI-only: maps a library image key (stored in exercises.image_start/image_end) to the bundled asset.',
      'export const LIBRARY_IMAGES: Record<string, number> = {',
      ...lines,
      '};',
      '',
    ].join('\n'),
  );
  console.log(
    `library: ${out.length} exercises, ${out.reduce((n, e) => n + e.images.length, 0)} images, ${(total / 1024 / 1024).toFixed(2)} MB`,
  );
}

main().catch((e) => fail(e.stack || String(e)));
