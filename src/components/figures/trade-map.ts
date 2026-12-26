/** Geometry and drawing for TradeMap: a network of lanes, each drawn once and painted on a canvas. */
import trade from '../../data/trade-1890.json';

export type Flow = 'i' | 'e';
export type Point = [number, number];
/** Values are in millions of dollars; `gi` and `ge` are keyed by index in `goods`. */
interface Place { name: string; at: Point; shape?: string; i: number; e: number; gi: Record<string, number>; ge: Record<string, number> }
/** A bounding box and an SVG path. */
export type Piece = [number[], string];
export interface Geography { land: Piece[]; borders: Piece[]; stateLines: Piece[]; stateShapes: Record<string, string> }
/** A customs district, at its main port. */
interface Port { name: string; state: string; at: Point }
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
const shapes = trade.shapes as Record<string, string>;

export const value = (p: Place, flow: Flow, good: string | null) =>
  good === null ? p[flow] : p[flow === 'i' ? 'gi' : 'ge'][goods[flow].indexOf(good)] ?? 0;
/** A place's trade by customs district. */
export const districts = (i: number, flow: Flow) => Object.entries(through[flow][i] ?? {}).map(([port, v]): [number, number] => [+port, v]);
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

/* Lanes */

/** A stretch of the network between two junctions: its box, its path from the American end outward, how far that end is from port, and its length. */
export type Lane = [number[], string, number, number];
export const lanes = trade.lanes as unknown as Lane[];
/** The lanes between each place and each customs district it traded with, from the port outward. */
const ways = trade.ways as Record<string, Record<string, number[]>>;
const farthest = lanes.reduce((m, [, , from, length]) => Math.max(m, from + length), 0);

/** Trade on each lane, busiest first. */
export type Web = [lane: number, v: number][];
const webs = new Map<string, Web>();
/** What every lane carries, or carries for one place or state. */
export function weave(flow: Flow, good: string | null, only: Target | null = null): Web {
  const name = `${flow} ${good} ${only}`;
  if (webs.has(name)) return webs.get(name)!;
  const sums = new Map<number, number>();
  const carry = (i: number, port: string, v: number) => { for (const n of ways[i]?.[port] ?? []) sums.set(n, (sums.get(n) ?? 0) + v); };
  places.forEach((p, i) => {
    if (typeof only === 'number' && only !== i) return;
    const row = Object.entries(through[flow][i] ?? {});
    // The source gives districts for all goods together, so a single good is drawn to the place's busiest one.
    if (good !== null) {
      const v = value(p, flow, good);
      const [port] = row.sort((a, b) => b[1] - a[1])[0] ?? Object.keys(ways[i] ?? {});
      if (v >= 0.05 && port) carry(i, port, v);
    } else for (const [port, v] of row) if (typeof only !== 'string' || ports[+port].state === only) carry(i, port, v);
  });
  const web = [...sums].sort((a, b) => b[1] - a[1]);
  webs.set(name, web);
  return web;
}
/** Width in map units of a lane carrying `v` million dollars. It grows with the square root, on one scale for every view. */
export const width = (v: number) => 0.31 * Math.sqrt(v);
/** The amounts in the key. */
export const KEY = [1, 10, 100, 500];
/** Lanes thicken more slowly than the map grows, so zooming in pulls them apart. */
export const thinning = (k: number) => k ** -0.6;

/* Goods */

export interface Part { name: string; v: number }
export const PARTS = 8;
export const OTHER = 'All other goods';
/** The largest goods in a place's trade, then everything else, so the parts add up to the whole. */
export function split(p: Place, flow: Flow, most = PARTS): Part[] {
  const all = goods[flow].map((name) => ({ name, v: value(p, flow, name) })).filter((g) => g.v >= 0.05).sort((a, b) => b.v - a.v);
  const top = all.slice(0, all.length > most + 1 ? most : all.length);
  const rest = p[flow] - top.reduce((s, g) => s + g.v, 0);
  return rest >= 0.05 ? [...top, { name: OTHER, v: rest }] : top;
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
  /** What is under the pointer, and the chosen place or state. */
  hover: Target | null; place: number | null; state: string | null;
  /** Milliseconds since the lanes began to draw. */
  clock: number;
}

const cache = new Map<string, Path2D>();
const path = (d: string) => cache.get(d) ?? cache.set(d, new Path2D(d)).get(d)!;
const shape = (i: number) => (places[i].shape ? places[i].shape!.split(' ').map((c) => path(shapes[c])) : []);

/** Puts the canvas in map units. Returns the size of a pixel in them. */
function enter(c: CanvasRenderingContext2D, { view, frame }: Scene) {
  const dpr = c.canvas.width / frame.w, s = fit(frame) * view.k;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, frame.w, frame.h);
  c.setTransform(dpr * s, 0, 0, dpr * s, dpr * (frame.w / 2 - view.x * s), dpr * (frame.h / 2 - view.y * s));
  return 1 / s;
}
/** Strokes one lane, and again a map's width across for a lane that crosses the cut at 93° E. */
function stroke(c: CanvasRenderingContext2D, n: number) {
  const [[left, , right], d] = lanes[n];
  c.stroke(path(d));
  const by = left < 0 ? W : right > W ? -W : 0;
  if (!by) return;
  c.translate(by, 0);
  c.stroke(path(d));
  c.translate(-by, 0);
}
/** The lanes of what is picked out. */
const picked = ({ flow, good }: Scene, lit: Target) => weave(flow, typeof lit === 'string' ? null : good, lit);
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

/** How long the lanes take to draw themselves. */
export const DRAWN = 2200;

export function paint(c: CanvasRenderingContext2D, scene: Scene, geo: Geography) {
  const { view, frame, colors, flow, good, web, hover, place, state, clock } = scene;
  const px = enter(c, scene);
  const thin = thinning(view.k);
  const w = (frame.w / 2) * px, h = (frame.h / 2) * px;
  const visible = (list: Piece[]) => list.filter(([b]) => b[0] < view.x + w && b[2] > view.x - w && b[1] < view.y + h && b[3] > view.y - h);
  const lit = hover ?? place ?? state;

  c.lineJoin = 'round';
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
  const seen = ([b]: Lane) => b[0] < 0 || b[2] > W || (b[0] - 9 < view.x + w && b[2] + 9 > view.x - w && b[1] - 9 < view.y + h && b[3] + 9 > view.y - h);
  // Lanes draw themselves the way the goods went: outward for exports, inward for imports.
  const t = between(0, clock / DRAWN, 1);
  const reach = (1 - (1 - t) ** 2) * farthest;
  const draw = (list: Web, least: number) => {
    for (const [n, v] of list) {
      if (!seen(lanes[n])) continue;
      const [, , from, length] = lanes[n];
      const done = between(0, reach - (flow === 'e' ? from : farthest - from - length), length);
      if (!done) continue;
      c.lineWidth = Math.max(width(v) * thin, least * px);
      c.setLineDash(done < length ? [done, length * 2] : []);
      c.lineDashOffset = flow === 'e' ? 0 : done - length;
      stroke(c, n);
    }
    c.setLineDash([]);
  };
  // Faded lanes have square ends, which do not darken where two meet.
  c.lineCap = lit === null ? 'round' : 'butt';
  c.globalAlpha = lit === null ? 1 : 0.16;
  draw(web, frame.w < 600 ? 0.4 : 0.6);
  c.globalAlpha = 1;
  c.lineCap = 'round';
  if (lit !== null) draw(picked(scene, lit), 1.2);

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
  const px = enter(c, scene), thin = thinning(scene.view.k);
  const lit = scene.place ?? scene.state;
  if (lit === null || (scene.hover !== null && scene.hover !== lit)) return;
  c.strokeStyle = scene.colors.paper;
  c.lineCap = 'round';
  c.setLineDash([2 * px, 9 * px]);
  c.lineDashOffset = ((scene.flow === 'i' ? 1 : -1) * ms * 0.0122 * px) % (11 * px);
  for (const [n, v] of picked(scene, lit)) {
    const wide = width(v) * thin;
    // Only lanes wide enough to hold a dash.
    if (wide < 2.4 * px) break;
    c.lineWidth = between(0.8 * px, wide * 0.3, 2 * px);
    stroke(c, n);
  }
  c.setLineDash([]);
}

/** The place that sends the most along a lane. */
function busiest(lane: number, flow: Flow, good: string | null): number | null {
  let best: number | null = null, most = 0;
  places.forEach((_, i) => {
    const v = weave(flow, good, i).find(([n]) => n === lane)?.[1] ?? 0;
    if (v > most) { most = v; best = i; }
  });
  return best;
}

/** The place or state whose dot, route or land is at (x, y) in the frame. */
export function find(c: CanvasRenderingContext2D, { view, frame, web, flow, good }: Scene, x: number, y: number, reach: number): Target | null {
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
  // On a lane, the place with the most trade there.
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.setLineDash([]);
  const state = Object.keys(states).find((k) => geography.stateShapes[k] && c.isPointInPath(path(geography.stateShapes[k]), mx, my));
  // Overland lines are thin and close together, so on a state only a direct hit counts.
  const near = state ? Math.min(reach, 1.5) : reach;
  const on = web.find(([n, v]) => {
    const [b, d] = lanes[n];
    c.lineWidth = width(v) * thin + (2 * near) / s;
    return [0, ...(b[0] < 0 ? [-W] : b[2] > W ? [W] : [])].some((by) => mx + by > b[0] - 9 && mx + by < b[2] + 9 && my > b[1] - 9 && my < b[3] + 9 && c.isPointInStroke(path(d), mx + by, my));
  });
  c.restore();
  if (on) return busiest(on[0], flow, good);
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const land = places.findIndex((_, i) => shape(i).some((p) => c.isPointInPath(p, mx, my)));
  c.restore();
  return state ?? (land < 0 ? null : land);
}
