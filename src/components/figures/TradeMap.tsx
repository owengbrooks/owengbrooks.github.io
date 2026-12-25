import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import trade from '../../data/trade-1890.json';
import { figures } from '../../data/site';
import './TradeMap.css';

type Flow = 'i' | 'e';
type Point = [number, number];
/** `to` is the next point on the way to the United States. Values are in millions of dollars; `gi` and `ge` are keyed by index in `goods`. */
interface Place { name: string; at: Point; to: string; shape?: string; i: number; e: number; gi: Record<string, number>; ge: Record<string, number> }
interface Node { id: string; at: Point; to?: string }

const places = trade.places as unknown as Place[];
const nodes = new Map((trade.nodes as unknown as Node[]).map((n) => [n.id, n]));
const goods = trade.goods as Record<Flow, string[]>;
const [W, H] = trade.size;
const text = figures.trade;
const total: Record<Flow, number> = text.totals;
/** Coastlines and borders. The finer set loads on the first zoom. */
interface Geography { land: string; borders: string; shapes: Record<string, string> }

const dollars = (m: number) => (m >= 0.05 ? `$${m.toFixed(1)}M` : 'under $0.1M');
const share = (part: number, whole: number) => {
  const p = (100 * part) / whole;
  return p >= 1 ? `${Math.round(p)}%` : 'under 1%';
};
const value = (p: Place, flow: Flow, good: string | null) =>
  good === null ? p[flow] : p[flow === 'i' ? 'gi' : 'ge'][goods[flow].indexOf(good)] ?? 0;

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

/** A smooth curve through the points. */
function curve(p: Point[]) {
  let d = `M${p[0].map((v) => v.toFixed(1))}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c;
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    // Handles stay shorter than the segment, so uneven spacing cannot make a loop.
    const handle = (u: Point, v: Point) => {
      const [x, y] = unit(u, v);
      return [x * len * 0.33, y * len * 0.33];
    };
    const [hx, hy] = handle(a, c), [kx, ky] = handle(b, e);
    d += `C${[b[0] + hx, b[1] + hy, c[0] - kx, c[1] - ky, c[0], c[1]].map((v) => v.toFixed(1))}`;
  }
  return d;
}

interface Strand { index: number; points: Point[]; width: number; wraps: boolean }

/** Bundles the routes: strands sharing a stretch of sea lie side by side, in an order that never makes them cross when they part. */
function weave(flow: Flow, good: string | null, thin: number): Strand[] {
  const live = places.map((_, i) => i).filter((i) => value(places[i], flow, good) >= 0.05);
  const sum = live.reduce((s, i) => s + value(places[i], flow, good), 0);
  const scale = (trunk(good) * thin) / (sum || 1);
  const width = (i: number) => Math.max(0.3 * thin, value(places[i], flow, good) * scale);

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
  const normal = new Map<string, Point>();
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
  for (const id of strands.keys()) {
    if (id[0] === '#') continue;
    const parent = nodes.get(id)!.to!;
    const main = [...kids.get(id)!].sort((p, q) => thick(q) - thick(p))[0];
    const a = unit(at.get(parent)!, at.get(id)!), b = unit(at.get(id)!, at.get(main)!);
    const [x, y] = unit([0, 0], [a[0] + b[0], a[1] + b[1]]);
    normal.set(id, [-y, x]);
  }
  const offset = (id: string, i: number) => {
    let sum = -thick(id) / 2;
    for (const j of strands.get(id)!) {
      if (j === i) return sum + width(j) / 2;
      sum += width(j);
    }
    return 0;
  };
  const shift = (p: Point, n: Point, by: number): Point => [p[0] + n[0] * by, p[1] + n[1] * by];

  return live.map((i) => {
    const [root, ...rest] = stops[i];
    const chain = [...rest.map((n) => n.id), `#${i}`];
    const start = at.get(root.id)!;
    const [x, y] = unit(start, at.get(chain[0])!);
    const points = [shift(start, [-y, x], offset(chain[0], i))];
    for (const id of chain) points.push(id[0] === '#' ? at.get(id)! : shift(at.get(id)!, normal.get(id)!, offset(id, i)));
    return { index: i, points, width: width(i), wraps: points.some((p) => p[0] > W) };
  }).sort((p, q) => q.width - p.width);
}
const trunk = (good: string | null) => (good === null ? 40 : 24);

/** The largest goods in a place's trade, then everything else, so the parts add up to the whole. */
interface Part { name: string; v: number }
function split(p: Place, flow: Flow, most = PARTS): Part[] {
  const all = goods[flow].map((name) => ({ name, v: value(p, flow, name) })).filter((g) => g.v >= 0.05).sort((a, b) => b.v - a.v);
  const top = all.slice(0, all.length > most + 1 ? most : all.length);
  const rest = p[flow] - top.reduce((s, g) => s + g.v, 0);
  return rest >= 0.05 ? [...top, { name: 'All other goods', v: rest }] : top;
}
const PARTS = 8;
/** Larger goods are drawn stronger. */
const tint = (i: number, n: number) => 1 - (0.68 * i) / Math.max(1, n - 1);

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
    const by = edge + w / 2;
    edge += w + gap;
    return { width: w, d: curve(points.map((p, i): Point => [p[0] + north * normals[i][0] * by, p[1] + north * normals[i][1] * by])) };
  });
}

/** A round amount for the key, drawn at the scale of the routes. */
function key(flow: Flow, good: string | null, thin: number) {
  const sum = places.reduce((s, p) => s + value(p, flow, good), 0) || 1;
  const steps = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];
  const amount = steps.find((s) => s < sum / 4) ?? 0.1;
  return { amount, width: (amount * trunk(good) * thin) / sum };
}

interface Label { index: number; x: number; y: number; w: number }
/** Names as many places as fit, largest first. `spot` turns map positions into pixels in the frame. */
function label(list: number[], frame: Frame, spot: (p: Point) => Point, most: number): Label[] {
  const dots = places.map((p) => spot(p.at));
  const placed: Label[] = [];
  for (const i of list) {
    if (placed.length >= most) break;
    const [x, y] = dots[i];
    if (x < 0 || x > frame.w || y < 0 || y > frame.h) continue;
    const w = places[i].name.length * 6.7 + 4;
    const spots = [[x + 7, y - 8], [x - w - 7, y - 8], [x - w / 2, y - 23], [x - w / 2, y + 7]];
    const free = spots.filter(([sx, sy]) => sx > 0 && sx + w < frame.w && sy > 0 && sy + 16 < frame.h
      && placed.every((p) => sx > p.x + p.w + 4 || p.x > sx + w + 4 || Math.abs(p.y - sy) > 16));
    // A label that would cover other places' dots is left out, unless it names one of the largest.
    const clear = ([sx, sy]: number[]) => !dots.some(([dx, dy]) => dx > sx - 2 && dx < sx + w && dy > sy && dy < sy + 16);
    const at = free.find(clear) ?? (list.indexOf(i) < 5 ? free[0] : undefined);
    if (at) placed.push({ index: i, x: at[0], y: at[1], w });
  }
  return placed;
}

interface Frame { w: number; h: number }
/** The centre of the view on the map, and how far in it is. */
interface View { x: number; y: number; k: number }
const CLOSEST = 12;
const between = (low: number, v: number, high: number) => Math.min(Math.max(low, v), Math.max(low, high));
/** Pixels per map unit at the widest view, which fills the frame. */
const fit = (f: Frame) => Math.max(f.w / W, f.h / H);
function hold(v: View, f: Frame): View {
  const k = between(1, v.k, CLOSEST);
  const w = f.w / (fit(f) * k) / 2, h = f.h / (fit(f) * k) / 2;
  return { k, x: between(w, v.x, W - w), y: between(h, v.y, H - h) };
}
/** Zooms while keeping the map point under (px, py) where it is. */
function zoomAt(v: View, f: Frame, k: number, px: number, py: number): View {
  const next = between(1, k, CLOSEST);
  const a = fit(f) * v.k, b = fit(f) * next;
  return hold({ k: next, x: v.x + (px - f.w / 2) * (1 / a - 1 / b), y: v.y + (py - f.h / 2) * (1 / a - 1 / b) }, f);
}

/** Runs `step` from 0 to 1, or straight to 1 when the reader prefers no motion. Returns a way to stop it. */
function ease(ms: number, step: (t: number) => void) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { step(1); return () => {}; }
  const start = performance.now();
  let id = requestAnimationFrame(function tick(now) {
    const t = Math.min(1, Math.max(0, now - start) / ms);
    step(1 - (1 - t) ** 3);
    if (t < 1) id = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(id);
}

const SHORT = 8;

export default function TradeMap() {
  const [flow, setFlow] = useState<Flow>('i');
  const [good, setGood] = useState<string | null>(null);
  const [place, setPlace] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [more, setMore] = useState({ places: false, goods: false, parts: false });
  const [frame, setFrame] = useState<Frame>({ w: W, h: H });
  const [view, setView] = useState<View>({ x: W / 2, y: H / 2, k: 1 });
  const [geo, setGeo] = useState<Geography>(trade);
  const [spread, setSpread] = useState(0);
  const [part, setPart] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const now = useRef({ frame, view });
  now.current = { frame, view };
  const stop = useRef(() => {});
  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(false);

  useEffect(() => {
    const el = map.current!;
    let first = true;
    const resize = new ResizeObserver(([e]) => {
      const f = { w: e.contentRect.width, h: e.contentRect.height };
      setFrame(f);
      // Where the whole map does not fit, start on the Atlantic.
      const start = first && f.w / f.h < (W / H) * 0.95;
      setView((v) => hold(start ? { ...v, x: W * 0.66 } : v, f));
      first = false;
    });
    resize.observe(el);
    const seeing = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); seeing.disconnect(); } }, { threshold: 0.3 });
    seeing.observe(el);
    // A trackpad pinch arrives as a wheel event with ctrl held. Plain scrolling still scrolls the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      stop.current();
      const box = el.getBoundingClientRect();
      setView((v) => zoomAt(v, now.current.frame, v.k * Math.exp(-between(-50, e.deltaY, 50) * 0.01), e.clientX - box.left, e.clientY - box.top));
    };
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('touchmove', pinch, { passive: false });
    return () => { resize.disconnect(); seeing.disconnect(); el.removeEventListener('wheel', wheel); el.removeEventListener('touchmove', pinch); };
  }, []);

  const close = view.k > 1.4;
  useEffect(() => {
    if (close) import('../../data/trade-1890-fine.json').then((m) => setGeo(m.default as unknown as Geography), () => {});
  }, [close]);

  useEffect(() => {
    setPart(null);
    setSpread(0);
    if (place !== null) return ease(500, setSpread);
  }, [place, flow]);

  /** Zooms smoothly on a point of the frame, by default its middle. */
  const zoomBy = (by: number, px = frame.w / 2, py = frame.h / 2) => {
    stop.current();
    const from = view;
    stop.current = ease(280, (t) => setView(zoomAt(from, now.current.frame, from.k * by ** t, px, py)));
  };
  /** Chooses a place from the list, bringing the map and the place into sight. */
  const show = (i: number) => {
    setPlace(i);
    const [x, y] = spot(places[i].at);
    if (x < 20 || x > frame.w - 20 || y < 20 || y > frame.h - 20) {
      const from = view;
      const to = hold({ ...view, x: places[i].at[0], y: places[i].at[1] }, frame);
      stop.current();
      stop.current = ease(400, (t) => setView({ k: view.k, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
    }
    map.current!.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const local = (e: { clientX: number; clientY: number }): Point => {
    const box = map.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const down = (e: PointerEvent) => {
    stop.current();
    if (fingers.current.size === 0) dragged.current = false;
    fingers.current.set(e.pointerId, local(e));
  };
  const move = (e: PointerEvent) => {
    const old = fingers.current.get(e.pointerId);
    if (!old) { if (e.pointerType === 'mouse') setHover(find(e)); return; }
    const at = local(e);
    if (!dragged.current && fingers.current.size === 1 && Math.hypot(at[0] - old[0], at[1] - old[1]) < 5) return;
    dragged.current = true;
    setHover(null);
    // Capturing only once a drag starts leaves plain clicks on the route under the pointer.
    e.currentTarget.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, at);
    setView((v) => {
      const f = now.current.frame;
      const s = fit(f) * v.k;
      if (!other) return hold({ ...v, x: v.x - (at[0] - old[0]) / s, y: v.y - (at[1] - old[1]) / s }, f);
      const mid = (p: Point): Point => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
      const [a, b] = [mid(old), mid(at)];
      const grown = Math.hypot(at[0] - other[0], at[1] - other[1]) / (Math.hypot(old[0] - other[0], old[1] - other[1]) || 1);
      const moved = hold({ ...v, x: v.x - (b[0] - a[0]) / s, y: v.y - (b[1] - a[1]) / s }, f);
      return zoomAt(moved, f, v.k * grown, b[0], b[1]);
    });
  };
  const up = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  const keys = (e: KeyboardEvent) => {
    const step = 60 / (fit(frame) * view.k);
    const by: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.target !== e.currentTarget) return;
    if (e.key === '+' || e.key === '=') zoomBy(1.6);
    else if (e.key === '-') zoomBy(1 / 1.6);
    else if (by[e.key]) setView((v) => hold({ ...v, x: v.x + by[e.key][0], y: v.y + by[e.key][1] }, frame));
    else return;
    e.preventDefault();
  };

  /** Pixels per map unit, and map units per pixel. */
  const scale = fit(frame) * view.k;
  const px = 1 / scale;
  // Routes thicken more slowly than the map grows, so zooming in pulls them apart.
  const thin = view.k ** -0.6;
  const left = view.x - (frame.w * px) / 2, top = view.y - (frame.h * px) / 2;
  const spot = ([x, y]: Point): Point => [(x - left) * scale, (y - top) * scale];

  const strands = useMemo(() => weave(flow, good, thin).map((s) => ({ ...s, d: curve(s.points) })), [flow, good, thin]);
  const ranked = useMemo(() => places.map((_, i) => i).filter((i) => value(places[i], flow, good) >= 0.05)
    .sort((a, b) => value(places[b], flow, good) - value(places[a], flow, good)), [flow, good]);
  const labels = useMemo(() => label(place === null ? ranked : [place, ...ranked.filter((i) => i !== place)], frame, spot, Math.round((frame.w / 85) * view.k ** 0.7)), [ranked, frame, view, place]);
  const goodsList = useMemo(() => goods[flow]
    .map((g) => ({ name: g, v: places.reduce((s, p) => s + value(p, flow, g), 0) }))
    .filter((g) => g.v >= 0.05).sort((a, b) => b.v - a.v), [flow]);

  const direction = flow === 'i' ? 'Imports' : 'Exports';
  const lit = hover ?? place;
  const scaleKey = key(flow, good, thin);
  const change = (next: Flow) => {
    setFlow(next);
    setHover(null);
    if (good !== null && !goods[next].includes(good)) setGood(null);
  };
  function find(e: { target: EventTarget }) {
    const id = (e.target as Element).closest('[data-place]')?.getAttribute('data-place');
    return id == null ? null : +id;
  }

  const tip = hover !== null && hover !== place && (() => {
    const p = places[hover];
    const [x, y] = spot(p.at);
    const w = 224;
    const style: CSSProperties = { width: w, left: between(0, x > frame.w / 2 ? x - w - 14 : x + 14, frame.w - w) };
    if (y > frame.h / 2) style.bottom = Math.max(0, frame.h - y + 14); else style.top = Math.max(0, y + 14);
    return (
      <div className="tm-tip num" style={style}>
        <strong>{p.name}</strong>
        {good !== null && <span>{good}: {dollars(value(p, flow, good))}</span>}
        <span className="tm-pair"><span>Imports</span><span>{dollars(p.i)}</span></span>
        <span className="tm-pair"><span>Exports</span><span>{dollars(p.e)}</span></span>
      </div>
    );
  })();

  // The chosen route, cut into goods.
  const parts = useMemo(() => (place === null ? [] : split(places[place], flow)), [place, flow]);
  const chosen = strands.find((s) => s.index === place);
  const rows = place === null ? [] : more.parts ? split(places[place], flow, Infinity) : parts;
  const thread = (name: string | null) => (name === null || parts.some((g) => g.name === name) ? name : 'All other goods');
  const picked = part ?? (place !== null && good !== null && value(places[place], flow, good) >= 0.05 ? good : null);
  const strong = thread(picked);
  const threads = chosen && parts.length > 0
    ? fan(chosen.points, parts, chosen.width + (Math.max(chosen.width, 20 * px) - chosen.width) * spread, 1.2 * px * spread) : [];
  const inside = (name: string) => (strong === null || strong === name ? 1 : 0.25);
  const breakdown = place !== null && (
    <div className="tm-parts" data-side={spot(places[place].at)[0] > frame.w / 2 ? 'left' : 'right'}>
      <p><strong>{direction} {flow === 'i' ? 'from' : 'to'} {places[place].name}</strong> <button type="button" onClick={() => setPlace(null)}>Close</button></p>
      <p className="num">{dollars(places[place][flow])}, {share(places[place][flow], total[flow])} of the total</p>
      <ul onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPart(null); }}>
        {rows.map((g, i) => (
          <li key={g.name}>
            <button type="button" aria-pressed={picked === g.name} style={{ opacity: picked === null || picked === g.name ? 1 : 0.55 }}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPart(g.name); }}
              onClick={(e) => { if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') setPart(part === g.name ? null : g.name); }}>
              <i style={{ width: `${Math.max(3, (100 * g.v) / rows.reduce((m, q) => Math.max(m, q.v), 0))}%`, opacity: tint(Math.min(i, parts.length - 1), parts.length) }} />
              <span>{g.name}</span><span className="num">{dollars(g.v)}</span>
            </button>
          </li>
        ))}
      </ul>
      {(more.parts || parts.length > PARTS) && (
        <button type="button" className="tm-more" onClick={() => setMore({ ...more, parts: !more.parts })}>{more.parts ? 'Show fewer' : 'Show all'}</button>
      )}
    </div>
  );

  const list = (kind: 'places' | 'goods', rows: { key: string; name: string; v: number; on: boolean; pick: () => void }[]) => {
    const top = rows[0]?.v ?? 1;
    const shown = more[kind] ? rows : rows.slice(0, SHORT);
    const chosen = rows.find((r) => r.on);
    if (chosen && !shown.includes(chosen)) shown.push(chosen);
    return (
      <>
        <ul>
          {shown.map((r) => (
            <li key={r.key}>
              <button type="button" aria-pressed={r.on} onClick={r.pick} style={{ '--bar': `${(100 * r.v) / top}%` } as CSSProperties}>
                <span>{r.name}</span><span className="num">{dollars(r.v)}</span>
              </button>
            </li>
          ))}
        </ul>
        {rows.length > SHORT && (
          <button type="button" className="tm-more" onClick={() => setMore({ ...more, [kind]: !more[kind] })}>
            {more[kind] ? 'Show fewer' : `Show all ${rows.length}`}
          </button>
        )}
      </>
    );
  };

  const amount = good === null ? total[flow] : ranked.reduce((s, i) => s + value(places[i], flow, good), 0);

  return (
    <figure className="tm" data-figure="trade" data-seen={seen ? '' : undefined}
      onKeyDown={(e) => { if (e.key === 'Escape') { setPlace(null); setGood(null); } }}>
      <div className="tm-top">
        <p className="tm-title">{text.title}</p>
        <div role="group" aria-label="Direction" className="tm-flow">
          {(['i', 'e'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={flow === f} onClick={() => change(f)}>{f === 'i' ? 'Imports' : 'Exports'}</button>
          ))}
        </div>
      </div>

      <div className="tm-stage">
        <div className="tm-map" ref={map} tabIndex={0} role="group" aria-label="Map. Arrow keys move it, plus and minus zoom." data-close={view.k > 1 ? '' : undefined}
          style={{ '--px': `${px}px` } as CSSProperties} onKeyDown={keys}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => { if (dragged.current) return; const p = find(e); setPlace(p === place ? null : p); setHover(null); }}>
          <svg viewBox={`${left} ${top} ${frame.w * px} ${frame.h * px}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${text.title}. ${direction}${good === null ? '' : `, ${good}`}: ${dollars(amount)}.`}>
            <path className="tm-land" d={geo.land} />
            <path className="tm-borders" d={geo.borders} />
            {places.map((p, i) => p.shape && (
              <path key={p.name} className="tm-place" data-place={i} data-lit={lit === i ? '' : undefined}
                d={p.shape.split(' ').map((c) => geo.shapes[c] ?? '').join('')} />
            ))}
            {/* Wider targets for thin routes, under every drawn route so they never cover a neighbour. */}
            {strands.map((s) => (s.wraps ? [0, -W] : [0]).map((dx) => (
              <path key={`${s.index}${dx}`} className="tm-hit" data-place={s.index} d={s.d} strokeWidth={Math.max(s.width, 12 * px)} transform={dx ? `translate(${dx})` : undefined} />
            )))}
            <g key={`${flow}${good}`} className="tm-routes" data-flow={flow} data-some={lit !== null ? '' : undefined}>
              {strands.map((s, order) => (s.wraps ? [0, -W] : [0]).map((dx) => (
                <g key={`${s.index}${dx}`} data-place={s.index} data-lit={lit === s.index ? '' : undefined}
                  transform={dx ? `translate(${dx})` : undefined} style={{ '--wait': `${Math.min(order * 25, 700)}ms` } as CSSProperties}>
                  <path className="tm-route" d={s.d} pathLength={1} strokeWidth={s.width > 1.2 * thin ? s.width - 0.35 * thin : s.width * 0.75} />
                </g>
              )))}
            </g>
            {chosen && (chosen.wraps ? [0, -W] : [0]).map((dx) => (
              <g key={dx} className="tm-split" data-flow={flow} transform={dx ? `translate(${dx})` : undefined}>
                <path className="tm-under-split" d={curve(chosen.points)} strokeWidth={threads.reduce((s, t) => s + t.width + 1.2 * px, 3 * px)} style={{ opacity: spread }} />
                {threads.map((t, i) => (
                  <path key={parts[i].name} d={t.d} strokeWidth={Math.max(t.width, 0.6 * px)} style={{ opacity: tint(i, parts.length) * inside(parts[i].name) }} />
                ))}
                {threads.map((t, i) => (strong === parts[i].name || (strong === null && i === 0)) && (
                  <path key={`ships ${parts[i].name}`} className="tm-ships" d={t.d} strokeWidth={between(0.8 * px, t.width * 0.3, 2 * px)} />
                ))}
              </g>
            ))}
            {places.map((p, i) => (
              <g key={p.name} data-place={i} data-lit={lit === i ? '' : undefined} data-none={value(p, flow, good) < 0.05 ? '' : undefined}>
                <circle className="tm-hit" cx={p.at[0]} cy={p.at[1]} r={9 * px} />
                <circle className="tm-dot" cx={p.at[0]} cy={p.at[1]} r={(lit === i ? 3 : 1.9) * px} />
              </g>
            ))}
          </svg>
          <div aria-hidden="true">
            {labels.map((l) => (
              <span key={l.index} className="tm-label" data-off={lit !== null && lit !== l.index ? '' : undefined}
                style={{ left: `${(l.x / frame.w) * 100}%`, top: `${(l.y / frame.h) * 100}%` }}>{places[l.index].name}</span>
            ))}
            {tip}
          </div>
        </div>
        <div className="tm-zoom" role="group" aria-label="Zoom">
          {view.k > 1 && <button type="button" onClick={() => zoomBy(1 / view.k)}>Reset</button>}
          <button type="button" aria-label="Zoom out" disabled={view.k <= 1} onClick={() => zoomBy(1 / 2)}>−</button>
          <button type="button" aria-label="Zoom in" disabled={view.k >= CLOSEST} onClick={() => zoomBy(2)}>+</button>
        </div>
        {breakdown}
      </div>

      <div className="tm-under">
        <figcaption>{text.note}</figcaption>
        <p className="tm-key num"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <line x1="0" x2="44" y1="22" y2="22" strokeWidth={scaleKey.width * scale} /></svg>{`$${scaleKey.amount}M`}</p>
      </div>

      <div className="tm-now">
        <p><strong>{direction}{good !== null && `, ${good}`}</strong> <span className="num">{dollars(amount)}</span></p>
        {good !== null && <button type="button" onClick={() => setGood(null)}>Clear</button>}
      </div>
      <div className="tm-lists">
        <section aria-label="Places">
          <h3>{good === null ? 'Places' : `Places: ${good}`}</h3>
          {list('places', ranked.map((i) => ({ key: places[i].name, name: places[i].name, v: value(places[i], flow, good), on: place === i, pick: () => (place === i ? setPlace(null) : show(i)) })))}
        </section>
        <section aria-label="Goods">
          <h3>Goods</h3>
          {list('goods', goodsList.map((g) => ({ key: g.name, name: g.name, v: g.v, on: good === g.name, pick: () => setGood(good === g.name ? null : g.name) })))}
        </section>
      </div>
    </figure>
  );
}
