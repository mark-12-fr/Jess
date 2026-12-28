/** Line geometry for the 3D forms. Everything fits in a sphere of about radius 1; y points down. */
export type Point = [x: number, y: number, z: number];
export type Line = Point[];

const TAU = Math.PI * 2;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const curve = (steps: number, at: (t: number) => Point): Line => range(steps + 1).map((s) => at(s / steps));

/** Vertical threads around an axis; `radius` gives the outline for height t (0-1) and angle a. */
const threads = (count: number, twist: number, radius: (t: number, a: number) => number, height = 1.05): Line[] =>
  range(count).map((l) =>
    curve(40, (t) => {
      const a = (l / count) * TAU + t * twist;
      const r = radius(t, a);
      return [Math.cos(a) * r, (t - 0.5) * 2 * height, Math.sin(a) * r];
    }),
  );
const cap = (t: number, power = 0.6) => Math.pow(Math.max(0, Math.sin(Math.PI * t)), power);

/** Each band's width is one score, blended smoothly from top to bottom. */
export function scoreForm(values: number[]): Line[] {
  const at = (t: number) => {
    const p = t * (values.length - 1);
    const i = Math.min(Math.floor(p), values.length - 2);
    const mix = (1 - Math.cos((p - i) * Math.PI)) / 2;
    return values[i] * (1 - mix) + values[i + 1] * mix;
  };
  return threads(64, 1.9, (t, a) => cap(t) * (0.25 + (0.75 * at(t)) / 100) * (1 + 0.13 * Math.sin(a * 3 + t * 5)));
}

/** People, linked to their nearest neighbours. */
function network(): Line[] {
  const nodes = range(46).map((i): Point => {
    const y = 1 - (2 * (i + 0.5)) / 46;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
  });
  const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return nodes.flatMap((n, i) =>
    nodes
      .map((m, j) => ({ m, j, d: gap(n, m) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5)
      .filter((o) => o.j > i || gap(n, o.m) > 0.6)
      .map((o): Line => [n, o.m]),
  );
}

/** Two linked rings: a conversation. */
function rings(): Line[] {
  const ring = (place: (x: number, y: number, z: number) => Point) =>
    range(44).map((l) =>
      curve(12, (t) => {
        const a = (l / 44) * TAU;
        const r = 0.6 + 0.17 * Math.cos(t * TAU);
        return place(Math.cos(a) * r, Math.sin(a) * r, 0.17 * Math.sin(t * TAU));
      }),
    );
  return [...ring((x, y, z) => [x - 0.32, y, z]), ...ring((x, y, z) => [x + 0.32, z, y])];
}

/** A letter, loosely rolled so it reads as paper from every side. */
const sheet = (): Line[] =>
  range(30).map((l) =>
    curve(70, (t) => {
      const a = t * TAU * 1.45;
      const r = 0.36 + 0.5 * t;
      return [Math.cos(a) * r, (l / 29 - 0.5) * 1.8 + 0.12 * Math.sin(a), Math.sin(a) * r];
    }),
  );

/** A core seen through its outer shell. */
const core = (): Line[] => [
  ...threads(18, 0, (t) => cap(t, 1), 1).map((line) => line.map(([x, , z], i): Point => [x, -Math.cos((i / 40) * Math.PI), z])),
  ...threads(30, 2.4, (t) => 0.5 * cap(t, 0.7), 0.5),
];

/** Records piled up, each turned a little from the one below. */
const stack = (): Line[] =>
  range(15).map((l) => {
    const turn = l * 0.11;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return curve(48, (t) => {
      const a = t * TAU;
      const r = 0.82 / Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, 0.2);
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      return [x * c - z * s, (l / 14 - 0.5) * 1.5, x * s + z * c];
    });
  });

/** Columns that climb as they go round. */
function climb(): Line[] {
  const base = 0.85;
  const at = (i: number, scale: number): [number, number] => [Math.cos((i / 60) * TAU) * scale, Math.sin((i / 60) * TAU) * scale];
  const top = (i: number) => base - 0.12 - (i / 59) * 1.6;
  return [0.85, 0.5].flatMap((r) => [
    ...range(60).map((i): Line => curve(8, (t) => [at(i, r)[0], base + (top(i) - base) * t, at(i, r)[1]])),
    range(60).map((i): Point => [at(i, r)[0], top(i), at(i, r)[1]]),
    curve(60, (t) => [at(t * 60, r)[0], base, at(t * 60, r)[1]]),
  ]);
}

/** One continuous band tied in a knot. */
function knot(): Line[] {
  const at = (a: number): Point => [(Math.sin(a) + 2 * Math.sin(2 * a)) * 0.3, (Math.cos(a) - 2 * Math.cos(2 * a)) * 0.3, -Math.sin(3 * a) * 0.32];
  return range(10).map((l) =>
    curve(130, (t) => {
      const a = t * TAU;
      const p = at(a);
      const turn = (l / 10) * TAU + a;
      const out = 1 + 0.16 * Math.cos(turn);
      return [p[0] * out, p[1] * out, p[2] + 0.15 * Math.sin(turn)];
    }),
  );
}

export const FORMS = {
  network,
  rings,
  sheet,
  core,
  stack,
  climb,
  knot,
  orb: () => threads(28, 1.6, (t) => 0.95 * cap(t)),

  /* Practice personalities */
  interested: () => threads(56, 1.2, (t, a) => 0.95 * cap(t, 0.5) * (1 + 0.07 * Math.sin(a * 5))),
  busy: () => threads(56, 6, (t) => 0.8 * cap(t, 0.5) * (0.72 + 0.28 * Math.cos(t * TAU * 3))),
  skeptical: () => threads(56, 0.4, (t) => 0.95 * cap(t, 0.5) * (0.5 + 0.5 * Math.abs(((t * 4) % 2) - 1))),
  uninterested: () => threads(56, 0.3, (t) => 0.95 * cap(t, 0.5), 0.36),
  curious: () => threads(56, 2.6, (t, a) => cap(t) * (0.45 + 0.5 * t) * (1 + 0.16 * Math.sin(a * 2 + t * 7))),
  buyer: () => threads(56, 2.2, (t) => 0.92 * cap(t, 0.35) * (0.62 + 0.38 * Math.cos((t - 0.5) * TAU) ** 2)),
  uncertain: () => threads(56, 1.5, (t, a) => 0.78 * cap(t) * (1 + 0.28 * Math.sin(a * 2 + t * 9))),
};
export type FormName = keyof typeof FORMS;
