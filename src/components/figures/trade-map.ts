/** Geometry and drawing for TradeMap: routes as bundles of curves, painted on a canvas. */
import trade from '../../data/trade-1890.json';

export type Flow = 'i' | 'e';
export type Point = [number, number];
/** `to` is the next point on the way to the United States. Values are in millions of dollars; `gi` and `ge` are keyed by index in `goods`. */
interface Place { name: string; at: Point; to: string; shape?: string; i: number; e: number; gi: Record<string, number>; ge: Record<string, number> }
interface Node { id: string; at: Point; to?: string }
/** A bounding box and an SVG path. */
export type Piece = [number[], string];
export interface Geography { land: Piece[]; borders: Piece[]; stateLines: Piece[]; stateShapes: Record<string, string> }
/** A customs district, at its main port. `region` picks where its leg leaves the shared route ashore. */
interface Port { name: string; state: string; at: Point; region: string }
/** What the reader points at: a place abroad by its index, or a state by its code. */
export type Target = number | string;

export const geography = trade as unknown as Geography;
export const places = trade.places as unknown as Place[];
export const goods = trade.goods as Record<Flow, string[]>;
export const [W, H] = trade.size;
export const ports = trade.ports as unknown as Port[];
export const states = trade.states as Record<string, { name: string; i: number; e: number }>;
/** Millions of dollars between a place and a customs district. */
const through = trade.through as unknown as Record<Flow, Record<string, Record<string, number>>>;
const nodes = new Map((trade.nodes as unknown as Node[]).map((n) => [n.id, n]));
const ashore = new Map((trade.ashore as unknown as (Node & { hub: string })[]).map((n) => [`${n.hub} ${n.id}`, n]));
const via = trade.via as Record<string, Record<string, string>>;
const shapes = trade.shapes as Record<string, string>;

export const value = (p: Place, flow: Flow, good: string | null) =>
  good === null ? p[flow] : p[flow === 'i' ? 'gi' : 'ge'][goods[flow].indexOf(good)] ?? 0;
/** A place's trade by state, or a state's by place, largest first. */
export function partners(target: Target, flow: Flow): [Target, number][] {
  const sums = new Map<Target, number>();
  const add = (k: Target, v: number) => sums.set(k, (sums.get(k) ?? 0) + v);
  for (const [i, row] of Object.entries(through[flow])) for (const [port, v] of Object.entries(row)) {
    const { state } = ports[+port];
    if (target === +i) add(state, v);
    else if (target === state) add(+i, v);
  }
  return [...sums].sort((a, b) => b[1] - a[1]);
}
export const between = (low: number, v: number, high: number) => Math.min(Math.max(low, v), Math.max(low, high));

/* Routes */

/** The stops from the end of a sea lane off the American coast out to a place. */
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

/** Bézier segments of a smooth curve through the points, leaving the first in the direction `head`: two handles and an end each. */
function curve(p: Point[], head?: Point): number[][] {
  return p.slice(1).map((c, i) => {
    const a = p[i - 1] ?? p[i], b = p[i], e = p[i + 2] ?? c;
    // Handles stay shorter than the segment, so uneven spacing cannot make a loop.
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.33;
    const [hx, hy] = i || !head ? unit(a, c) : head, [kx, ky] = unit(b, e);
    return [b[0] + hx * len, b[1] + hy * len, c[0] - kx * len, c[1] - ky * len, c[0], c[1]];
  });
}
export const svgPath = (p: Point[], head?: Point) => `M${p[0].map((v) => v.toFixed(1))}` + curve(p, head).map((c) => `C${c.map((v) => v.toFixed(1))}`).join('');

/** Straight steps along the curve, for measuring. */
function steps(p: Point[], head?: Point): Point[] {
  const out: Point[] = [p[0]];
  curve(p, head).forEach((c, i) => {
    const [x, y] = p[i];
    for (let n = 1; n <= 8; n++) {
      const t = n / 8, u = 1 - t;
      const at = (k: 0 | 1) => u ** 3 * [x, y][k] + 3 * u * u * t * c[k] + 3 * u * t * t * c[2 + k] + t ** 3 * c[4 + k];
      out.push([at(0), at(1)]);
    }
  });
  return out;
}

/**
 * One place's lane at sea, or one customs district's leg ashore. `width` and `push`, the sideways shift that
 * packs a route beside its neighbours, are for the widest view. Both scale by `thin` closer in.
 */
export interface Strand { index: number; head: Point; points: Point[]; push: Point[]; width: number; length: number; wraps: boolean }

/** Where the lanes end and the legs begin, with the direction the lanes leave in. */
const HUBS: Record<string, Point> = { ATL: [1, 0], CAR: [0.5, 0.87], HAV: [0, 1], MEX: [-0.6, 0.8], CAN: [-0.2, -0.98], BC: [0.2, -0.98], SF: [-1, 0] };
/** The nearest port to each hub, where the lanes stop when one good is shown. */
const COAST: Record<string, string> = { ATL: 'New York', CAR: 'Wilmington', HAV: 'Key West', MEX: 'Brazos de Santiago', CAN: 'Oswego', BC: 'Puget Sound', SF: 'San Francisco' };

const trunk = (good: string | null) => (good === null ? 34 : 24);
/** Routes thicken more slowly than the map grows, so zooming in pulls them apart. */
export const thinning = (k: number) => k ** -0.6;
export const placed = (s: Strand, thin: number) => s.points.map((p, i): Point => [p[0] + s.push[i][0] * thin, p[1] + s.push[i][1] * thin]);

interface Route { index: number; stops: Node[]; end: Point; v: number }
/** Lays routes that start at one point side by side, in an order that never makes them cross when they part. */
function bundle(routes: Route[], heading: Point, width: (v: number) => number): Strand[] {
  // The tree of stops, with the routes' ends as its leaves.
  const kids = new Map<string, Set<string>>();
  const at = new Map<string, Point>();
  const above = new Map<string, string>();
  const wide = new Map(routes.map((r) => [r.index, width(r.v)]));
  const link = (parent: string, child: string) => {
    kids.set(parent, (kids.get(parent) ?? new Set()).add(child));
    above.set(child, parent);
  };
  for (const { index, stops, end } of routes) {
    stops.forEach((n, k) => {
      const before = stops[k - 1];
      at.set(n.id, before ? near(at.get(before.id)!, n.at) : n.at);
      if (before) link(before.id, n.id);
    });
    const last = stops[stops.length - 1].id;
    link(last, `#${index}`);
    at.set(`#${index}`, near(at.get(last)!, end));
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
    const list = [...kids.get(id)!].sort((p, q) => turn(p) - turn(q)).flatMap((k) => visit(k, here));
    strands.set(id, list);
    return list;
  };
  const { id: root, at: start } = routes[0].stops[0];
  visit(root, [start[0] - heading[0], start[1] - heading[1]]);

  const thick = (id: string) => strands.get(id)!.reduce((s, i) => s + wide.get(i)!, 0);
  const normal = new Map<string, Point>([[root, [-heading[1], heading[0]]]]);
  for (const id of strands.keys()) {
    if (id[0] === '#' || id === root) continue;
    const main = [...kids.get(id)!].sort((p, q) => thick(q) - thick(p))[0];
    const a = unit(at.get(above.get(id)!)!, at.get(id)!), b = unit(at.get(id)!, at.get(main)!);
    const [x, y] = unit([0, 0], [a[0] + b[0], a[1] + b[1]]);
    normal.set(id, [-y, x]);
  }
  const push = (id: string, i: number): Point => {
    let sum = -thick(id) / 2;
    for (const j of strands.get(id)!) {
      if (j === i) break;
      sum += wide.get(j)!;
    }
    sum += wide.get(i)! / 2;
    const [x, y] = normal.get(id)!;
    return [x * sum, y * sum];
  };

  return routes.map(({ index, stops }) => {
    const ids = stops.map((n) => n.id);
    const points = [...ids, `#${index}`].map((id) => at.get(id)!);
    const line = steps(points, heading);
    return {
      index, head: heading, points, width: wide.get(index)!,
      push: [...ids.map((id) => push(id, index)), [0, 0] as Point],
      length: line.reduce((s, p, n) => (n ? s + Math.hypot(p[0] - line[n - 1][0], p[1] - line[n - 1][1]) : 0), 0),
      wraps: points.some((p) => p[0] > W),
    };
  }).sort((p, q) => q.width - p.width);
}

export interface Web { lanes: Strand[]; legs: Strand[] }
const webs = new Map<string, Web>();
/** Every route, or only those of one place or state. The source gives ports for all goods together, so one good has no legs ashore, and its lanes run on to the nearest coast. */
export function weave(flow: Flow, good: string | null, only: Target | null = null): Web {
  const name = `${flow} ${good} ${only}`;
  if (webs.has(name)) return webs.get(name)!;
  const worth = new Map<number, number>();
  if (typeof only === 'string') for (const [i, v] of partners(only, flow)) worth.set(i as number, v);
  else places.forEach((p, i) => { if (only === null || only === i) worth.set(i, value(p, flow, good)); });
  const live = [...worth].filter(([, v]) => v >= 0.05);
  const scale = trunk(good) / (places.reduce((s, p) => s + value(p, flow, good), 0) || 1);
  const width = (v: number) => v * scale;

  const web: Web = { lanes: [], legs: [] };
  for (const [hub, heading] of Object.entries(HUBS)) {
    const lanes = live.filter(([i]) => stops[i][0].id === hub);
    if (!lanes.length) continue;
    const coast: Node[] = good === null ? [] : [{ id: 'coast', at: ports.find((p) => p.name === COAST[hub])!.at }];
    web.lanes.push(...bundle(lanes.map(([index, v]) => ({ index, stops: [...coast, ...stops[index]], end: places[index].at, v })), heading, width));
    if (good !== null) continue;
    const landed = new Map<number, number>();
    for (const [i] of lanes) for (const [port, v] of Object.entries(through[flow][i] ?? {})) {
      if (typeof only !== 'string' || ports[+port].state === only) landed.set(+port, (landed.get(+port) ?? 0) + v);
    }
    const legs = [...landed].map(([index, v]) => {
      const path: Node[] = [];
      for (let n = ashore.get(`${hub} ${via[hub][ports[index].region]}`); n; n = ashore.get(`${hub} ${n.to}`)) path.unshift(n);
      return { index, stops: [nodes.get(hub)!, ...path], end: ports[index].at, v };
    });
    if (legs.length) web.legs.push(...bundle(legs, [-heading[0], -heading[1]], width));
  }
  web.lanes.sort((p, q) => q.width - p.width);
  web.legs.sort((p, q) => q.width - p.width);
  webs.set(name, web);
  return web;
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
function fan(points: Point[], head: Point, parts: Part[], width: number, gap: number) {
  const normals = points.map((_, i): Point => {
    const [x, y] = i === 0 ? head : unit(points[i - 1], points[Math.min(points.length - 1, i + 1)]);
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
/** Places first, then ports, which are named and dotted once the map is close enough to tell them apart. */
export const named = [...places, ...ports] as { name: string; at: Point }[];
export const NEAR = 2.4;
/** Names as many as fit, in the order given, beside their dots. */
export function label(list: number[], v: View, f: Frame): Label[] {
  const most = Math.round((f.w / 85) * v.k ** 0.7);
  const dots = (v.k < NEAR ? places : named).map((p) => spot(p.at, v, f));
  const taken: { x: number; y: number; w: number }[] = [];
  const out: Label[] = [];
  list.forEach((i, rank) => {
    if (out.length >= most) return;
    const [x, y] = dots[i];
    if (x < 0 || x > f.w || y < 0 || y > f.h) return;
    const w = named[i].name.length * 6.7 + 4;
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
  web: Web; labels: Label[];
  /** What is under the pointer, the chosen place or state, and the chosen place's goods. */
  hover: Target | null; place: number | null; state: string | null; parts: Part[]; strong: string | null;
  /** 0 to 1: how far the chosen route has split, and milliseconds since the routes began to draw. */
  spread: number; clock: number;
}

const cache = new Map<string, Path2D>();
const path = (d: string) => cache.get(d) ?? cache.set(d, new Path2D(d)).get(d)!;
const shape = (i: number) => (places[i].shape ? places[i].shape!.split(' ').map((c) => path(shapes[c])) : []);

function trace(c: CanvasRenderingContext2D, p: Point[], head: Point) {
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  for (const s of curve(p, head)) c.bezierCurveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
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
function threads({ view, flow, web, place, parts, spread }: Scene, px: number) {
  const chosen = web.lanes.find((s) => s.index === place);
  if (!chosen || !parts.length) return null;
  const width = chosen.width * thinning(view.k);
  // A narrow route is widened until its goods can be told apart, and its legs ashore with it.
  const grown = width + (Math.max(width, 20 * px) - width) * spread;
  const points = placed(chosen, thinning(view.k));
  const alone = weave(flow, null, place).lanes[0]?.width ?? chosen.width;
  return { chosen, points, grown: grown / (alone * thinning(view.k)), list: fan(points, chosen.head, parts, grown, 1.2 * px * spread) };
}
/** How strongly to shade each place and state: by its trade, or by its trade with the one picked out. */
function shades(lit: Target | null, flow: Flow, good: string | null) {
  const out = new Map<Target, number>();
  const shade = (list: [Target, number][]) => {
    const most = list.reduce((m, [, v]) => Math.max(m, v), 0) || 1;
    for (const [k, v] of list) if (v >= 0.05) out.set(k, 0.04 + 0.26 * Math.sqrt(v / most));
  };
  if (lit !== null) {
    if (good === null) shade(partners(lit, flow));
    out.set(lit, 0.4);
    return out;
  }
  shade(places.map((p, i) => [i, value(p, flow, good)]));
  if (good === null) shade(Object.entries(states).map(([k, s]) => [k, s[flow]]));
  return out;
}

const DRAW = 1300;
const ASHORE = 800;
const wait = (order: number) => Math.min(order * 25, 700);
/** How long the routes take to draw themselves. */
export const DRAWN = DRAW + 700 + ASHORE;

export function paint(c: CanvasRenderingContext2D, scene: Scene, geo: Geography) {
  const { view, frame, colors, flow, good, web, hover, place, state, parts, strong, spread, clock } = scene;
  const px = enter(c, scene);
  const thin = thinning(view.k);
  const w = (frame.w / 2) * px, h = (frame.h / 2) * px;
  const visible = (list: Piece[]) => list.filter(([b]) => b[0] < view.x + w && b[2] > view.x - w && b[1] < view.y + h && b[3] > view.y - h);
  const lit = hover ?? place ?? state;

  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.fillStyle = colors.wash;
  c.strokeStyle = colors.rule;
  c.lineWidth = 0.6 * px;
  const land = visible(geo.land);
  for (const [, d] of land) c.fill(path(d));
  for (const [, d] of [...land, ...visible(geo.borders)]) c.stroke(path(d));
  c.fillStyle = colors.accent;
  for (const [k, alpha] of shades(lit, flow, good)) {
    c.globalAlpha = alpha;
    for (const p of typeof k === 'number' ? shape(k) : geo.stateShapes[k] ? [path(geo.stateShapes[k])] : []) c.fill(p);
  }
  c.globalAlpha = 1;
  c.lineWidth = 0.5 * px;
  for (const [, d] of visible(geo.stateLines)) c.stroke(path(d));

  c.strokeStyle = colors.accent;
  const line = (s: Strand, width: number, points: Point[]) => {
    c.lineWidth = width;
    const m = width + 20;
    for (const by of s.wraps ? [0, -W] : [0]) {
      const xs = points.map((p) => p[0] + by), ys = points.map((p) => p[1]);
      if (Math.min(...xs) - m > view.x + w || Math.max(...xs) + m < view.x - w || Math.min(...ys) - m > view.y + h || Math.max(...ys) + m < view.y - h) continue;
      trace(c, by ? points.map(([x, y]) => [x + by, y]) : points, s.head);
      c.stroke();
    }
  };
  // A hair of paper is left between neighbours.
  const slim = (s: Strand) => (s.width > 1.2 ? s.width - 0.35 : Math.max(0.25, s.width * 0.75)) * thin;
  /** Routes draw themselves the way the goods went. `out` says whether that is from the hub to the route's end. */
  const draw = (list: Strand[], delay: number, out: boolean) => list.forEach((s, order) => {
    const t = between(0, (clock - delay - wait(order)) / DRAW, 1);
    if (!t) return;
    if (t < 1) {
      const length = s.length * 1.05, done = length * (1 - (1 - t) ** 3);
      c.setLineDash([done, length * 2]);
      c.lineDashOffset = out ? 0 : done - length;
    } else c.setLineDash([]);
    line(s, slim(s), placed(s, thin));
  });
  c.globalAlpha = lit === null ? 1 : 0.2;
  draw(web.legs, flow === 'i' ? ASHORE : 0, flow === 'i');
  draw(web.lanes, flow === 'i' ? 0 : ASHORE, flow === 'e');
  c.setLineDash([]);
  c.globalAlpha = 1;

  /** The routes of one place or state, drawn over the rest. */
  const single = (target: Target, grown: number) => {
    const own = weave(flow, null, target);
    const widen = (s: Strand, by: number) => Math.max(s.width * thin * by, 1.3 * px);
    if (typeof target === 'string') {
      const total = Math.max(1, (12 * px) / (own.lanes.reduce((s, l) => s + l.width, 0) * thin));
      for (const s of [...own.legs, ...own.lanes]) line(s, widen(s, total), placed(s, thin * total));
      return;
    }
    const lane = web.lanes.find((s) => s.index === target);
    if (!lane) return;
    if (target !== place) line(lane, widen(lane, 1), placed(lane, thin));
    // The legs leave the coast from where this place's lane reaches it.
    if (good === null) for (const s of own.legs) {
      const points = placed(s, thin * grown);
      points[0] = [points[0][0] + lane.push[0][0] * thin, points[0][1] + lane.push[0][1] * thin];
      line(s, widen(s, grown), points);
    }
  };

  const cut = threads(scene, px);
  if (cut) {
    c.globalAlpha = lit === place ? 1 : 0.35;
    single(place!, cut.grown);
    c.globalAlpha = 1;
  }
  if (state !== null && lit === state) single(state, 1);
  if (hover !== null && hover !== place) single(hover, 1);
  if (cut) twice(c, cut.chosen, () => {
    c.strokeStyle = colors.paper;
    c.globalAlpha = spread;
    c.lineWidth = cut.list.reduce((s, t) => s + t.width + 1.2 * px, 3 * px);
    trace(c, cut.points, cut.chosen.head);
    c.stroke();
    c.strokeStyle = colors.accent;
    cut.list.forEach((t, i) => {
      c.globalAlpha = tint(i, parts.length) * (strong === null || strong === parts[i].name ? 1 : 0.25);
      c.lineWidth = Math.max(t.width, 0.6 * px);
      trace(c, t.points, cut.chosen.head);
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
  if (view.k >= NEAR) for (const p of ports) {
    const [x, y] = spot(p.at, view, frame);
    c.globalAlpha = lit === null || lit === p.state || typeof lit === 'number' ? 1 : 0.3;
    c.beginPath();
    c.arc(x, y, 1.5, 0, 7);
    c.lineWidth = 1.2;
    c.stroke();
    c.fill();
  }
  c.font = colors.font;
  c.textBaseline = 'middle';
  c.lineWidth = 3;
  for (const l of scene.labels) {
    const { name, at } = named[l.index];
    const [x, y] = spot(at, view, frame);
    c.globalAlpha = lit === null || lit === l.index || lit === ports[l.index - places.length]?.state ? 1 : 0.3;
    c.strokeText(name, x + l.dx, y + l.dy + 8);
    c.fillText(name, x + l.dx, y + l.dy + 8);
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
  twice(c, cut.chosen, () => { trace(c, t.points, cut.chosen.head); c.stroke(); });
  c.setLineDash([]);
}

/** The place or state whose dot, route or land is at (x, y) in the frame. */
export function find(c: CanvasRenderingContext2D, { view, frame, web }: Scene, x: number, y: number, reach: number): Target | null {
  const s = fit(frame) * view.k, thin = thinning(view.k);
  const mx = view.x + (x - frame.w / 2) / s, my = view.y + (y - frame.h / 2) / s;
  let best: Target | null = null, gap = reach / s;
  places.forEach((p, i) => {
    const d = Math.hypot(p.at[0] - mx, p.at[1] - my);
    if (d < gap) { gap = d; best = i; }
  });
  if (view.k >= NEAR) for (const p of ports) {
    const d = Math.hypot(p.at[0] - mx, p.at[1] - my);
    if (d < gap) { gap = d; best = p.state; }
  }
  if (best !== null) return best;
  for (const list of [web.lanes, web.legs]) for (const strand of list) {
    const line = steps(placed(strand, thin), strand.head);
    for (const by of strand.wraps ? [0, W] : [0]) for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay;
      const t = between(0, ((mx + by - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1), 1);
      const d = Math.hypot(ax + dx * t - mx - by, ay + dy * t - my) - (strand.width * thin) / 2;
      if (d < gap) { gap = d; best = list === web.lanes ? strand.index : ports[strand.index].state; }
    }
  }
  if (best !== null) return best;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const state = Object.keys(states).find((k) => geography.stateShapes[k] && c.isPointInPath(path(geography.stateShapes[k]), mx, my));
  const on = places.findIndex((_, i) => shape(i).some((p) => c.isPointInPath(p, mx, my)));
  c.restore();
  return state ?? (on < 0 ? null : on);
}
