// Exercise pictogram vocabulary: poses (a stick-figure skeleton plus the furniture that goes with
// it) and equipment renderers. A recipe = one pose + a list of equipment; drawRecipe turns it into
// plain shapes (path data + paint roles) that ExerciseIcon and scripts/icons/contact-sheet.js
// both render. Pure data and math: no React, no colors (paints are roles mapped to the theme).
//
// Style ("B con lima"): 48×48 box, round caps and joins; body strokes 4.4 in ink with a filled
// head (r 4.2); equipment lines 2.6 in ink; weights (plates, dumbbell heads, kettlebells, weight
// stacks) filled with the accent and outlined in ink (1.4).
//
// This file is also loaded by Node's type stripping (contact sheet), so it imports nothing and
// uses only erasable TypeScript.

export type Pt = readonly [number, number];

/** Paint roles: ink = colors.ink, accent = the exercise's family color, tile = colors.sunk. */
export type Paint = 'ink' | 'accent' | 'tile';

/** One drawable: an SVG path with an optional fill and stroke. */
export interface Shape {
  d: string;
  fill?: Paint;
  stroke?: Paint;
  width?: number;
}

export const STROKE = { body: 4.4, gear: 2.6, thin: 1.7, outline: 1.4 } as const;
export const HEAD_R = 4.2;

// ---------------------------------------------------------------------------------------------
// Geometry helpers

const n = (v: number) => String(Math.round(v * 100) / 100);
const pt = (p: Pt) => `${n(p[0])} ${n(p[1])}`;

/** Polyline path through the points. */
export function polyline(points: readonly Pt[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${pt(p)}`).join('');
}

/** Circle as a path. */
export function circle(c: Pt, r: number): string {
  return `M${n(c[0] - r)} ${n(c[1])}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
}

/** Rounded rectangle centred on `c`, `w` along the angle (degrees), `h` across it. */
export function box(c: Pt, w: number, h: number, rx = 1.2, angle = 0): string {
  const a = (angle * Math.PI) / 180;
  const ux: Pt = [Math.cos(a), Math.sin(a)];
  const uy: Pt = [-Math.sin(a), Math.cos(a)];
  const r = Math.min(rx, w / 2, h / 2);
  const at = (x: number, y: number): Pt => [
    c[0] + ux[0] * x + uy[0] * y,
    c[1] + ux[1] * x + uy[1] * y,
  ];
  const hw = w / 2;
  const hh = h / 2;
  const arc = (p: Pt) => `A${n(r)} ${n(r)} 0 0 1 ${pt(p)}`;
  return [
    `M${pt(at(-hw + r, -hh))}`,
    `L${pt(at(hw - r, -hh))}`,
    arc(at(hw, -hh + r)),
    `L${pt(at(hw, hh - r))}`,
    arc(at(hw - r, hh)),
    `L${pt(at(-hw + r, hh))}`,
    arc(at(-hw, hh - r)),
    `L${pt(at(-hw, -hh + r))}`,
    arc(at(-hw + r, -hh)),
    'Z',
  ].join('');
}

/** Rectangle from its top-left corner. */
const rect = (x: number, y: number, w: number, h: number, rx = 1.2) =>
  box([x + w / 2, y + h / 2], w, h, rx);

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const mid = (ps: readonly Pt[]): Pt => [
  ps.reduce((s, p) => s + p[0], 0) / ps.length,
  ps.reduce((s, p) => s + p[1], 0) / ps.length,
];

// ---------------------------------------------------------------------------------------------
// Poses

/** Furniture drawn with a pose when a recipe asks for it by name. */
export interface Kit {
  /** Equipment lines (ink, 2.6). */
  lines?: string[];
  /** Thin lines (ink, 1.7): cables, ropes, straps. */
  thin?: string[];
  /** Cushions: surface fill with an ink outline. */
  pads?: string[];
  /** Weights: accent fill with an ink outline. */
  fills?: string[];
  /** Elastic bands: accent tube with an ink outline. */
  bands?: string[];
  /** Draw in front of the body instead of behind it. */
  front?: boolean;
}

export const KIT_NAMES = [
  'bench',
  'seat',
  'machine',
  'box',
  'bar',
  'rack',
  'ball',
  'wheel',
  'rings',
  'band',
  'rope',
  'ropes',
  'floor',
  'wall',
  'cardio',
  'landmine',
  'trap',
  'pad',
] as const;
export type KitName = (typeof KIT_NAMES)[number];

/** A limb's joints after its root as flat x, y pairs: [elbow x, elbow y, hand x, hand y]. */
export type Limb = readonly number[];

/** The joints of a limb as points. */
export const joints = (l: Limb): Pt[] =>
  Array.from({ length: Math.floor(l.length / 2) }, (_, i) => [l[2 * i], l[2 * i + 1]] as Pt);

/**
 * A stick figure. Arms start at `shoulder` (default: just below the neck) and legs at `hip`; each
 * limb lists its joints after that root (elbow, hand / knee, foot, toe). Hands are the last point
 * of each arm and are where held weights go.
 */
export interface Pose {
  head: Pt;
  neck: Pt;
  hip: Pt;
  arms: Limb[];
  legs: Limb[];
  shoulder?: Pt;
  /** Control point that curls the torso into a curve (crunches, rounded backs). */
  bend?: Pt;
  kit?: Partial<Record<KitName, Kit>>;
  /** Where a barbell goes when it is not in the hands (back squat, hip thrust). */
  load?: Pt;
  /** How the barbell is seen: along its length ("long") or end-on as a plate ("end"). */
  barView?: 'long' | 'end';
  barHalf?: number;
  /** Dumbbell handle angle in degrees (0 = horizontal). */
  dbAngle?: number;
  /** Cable pulley: one for every hand, or one per hand. */
  pulley?: Pt | readonly Pt[];
}

// Reusable bits ------------------------------------------------------------------------------

const FLOOR = (x1 = 6, x2 = 42, y = 44.5) => `M${x1} ${y}H${x2}`;
const STAND_LEGS: Limb[] = [
  [22.5, 35.5, 20.5, 42.5],
  [25.5, 35.5, 27.5, 42.5],
];
const FRONT_LEGS: Limb[] = [
  [21.5, 35.5, 20, 42.5],
  [26.5, 35.5, 28, 42.5],
];
const STAND = { head: [24, 8] as Pt, neck: [24, 14] as Pt, hip: [24, 28.5] as Pt };
/** Weight stack: a column of plates on the right edge. */
const STACK = (x = 38.5, y = 25, h = 17) => [
  rect(x, y, 6, h, 1),
  `M${x} ${y + h / 3}h6`,
  `M${x} ${y + (2 * h) / 3}h6`,
];
/** Upright with the stack beside it (back layer of most machines). */
const STACK_TOWER = (x = 38.5, top = 6) => [`M${x + 3} ${top}V44`, `M${x - 1} 44H${x + 7}`];

// Lying on a flat bench, head on the left, face up.
const LIE = { head: [8.5, 28.5] as Pt, neck: [13.5, 29.5] as Pt, hip: [28.5, 29.5] as Pt };
const LIE_LEGS: Limb[] = [[35.5, 33, 36.5, 42.5]];
const FLAT_BENCH: Kit = { lines: ['M7 34H33', 'M11 34V43', 'M29 34V43'] };

// Incline bench (backrest about 40°), seated, facing up and right.
const INC = { head: [12.5, 15.5] as Pt, neck: [16.5, 20] as Pt, hip: [27, 31] as Pt };
const INC_LEGS: Limb[] = [[35.5, 31.5, 36.5, 42.5]];
const INC_BENCH: Kit = {
  lines: ['M11 22.5L25 35.5H37', 'M26 35.5V43', 'M35 35.5V43', 'M23 43H38'],
};

// Decline bench: head low on the left, feet hooked high on the right.
const DEC = { head: [8.5, 36] as Pt, neck: [13.5, 34] as Pt, hip: [28, 27.5] as Pt };
const DEC_LEGS: Limb[] = [[35, 24.5, 38, 31]];
const DEC_BENCH: Kit = {
  lines: ['M6 39.5L33 30', 'M12 37.5V43', 'M28 31.8V43', 'M37 34.5V43'],
  pads: [circle([40.5, 32.5], 2)],
};

// Seated, side view, facing right.
const SIT = { head: [20, 9.5] as Pt, neck: [20, 15.5] as Pt, hip: [20, 31] as Pt };
const SIT_LEGS: Limb[] = [[30, 31, 30.5, 42.5]];
const SEAT: Kit = { lines: ['M14 34.5H31', 'M22.5 34.5V43', 'M17 43H28'] };
const SEAT_BACK: Kit = { lines: ['M14 34.5H31', 'M22.5 34.5V43', 'M17 43H28', 'M15 34.5V12'] };

// Seated, torso seen from the front, thighs from the side (as in the approved lat pulldown).
const SITF = { head: [24, 12.5] as Pt, neck: [24, 18] as Pt, hip: [24, 32] as Pt };
const SITF_LEGS: Limb[] = [[32.5, 32, 32.5, 42.5]];
const SITF_SEAT: Kit = { lines: ['M15 35.5H31', 'M23 35.5V43'] };
const SITF_BACK: Kit = {
  lines: ['M15 35.5H31', 'M23 35.5V43'],
  pads: [box([24, 25], 13, 19, 2.5)],
};

// Bent over (hip hinge), facing right.
const HINGE = { head: [35.5, 14] as Pt, neck: [31, 17.5] as Pt, hip: [15.5, 24.5] as Pt };
const HINGE_LEGS: Limb[] = [[19, 33.5, 17, 42.5]];

// Squat, side view, facing right.
const SQ = { head: [26, 10.5] as Pt, neck: [24, 16] as Pt, hip: [17.5, 28] as Pt };
const SQ_LEGS: Limb[] = [[29, 31, 27, 42.5]];

// Push-up plank, head on the right.
const PLANK_LEGS = (hip: Pt, foot: Pt): Limb[] => [[...lerp(hip, foot, 0.5), ...foot]];

// Lying on the floor, head on the left.
const FLOOR_LIE = { head: [7.5, 38] as Pt, neck: [12.5, 39.5] as Pt, hip: [27, 39.5] as Pt };

// Treadmill and other cardio frames.
const TREAD: Kit = { lines: ['M36 40.5L40 21H34'], fills: [rect(5, 39, 35, 3.6, 1.6)] };

export const POSES = {
  // ---- Lying on a bench -------------------------------------------------------------------
  benchPress: {
    ...LIE,
    arms: [[14, 23.5, 14.5, 17.5]],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH, rack: { lines: ['M4 12V34', 'M2.5 15H6'] } },
    barView: 'long',
    barHalf: 13,
    load: [14.5, 16.5],
    pulley: [
      [3, 42],
      [45, 42],
    ],
  },
  benchFly: {
    ...LIE,
    arms: [
      [10.5, 25, 5.5, 21],
      [18.5, 25, 23.5, 21],
    ],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH },
    dbAngle: 90,
    pulley: [
      [3, 42],
      [45, 42],
    ],
  },
  benchPullover: {
    ...LIE,
    arms: [[9, 24, 4, 19]],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH },
    dbAngle: 45,
  },
  benchSkull: {
    ...LIE,
    arms: [[16, 21, 9.5, 18]],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH },
    barView: 'long',
    barHalf: 7,
    dbAngle: 90,
  },
  benchJm: {
    ...LIE,
    arms: [[20, 24, 15, 19]],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH },
    barView: 'long',
    barHalf: 12,
  },
  benchTate: {
    ...LIE,
    arms: [[14, 20.5, 20, 23]],
    legs: LIE_LEGS,
    kit: { bench: FLAT_BENCH },
    dbAngle: 60,
  },
  benchLegRaise: {
    ...LIE,
    arms: [[10, 33, 5, 33]],
    legs: [[34, 23, 39, 16.5]],
    kit: { bench: FLAT_BENCH },
  },
  benchDip: {
    head: [21, 10],
    neck: [21, 16],
    hip: [22, 30],
    arms: [[16, 23, 14, 31]],
    legs: [[33, 30, 41, 41]],
    kit: { bench: { lines: ['M5 33.5H19', 'M8 33.5V43', 'M17 33.5V43'] } },
  },

  // ---- Prone (face down) ------------------------------------------------------------------
  proneLegCurl: {
    head: [37, 26],
    neck: [32, 28],
    hip: [18, 28],
    arms: [[33, 33, 36, 34.5]],
    legs: [[9, 28, 6, 19]],
    kit: {
      machine: {
        lines: ['M5 32H40', 'M14 32V43', 'M36 32V43', 'M10 43H40'],
        pads: [box([4.5, 18], 4.5, 4.5, 2.2)],
      },
    },
  },
  inclineProneRow: {
    head: [34, 15.5],
    neck: [29.5, 19.5],
    hip: [16, 31],
    arms: [[23.5, 24.5, 27, 31]],
    legs: [[11, 36.5, 8, 42.5]],
    kit: { bench: { lines: ['M14.5 37L32 23.5', 'M17 35V43', 'M27 27.3V43', 'M13 43H31'] } },
    barView: 'end',
    dbAngle: 0,
  },
  inclineProneHang: {
    head: [34, 15.5],
    neck: [29.5, 19.5],
    hip: [16, 31],
    arms: [[28.5, 27, 28.5, 34]],
    legs: [[11, 36.5, 8, 42.5]],
    kit: { bench: { lines: ['M14.5 37L32 23.5', 'M17 35V43', 'M22 31V43', 'M13 43H24'] } },
    barView: 'long',
    barHalf: 9,
    load: [28.5, 35],
  },
  spiderCurl: {
    head: [34, 15.5],
    neck: [29.5, 19.5],
    hip: [16, 31],
    arms: [[29, 27.5, 34, 25]],
    legs: [[11, 36.5, 8, 42.5]],
    kit: { bench: { lines: ['M14.5 37L32 23.5', 'M17 35V43', 'M22 31V43', 'M13 43H24'] } },
    barView: 'long',
    barHalf: 8,
  },
  inclineCurl: {
    ...INC,
    arms: [[17, 28, 18, 35]],
    legs: INC_LEGS,
    kit: { bench: INC_BENCH },
    dbAngle: 0,
  },

  // ---- Incline / decline bench --------------------------------------------------------------
  inclinePress: {
    ...INC,
    arms: [[19, 14.5, 21, 9]],
    legs: INC_LEGS,
    kit: { bench: INC_BENCH },
    barView: 'long',
    barHalf: 13,
    load: [21, 8.5],
    pulley: [
      [3, 43],
      [45, 43],
    ],
  },
  inclineFly: {
    ...INC,
    arms: [
      [13.5, 15, 10.5, 9],
      [22, 16.5, 28, 13.5],
    ],
    legs: INC_LEGS,
    kit: { bench: INC_BENCH },
    dbAngle: 90,
    pulley: [
      [3, 43],
      [45, 43],
    ],
  },
  declinePress: {
    ...DEC,
    arms: [[15, 27.5, 15.5, 21]],
    legs: DEC_LEGS,
    kit: { bench: DEC_BENCH },
    barView: 'long',
    barHalf: 12,
    load: [15.5, 20],
  },
  declineFly: {
    ...DEC,
    arms: [
      [11, 29, 6, 25.5],
      [19, 28.5, 24, 25],
    ],
    legs: DEC_LEGS,
    kit: { bench: DEC_BENCH },
    dbAngle: 90,
  },
  declineCrunch: {
    head: [21, 22],
    neck: [20, 28],
    hip: [28, 27.5],
    bend: [18, 33],
    arms: [[23, 23, 19, 20]],
    legs: DEC_LEGS,
    kit: { bench: DEC_BENCH },
  },

  // ---- Floor, face up ----------------------------------------------------------------------
  floorPress: {
    ...FLOOR_LIE,
    arms: [[13.5, 32.5, 14, 26]],
    legs: [[34, 31, 39.5, 41.5]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
    barView: 'long',
    barHalf: 12,
    load: [14, 25],
  },
  hipThrust: {
    head: [8, 23.5],
    neck: [13, 26.5],
    hip: [27, 27],
    arms: [[20, 30, 26, 26]],
    legs: [[36, 28, 36, 42.5]],
    kit: {
      bench: { lines: ['M3 30.5H14', 'M6 30.5V43', 'M12 30.5V43'] },
      floor: { lines: [FLOOR(3, 45)] },
    },
    barView: 'end',
    load: [27, 22],
  },
  glutebridge: {
    head: [7.5, 38.5],
    neck: [12.5, 37.5],
    hip: [26, 30],
    arms: [[19, 37, 25, 34]],
    legs: [[35, 31, 36, 42.5]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
    barView: 'end',
    load: [26, 25],
  },
  glutebridgeBw: {
    head: [7.5, 38.5],
    neck: [12.5, 37.5],
    hip: [26, 30],
    arms: [[16, 42, 22, 42]],
    legs: [[35, 31, 36, 42.5]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  glutebridgeOne: {
    head: [7.5, 38.5],
    neck: [12.5, 37.5],
    hip: [26, 30],
    arms: [[16, 42, 22, 42]],
    legs: [
      [35, 31, 36, 42.5],
      [33, 25, 41, 20],
    ],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  ballCurl: {
    head: [7.5, 38.5],
    neck: [12.5, 38],
    hip: [25, 32],
    arms: [[16, 42, 22, 42]],
    legs: [[32, 26, 36, 32]],
    kit: { ball: { lines: [circle([38, 37.5], 6.5)] }, floor: { lines: [FLOOR(3, 45)] } },
  },
  crunch: {
    head: [10, 29],
    neck: [14, 33.5],
    hip: [26, 40],
    bend: [18, 40],
    arms: [[19, 31, 25, 30]],
    legs: [[33, 30, 40, 41]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
    load: [18, 30],
  },
  crunchCross: {
    head: [10, 29],
    neck: [14, 33.5],
    hip: [26, 40],
    bend: [18, 40],
    arms: [[13, 26, 9, 25]],
    legs: [
      [22, 28, 29, 25],
      [33, 31, 40, 41],
    ],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  airBike: {
    head: [10, 29],
    neck: [14, 33.5],
    hip: [26, 40],
    bend: [18, 40],
    arms: [[14, 26, 10, 25]],
    legs: [
      [23, 30, 30, 26],
      [35, 38, 44, 36],
    ],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  situp: {
    head: [25, 15],
    neck: [23, 21],
    hip: [20, 39.5],
    bend: [18, 30],
    arms: [[29, 26, 35, 25]],
    legs: [[30, 30, 39, 41]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  reverseCrunch: {
    head: [7.5, 39],
    neck: [12.5, 39.5],
    hip: [25, 36],
    arms: [[16, 42.3, 22, 42.3]],
    legs: [[23, 25, 33, 21]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  vUp: {
    head: [11, 20],
    neck: [14.5, 25],
    hip: [24, 38],
    arms: [[22, 21, 29, 16]],
    legs: [[30, 28, 35, 18]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  deadBug: {
    head: [8, 38],
    neck: [13, 38.5],
    hip: [27, 38.5],
    arms: [
      [13.5, 31, 14, 24],
      [9, 33.5, 4, 30],
    ],
    legs: [
      [28, 28, 36, 28],
      [35, 37, 44, 35.5],
    ],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },
  russianTwist: {
    head: [13, 18.5],
    neck: [15.5, 24],
    hip: [22, 38],
    arms: [[22, 28, 28, 30]],
    legs: [[31, 29, 39, 33]],
    kit: { floor: { lines: [FLOOR(3, 45)] } },
  },

  // ---- Standing, side view ------------------------------------------------------------------
  stand: {
    ...STAND,
    arms: [[24, 21, 24.5, 27.5]],
    legs: STAND_LEGS,
    barView: 'end',
  },
  shrug: {
    head: [24, 7],
    neck: [24, 13],
    hip: [24, 28.5],
    shoulder: [24, 12.5],
    arms: [[24.5, 20.5, 25, 28.5]],
    legs: STAND_LEGS,
    barView: 'end',
    load: [25, 30],
    pulley: [36, 43],
    kit: {
      machine: { lines: ['M17 12.5H31', ...STACK_TOWER(36, 9)], pads: [box([24, 11], 13, 3, 1.5)] },
    },
  },
  curl: {
    head: [21, 8],
    neck: [21, 14],
    hip: [21, 28.5],
    arms: [[23, 22.5, 30, 17.5]],
    legs: [
      [19.5, 35.5, 17.5, 42.5],
      [22.5, 35.5, 24.5, 42.5],
    ],
    barView: 'end',
    dbAngle: 0,
    pulley: [36, 43],
  },
  curlAlt: {
    head: [21, 8],
    neck: [21, 14],
    hip: [21, 28.5],
    arms: [
      [23, 22.5, 30, 17.5],
      [18.5, 21.5, 17, 28.5],
    ],
    legs: [
      [19.5, 35.5, 17.5, 42.5],
      [22.5, 35.5, 24.5, 42.5],
    ],
    dbAngle: 0,
  },
  curlDrag: {
    head: [24, 8],
    neck: [24, 14],
    hip: [24, 28.5],
    arms: [[16.5, 22, 26, 21]],
    legs: STAND_LEGS,
    barView: 'end',
  },
  curlReverse: {
    head: [21, 8],
    neck: [21, 14],
    hip: [21, 28.5],
    arms: [[22.5, 22.5, 30.5, 22]],
    legs: [
      [19.5, 35.5, 17.5, 42.5],
      [22.5, 35.5, 24.5, 42.5],
    ],
    barView: 'end',
  },
  frontRaise: {
    ...STAND,
    arms: [[30, 15.5, 37, 16]],
    legs: STAND_LEGS,
    dbAngle: 0,
    pulley: [16, 43],
  },
  frontRaisePlate: {
    ...STAND,
    arms: [[30, 14, 36.5, 12]],
    legs: STAND_LEGS,
  },
  svendPress: {
    ...STAND,
    arms: [[29.5, 20, 35.5, 19.5]],
    legs: STAND_LEGS,
  },
  standChestPress: {
    head: [26, 8],
    neck: [25, 14],
    hip: [23, 28.5],
    arms: [[31, 18.5, 37, 18.5]],
    legs: [
      [27, 35.5, 29, 42.5],
      [19.5, 35.5, 16, 42.5],
    ],
    pulley: [4, 19],
  },
  pushdown: {
    head: [17, 8.5],
    neck: [17.5, 14.5],
    hip: [16.5, 28.5],
    arms: [[18, 23, 26, 26]],
    legs: [
      [15.5, 35.5, 13.5, 42.5],
      [18.5, 35.5, 20.5, 42.5],
    ],
    pulley: [33, 4],
    kit: { machine: { lines: ['M37 3V44', 'M33 44H42'] } },
  },
  pushdownOne: {
    head: [17, 8.5],
    neck: [17.5, 14.5],
    hip: [16.5, 28.5],
    arms: [
      [18, 23, 26, 26],
      [14.5, 21, 13, 27],
    ],
    legs: [
      [15.5, 35.5, 13.5, 42.5],
      [18.5, 35.5, 20.5, 42.5],
    ],
    pulley: [33, 4],
    kit: { machine: { lines: ['M37 3V44', 'M33 44H42'] } },
  },
  straightArmPulldown: {
    head: [28.5, 10],
    neck: [25, 15],
    hip: [18, 27.5],
    arms: [[29, 21, 33, 26.5]],
    legs: [[21, 35, 19, 42.5]],
    pulley: [39, 4],
    kit: { machine: { lines: ['M42 3V44', 'M37 44H46'] } },
  },
  overheadCable: {
    head: [26, 12],
    neck: [23, 17],
    hip: [17, 29],
    arms: [[27, 9, 35, 9.5]],
    legs: [
      [23, 35.5, 26, 42.5],
      [14, 35.5, 10, 42.5],
    ],
    pulley: [5, 6],
    kit: { machine: { lines: ['M3 3V44', 'M0 44H8'] } },
  },
  overheadExt: {
    head: [29, 14],
    neck: [24.5, 18.5],
    hip: [23, 31.5],
    arms: [[22, 4.5, 13.5, 9]],
    legs: [
      [21.5, 37, 20, 43],
      [24.5, 37, 26, 43],
    ],
    barView: 'end',
    dbAngle: 90,
  },
  overheadExtSeated: {
    head: [27, 15.5],
    neck: [22.5, 20],
    hip: [21, 33],
    arms: [[20.5, 6, 12, 10.5]],
    legs: [[30, 33, 30.5, 42.5]],
    kit: { bench: { lines: ['M14 36.5H31', 'M17 36.5V43', 'M28 36.5V43'] } },
    dbAngle: 90,
  },
  overheadExtOne: {
    head: [29, 14],
    neck: [24.5, 18.5],
    hip: [23, 31.5],
    arms: [
      [22, 4.5, 13.5, 9],
      [26, 25, 27.5, 31],
    ],
    legs: [
      [21.5, 37, 20, 43],
      [24.5, 37, 26, 43],
    ],
    dbAngle: 90,
  },
  kickback: {
    ...HINGE,
    arms: [[24, 21, 16, 20.5]],
    legs: HINGE_LEGS,
    dbAngle: 90,
  },
  facePull: {
    head: [24, 9],
    neck: [22.5, 15],
    hip: [20, 29],
    arms: [[24, 10, 30, 10]],
    legs: [
      [23, 36, 26, 42.5],
      [17.5, 36, 14.5, 42.5],
    ],
    pulley: [42, 9],
    kit: { machine: { lines: ['M45 3V44', 'M40 44H48'] } },
  },
  externalRotation: {
    ...STAND,
    arms: [[24.5, 22, 31, 22]],
    legs: STAND_LEGS,
    pulley: [43, 22],
    kit: { machine: { lines: ['M45 3V44', 'M40 44H48'] } },
  },
  cableCurl: {
    head: [21, 8],
    neck: [21, 14],
    hip: [21, 28.5],
    arms: [[22.5, 22.5, 29, 16.5]],
    legs: [
      [19.5, 35.5, 17.5, 42.5],
      [22.5, 35.5, 24.5, 42.5],
    ],
    pulley: [36, 42],
    kit: { machine: { lines: ['M39 10V44', 'M35 44H44'] } },
  },
  kettlebellSwing: {
    head: [21, 8],
    neck: [21, 14],
    hip: [21, 28.5],
    arms: [[27.5, 16, 34, 17]],
    legs: [
      [19.5, 35.5, 17.5, 42.5],
      [22.5, 35.5, 24.5, 42.5],
    ],
  },
  platePinch: {
    ...STAND,
    arms: [[24, 21, 24.5, 27.5]],
    legs: STAND_LEGS,
  },
  standingLegCurl: {
    head: [22, 8.5],
    neck: [22, 14.5],
    hip: [22, 28.5],
    arms: [[27, 20, 32, 22]],
    legs: [
      [22, 35.5, 21.5, 42.5],
      [21, 36, 13, 31],
    ],
    kit: {
      machine: {
        lines: ['M34 18V44', 'M30 44H40', 'M31 22H34'],
        pads: [box([12, 34], 4.4, 4.4, 2.2)],
      },
    },
  },
  cableKickback: {
    head: [33, 11],
    neck: [29, 15.5],
    hip: [18, 25],
    arms: [[33, 21, 37, 26]],
    legs: [
      [20, 34, 20, 42.5],
      [11, 27, 4, 25],
    ],
    pulley: [
      [42, 41],
      [42, 41],
    ],
    kit: { machine: { lines: ['M44 6V44', 'M38 44H48'] } },
  },
  singleLegDeadlift: {
    head: [37.5, 17],
    neck: [32.5, 19.5],
    hip: [19, 25],
    arms: [[31.5, 27, 31, 33]],
    legs: [
      [20, 33.5, 20.5, 42.5],
      [11, 24, 3.5, 23],
    ],
  },
  hipAdduction: {
    ...STAND,
    arms: [
      [18.5, 21, 16.5, 27],
      [29.5, 21, 31.5, 27],
    ],
    legs: [
      [22, 35.5, 21, 42.5],
      [22.5, 35.5, 19.5, 41],
    ],
    pulley: [42, 41],
    kit: { machine: { lines: ['M44.5 6V44', 'M40 44H48'] } },
  },

  // ---- Standing, front view -----------------------------------------------------------------
  pressOverhead: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [16, 13.5, 15, 6.5],
      [32, 13.5, 33, 6.5],
    ],
    legs: FRONT_LEGS,
    barView: 'long',
    barHalf: 15,
    load: [24, 5.5],
    dbAngle: 0,
    pulley: [
      [3, 43],
      [45, 43],
    ],
  },
  pressRack: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [16.5, 21, 15.5, 14],
      [31.5, 21, 32.5, 14],
    ],
    legs: FRONT_LEGS,
    barView: 'long',
    barHalf: 15,
    load: [24, 13.5],
  },
  pushPress: {
    head: [24, 11],
    neck: [24, 17],
    hip: [24, 30],
    shoulder: [24, 18.5],
    arms: [
      [16, 16, 15, 8.5],
      [32, 16, 33, 8.5],
    ],
    legs: [
      [18.5, 36, 20, 43],
      [29.5, 36, 28, 43],
    ],
    barView: 'long',
    barHalf: 15,
    load: [24, 7.5],
  },
  lateralRaise: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [16.5, 16, 9, 16.5],
      [31.5, 16, 39, 16.5],
    ],
    legs: FRONT_LEGS,
    dbAngle: 90,
    pulley: [
      [45, 43],
      [3, 43],
    ],
  },
  lateralOne: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [31.5, 16, 39, 16.5],
      [19.5, 21.5, 18, 28],
    ],
    legs: FRONT_LEGS,
    dbAngle: 90,
    pulley: [3, 43],
  },
  uprightRow: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [13.5, 14, 20.5, 22],
      [34.5, 14, 27.5, 22],
    ],
    legs: FRONT_LEGS,
    barView: 'long',
    barHalf: 10,
    load: [24, 22],
    dbAngle: 90,
    pulley: [24, 43],
  },
  curlFront: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [18.5, 23, 18, 16.5],
      [29.5, 23, 30, 16.5],
    ],
    legs: FRONT_LEGS,
    barView: 'long',
    barHalf: 13,
    load: [24, 16.5],
  },
  crossHammer: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [19, 23, 27, 17.5],
      [29.5, 21.5, 30.5, 28],
    ],
    legs: FRONT_LEGS,
    dbAngle: 60,
  },
  highCableCurl: {
    head: [24, 10],
    neck: [24, 16],
    hip: [24, 30],
    shoulder: [24, 17],
    arms: [
      [14.5, 17, 16, 10],
      [33.5, 17, 32, 10],
    ],
    legs: [
      [21.5, 36.5, 20, 43],
      [26.5, 36.5, 28, 43],
    ],
    pulley: [
      [3, 12],
      [45, 12],
    ],
    kit: { machine: { lines: ['M1 3V44', 'M47 3V44'] } },
  },
  crossover: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [18, 21.5, 22, 27],
      [30, 21.5, 26, 27],
    ],
    legs: FRONT_LEGS,
    pulley: [
      [4, 5],
      [44, 5],
    ],
    kit: { machine: { lines: ['M1.5 3V44', 'M46.5 3V44'] } },
  },
  crossoverLow: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [17.5, 21, 21.5, 15.5],
      [30.5, 21, 26.5, 15.5],
    ],
    legs: FRONT_LEGS,
    pulley: [
      [4, 42],
      [44, 42],
    ],
    kit: { machine: { lines: ['M1.5 3V44', 'M46.5 3V44'] } },
  },
  armsOut: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [16.5, 15.5, 9, 15.5],
      [31.5, 15.5, 39, 15.5],
    ],
    legs: FRONT_LEGS,
    pulley: [
      [45, 14],
      [3, 14],
    ],
    kit: {
      band: { bands: ['M9 15.5Q24 20 39 15.5'] },
      machine: { lines: ['M1 3V44', 'M47 3V44'] },
    },
  },
  lateralBand: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [16.5, 16, 9, 16.5],
      [31.5, 16, 39, 16.5],
    ],
    legs: FRONT_LEGS,
    kit: { band: { bands: ['M9 16.5L20 42.5M39 16.5L28 42.5'] } },
  },
  sideBend: {
    head: [20, 8.5],
    neck: [21.5, 14.5],
    hip: [24, 28.5],
    shoulder: [22, 15.5],
    arms: [
      [16, 21.5, 13.5, 28],
      [28, 18, 30.5, 24],
    ],
    legs: FRONT_LEGS,
    dbAngle: 90,
  },
  wristRoller: {
    ...STAND,
    arms: [[30, 15.5, 36, 16]],
    legs: STAND_LEGS,
    kit: {
      rope: {
        lines: ['M36 13V19'],
        thin: ['M36 16V30'],
        fills: [box([36, 33], 7, 2.6, 1)],
        front: true,
      },
    },
  },
  jacks: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [17.5, 11, 13, 5],
      [30.5, 11, 35, 5],
    ],
    legs: [
      [19, 35.5, 14.5, 42.5],
      [29, 35.5, 33.5, 42.5],
    ],
  },
  pallof: {
    ...STAND,
    shoulder: [24, 15.5],
    arms: [
      [20, 20, 24, 22],
      [28, 20, 24, 22],
    ],
    legs: FRONT_LEGS,
    pulley: [4.5, 22],
    kit: { machine: { lines: ['M2 3V44', 'M0 44H6'] } },
  },
  woodchop: {
    head: [23, 8.5],
    neck: [23.5, 14.5],
    hip: [24, 28.5],
    shoulder: [24, 15.5],
    arms: [[29, 23, 34, 31]],
    legs: [
      [20.5, 35.5, 18.5, 42.5],
      [28, 35.5, 30.5, 42.5],
    ],
    pulley: [5, 5],
    kit: { machine: { lines: ['M2 3V44', 'M0 44H6'] } },
  },
  monsterWalk: {
    head: [24, 11],
    neck: [24, 17],
    hip: [24, 30],
    shoulder: [24, 18],
    arms: [
      [17.5, 24, 20, 30],
      [30.5, 24, 28, 30],
    ],
    legs: [
      [17.5, 36, 16, 43],
      [30.5, 36, 32, 43],
    ],
    kit: { band: { bands: ['M17 38.5H31'], front: true } },
  },
  sumoDeadlift: {
    head: [24, 13],
    neck: [24, 19],
    hip: [24, 31],
    shoulder: [24, 20],
    arms: [
      [21, 27, 20.5, 35],
      [27, 27, 27.5, 35],
    ],
    legs: [
      [15.5, 34, 14, 43],
      [32.5, 34, 34, 43],
    ],
    barView: 'long',
    barHalf: 19,
    load: [24, 36],
  },
  sumoSquat: {
    head: [24, 10.5],
    neck: [24, 16.5],
    hip: [24, 29],
    shoulder: [24, 17.5],
    arms: [
      [21.5, 24, 23.5, 30.5],
      [26.5, 24, 24.5, 30.5],
    ],
    legs: [
      [15.5, 32.5, 14, 43],
      [32.5, 32.5, 34, 43],
    ],
    dbAngle: 90,
    load: [24, 33],
  },
  wideSquat: {
    head: [24, 10.5],
    neck: [24, 16.5],
    hip: [24, 29],
    shoulder: [24, 17.5],
    arms: [
      [16, 18, 14, 13],
      [32, 18, 34, 13],
    ],
    legs: [
      [15.5, 32.5, 14, 43],
      [32.5, 32.5, 34, 43],
    ],
    barView: 'long',
    barHalf: 19,
    load: [24, 13],
  },

  // ---- Hanging and support ----------------------------------------------------------------
  pullupWide: {
    head: [24, 11.5],
    neck: [24, 17.5],
    hip: [24, 31],
    shoulder: [24, 18.5],
    arms: [
      [15, 15.5, 12.5, 5.5],
      [33, 15.5, 35.5, 5.5],
    ],
    legs: [[24, 37.5, 24, 43]],
    kit: {
      bar: { lines: ['M4 5.5H44'] },
      band: { bands: ['M19 5.5C19 30 29 30 29 5.5'], front: true },
    },
  },
  pullupClose: {
    head: [19.5, 12],
    neck: [22, 17],
    hip: [22, 31],
    shoulder: [22, 18],
    arms: [[28.5, 14, 25.5, 5.5]],
    legs: [[21.5, 38, 16, 40.5]],
    kit: { bar: { lines: ['M8 5.5H40'] } },
  },
  muscleUp: {
    head: [24, 7.5],
    neck: [24, 13.5],
    hip: [24, 27.5],
    shoulder: [24, 14.5],
    arms: [
      [17.5, 18, 16.5, 25.5],
      [30.5, 18, 31.5, 25.5],
    ],
    legs: [
      [22.5, 35, 23, 42],
      [25.5, 35, 25, 42],
    ],
    kit: { bar: { lines: ['M6 25.5H42'] } },
  },
  hangingLegRaise: {
    head: [28, 12.5],
    neck: [24, 17],
    hip: [23.5, 30.5],
    shoulder: [24, 18],
    arms: [[23.5, 12, 23, 5]],
    legs: [[31.5, 30.5, 40, 30.5]],
    kit: { bar: { lines: ['M8 5H42'] } },
  },
  invertedRow: {
    head: [35.5, 28],
    neck: [30.5, 30],
    hip: [17, 34.5],
    arms: [[30, 22, 30.5, 15]],
    legs: PLANK_LEGS([17, 34.5], [4, 41]),
    kit: { bar: { lines: ['M18 15H44', 'M42 15V44'] }, floor: { lines: [FLOOR(2, 40)] } },
  },
  dipLean: {
    head: [28, 11],
    neck: [25, 16],
    hip: [21, 29],
    arms: [[19, 22, 24, 27]],
    legs: [[19, 36, 13, 38]],
    kit: { bar: { lines: ['M12 27H38', 'M16 27V44', 'M34 27V44'] } },
  },
  dipUpright: {
    head: [23, 7],
    neck: [23, 13],
    hip: [23, 27],
    arms: [[27, 20, 29, 26.5]],
    legs: [[22.5, 34, 16.5, 37.5]],
    kit: {
      bar: { lines: ['M12 26.5H38', 'M16 26.5V44', 'M34 26.5V44'] },
      rings: { thin: ['M29 2V23'], lines: [circle([29, 26], 3)], front: true },
    },
  },
  dipLow: {
    head: [26, 13],
    neck: [24, 19],
    hip: [22, 32],
    arms: [[16, 22, 24, 25.5]],
    legs: [[21, 38.5, 15, 41]],
    kit: { bar: { lines: ['M12 25.5H38', 'M16 25.5V44', 'M34 25.5V44'] } },
  },
  kneeRaiseBars: {
    head: [20, 7.5],
    neck: [20, 13.5],
    hip: [20, 28.5],
    arms: [[20.5, 22, 28, 22]],
    legs: [[29.5, 27, 30, 37]],
    kit: { bar: { lines: ['M14 24.5H31', 'M14 8V44', 'M10 44H18'] } },
  },

  // ---- Seated, side view --------------------------------------------------------------------
  seatPress: {
    ...SIT,
    arms: [[27, 19, 33.5, 19]],
    legs: SIT_LEGS,
    kit: {
      seat: SEAT_BACK,
      machine: {
        lines: [...SEAT_BACK.lines!, 'M34 14V24', ...STACK_TOWER(40, 8)],
        fills: STACK(37, 25, 16),
      },
    },
    pulley: [4, 18],
  },
  seatPressLever: {
    ...SIT,
    arms: [[27, 19, 33.5, 19]],
    legs: SIT_LEGS,
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!, 'M34 14V24', 'M34 19L42 34', 'M42 34V44', 'M38 44H46'],
        fills: [box([42, 25], 3.6, 10, 1.2)],
      },
    },
  },
  seatRowMachine: {
    head: [24, 9.5],
    neck: [24, 15.5],
    hip: [22, 31],
    arms: [[17, 20, 29, 20]],
    legs: [[31, 31, 32, 42.5]],
    kit: {
      machine: {
        lines: [
          'M14 34.5H30',
          'M22 34.5V43',
          'M17 43H28',
          'M30 15V25',
          'M30 20L39 34',
          'M39 34V44',
          'M35 44H44',
        ],
        pads: [box([29.5, 22], 3, 9, 1.5)],
        fills: [box([39.5, 25], 3.6, 10, 1.2)],
      },
    },
  },
  seatHighRow: {
    head: [24, 13],
    neck: [23.5, 19],
    hip: [22, 33],
    arms: [[17, 22, 26, 15]],
    legs: [[31, 33, 32, 42.5]],
    kit: {
      machine: {
        lines: [
          'M14 36.5H30',
          'M22 36.5V43',
          'M17 43H28',
          'M26 15L36 6',
          'M36 6L42 17',
          'M42 17V44',
          'M37 44H46',
        ],
        fills: [box([41, 9], 3.6, 10, 1.2, 60)],
      },
    },
  },
  seatRow: {
    head: [17.5, 16],
    neck: [17.5, 22],
    hip: [16, 37.5],
    arms: [[10.5, 30, 22, 30]],
    legs: [[27, 35, 36, 39]],
    pulley: [43, 38],
    kit: { machine: { lines: ['M9 41.5H24', 'M38 33V43', 'M45.5 10V44', 'M40 44H48'] } },
  },
  seatLegExt: {
    ...SIT,
    arms: [[18, 23, 17, 31]],
    legs: [[30, 30, 39, 26]],
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!, 'M30 34.5L40 27'],
        pads: [box([40, 29], 4.4, 4.4, 2.2)],
        fills: STACK(38, 34, 9),
      },
    },
  },
  seatLegExtOne: {
    ...SIT,
    arms: [[18, 23, 17, 31]],
    legs: [
      [30, 30, 39, 26],
      [29, 32, 29.5, 42.5],
    ],
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!, 'M30 34.5L40 27'],
        pads: [box([40, 29], 4.4, 4.4, 2.2)],
        fills: STACK(38, 34, 9),
      },
    },
  },
  seatLegCurl: {
    ...SIT,
    arms: [[22, 25, 29, 27]],
    legs: [[30, 31, 27, 40.5]],
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!],
        pads: [box([30, 27.5], 8, 3.4, 1.7), box([26, 43], 4.4, 4.4, 2.2)],
        fills: STACK(38, 26, 16),
      },
    },
  },
  seatCalf: {
    ...SIT,
    arms: [[24, 23, 29, 27]],
    legs: [[30, 31, 30.5, 39, 34, 40]],
    kit: {
      machine: {
        lines: ['M14 34.5H26', 'M18 34.5V44', 'M29 40.5H38V44', 'M37 27V40.5'],
        pads: [box([30, 27.5], 8, 3.4, 1.7)],
        fills: [box([40, 27], 3.6, 9, 1.2)],
      },
    },
  },
  seatPreacher: {
    ...SIT,
    arms: [[29, 24, 33, 17]],
    legs: SIT_LEGS,
    kit: {
      pad: {
        lines: ['M22 32L36 28V43', 'M32 43H40'],
        pads: [box([28.5, 25.8], 12, 3.4, 1.7, -40)],
      },
    },
    barView: 'end',
    dbAngle: 70,
    pulley: [43, 41],
  },
  seatPreacherMachine: {
    ...SIT,
    arms: [[29, 24, 33, 17]],
    legs: SIT_LEGS,
    kit: {
      machine: {
        lines: [...SEAT.lines!, 'M33 17L39 22', 'M39 22V44'],
        pads: [box([28.5, 25.8], 12, 3.4, 1.7, -40)],
        fills: STACK(40, 26, 15),
      },
    },
  },
  seatCurlMachine: {
    ...SIT,
    arms: [[29, 20, 30, 12]],
    legs: SIT_LEGS,
    kit: {
      machine: {
        lines: [...SEAT.lines!, 'M30 12L38 18', 'M38 18V44'],
        pads: [box([27.5, 22.5], 10, 3.4, 1.7, 5)],
        fills: STACK(40, 26, 15),
      },
    },
  },
  seatTricepsMachine: {
    ...SIT,
    arms: [[28, 17, 33, 25]],
    legs: SIT_LEGS,
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!, 'M33 25L38 18', 'M38 18V44'],
        pads: [box([25.5, 19.5], 9, 3.4, 1.7, 20)],
        fills: STACK(40, 26, 15),
      },
    },
  },
  seatDipMachine: {
    ...SIT,
    arms: [[16, 24, 24, 30]],
    legs: SIT_LEGS,
    kit: {
      machine: {
        lines: [...SEAT_BACK.lines!, 'M24 30H34', 'M34 26V44'],
        fills: STACK(38, 26, 16),
      },
    },
  },
  seatWristCurl: {
    head: [24, 12],
    neck: [22, 17.5],
    hip: [15, 31],
    arms: [[24, 26, 31.5, 27, 34, 24]],
    legs: [[27, 30.5, 27.5, 42.5]],
    kit: { bench: { lines: ['M9 34.5H30', 'M12 34.5V43', 'M27 34.5V43'] } },
    barView: 'end',
    dbAngle: 90,
  },
  seatWristCurlDown: {
    head: [24, 12],
    neck: [22, 17.5],
    hip: [15, 31],
    arms: [[24, 26, 31.5, 27, 34, 30]],
    legs: [[27, 30.5, 27.5, 42.5]],
    kit: { bench: { lines: ['M9 34.5H30', 'M12 34.5V43', 'M27 34.5V43'] } },
    barView: 'end',
  },
  concentrationCurl: {
    head: [26, 14],
    neck: [22, 18.5],
    hip: [15, 31],
    arms: [[27, 28, 31, 21]],
    legs: [[28, 31, 28.5, 42.5]],
    kit: { bench: { lines: ['M8 34.5H24', 'M11 34.5V43', 'M21 34.5V43'] } },
    dbAngle: 70,
  },
  seatRearFly: {
    head: [33, 24.5],
    neck: [28.5, 27],
    hip: [15, 31],
    bend: [22, 26],
    arms: [[30, 34, 34, 38]],
    legs: [[27, 31, 27.5, 42.5]],
    kit: { bench: { lines: ['M8 34.5H24', 'M11 34.5V43', 'M21 34.5V43'] } },
    dbAngle: 90,
  },
  seatCrunchMachine: {
    head: [29, 17],
    neck: [25, 20],
    hip: [18, 33],
    bend: [24, 28],
    arms: [[27, 13, 24, 9]],
    legs: [[28, 33, 29, 42.5]],
    kit: {
      machine: {
        lines: [
          'M12 36.5H28',
          'M20 36.5V44',
          'M13 36.5V14',
          'M24 9L33 4',
          'M33 4L39 8',
          'M39 8V44',
        ],
        fills: STACK(40.5, 27, 15),
      },
    },
  },

  // ---- Seated, front view torso ---------------------------------------------------------------
  pulldownWide: {
    head: [24, 19.5],
    neck: [24, 25],
    hip: [24, 34],
    shoulder: [24, 25.5],
    arms: [
      [15, 21.5, 13.5, 13],
      [33, 21.5, 34.5, 13],
    ],
    legs: [[32, 34, 32, 43]],
    pulley: [24, 4],
    kit: { seat: { lines: ['M15 37H31', 'M23 37V44'], pads: [box([31, 31], 6, 2.8, 1.4)] } },
  },
  pulldownClose: {
    head: [24, 19.5],
    neck: [24, 25],
    hip: [24, 34],
    shoulder: [24, 25.5],
    arms: [
      [17.5, 21, 20, 13],
      [30.5, 21, 28, 13],
    ],
    legs: [[32, 34, 32, 43]],
    pulley: [24, 4],
    kit: { seat: { lines: ['M15 37H31', 'M23 37V44'], pads: [box([31, 31], 6, 2.8, 1.4)] } },
  },
  pulldownLow: {
    head: [24, 19.5],
    neck: [24, 25],
    hip: [24, 34],
    shoulder: [24, 25.5],
    arms: [
      [16, 27, 18.5, 17],
      [32, 27, 29.5, 17],
    ],
    legs: [[32, 34, 32, 43]],
    pulley: [24, 4],
    kit: { seat: { lines: ['M15 37H31', 'M23 37V44'], pads: [box([31, 31], 6, 2.8, 1.4)] } },
  },
  pulldownV: {
    head: [24, 19.5],
    neck: [24, 25],
    hip: [24, 34],
    shoulder: [24, 25.5],
    arms: [
      [17, 26, 22.5, 15],
      [31, 26, 25.5, 15],
    ],
    legs: [[32, 34, 32, 43]],
    pulley: [24, 4],
    kit: { seat: { lines: ['M15 37H31', 'M23 37V44'], pads: [box([31, 31], 6, 2.8, 1.4)] } },
  },
  pulldownOne: {
    head: [24, 19.5],
    neck: [24, 25],
    hip: [24, 34],
    shoulder: [24, 25.5],
    arms: [
      [32, 21, 32.5, 12],
      [17.5, 29, 19, 35],
    ],
    legs: [[32, 34, 32, 43]],
    pulley: [32.5, 4],
    kit: { seat: { lines: ['M15 37H31', 'M23 37V44'] } },
  },
  seatPressUp: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [16, 17, 15, 9.5],
      [32, 17, 33, 9.5],
    ],
    legs: SITF_LEGS,
    kit: { seat: SITF_SEAT, bench: SITF_BACK },
    barView: 'long',
    barHalf: 15,
    load: [24, 8.5],
    dbAngle: 0,
  },
  seatPressLow: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [15.5, 20, 15.5, 12.5],
      [32.5, 20, 32.5, 12.5],
    ],
    legs: SITF_LEGS,
    kit: {
      seat: SITF_SEAT,
      bench: SITF_BACK,
      machine: {
        lines: ['M15 35.5H31', 'M23 35.5V43', 'M15.5 12.5V7H32.5V12.5', 'M24 7V3', 'M38 3V44'],
        fills: STACK(39.5, 26, 16),
      },
    },
    barView: 'long',
    barHalf: 15,
    load: [24, 12.5],
    dbAngle: 0,
    pulley: [
      [3, 43],
      [45, 43],
    ],
  },
  shoulderPressLever: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [15.5, 20, 15.5, 12.5],
      [32.5, 20, 32.5, 12.5],
    ],
    legs: SITF_LEGS,
    kit: {
      machine: {
        lines: ['M15 35.5H31', 'M23 35.5V43', 'M15.5 12.5H38', 'M38 12.5L42 30', 'M42 30V44'],
        fills: [box([41, 20], 3.6, 10, 1.2, -13)],
      },
    },
  },
  arnold: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [19, 23, 19.5, 15],
      [29, 23, 28.5, 15],
    ],
    legs: SITF_LEGS,
    kit: { bench: SITF_BACK },
    dbAngle: 90,
  },
  seatLateral: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [16.5, 19.5, 9, 20],
      [31.5, 19.5, 39, 20],
    ],
    legs: SITF_LEGS,
    kit: { seat: SITF_SEAT },
    dbAngle: 90,
    pulley: [
      [45, 42],
      [3, 42],
    ],
  },
  seatLateralOne: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [31.5, 19.5, 39, 20],
      [19.5, 25, 18.5, 31],
    ],
    legs: SITF_LEGS,
    kit: { seat: SITF_SEAT, machine: { lines: ['M2 10V44'] } },
    pulley: [4, 42],
  },
  peckDeck: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [14.5, 19.5, 14.5, 11],
      [33.5, 19.5, 33.5, 11],
    ],
    legs: SITF_LEGS,
    kit: {
      machine: {
        lines: ['M15 35.5H31', 'M23 35.5V43', 'M10.5 6H37.5', 'M24 6V3'],
        pads: [box([11.2, 14.5], 2.8, 11, 1.4), box([36.8, 14.5], 2.8, 11, 1.4)],
        fills: STACK(40.5, 27, 15),
      },
    },
  },
  reverseFlyMachine: {
    ...SITF,
    shoulder: [24, 19.5],
    arms: [
      [16.5, 19.5, 8.5, 19.5],
      [31.5, 19.5, 39.5, 19.5],
    ],
    legs: SITF_LEGS,
    kit: {
      machine: {
        lines: [
          'M15 35.5H31',
          'M23 35.5V43',
          'M8.5 15V24',
          'M39.5 15V24',
          'M8.5 15V8H39.5V15',
          'M24 8V3',
        ],
        fills: STACK(40.5, 27, 15),
      },
    },
  },
  abductor: {
    head: [24, 10.5],
    neck: [24, 16.5],
    hip: [24, 30],
    shoulder: [24, 17.5],
    arms: [
      [19, 23, 17, 29],
      [29, 23, 31, 29],
    ],
    legs: [
      [14, 34, 12, 42.5],
      [34, 34, 36, 42.5],
    ],
    kit: {
      machine: {
        lines: ['M17 33H31', 'M24 33V44', 'M18 44H30'],
        pads: [box([9.5, 34], 3, 9, 1.5), box([38.5, 34], 3, 9, 1.5)],
      },
      pad: {
        lines: ['M17 33H31', 'M24 33V44', 'M18 44H30'],
        pads: [box([18, 36.5], 3, 9, 1.5), box([30, 36.5], 3, 9, 1.5)],
      },
    },
  },

  // ---- Bent over --------------------------------------------------------------------------
  bentRow: {
    ...HINGE,
    arms: [[22, 23.5, 26.5, 30]],
    legs: HINGE_LEGS,
    barView: 'end',
    dbAngle: 0,
  },
  bentRowUpright: {
    head: [30.5, 9.5],
    neck: [27.5, 14.5],
    hip: [16.5, 25],
    arms: [[19, 22, 24.5, 27]],
    legs: [[21, 33.5, 18.5, 42.5]],
    barView: 'end',
  },
  bentRowHang: {
    ...HINGE,
    arms: [[30, 25.5, 29.5, 32.5]],
    legs: HINGE_LEGS,
    barView: 'end',
    dbAngle: 0,
    pulley: [44, 42],
    kit: { rack: { lines: ['M39 3V44', 'M24 33H42'] } },
  },
  oneArmRow: {
    head: [36, 19],
    neck: [31, 21],
    hip: [14, 24.5],
    arms: [
      [32, 27, 33.5, 32],
      [22, 19, 25, 27],
    ],
    legs: [
      [20, 31.5, 12, 31.5],
      [12, 33.5, 10.5, 42.5],
    ],
    kit: { bench: { lines: ['M14 35H40', 'M18 35V43', 'M36 35V43'] } },
    dbAngle: 0,
  },
  tbarRow: {
    ...HINGE,
    arms: [[24, 25, 27, 31]],
    legs: HINGE_LEGS,
    kit: {
      landmine: { lines: ['M4 43L33 28'], fills: [box([35, 27], 3.6, 10, 1.2, -28)], front: true },
    },
  },
  tbarRowOne: {
    ...HINGE,
    arms: [[24, 25, 27, 31]],
    legs: HINGE_LEGS,
    kit: {
      landmine: { lines: ['M2 43L33 31'], fills: [box([35, 30], 3.6, 10, 1.2, -21)], front: true },
    },
  },
  tbarMachine: {
    head: [35, 15],
    neck: [30, 18],
    hip: [17, 28],
    arms: [[25, 24, 28, 31]],
    legs: [[13, 35, 11, 42.5]],
    kit: {
      machine: {
        lines: ['M15 33.5L31 22', 'M15 33.5V44', 'M10 44H20', 'M28 31L40 37', 'M40 37V44'],
        pads: [box([24, 27], 12, 3.4, 1.7, -35)],
        fills: [box([40, 31], 3.6, 10, 1.2)],
      },
    },
  },
  deadliftStart: {
    head: [33.5, 13.5],
    neck: [29, 17.5],
    hip: [15, 26],
    arms: [[28.5, 25, 28, 32]],
    legs: [[23.5, 31.5, 20.5, 42.5]],
    barView: 'end',
    load: [28, 37],
    kit: {
      box: { lines: ['M12 42.5H32'], pads: [rect(12, 42, 20, 3, 0.8)] },
      trap: { lines: ['M17 33L21 28.5H35L39 33L35 37.5H21Z'], front: true },
    },
  },
  deadliftLock: {
    ...STAND,
    arms: [[24.5, 21, 25.5, 28]],
    legs: STAND_LEGS,
    barView: 'end',
    load: [26, 30],
    kit: { rack: { lines: ['M35 25V44', 'M31.5 34H35'] } },
  },
  rdl: {
    head: [35.5, 18],
    neck: [31, 20.5],
    hip: [15.5, 24.5],
    arms: [[29.5, 27.5, 28.5, 34]],
    legs: [[18, 33.5, 16.5, 42.5]],
    barView: 'end',
    dbAngle: 0,
  },
  stiffLeg: {
    head: [35, 27],
    neck: [30.5, 24.5],
    hip: [15.5, 22],
    arms: [[29.5, 31, 29, 37]],
    legs: [[16, 32, 16.5, 42.5]],
    barView: 'end',
    load: [29, 37.5],
  },
  goodMorning: {
    head: [35.5, 18],
    neck: [31, 20.5],
    hip: [15.5, 24.5],
    arms: [[26, 15, 30, 15.5]],
    legs: [[16, 33.5, 16.5, 42.5]],
    barView: 'end',
    load: [29.5, 15.5],
  },
  rearFly: {
    ...HINGE,
    arms: [[31, 25, 33, 32]],
    legs: HINGE_LEGS,
    dbAngle: 90,
    pulley: [
      [44, 42],
      [44, 42],
    ],
  },
  pullThrough: {
    head: [36, 19],
    neck: [31.5, 21],
    hip: [16, 24.5],
    arms: [[27, 28, 22, 34]],
    legs: [[20, 33.5, 23, 42.5]],
    pulley: [4, 42],
    kit: { machine: { lines: ['M2 6V44', 'M0 44H6'] } },
  },
  hyperextension: {
    head: [37.5, 11],
    neck: [33.5, 15],
    hip: [21, 27.5],
    arms: [[30, 22, 35, 21]],
    legs: [[14, 34.5, 8, 40]],
    kit: {
      bench: {
        lines: ['M22 31L13 40', 'M5 43L15 33', 'M13 40V44', 'M6 44H24', 'M22 31V44'],
        pads: [box([23.5, 29.5], 9, 3.4, 1.7, -45)],
      },
    },
  },
  reverseHyper: {
    head: [37.5, 22],
    neck: [32.5, 24],
    hip: [19, 24],
    arms: [[34, 30, 35, 35]],
    legs: [[11, 20, 4, 17]],
    kit: {
      machine: {
        lines: ['M26 28V44', 'M18 44H40', 'M35 35V44'],
        pads: [rect(18, 26.5, 20, 3.6, 1.6)],
      },
    },
  },
  donkeyCalf: {
    head: [36, 17],
    neck: [31, 20],
    hip: [17, 21],
    arms: [[33, 26, 35, 30]],
    legs: [[17, 30, 17, 38, 20.5, 40]],
    kit: {
      box: {
        lines: ['M31 30H42', 'M40 30V44', 'M13 40.5H24'],
        pads: [rect(13, 40.5, 11, 3.5, 0.8)],
      },
    },
  },

  // ---- Squat / lunge ------------------------------------------------------------------------
  squatBack: {
    ...SQ,
    arms: [[29, 20, 30, 15]],
    legs: SQ_LEGS,
    barView: 'long',
    barHalf: 16,
    load: [22, 14.5],
    kit: { box: { lines: [rect(6, 31.5, 12, 11, 1)] } },
  },
  squatFront: {
    head: [24.5, 10.5],
    neck: [23.5, 16],
    hip: [17.5, 28],
    arms: [[32, 18.5, 29, 15]],
    legs: SQ_LEGS,
    barView: 'end',
    load: [30, 15],
  },
  squatOverhead: {
    head: [26, 14],
    neck: [24, 19.5],
    hip: [17.5, 30.5],
    arms: [[25.5, 12, 27, 4.5]],
    legs: [[29, 33, 27, 42.5]],
    barView: 'long',
    barHalf: 17,
    load: [27, 4.5],
  },
  squatZercher: {
    ...SQ,
    arms: [[31, 24, 27.5, 19]],
    legs: SQ_LEGS,
    barView: 'end',
    load: [31.5, 23],
  },
  squatGoblet: {
    ...SQ,
    arms: [[30, 22.5, 30.5, 17]],
    legs: SQ_LEGS,
  },
  squatDb: {
    ...SQ,
    arms: [[21.5, 23, 20.5, 30]],
    legs: SQ_LEGS,
    dbAngle: 0,
  },
  squatBw: {
    ...SQ,
    arms: [[30.5, 18.5, 37, 18.5]],
    legs: SQ_LEGS,
  },
  squatJump: {
    head: [26, 7],
    neck: [24.5, 13],
    hip: [21, 26],
    arms: [[20, 19, 14, 22]],
    legs: [[27, 31, 24, 37.5]],
    kit: { floor: { lines: [FLOOR(10, 38)] } },
  },
  squatSissy: {
    head: [17.5, 8.5],
    neck: [19, 14.5],
    hip: [23, 28],
    arms: [[24, 19, 26, 15]],
    legs: [[31, 33, 27, 42.5]],
    load: [26, 15],
  },
  pistol: {
    head: [24.5, 12],
    neck: [23, 18],
    hip: [17, 30],
    arms: [[29.5, 26, 31.5, 21.5]],
    legs: [
      [26, 32, 23, 42.5],
      [27, 33, 39, 31],
    ],
  },
  hackSquatMachine: {
    head: [11, 11],
    neck: [13.5, 16.5],
    hip: [19.5, 30.5],
    arms: [[19, 21, 16, 16]],
    legs: [[29, 27, 30.5, 38.5]],
    kit: {
      machine: {
        lines: ['M7 6L17 36', 'M17 36V44', 'M24 40L40 37.5', 'M37 38V44', 'M4 44H44'],
        fills: [box([7, 24], 3.6, 10, 1.2, 72)],
      },
    },
  },
  hackSquatBar: {
    head: [26.5, 9],
    neck: [25, 15],
    hip: [18, 27.5],
    arms: [[21.5, 21.5, 17, 27.5]],
    legs: SQ_LEGS,
    barView: 'end',
    load: [16, 31],
  },
  legPress: {
    head: [6.5, 19.5],
    neck: [9.5, 25],
    hip: [17, 36],
    arms: [[13, 33.5, 18.5, 37.5]],
    legs: [[19.5, 24.5, 28, 22]],
    kit: {
      machine: {
        lines: ['M4 22L13 39H22', 'M13 39V44', 'M3 44H45', 'M27 34L44 17', 'M25 18.5L31.5 25'],
        fills: [box([35, 19], 3.6, 10, 1.2, 45)],
      },
    },
  },
  legPressNarrow: {
    head: [6.5, 19.5],
    neck: [9.5, 25],
    hip: [17, 36],
    arms: [[13, 33.5, 18.5, 37.5]],
    legs: [[22, 26, 31, 20]],
    kit: {
      machine: {
        lines: ['M4 22L13 39H22', 'M13 39V44', 'M3 44H45', 'M27 34L44 17', 'M28 16.5L34.5 23'],
        fills: [box([38, 16], 3.6, 10, 1.2, 45)],
      },
    },
  },
  calfPress: {
    head: [6.5, 19.5],
    neck: [9.5, 25],
    hip: [17, 36],
    arms: [[13, 33.5, 18.5, 37.5]],
    legs: [[25, 28, 33, 21, 35, 16.5]],
    kit: {
      machine: {
        lines: ['M4 22L13 39H22', 'M13 39V44', 'M3 44H45', 'M27 34L44 17', 'M32.5 13.5L39 20'],
        fills: [box([42.5, 11.5], 3.6, 10, 1.2, 45)],
      },
    },
  },
  lunge: {
    head: [22, 9],
    neck: [22, 15],
    hip: [21, 29],
    arms: [[22.5, 22, 23.5, 29]],
    legs: [
      [32, 32, 32.5, 42.5],
      [16, 38, 8, 41],
    ],
    barView: 'long',
    barHalf: 15,
    load: [22, 15.5],
    dbAngle: 0,
  },
  lungeBar: {
    head: [22, 9],
    neck: [22, 15],
    hip: [21, 29],
    arms: [[27, 19.5, 28, 15.5]],
    legs: [
      [32, 32, 32.5, 42.5],
      [16, 38, 8, 41],
    ],
    barView: 'long',
    barHalf: 15,
    load: [22, 15],
    kit: { rack: { lines: ['M13 3V44', 'M31 3V44'] } },
  },
  lungeHips: {
    head: [22, 9],
    neck: [22, 15],
    hip: [21, 29],
    arms: [[27, 21, 22.5, 27]],
    legs: [
      [32, 32, 32.5, 42.5],
      [16, 38, 8, 41],
    ],
  },
  lungeBack: {
    head: [26, 9],
    neck: [26, 15],
    hip: [27, 29],
    arms: [[25.5, 22, 24.5, 29]],
    legs: [
      [16, 32, 15.5, 42.5],
      [32, 38, 40, 41],
    ],
    dbAngle: 0,
  },
  splitSquat: {
    head: [23, 10.5],
    neck: [23, 16.5],
    hip: [22, 30],
    arms: [[23, 23, 23.5, 30]],
    legs: [
      [31, 33, 31.5, 42.5],
      [17, 39.5, 10, 42.5],
    ],
    barView: 'long',
    barHalf: 15,
    load: [23, 16.5],
    dbAngle: 0,
  },
  stepUp: {
    head: [23, 7.5],
    neck: [23, 13.5],
    hip: [22, 27.5],
    arms: [[22.5, 20.5, 22, 27.5]],
    legs: [
      [31, 26.5, 31.5, 32.5],
      [19, 35, 16, 42.5],
    ],
    barView: 'long',
    barHalf: 14,
    load: [23, 14],
    dbAngle: 0,
    kit: { box: { lines: [rect(26, 34, 16, 9.5, 1)] } },
  },
  calfRaise: {
    head: [24, 6],
    neck: [24, 12],
    hip: [24, 26.5],
    arms: [[24.5, 19, 25, 26]],
    legs: [[24, 33, 24, 37.5, 27.5, 39.5]],
    barView: 'long',
    barHalf: 13,
    load: [24, 11.5],
    dbAngle: 0,
    kit: {
      box: { lines: ['M18 41.5H34'], pads: [rect(18, 41, 16, 3.5, 0.8)] },
      machine: {
        lines: ['M18 41.5H34', 'M37 4V44', 'M29.5 7H37'],
        pads: [rect(18, 41, 16, 3.5, 0.8), box([24, 10], 10, 3, 1.5)],
        fills: STACK(38.5, 24, 16),
      },
    },
  },

  // ---- Planks, push-ups -------------------------------------------------------------------
  plank: {
    head: [39.5, 28],
    neck: [34.5, 30.5],
    hip: [20, 34.5],
    arms: [[33.5, 41, 39, 41]],
    legs: PLANK_LEGS([20, 34.5], [4.5, 40.5]),
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  sidePlank: {
    head: [36, 18],
    neck: [32, 22.5],
    hip: [19, 31.5],
    shoulder: [32, 23],
    arms: [
      [32.5, 32.5, 38, 33],
      [31.5, 14.5, 31, 7],
    ],
    legs: PLANK_LEGS([19, 31.5], [4.5, 40.5]),
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  pushupTop: {
    head: [39, 23.5],
    neck: [34, 26.5],
    hip: [20, 32],
    arms: [[34, 34, 34.5, 41.5]],
    legs: PLANK_LEGS([20, 32], [4.5, 40.5]),
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  pushupWide: {
    head: [40, 32],
    neck: [35, 34],
    hip: [20.5, 36],
    arms: [[33, 28.5, 39, 41.5]],
    legs: PLANK_LEGS([20.5, 36], [4.5, 41]),
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  pushupClose: {
    head: [40, 32],
    neck: [35, 34],
    hip: [20.5, 36],
    arms: [[28, 33.5, 34, 41.5]],
    legs: PLANK_LEGS([20.5, 36], [4.5, 41]),
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  pushupIncline: {
    head: [36, 15.5],
    neck: [31.5, 19],
    hip: [18.5, 29],
    arms: [[33, 24.5, 33.5, 29.5]],
    legs: PLANK_LEGS([18.5, 29], [5, 41.5]),
    kit: { box: { lines: [rect(29, 31.5, 14, 11.5, 1)] }, floor: { lines: [FLOOR(2, 46)] } },
  },
  pushupDecline: {
    head: [39, 32.5],
    neck: [34, 33],
    hip: [20.5, 30],
    arms: [[34.5, 37.5, 35, 41.5]],
    legs: PLANK_LEGS([20.5, 30], [8, 27]),
    kit: { box: { lines: [rect(3, 29.5, 13, 13.5, 1)] }, floor: { lines: [FLOOR(2, 46)] } },
  },
  burpee: {
    head: [39, 23.5],
    neck: [34, 26.5],
    hip: [20, 32],
    arms: [[34, 34, 34.5, 41.5]],
    legs: PLANK_LEGS([20, 32], [4.5, 40.5]),
  },
  handstandPushup: {
    head: [25, 36],
    neck: [26, 30],
    hip: [31, 16],
    arms: [[20, 35, 23.5, 42.5]],
    legs: [[33.5, 9.5, 35, 3]],
    kit: { wall: { lines: ['M40 2V44', FLOOR(6, 40)] } },
  },
  abWheel: {
    head: [34, 26],
    neck: [29, 28.5],
    hip: [17, 33],
    arms: [[33.5, 33, 39.5, 37.5]],
    legs: [[12, 41, 4, 41]],
    kit: { wheel: { lines: [FLOOR(2, 46)], fills: [circle([40, 40], 3.6)], front: true } },
  },
  kneelCrunch: {
    head: [32.5, 31],
    neck: [29, 26],
    hip: [18, 27.5],
    bend: [26, 20],
    arms: [[31, 22, 33, 25]],
    legs: [[20, 41.5, 9, 41.5]],
    pulley: [37, 4],
    kit: { machine: { lines: ['M40 2V44', 'M36 44H45'] } },
  },
  quadKickback: {
    head: [38, 21],
    neck: [33, 23.5],
    hip: [18, 25],
    arms: [[33.5, 32, 34, 41]],
    legs: [
      [18.5, 41, 11, 41.5],
      [10, 21.5, 4, 15.5],
    ],
    kit: { floor: { lines: [FLOOR(2, 46)] } },
  },
  nordic: {
    head: [33, 13],
    neck: [30, 18],
    hip: [21, 30],
    arms: [[32, 23, 36, 25]],
    legs: [[15, 39.5, 5, 40]],
    kit: { pad: { lines: [FLOOR(2, 46), 'M3 38H9'], pads: [rect(10, 41.5, 10, 3, 1.5)] } },
  },
  gluteHamRaise: {
    head: [39, 25.5],
    neck: [34, 26.5],
    hip: [21, 27.5],
    arms: [[36, 21, 33, 20]],
    legs: [[13, 28, 6, 23]],
    kit: {
      machine: {
        lines: ['M20 33V44', 'M10 44H30', 'M5 26V44'],
        pads: [box([18, 31], 9, 3.6, 1.8), box([5, 21], 3, 5, 1.4)],
      },
    },
  },

  // ---- Cardio -------------------------------------------------------------------------------
  run: {
    head: [21, 8.5],
    neck: [20, 14],
    hip: [18, 25.5],
    shoulder: [20, 15.5],
    arms: [
      [26, 19.5, 29, 14.5],
      [14.5, 19.5, 12, 24],
    ],
    legs: [
      [24, 31, 22, 37.5],
      [12, 31, 8, 29.5],
    ],
    kit: { cardio: TREAD },
  },
  walk: {
    head: [23, 8],
    neck: [22.5, 14],
    hip: [21.5, 26.5],
    arms: [
      [25, 20.5, 28.5, 25],
      [19.5, 20.5, 17, 25],
    ],
    legs: [
      [25, 32, 26.5, 37.5],
      [18, 32, 15, 37.5],
    ],
    kit: { cardio: TREAD },
  },
  bike: {
    head: [28.5, 9.5],
    neck: [24.5, 14],
    hip: [14, 22],
    arms: [[30, 18, 34, 19]],
    legs: [
      [23, 26, 22, 35],
      [21, 29, 16.5, 36],
    ],
    kit: {
      cardio: {
        lines: [
          'M11 24.5H17',
          'M14 24.5L19 36',
          'M19 36L32 21V17.5',
          'M31 19H36',
          'M19 36L11 44H34',
          'M19 36L30 44',
        ],
        fills: [circle([33, 36.5], 4.2)],
      },
    },
  },
  bikeRecumbent: {
    head: [8.5, 13],
    neck: [11, 18.5],
    hip: [16, 31],
    arms: [[14, 26, 19, 29]],
    legs: [
      [27, 24.5, 35, 29],
      [26, 29, 33, 33],
    ],
    kit: {
      cardio: {
        lines: ['M6 14L12 34H24', 'M18 34L18 44', 'M8 44H42', 'M24 34L36 31', 'M38 32V44'],
        fills: [circle([36.5, 31.5], 4)],
      },
    },
  },
  elliptical: {
    head: [22, 7.5],
    neck: [22, 13.5],
    hip: [21, 26],
    arms: [
      [27, 19, 31, 15],
      [25, 20.5, 30, 21.5],
    ],
    legs: [
      [26, 32, 25, 38.5],
      [17, 32.5, 15, 39.5],
    ],
    kit: {
      cardio: {
        lines: ['M31 12L35 40', 'M8 41.5L42 38', 'M35 40V44', 'M6 44H44'],
        fills: [circle([38.5, 34.5], 4)],
      },
    },
  },
  rower: {
    head: [18, 18],
    neck: [16.5, 24],
    hip: [14, 36],
    arms: [[10.5, 30, 21, 30]],
    legs: [[26, 31, 33, 37.5]],
    kit: {
      cardio: {
        lines: ['M3 41.5H40', 'M9 39.5H20', 'M33 34.5V40.5', 'M21 30L37 32'],
        thin: [],
        fills: [circle([40.5, 35.5], 4.5)],
      },
    },
  },
  stairs: {
    head: [24, 7.5],
    neck: [23.5, 13.5],
    hip: [21, 26.5],
    arms: [[27, 19.5, 32, 20]],
    legs: [
      [29, 27, 29, 33],
      [21, 34, 20, 40],
    ],
    kit: {
      cardio: {
        lines: ['M6 44V40.5H16V34H26V27.5H36V44', 'M32 20H38V27.5', 'M4 44H44'],
        pads: [],
      },
    },
  },
  jumpRope: {
    head: [24, 7],
    neck: [24, 13],
    hip: [24, 27],
    shoulder: [24, 14.5],
    arms: [
      [18.5, 19.5, 15.5, 25.5],
      [29.5, 19.5, 32.5, 25.5],
    ],
    legs: [
      [22.5, 33, 22, 39],
      [25.5, 33, 26, 39],
    ],
    kit: {
      rope: {
        thin: ['M15.5 25.5C9 4 39 4 32.5 25.5', 'M15.5 25.5C12 45 36 45 32.5 25.5'],
        lines: [FLOOR(12, 36)],
      },
    },
  },
  bikeOutdoor: {
    head: [28.5, 9],
    neck: [24.5, 13.5],
    hip: [16, 20.5],
    arms: [[30, 17.5, 34, 20]],
    legs: [
      [24, 25, 22, 33],
      [20.5, 28, 17, 33],
    ],
    kit: {
      cardio: {
        lines: [
          'M13 23H19',
          'M16 23L20 33',
          'M20 33L33 24L34 19',
          'M32 20H37',
          'M11 35L16 23',
          'M33 24L38 35',
        ],
        fills: [circle([10, 36], 6), circle([38, 36], 6)],
      },
    },
  },
  battleRopes: {
    head: [17, 10.5],
    neck: [17.5, 16.5],
    hip: [14, 29],
    arms: [[22, 22, 28, 23]],
    legs: [
      [22, 33, 20, 42.5],
      [10, 35, 8.5, 42.5],
    ],
    kit: {
      ropes: {
        lines: ['M28 23C31 18 34 28 37 23S43 28 45 23', 'M28 25C31 30 34 22 37 27S43 22 45 28'],
      },
    },
  },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

// ---------------------------------------------------------------------------------------------
// Equipment

export interface GearOpts {
  /** Anchor instead of the hands (or the pose's load point). */
  at?: Pt;
  /** Which hands hold the weight (indices into the pose's arms); default all. */
  hands?: number[];
  /** Dumbbell handle angle in degrees, overrides the pose. */
  angle?: number;
  /** Neutral grip: turn the dumbbell a quarter turn. */
  neutral?: boolean;
  view?: 'long' | 'end';
  half?: number;
  /** Hand marks on a long bar. */
  grip?: 'wide' | 'close' | 'mid';
  /** Smith machine rails behind the bar. */
  smith?: boolean;
  /** Cable pulley (one, or one per hand). */
  from?: Pt | readonly Pt[];
  /** Cable attachment. */
  attach?: 'bar' | 'rope' | 'v' | 'handle';
  /** Arrow end point, or where a cable ends when it is not in the hands. */
  to?: Pt;
  r?: number;
  /** Weight stack box [x, y, w, h]. */
  stack?: readonly [number, number, number, number];
}

export type GearName =
  | 'barbell'
  | 'ezbar'
  | 'dumbbell'
  | 'kettlebell'
  | 'plate'
  | 'medball'
  | 'cable'
  | 'stack'
  | 'arrow'
  | 'twist';

/** Anything a recipe can name: an equipment renderer or a piece of the pose's furniture. */
export type GearKey = GearName | KitName;
export type GearItem = GearKey | readonly [GearKey, GearOpts];

export interface Recipe {
  pose: PoseName;
  gear?: readonly GearItem[];
}

interface Layers {
  back: Shape[];
  front: Shape[];
}

const hands = (p: Pose, o: GearOpts): Pt[] => {
  const all = p.arms.map((a): Pt => [a[a.length - 2], a[a.length - 1]]);
  return o.hands ? o.hands.map((i) => all[i]) : all;
};

const ink = (d: string, width: number = STROKE.gear): Shape => ({ d, stroke: 'ink', width });
const weight = (d: string): Shape => ({ d, fill: 'accent', stroke: 'ink', width: STROKE.outline });
const cushion = (d: string): Shape => ({ d, fill: 'tile', stroke: 'ink', width: 1.8 });

function dumbbellAt(c: Pt, angle: number): Shape[] {
  const a = (angle * Math.PI) / 180;
  const u: Pt = [Math.cos(a), Math.sin(a)];
  const off = (k: number): Pt => [c[0] + u[0] * k, c[1] + u[1] * k];
  return [
    ink(polyline([off(-4.4), off(4.4)])),
    weight(box(off(-3.8), 3.2, 5.6, 1, angle)),
    weight(box(off(3.8), 3.2, 5.6, 1, angle)),
  ];
}

function barbellShapes(p: Pose, o: GearOpts, ez: boolean): Layers {
  const view = o.view ?? p.barView ?? 'end';
  const hs = hands(p, o);
  const c = o.at ?? p.load ?? mid(hs);
  const back: Shape[] = [];
  const front: Shape[] = [];
  if (view === 'end') {
    if (o.smith) back.push(ink(`M${n(c[0])} 2V45`, STROKE.thin));
    front.push(weight(circle(c, o.r ?? 5)), { d: circle(c, 1.2), fill: 'ink' });
    return { back, front };
  }
  const h = o.half ?? p.barHalf ?? 14;
  const [x, y] = c;
  if (o.smith) {
    back.push(
      ink(`M${n(x - h + 5.5)} 2V45`, STROKE.thin),
      ink(`M${n(x + h - 5.5)} 2V45`, STROKE.thin),
    );
  }
  const bar = ez
    ? `M${n(x - h)} ${n(y)}H${n(x - 5)}l1.7 -2.6l3.3 5.2l3.3 -5.2l1.7 2.6H${n(x + h)}`
    : `M${n(x - h)} ${n(y)}H${n(x + h)}`;
  front.push(ink(bar));
  const plateH = h > 10 ? 9 : 7;
  front.push(
    weight(box([x - h + 2, y], 3.4, plateH, 1)),
    weight(box([x + h - 2, y], 3.4, plateH, 1)),
  );
  if (o.grip) {
    // Hand marks: short ticks across the bar, far apart for a wide grip, together for a close one.
    const g = o.grip === 'wide' ? h - 5.2 : o.grip === 'close' ? 2.2 : (h - 5) / 2;
    front.push(
      ink(`M${n(x - g)} ${n(y - 3.2)}V${n(y + 3.2)}M${n(x + g)} ${n(y - 3.2)}V${n(y + 3.2)}`, 2.2),
    );
  }
  return { back, front };
}

function cableShapes(p: Pose, o: GearOpts): Layers {
  const hs = o.to ? [o.to] : hands(p, o);
  const src = o.from ?? p.pulley ?? ([24, 3] as Pt);
  const pulleys: Pt[] = typeof src[0] === 'number' ? [src as Pt] : [...(src as readonly Pt[])];
  const back: Shape[] = [];
  const front: Shape[] = [];
  const attach = o.attach ?? 'handle';
  if (attach === 'handle') {
    hs.forEach((h, i) =>
      back.push(ink(polyline([pulleys[Math.min(i, pulleys.length - 1)], h]), STROKE.thin)),
    );
  } else {
    const m = mid(hs);
    const top: Pt = attach === 'bar' ? m : [m[0], m[1] - 4];
    back.push(ink(polyline([pulleys[0], attach === 'bar' ? m : top]), STROKE.thin));
    if (attach === 'bar') {
      const xs = hs.map((h) => h[0]);
      const lo = Math.min(...xs);
      const hi = Math.max(...xs);
      const span = hi - lo < 4 ? [m[0] - 6, m[0] + 6] : [lo - 2.5, hi + 2.5];
      front.push(ink(`M${n(span[0])} ${n(m[1])}H${n(span[1])}`));
    } else if (attach === 'rope') {
      const ends =
        hs.length > 1
          ? hs
          : [[hs[0][0] - 3.2, hs[0][1] + 3] as Pt, [hs[0][0] + 3.2, hs[0][1] + 3] as Pt];
      for (const e of ends)
        front.push(ink(polyline([top, e]), 2), { d: circle(e, 1.5), fill: 'ink' });
    } else {
      const ends =
        hs.length > 1
          ? hs
          : [[hs[0][0] - 4, hs[0][1] + 1.5] as Pt, [hs[0][0] + 4, hs[0][1] + 1.5] as Pt];
      front.push(ink(polyline([ends[0], top, ends[1]]), 2.2));
    }
  }
  for (const pl of pulleys) front.push(weight(circle(pl, 2.4)));
  return { back, front };
}

function arrowShapes(o: GearOpts): Layers {
  const a = o.at ?? [40, 30];
  const b = o.to ?? [40, 20];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const k = 2.6;
  const l: Pt = [b[0] - ux * k - uy * k, b[1] - uy * k + ux * k];
  const r: Pt = [b[0] - ux * k + uy * k, b[1] - uy * k - ux * k];
  return { back: [], front: [ink(polyline([a, b]), 2), ink(polyline([l, b, r]), 2)] };
}

function twistShapes(o: GearOpts): Layers {
  const c = o.at ?? [24, 6];
  const r = o.r ?? 4;
  const start: Pt = [c[0] - r, c[1]];
  const end: Pt = [c[0] + r * 0.7, c[1] + r * 0.7];
  const d = `M${pt(start)}A${n(r)} ${n(r)} 0 1 1 ${pt(end)}`;
  const head = polyline([[end[0] + 2.6, end[1] - 0.4], end, [end[0] + 0.4, end[1] - 2.6]]);
  return { back: [], front: [ink(d, 2), ink(head, 2)] };
}

/** Equipment renderers. Furniture that depends on the pose lives in the pose's kit instead. */
export const GEAR: Record<GearName, (p: Pose, o: GearOpts) => Layers> = {
  barbell: (p, o) => barbellShapes(p, o, false),
  ezbar: (p, o) => barbellShapes(p, o, true),
  dumbbell: (p, o) => {
    const ang = (o.angle ?? p.dbAngle ?? 0) + (o.neutral ? 90 : 0);
    const at = o.at ? [o.at] : hands(p, o);
    return { back: [], front: at.flatMap((h) => dumbbellAt(h, ang)) };
  },
  kettlebell: (p, o) => {
    const h = o.at ?? hands(p, o)[0];
    const r = o.r ?? 3.8;
    const bell: Pt = [h[0], h[1] + r + 1.6];
    const handle = `M${n(h[0] - 2.4)} ${n(bell[1] - r + 0.8)}V${n(h[1] + 0.6)}A2.4 2.4 0 0 1 ${n(h[0] + 2.4)} ${n(h[1] + 0.6)}V${n(bell[1] - r + 0.8)}`;
    return { back: [], front: [ink(handle, 1.8), weight(circle(bell, r))] };
  },
  plate: (p, o) => {
    const c = o.at ?? p.load ?? mid(hands(p, o));
    const r = o.r ?? 5.2;
    return {
      back: [],
      front: [weight(circle(c, r)), { d: circle(c, 1.3), fill: 'tile', stroke: 'ink', width: 1 }],
    };
  },
  medball: (p, o) => {
    const c = o.at ?? p.load ?? mid(hands(p, o));
    const r = o.r ?? 4.6;
    return {
      back: [],
      front: [weight(circle(c, r)), ink(`M${n(c[0] - r)} ${n(c[1])}H${n(c[0] + r)}`, 1.2)],
    };
  },
  cable: cableShapes,
  stack: (_p, o) => {
    const [x, y, w, h] = o.stack ?? [39, 25, 6, 17];
    return {
      back: [
        ink(`M${n(x + w / 2)} 4V${n(y)}`, STROKE.thin),
        weight(rect(x, y, w, h, 1)),
        ink(`M${n(x)} ${n(y + h / 3)}h${n(w)}M${n(x)} ${n(y + (2 * h) / 3)}h${n(w)}`, 1.2),
      ],
      front: [],
    };
  },
  arrow: (_p, o) => arrowShapes(o),
  twist: (_p, o) => twistShapes(o),
};

const KIT_SET: ReadonlySet<string> = new Set(KIT_NAMES);
export const isKitName = (name: string): name is KitName => KIT_SET.has(name);

function kitShapes(kit: Kit | undefined): Layers {
  if (!kit) return { back: [], front: [] };
  const shapes: Shape[] = [
    ...(kit.bands ?? []).flatMap((d) => [
      ink(d, 4.2),
      { d, stroke: 'accent' as Paint, width: 2.2 },
    ]),
    ...(kit.thin ?? []).map((d) => ink(d, STROKE.thin)),
    ...(kit.lines ?? []).map((d) => ink(d)),
    ...(kit.pads ?? []).map(cushion),
    ...(kit.fills ?? []).map(weight),
  ];
  return kit.front ? { back: [], front: shapes } : { back: shapes, front: [] };
}

function bodyShapes(p: Pose): Shape[] {
  const root = p.shoulder ?? lerp(p.neck, p.hip, 0.1);
  const torso = p.bend ? `M${pt(p.neck)}Q${pt(p.bend)} ${pt(p.hip)}` : polyline([p.neck, p.hip]);
  return [
    ...p.legs.map((l) => ink(polyline([p.hip, ...joints(l)]), STROKE.body)),
    ink(torso, STROKE.body),
    ...p.arms.map((a) => ink(polyline([root, ...joints(a)]), STROKE.body)),
    { d: circle(p.head, HEAD_R), fill: 'ink' },
  ];
}

const itemParts = (item: GearItem): [GearKey, GearOpts] =>
  typeof item === 'string' ? [item, {}] : [item[0], item[1]];

/** Shapes of a recipe in paint order: furniture and cables, body, then held weights. */
export function drawRecipe(recipe: Recipe): Shape[] {
  const pose: Pose = POSES[recipe.pose];
  const back: Shape[] = [];
  const front: Shape[] = [];
  for (const item of recipe.gear ?? []) {
    const [name, opts] = itemParts(item);
    const out = isKitName(name) ? kitShapes(pose.kit?.[name]) : GEAR[name](pose, opts);
    back.push(...out.back);
    front.push(...out.front);
  }
  return [...back, ...bodyShapes(pose), ...front];
}

/** Names a recipe uses that its pose or the equipment set does not know (empty when valid). */
export function recipeProblems(recipe: Recipe): string[] {
  const problems: string[] = [];
  const pose = (POSES as Record<string, Pose>)[recipe.pose];
  if (!pose) return [`unknown pose ${recipe.pose}`];
  for (const item of recipe.gear ?? []) {
    const [name] = itemParts(item);
    if (isKitName(name)) {
      if (!pose.kit?.[name]) problems.push(`pose ${recipe.pose} has no ${name}`);
    } else if (!(name in GEAR)) problems.push(`unknown equipment ${name}`);
  }
  return problems;
}
