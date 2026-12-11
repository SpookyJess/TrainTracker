// Sport pictograms as plain shapes (path data + paint roles), rendered by SportIcon. Same
// language as the exercise icons: a 48×48 box, round caps and joins, a thick ink silhouette and
// one accent touch. The accent is the white plate (activities' color), so it is always outlined:
// in ink where it meets the tile (balls) or in `onAccent` where it meets ink, which keeps it
// apart from the ink in dark mode too. Details drawn on top of the accent use `onAccent`.
//
// Pure data and math: no React, no colors, no imports (Node can load it for contact sheets).

export type SportPaint = 'ink' | 'accent' | 'onAccent';

export interface SportShape {
  d: string;
  fill?: SportPaint;
  stroke?: SportPaint;
  width?: number;
}

/** The pictogram keys: every fixed sport plus the generic one for custom sports. */
export type SportIconKey =
  | 'football'
  | 'padel'
  | 'tennis'
  | 'basketball'
  | 'volleyball'
  | 'boxing'
  | 'martial_arts'
  | 'running'
  | 'cycling'
  | 'swimming'
  | 'hiking'
  | 'climbing'
  | 'yoga'
  | 'custom';

type Pt = readonly [number, number];

const W = { body: 4.4, outline: 3, gear: 2.6, detail: 2, rim: 1.6, string: 1.2 } as const;

const n = (v: number) => String(Math.round(v * 100) / 100);
const pt = (p: Pt) => `${n(p[0])} ${n(p[1])}`;
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (c: Pt, r: number, deg: number): Pt => [
  c[0] + r * Math.cos(rad(deg)),
  c[1] + r * Math.sin(rad(deg)),
];

function polyline(points: readonly Pt[], close = false): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${pt(p)}`).join('') + (close ? 'Z' : '');
}

function circle(c: Pt, r: number): string {
  return `M${n(c[0] - r)} ${n(c[1])}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
}

/** Ellipse centred on `c`, `rx` along the angle (degrees), `ry` across it. */
function ellipse(c: Pt, rx: number, ry: number, angle = 0): string {
  const a = polar(c, rx, angle);
  const b = polar(c, rx, angle + 180);
  const arc = (p: Pt) => `A${n(rx)} ${n(ry)} ${n(angle)} 1 0 ${pt(p)}`;
  return `M${pt(a)}${arc(b)}${arc(a)}Z`;
}

/** A point in an ellipse's own frame (u along its axis, v across) -> the box. */
function local(c: Pt, angle: number, u: number, v: number): Pt {
  const a = rad(angle);
  return [c[0] + u * Math.cos(a) - v * Math.sin(a), c[1] + u * Math.sin(a) + v * Math.cos(a)];
}

/** Rounded rectangle centred on `c`, `w` along the angle (degrees), `h` across it. */
function box(c: Pt, w: number, h: number, rx = 1.2, angle = 0): string {
  const r = Math.min(rx, w / 2, h / 2);
  const at = (x: number, y: number) => local(c, angle, x, y);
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

// ---------------------------------------------------------------------------------------------
// Pieces

const BALL: Pt = [24, 24];
const BALL_R = 17;

/** A big ball: accent fill, thick ink rim. */
const ball = (c: Pt = BALL, r = BALL_R): SportShape => ({
  d: circle(c, r),
  fill: 'accent',
  stroke: 'ink',
  width: W.outline,
});

const detail = (d: string, width: number = W.detail): SportShape => ({
  d,
  stroke: 'onAccent',
  width,
});

const inkLine = (d: string, width: number = W.body): SportShape => ({ d, stroke: 'ink', width });
const inkFill = (d: string): SportShape => ({ d, fill: 'ink' });
/** An accent piece next to ink: outlined in onAccent so it stays apart in both themes. */
const accentPiece = (d: string, width: number = W.rim): SportShape => ({
  d,
  fill: 'accent',
  stroke: 'onAccent',
  width,
});

/** Small ball for the racket sports, with a seam. */
function smallBall(c: Pt, r: number, seam: boolean): SportShape[] {
  const shapes: SportShape[] = [
    { d: circle(c, r), fill: 'accent', stroke: 'ink', width: W.detail },
  ];
  if (seam) {
    const a = polar(c, r, 200);
    const b = polar(c, r, 340);
    shapes.push(detail(`M${pt(a)}Q${pt([c[0], c[1] - r * 0.1])} ${pt(b)}`, 1.3));
  }
  return shapes;
}

// ---------------------------------------------------------------------------------------------
// Pictograms

function football(): SportShape[] {
  const at = (r: number, k: number, off = 0) => polar(BALL, r, -90 + 72 * k + off);
  const centre = polyline(
    [0, 1, 2, 3, 4].map((k) => at(7.4, k)),
    true,
  );
  // From each corner of the centre patch a seam runs out and forks to the rim: the outlines of
  // the white hexagons around it.
  const seams = [0, 1, 2, 3, 4]
    .map(
      (k) =>
        `M${pt(at(7.4, k))}L${pt(at(12, k))}` +
        `M${pt(at(18, k, -19))}L${pt(at(12, k))}L${pt(at(18, k, 19))}`,
    )
    .join('');
  return [
    ball(),
    { d: centre, fill: 'onAccent', stroke: 'onAccent', width: 1.4 },
    detail(seams, 1.9),
    // Rim on top, so the seams end inside the ball.
    { d: circle(BALL, BALL_R), stroke: 'ink', width: W.outline },
  ];
}

const RACKET_ANGLE = 45;
const HEAD: Pt = [19, 19];

/** Handle from the head's bottom towards the lower right corner. */
function handle(throatGap: number): SportShape[] {
  const neck = local(HEAD, RACKET_ANGLE, throatGap, 0);
  return [inkLine(`M${pt(neck)}L${pt([40, 40])}`, W.body), inkLine('M35 35L41 41', 6.4)];
}

function padel(): SportShape[] {
  const rx = 13;
  const ry = 11;
  const holes: string[] = [];
  for (const u of [-7.5, -2.5, 2.5, 7.5]) {
    for (const v of [-5.5, -1.8, 1.8, 5.5]) {
      if ((u / (rx - 3)) ** 2 + (v / (ry - 2.6)) ** 2 > 1) continue;
      holes.push(circle(local(HEAD, RACKET_ANGLE, u, v), 1.15));
    }
  }
  return [
    ...handle(rx - 1),
    { d: ellipse(HEAD, rx, ry, RACKET_ANGLE), fill: 'accent', stroke: 'ink', width: W.outline },
    { d: holes.join(''), fill: 'onAccent' },
    ...smallBall([38.5, 10], 4.3, false),
  ];
}

function tennis(): SportShape[] {
  const rx = 13;
  const ry = 10.5;
  const strings: string[] = [];
  for (const u of [-8, -4, 0, 4, 8]) {
    const v = ry * Math.sqrt(1 - (u / rx) ** 2);
    strings.push(`M${pt(local(HEAD, RACKET_ANGLE, u, -v))}L${pt(local(HEAD, RACKET_ANGLE, u, v))}`);
  }
  for (const v of [-6, -2, 2, 6]) {
    const u = rx * Math.sqrt(1 - (v / ry) ** 2);
    strings.push(`M${pt(local(HEAD, RACKET_ANGLE, -u, v))}L${pt(local(HEAD, RACKET_ANGLE, u, v))}`);
  }
  // Open throat: two arms from the head down to the handle.
  const a = local(HEAD, RACKET_ANGLE, rx - 1.5, -5.5);
  const b = local(HEAD, RACKET_ANGLE, rx - 1.5, 5.5);
  const join = local(HEAD, RACKET_ANGLE, rx + 6, 0);
  return [
    inkLine(strings.join(''), W.string),
    inkLine(`M${pt(a)}L${pt(join)}L${pt(b)}`, W.gear),
    inkLine(`M${pt(join)}L${pt([40, 40])}`, W.body),
    inkLine('M35.5 35.5L41 41', 6.4),
    { d: ellipse(HEAD, rx, ry, RACKET_ANGLE), stroke: 'ink', width: W.outline },
    ...smallBall([38.5, 10], 4.6, true),
  ];
}

function basketball(): SportShape[] {
  const [cx, cy] = BALL;
  const r = BALL_R;
  return [
    ball(),
    detail(
      [
        `M${n(cx)} ${n(cy - r)}L${n(cx)} ${n(cy + r)}`,
        `M${n(cx - r)} ${n(cy)}L${n(cx + r)} ${n(cy)}`,
        `M${pt(polar(BALL, r, 228))}Q${pt([cx - 6, cy])} ${pt(polar(BALL, r, 132))}`,
        `M${pt(polar(BALL, r, -48))}Q${pt([cx + 6, cy])} ${pt(polar(BALL, r, 48))}`,
      ].join(''),
      2.2,
    ),
    { d: circle(BALL, r), stroke: 'ink', width: W.outline },
  ];
}

function volleyball(): SportShape[] {
  const r = BALL_R;
  // Three seams from the centre, each curving the same way, plus a parallel seam per panel.
  const seams = [-90, 30, 150].flatMap((deg) => {
    const end = polar(BALL, r, deg + 35);
    const ctrl = polar(BALL, 11, deg - 10);
    const end2 = polar(BALL, r, deg + 75);
    const ctrl2 = polar(BALL, 13, deg + 20);
    const start2 = polar(BALL, 6, deg + 58);
    return [`M${pt(BALL)}Q${pt(ctrl)} ${pt(end)}`, `M${pt(start2)}Q${pt(ctrl2)} ${pt(end2)}`];
  });
  return [
    ball(),
    detail(seams.join(''), 2),
    { d: circle(BALL, r), stroke: 'ink', width: W.outline },
  ];
}

function boxing(): SportShape[] {
  return [
    // Mitt and thumb, one ink silhouette.
    inkFill(box([26, 18], 23, 25, 11)),
    inkFill(ellipse([14, 25], 7, 5, 70)),
    // Cuff.
    accentPiece(box([27, 37.5], 19, 10, 2.4), W.detail),
    detail('M20.5 37.5L33.5 37.5', 1.4),
  ];
}

function martialArts(): SportShape[] {
  return [
    // The belt around the waist, the two tails hanging from the knot.
    inkFill(box([24, 16], 42, 7.5, 1.6)),
    inkFill(box([18, 30.5], 19, 6.5, 1.4, 118)),
    inkFill(box([30, 30.5], 19, 6.5, 1.4, 62)),
    accentPiece(box([24, 19], 12, 12, 2.4, 0), W.detail),
    detail('M19 15.5L29 22.5', 1.5),
  ];
}

function running(): SportShape[] {
  const upper =
    'M7 33L7 24Q7 19.5 11 19.5L17 19.5L21.5 12.5Q23 10.5 25.5 12L34.5 20.5Q41.5 22 43 27.5L43 33Z';
  return [
    inkFill(upper),
    accentPiece(box([25, 34.5], 39, 7, 3), W.detail),
    // Motion lines behind the heel.
    inkLine('M2 15L7 15M3 10L9 10', 2.6),
  ];
}

function cycling(): SportShape[] {
  const rear: Pt = [11, 32];
  const front: Pt = [37, 32];
  const bb: Pt = [22, 32];
  const seat: Pt = [18.5, 20];
  const head: Pt = [31, 20];
  return [
    inkLine(circle(rear, 8.5), W.outline),
    inkLine(circle(front, 8.5), W.outline),
    inkLine(
      [
        polyline([rear, bb, head, seat, rear]),
        polyline([seat, bb]),
        polyline([head, front]),
        polyline([seat, [17.5, 15.5]]),
        polyline([
          [13.5, 15.5],
          [21, 15.5],
        ]),
        polyline([head, [30, 14.5], [35, 13.5]]),
      ].join(''),
      W.gear,
    ),
    accentPiece(circle(bb, 3.6), W.rim),
    accentPiece(circle(rear, 2.2), W.rim),
    accentPiece(circle(front, 2.2), W.rim),
  ];
}

function swimming(): SportShape[] {
  return [
    // Arm reaching over, body along the surface.
    inkLine('M9 27Q15 12 27 17', W.body),
    inkLine('M12 27L31 23', W.body),
    accentPiece(circle([36, 20], 4.6), W.rim),
    inkLine('M3 33q5 -4.5 10.5 0t10.5 0t10.5 0t10.5 0', W.outline),
    inkLine('M8 41q5 -4.5 10.5 0t10.5 0t10.5 0', W.outline),
  ];
}

function hiking(): SportShape[] {
  return [
    inkFill('M2 41L18 12L26.5 26L32 18.5L46 41Z'),
    accentPiece('M18 12L23.6 22.2L20.6 20.2L17.6 23L14.6 20.2L12.6 21.8Z', W.rim),
  ];
}

function climbing(): SportShape[] {
  // Carabiner: spine on the right, the gate (accent) on the left.
  const body = 'M13 16Q13 6 23 6Q35 6 35.5 16L33.5 35Q32.5 42 25 42L20 42Q14 42 13.5 35';
  return [
    inkLine(body, W.body),
    accentPiece(box([13.2, 25.5], 5.4, 15, 2.2, 0), W.detail),
    inkFill(box([33.5, 27], 5.2, 9, 1.6, 6)),
  ];
}

function yoga(): SportShape[] {
  return [
    inkFill(circle([24, 13], 4.2)),
    inkLine(
      [
        'M24 19L24 31',
        // Arms up, hands joined above the head.
        'M24 20.5L11 11L24 1.5',
        'M24 20.5L37 11L24 1.5',
        // Standing leg and the bent one, foot on the knee.
        'M24 31L24 42.5',
        'M24 31L35 33.5L26 39.5',
      ].join(''),
      W.body,
    ),
    accentPiece(box([24, 45], 30, 3.4, 1.4), W.rim),
  ];
}

function stopwatch(): SportShape[] {
  const c: Pt = [24, 27];
  return [
    inkFill(box([24, 6.5], 8, 4.4, 1.2)),
    inkLine('M24 8L24 11', W.gear),
    inkLine(`M${pt(polar(c, 16.5, -45))}L${pt(polar(c, 19.5, -45))}`, W.body),
    { d: circle(c, 15), fill: 'accent', stroke: 'ink', width: W.outline + 0.6 },
    detail(`M${pt(c)}L${pt(polar(c, 9.5, -60))}`, 2.6),
    { d: circle(c, 2.2), fill: 'onAccent' },
    detail(
      [0, 90, 180, 270]
        .map((deg) => `M${pt(polar(c, 10.8, deg))}L${pt(polar(c, 12.6, deg))}`)
        .join(''),
      1.6,
    ),
  ];
}

const DRAW: Record<SportIconKey, () => SportShape[]> = {
  football,
  padel,
  tennis,
  basketball,
  volleyball,
  boxing,
  martial_arts: martialArts,
  running,
  cycling,
  swimming,
  hiking,
  climbing,
  yoga,
  custom: stopwatch,
};

export const SPORT_ICON_KEYS = Object.keys(DRAW) as SportIconKey[];

const cache = new Map<SportIconKey, SportShape[]>();

/** The shapes of a sport's pictogram (computed once per sport). */
export function sportShapes(sport: SportIconKey): SportShape[] {
  let shapes = cache.get(sport);
  if (!shapes) {
    shapes = (DRAW[sport] ?? stopwatch)();
    cache.set(sport, shapes);
  }
  return shapes;
}
