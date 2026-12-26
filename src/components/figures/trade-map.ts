/** Geometry and drawing for TradeMap: routes as bundles of curves, painted on a canvas. */
import trade from '../../data/trade-1890.json';

export type Flow = 'i' | 'e';
export type Point = [number, number];
/** `to` is the next point on the way to the United States. Values are in millions of dollars; `gi` and `ge` are keyed by index in `goods`. */
interface Place { name: string; at: Point; to: string; shape?: string; i: number; e: number; gi: Record<string, number>; ge: Record<string, number> }
interface Node { id: string; at: Point; to?: string }
/** A bounding box and an SVG path. */
export type Piece = [number[], string];
export interface Geography { land: Piece[]; borders: Piece[] }

export const geography = trade as unknown as Geography;
export const places = trade.places as unknown as Place[];
export const goods = trade.goods as Record<Flow, string[]>;
export const [W, H] = trade.size;
const nodes = new Map((trade.nodes as unknown as Node[]).map((n) => [n.id, n]));
const shapes = trade.shapes as Record<string, string>;

export const value = (p: Place, flow: Flow, good: string | null) =>
  good === null ? p[flow] : p[flow === 'i' ? 'gi' : 'ge'][goods[flow].indexOf(good)] ?? 0;
export const between = (low: number, v: number, high: number) => Math.min(Math.max(low, v), Math.max(low, high));

/* Routes */

/** The stops from the United States out to a place. */
const stops = places.map((p) => {
  const path: Node[] = [];
  for (let n = nodes.get(p.to); n; n = n.to ? nodes.get(n.to) : undefined) path.unshift(n);
  return path;
});

const unit = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
/** The map is cut at 93° E, so a route that crosses the cut continues on the other side. */
const near = (from: Point, to: Point): Point => {
  const dx = to[0] - from[0];
  return Math.abs(dx) > W / 2 ? [to[0] - Math.sign(dx) * W, to[1]] : to;
};

/** Bézier segments of a smooth curve through the points: two handles and an end each. */
function curve(p: Point[]): number[][] {
  return p.slice(1).map((c, i) => {
    const a = p[i - 1] ?? p[i], b = p[i], e = p[i + 2] ?? c;
    // Handles stay shorter than the segment, so uneven spacing cannot make a loop.
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.33;
    const [hx, hy] = unit(a, c), [kx, ky] = unit(b, e);
    return [b[0] + hx * len, b[1] + hy * len, c[0] - kx * len, c[1] - ky * len, c[0], c[1]];
  });
}
export const svgPath = (p: Point[]) => `M${p[0].map((v) => v.toFixed(1))}` + curve(p).map((c) => `C${c.map((v) => v.toFixed(1))}`).join('');

/** Straight steps along the curve, for measuring. */
function steps(p: Point[]): Point[] {
  const out: Point[] = [p[0]];
  curve(p).forEach((c, i) => {
    const [x, y] = p[i];
    for (let n = 1; n <= 8; n++) {
      const t = n / 8, u = 1 - t;
      const at = (k: 0 | 1) => u ** 3 * [x, y][k] + 3 * u * u * t * c[k] + 3 * u * t * t * c[2 + k] + t ** 3 * c[4 + k];
      out.push([at(0), at(1)]);
    }
  });
  return out;
}

/** `width` and `push`, the sideways shift that packs a route beside its neighbours, are for the widest view. Both scale by `thin` closer in. */
export interface Strand { index: number; points: Point[]; push: Point[]; width: number; length: number; wraps: boolean }

const trunk = (good: string | null) => (good === null ? 40 : 24);
/** Routes thicken more slowly than the map grows, so zooming in pulls them apart. */
export const thinning = (k: number) => k ** -0.6;
export const placed = (s: Strand, thin: number) => s.points.map((p, i): Point => [p[0] + s.push[i][0] * thin, p[1] + s.push[i][1] * thin]);

/** Bundles the routes: strands sharing a stretch of sea lie side by side, in an order that never makes them cross when they part. */
export function weave(flow: Flow, good: string | null): Strand[] {
  const live = places.map((_, i) => i).filter((i) => value(places[i], flow, good) >= 0.05);
  const scale = trunk(good) / (live.reduce((s, i) => s + value(places[i], flow, good), 0) || 1);
  const width = (i: number) => Math.max(0.3, value(places[i], flow, good) * scale);

  // The tree of stops, with places as its leaves.
  const kids = new Map<string, Set<string>>();
  const at = new Map<string, Point>();
  const link = (parent: string, child: string) => kids.set(parent, (kids.get(parent) ?? new Set()).add(child));
  for (const i of live) {
    stops[i].forEach((n, k) => {
      const before = stops[i][k - 1];
      at.set(n.id, before ? near(at.get(before.id)!, n.at) : n.at);
      if (before) link(before.id, n.id);
    });
    link(places[i].to, `#${i}`);
    at.set(`#${i}`, near(at.get(places[i].to)!, places[i].at));
  }
  const strands = new Map<string, number[]>();
  const visit = (id: string, from: Point): number[] => {
    if (id[0] === '#') { strands.set(id, [+id.slice(1)]); return strands.get(id)!; }
    const here = at.get(id)!;
    const back = Math.atan2(from[1] - here[1], from[0] - here[0]);
    // Clockwise from the way back, which is left to right looking outward.
    const turn = (k: string) => {
      const q = at.get(k)!;
      return (Math.atan2(q[1] - here[1], q[0] - here[0]) - back + 4 * Math.PI) % (2 * Math.PI);
    };
    const list = [...(kids.get(id) ?? [])].sort((p, q) => turn(p) - turn(q)).flatMap((k) => visit(k, here));
    strands.set(id, list);
    return list;
  };
  const roots = [...new Set(live.map((i) => stops[i][0].id))];
  for (const r of roots) for (const k of kids.get(r)!) visit(k, at.get(r)!);

  const thick = (id: string) => strands.get(id)!.reduce((s, i) => s + width(i), 0);
  const normal = new Map<string, Point>();
  for (const id of strands.keys()) {
    if (id[0] === '#') continue;
    const main = [...kids.get(id)!].sort((p, q) => thick(q) - thick(p))[0];
    const a = unit(at.get(nodes.get(id)!.to!)!, at.get(id)!), b = unit(at.get(id)!, at.get(main)!);
    const [x, y] = unit([0, 0], [a[0] + b[0], a[1] + b[1]]);
    normal.set(id, [-y, x]);
  }
  const push = (id: string, i: number, [x, y]: Point): Point => {
    let sum = -thick(id) / 2;
    for (const j of strands.get(id)!) {
      if (j === i) break;
      sum += width(j);
    }
    sum += width(i) / 2;
    return [x * sum, y * sum];
  };

  return live.map((i) => {
    const [root, ...rest] = stops[i];
    const chain = [...rest.map((n) => n.id), `#${i}`];
    const [x, y] = unit(at.get(root.id)!, at.get(chain[0])!);
    const points = [root.id, ...chain].map((id) => at.get(id)!);
    const line = steps(points);
    return {
      index: i, points, width: width(i),
      push: [push(chain[0], i, [-y, x]), ...chain.map((id): Point => (id[0] === '#' ? [0, 0] : push(id, i, normal.get(id)!)))],
      length: line.reduce((s, p, n) => (n ? s + Math.hypot(p[0] - line[n - 1][0], p[1] - line[n - 1][1]) : 0), 0),
      wraps: points.some((p) => p[0] > W),
    };
  }).sort((p, q) => q.width - p.width);
}

/** A round amount for the key, and its width on the map. */
export function key(flow: Flow, good: string | null) {
  const sum = places.reduce((s, p) => s + value(p, flow, good), 0) || 1;
  const amount = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1].find((s) => s < sum / 4) ?? 0.1;
  return { amount, width: (amount * trunk(good)) / sum };
}

/* Goods within a route */

export interface Part { name: string; v: number }
export const PARTS = 8;
/** The largest goods in a place's trade, then everything else, so the parts add up to the whole. */
export function split(p: Place, flow: Flow, most = PARTS): Part[] {
  const all = goods[flow].map((name) => ({ name, v: value(p, flow, name) })).filter((g) => g.v >= 0.05).sort((a, b) => b.v - a.v);
  const top = all.slice(0, all.length > most + 1 ? most : all.length);
  const rest = p[flow] - top.reduce((s, g) => s + g.v, 0);
  return rest >= 0.05 ? [...top, { name: 'All other goods', v: rest }] : top;
}
/** Larger goods are drawn stronger. */
export const tint = (i: number, n: number) => 1 - (0.68 * i) / Math.max(1, n - 1);

/** Cuts one route lengthwise into its goods. */
function fan(points: Point[], parts: Part[], width: number, gap: number) {
  const normals = points.map((_, i): Point => {
    const [x, y] = unit(points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]);
    return [-y, x];
  });
  // The first good runs along the northern side, whichever way the route goes.
  const north = normals[normals.length >> 1][1] <= 0 ? -1 : 1;
  const sum = parts.reduce((s, g) => s + g.v, 0);
  let edge = -(width + gap * (parts.length - 1)) / 2;
  return parts.map((g) => {
    const w = (width * g.v) / sum;
    const by = north * (edge + w / 2);
    edge += w + gap;
    return { width: w, points: points.map((p, i): Point => [p[0] + normals[i][0] * by, p[1] + normals[i][1] * by]) };
  });
}

/* The view */

export interface Frame { w: number; h: number }
/** The centre of the view on the map, and how far in it is. */
export interface View { x: number; y: number; k: number }
export const CLOSEST = 12;
/** Pixels per map unit at the widest view, where the whole map fits the frame. */
export const fit = (f: Frame) => Math.min(f.w / W, f.h / H);
export function hold(v: View, f: Frame): View {
  const k = between(1, v.k, CLOSEST);
  const w = f.w / (fit(f) * k) / 2, h = f.h / (fit(f) * k) / 2;
  // A side with room to spare is centred.
  return { k, x: w > W / 2 ? W / 2 : between(w, v.x, W - w), y: h > H / 2 ? H / 2 : between(h, v.y, H - h) };
}
/** Zooms while keeping the map point under (px, py) where it is. */
export function zoomAt(v: View, f: Frame, k: number, px: number, py: number): View {
  const next = between(1, k, CLOSEST);
  const a = fit(f) * v.k, b = fit(f) * next;
  return hold({ k: next, x: v.x + (px - f.w / 2) * (1 / a - 1 / b), y: v.y + (py - f.h / 2) * (1 / a - 1 / b) }, f);
}
/** Where a map position falls in the frame, in pixels. */
export const spot = ([x, y]: Point, v: View, f: Frame): Point => {
  const s = fit(f) * v.k;
  return [(x - v.x) * s + f.w / 2, (y - v.y) * s + f.h / 2];
};

/* Labels */

export interface Label { index: number; dx: number; dy: number }
/** Names as many places as fit, largest first, beside their dots. */
export function label(list: number[], v: View, f: Frame): Label[] {
  const most = Math.round((f.w / 85) * v.k ** 0.7);
  const dots = places.map((p) => spot(p.at, v, f));
  const taken: { x: number; y: number; w: number }[] = [];
  const out: Label[] = [];
  list.forEach((i, rank) => {
    if (out.length >= most) return;
    const [x, y] = dots[i];
    if (x < 0 || x > f.w || y < 0 || y > f.h) return;
    const w = places[i].name.length * 6.7 + 4;
    const free = [[7, -8], [-w - 7, -8], [-w / 2, -23], [-w / 2, 7]].filter(([dx, dy]) => x + dx > 0 && x + dx + w < f.w && y + dy > 0 && y + dy + 16 < f.h
      && taken.every((p) => x + dx > p.x + p.w + 4 || p.x > x + dx + w + 4 || Math.abs(p.y - y - dy) > 16));
    // A label that would cover other places' dots is left out, unless it names one of the largest.
    const clear = ([dx, dy]: number[]) => !dots.some(([a, b]) => a > x + dx - 2 && a < x + dx + w && b > y + dy && b < y + dy + 16);
    const at = free.find(clear) ?? (rank < 5 ? free[0] : undefined);
    if (!at) return;
    taken.push({ x: x + at[0], y: y + at[1], w });
    out.push({ index: i, dx: at[0], dy: at[1] });
  });
  return out;
}

/* Painting */

export interface Colors { ink: string; wash: string; rule: string; accent: string; paper: string; font: string }
export interface Scene {
  view: View; frame: Frame; colors: Colors; flow: Flow; good: string | null;
  strands: Strand[]; labels: Label[];
  /** The place under the pointer, the chosen place, and the chosen place's goods. */
  hover: number | null; place: number | null; parts: Part[]; strong: string | null;
  /** 0 to 1: how far the chosen route has split, and milliseconds since the routes began to draw. */
  spread: number; clock: number;
}

const cache = new Map<string, Path2D>();
const path = (d: string) => cache.get(d) ?? cache.set(d, new Path2D(d)).get(d)!;
const shape = (i: number) => (places[i].shape ? places[i].shape!.split(' ').map((c) => path(shapes[c])) : []);

function trace(c: CanvasRenderingContext2D, p: Point[]) {
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  for (const s of curve(p)) c.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
}

/** Puts the canvas in map units. Returns the size of a pixel in them. */
function enter(c: CanvasRenderingContext2D, { view, frame }: Scene) {
  const dpr = c.canvas.width / frame.w, s = fit(frame) * view.k;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, frame.w, frame.h);
  c.setTransform(dpr * s, 0, 0, dpr * s, dpr * (frame.w / 2 - view.x * s), dpr * (frame.h / 2 - view.y * s));
  return 1 / s;
}
/** Runs once, and again a map's width to the left for a route that crosses the cut. */
function twice(c: CanvasRenderingContext2D, s: Strand, run: () => void) {
  run();
  if (!s.wraps) return;
  c.save();
  c.translate(-W, 0);
  run();
  c.restore();
}
function threads({ view, strands, place, parts, spread }: Scene, px: number) {
  const chosen = strands.find((s) => s.index === place);
  if (!chosen || !parts.length) return null;
  const width = chosen.width * thinning(view.k);
  const points = placed(chosen, thinning(view.k));
  return { chosen, points, list: fan(points, parts, width + (Math.max(width, 20 * px) - width) * spread, 1.2 * px * spread) };
}

const DRAW = 1300;
const wait = (order: number) => Math.min(order * 25, 700);
/** How long the routes take to draw themselves. */
export const DRAWN = DRAW + 700;

export function paint(c: CanvasRenderingContext2D, scene: Scene, geo: Geography) {
  const { view, frame, colors, flow, good, strands, hover, place, parts, strong, spread, clock } = scene;
  const px = enter(c, scene);
  const thin = thinning(view.k);
  const w = (frame.w / 2) * px, h = (frame.h / 2) * px;
  const visible = (list: Piece[]) => list.filter(([b]) => b[0] < view.x + w && b[2] > view.x - w && b[1] < view.y + h && b[3] > view.y - h);
  const lit = hover ?? place;

  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.fillStyle = colors.wash;
  c.strokeStyle = colors.rule;
  c.lineWidth = 0.6 * px;
  const land = visible(geo.land);
  for (const [, d] of land) c.fill(path(d));
  for (const [, d] of [...land, ...visible(geo.borders)]) c.stroke(path(d));
  if (lit !== null) {
    c.fillStyle = colors.accent;
    c.globalAlpha = 0.3;
    for (const p of shape(lit)) c.fill(p);
  }

  c.strokeStyle = colors.accent;
  strands.forEach((s, order) => {
    const t = between(0, (clock - wait(order)) / DRAW, 1);
    if (!t) return;
    c.globalAlpha = lit === null || lit === s.index ? 1 : 0.22;
    c.lineWidth = (s.width > 1.2 ? s.width - 0.35 : s.width * 0.75) * thin;
    if (t < 1) {
      // Routes draw themselves the way the goods went: inward for imports, outward for exports.
      const length = s.length * 1.05, done = length * (1 - (1 - t) ** 3);
      c.setLineDash([done, length * 2]);
      c.lineDashOffset = flow === 'i' ? done - length : 0;
    } else c.setLineDash([]);
    const points = placed(s, thin), m = s.width * thin + 20;
    for (const by of s.wraps ? [0, -W] : [0]) {
      const xs = points.map((p) => p[0] + by), ys = points.map((p) => p[1]);
      if (Math.min(...xs) - m > view.x + w || Math.max(...xs) + m < view.x - w || Math.min(...ys) - m > view.y + h || Math.max(...ys) + m < view.y - h) continue;
      trace(c, by ? points.map(([x, y]) => [x + by, y]) : points);
      c.stroke();
    }
  });
  c.setLineDash([]);

  const cut = threads(scene, px);
  if (cut) twice(c, cut.chosen, () => {
    c.strokeStyle = colors.paper;
    c.globalAlpha = spread;
    c.lineWidth = cut.list.reduce((s, t) => s + t.width + 1.2 * px, 3 * px);
    trace(c, cut.points);
    c.stroke();
    c.strokeStyle = colors.accent;
    cut.list.forEach((t, i) => {
      c.globalAlpha = tint(i, parts.length) * (strong === null || strong === parts[i].name ? 1 : 0.25);
      c.lineWidth = Math.max(t.width, 0.6 * px);
      trace(c, t.points);
      c.stroke();
    });
  });

  // Dots and names keep their size on screen.
  const dpr = c.canvas.width / frame.w;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = colors.ink;
  c.strokeStyle = colors.paper;
  places.forEach((p, i) => {
    const [x, y] = spot(p.at, view, frame);
    c.globalAlpha = lit === i || value(p, flow, good) >= 0.05 ? 1 : 0.25;
    c.beginPath();
    c.arc(x, y, lit === i ? 3 : 1.9, 0, 7);
    c.lineWidth = 1.2;
    c.stroke();
    c.fill();
  });
  c.font = colors.font;
  c.textBaseline = 'middle';
  c.lineWidth = 3;
  for (const l of scene.labels) {
    const [x, y] = spot(places[l.index].at, view, frame);
    c.globalAlpha = lit === null || lit === l.index ? 1 : 0.25;
    c.strokeText(places[l.index].name, x + l.dx, y + l.dy + 8);
    c.fillText(places[l.index].name, x + l.dx, y + l.dy + 8);
  }
  c.globalAlpha = 1;
}

/** Dashes moving the way the goods went, on a canvas of their own so the map under them is not redrawn. */
export function sail(c: CanvasRenderingContext2D, scene: Scene, ms: number) {
  const px = enter(c, scene);
  const cut = threads(scene, px);
  if (!cut) return;
  const on = Math.max(0, scene.parts.findIndex((g) => g.name === scene.strong));
  const t = cut.list[on];
  c.strokeStyle = scene.colors.paper;
  c.globalAlpha = scene.spread;
  c.lineCap = 'round';
  c.lineWidth = between(0.8 * px, t.width * 0.3, 2 * px);
  c.setLineDash([2 * px, 9 * px]);
  c.lineDashOffset = ((scene.flow === 'i' ? 1 : -1) * ms * 0.0122 * px) % (11 * px);
  twice(c, cut.chosen, () => { trace(c, t.points); c.stroke(); });
  c.setLineDash([]);
}

/** The place whose dot, route or land is at (x, y) in the frame. */
export function find(c: CanvasRenderingContext2D, { view, frame, strands }: Scene, x: number, y: number, reach: number): number | null {
  const s = fit(frame) * view.k, thin = thinning(view.k);
  const mx = view.x + (x - frame.w / 2) / s, my = view.y + (y - frame.h / 2) / s;
  let best: number | null = null, gap = reach / s;
  places.forEach((p, i) => {
    const d = Math.hypot(p.at[0] - mx, p.at[1] - my);
    if (d < gap) { gap = d; best = i; }
  });
  if (best !== null) return best;
  for (const strand of strands) {
    const line = steps(placed(strand, thin));
    for (const by of strand.wraps ? [0, W] : [0]) for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay;
      const t = between(0, ((mx + by - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1), 1);
      const d = Math.hypot(ax + dx * t - mx - by, ay + dy * t - my) - (strand.width * thin) / 2;
      if (d < gap) { gap = d; best = strand.index; }
    }
  }
  if (best !== null) return best;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const on = places.findIndex((_, i) => shape(i).some((p) => c.isPointInPath(p, mx, my)));
  c.restore();
  return on < 0 ? null : on;
}
