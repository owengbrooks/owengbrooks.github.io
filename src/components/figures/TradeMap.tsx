import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { figures } from '../../data/site';
import {
  CLOSEST, NEAR, DRAWN, H, PARTS, W, between, find, fit, geography, goods, hold, key, label, paint, placed, places, sail, split, spot, svgPath, thinning, tint, value, weave, zoomAt,
  partners, ports, states, type Flow, type Frame, type Geography, type Point, type Scene, type Target, type View,
} from './trade-map';
import './TradeMap.css';

const text = figures.trade;
const total: Record<Flow, number> = text.totals;

const dollars = (m: number) => (m >= 0.05 ? `$${m.toFixed(1)}M` : 'under $0.1M');
const share = (part: number, whole: number) => {
  const p = (100 * part) / whole;
  return p >= 1 ? `${Math.round(p)}%` : 'under 1%';
};

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Runs `step` from 0 to 1, or straight to 1 when the reader prefers no motion. Returns a way to stop it. */
function ease(ms: number, step: (t: number) => void) {
  if (calm()) { step(1); return () => {}; }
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
  const [state, setState] = useState<string | null>(null);
  const [hover, setHover] = useState<Target | null>(null);
  const [more, setMore] = useState({ places: false, goods: false, states: false, parts: false });
  const [frame, setFrame] = useState<Frame>({ w: W, h: H });
  // The view the controls and the key describe. While the map moves, only the canvas follows.
  const [view, setView] = useState<View>({ x: W / 2, y: H / 2, k: 1 });
  const [fine, setFine] = useState<Geography | null>(null);
  const [part, setPart] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ships = useRef<HTMLCanvasElement>(null);
  const stop = useRef(() => {});
  const fingers = useRef(new Map<number, Point>());
  const dragged = useRef(false);

  const web = weave(flow, good);
  const ranked = useMemo(() => places.map((_, i) => i).filter((i) => value(places[i], flow, good) >= 0.05)
    .sort((a, b) => value(places[b], flow, good) - value(places[a], flow, good)), [flow, good]);
  // Ports join the names once the map is close enough to show them.
  const ranks = useMemo(() => {
    const landed = new Map(web.legs.map((s) => [s.index + places.length, 0]));
    for (const s of web.legs) landed.set(s.index + places.length, landed.get(s.index + places.length)! + s.width);
    const lanes = new Map(web.lanes.map((s) => [s.index, s.width]));
    return [...lanes, ...landed].sort((a, b) => b[1] - a[1]).map(([i]) => i);
  }, [web]);
  const stateList = useMemo(() => Object.keys(states).filter((k) => states[k][flow] >= 0.05).sort((a, b) => states[b][flow] - states[a][flow]), [flow]);
  const goodsList = useMemo(() => goods[flow]
    .map((g) => ({ name: g, v: places.reduce((s, p) => s + value(p, flow, g), 0) }))
    .filter((g) => g.v >= 0.05).sort((a, b) => b.v - a.v), [flow]);
  // The chosen route's goods, and the one picked out.
  const parts = useMemo(() => (place === null ? [] : split(places[place], flow)), [place, flow]);
  const picked = part ?? (place !== null && good !== null && value(places[place], flow, good) >= 0.05 ? good : null);
  const strong = picked === null || parts.some((g) => g.name === picked) ? picked : 'All other goods';

  /** What the canvas draws from. Moving the map changes this and repaints, without rendering the component. */
  const live = useRef({
    scene: { view, frame, flow, good, web, hover, place, state, parts, strong, labels: [], spread: 0, clock: 0, colors: null } as unknown as Scene,
    fine, ranked, ranks, start: 0, seen: false, inSight: false, request: 0, settle: 0, named: null as View | null,
  }).current;
  Object.assign(live.scene, { frame, flow, good, web, hover, place, state, parts, strong });
  Object.assign(live, { fine, ranked, ranks });

  const name = () => {
    const { scene } = live;
    const all = scene.view.k < NEAR ? live.ranked : live.ranks;
    const first = scene.place !== null ? [scene.place] : scene.state !== null && scene.view.k >= NEAR ? live.ranks.filter((i) => ports[i - places.length]?.state === scene.state) : [];
    scene.labels = label([...first, ...all.filter((i) => !first.includes(i))], scene.view, scene.frame);
    live.named = scene.view;
  };
  /** Repaints before the next frame, however often it is asked. */
  const redraw = () => {
    live.request ||= requestAnimationFrame(() => {
      live.request = 0;
      const { scene } = live;
      const el = canvas.current;
      if (!el || !scene.colors) return;
      // Two pixels per point is sharp enough, and a third would more than double the work on a phone.
      const dpr = Math.min(devicePixelRatio, 2);
      for (const c of [el, ships.current!]) {
        const w = Math.round(scene.frame.w * dpr), h = Math.round(scene.frame.h * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      }
      scene.clock = !live.seen ? 0 : calm() ? Infinity : performance.now() - live.start;
      paint(el.getContext('2d')!, scene, live.fine && scene.view.k > 1.6 ? live.fine : geography);
      if (live.seen && scene.clock < DRAWN) redraw();
    });
  };
  const look = (next: View) => {
    const { scene } = live;
    scene.view = next;
    // Names stay put during a gesture, unless it goes far enough to need others.
    const { x, y, k } = live.named ?? next;
    const s = fit(scene.frame) * next.k;
    if (Math.abs(Math.log(next.k / k)) > 0.4 || Math.hypot((next.x - x) * s, (next.y - y) * s) > scene.frame.w * 0.4) name();
    redraw();
    clearTimeout(live.settle);
    live.settle = window.setTimeout(() => { name(); redraw(); setView(live.scene.view); }, 140);
  };

  useEffect(() => {
    const el = map.current!;
    const resize = new ResizeObserver(([e]) => {
      const f = { w: e.contentRect.width, h: e.contentRect.height };
      live.scene.frame = f;
      setFrame(f);
      look(hold(live.scene.view, f));
      name();
      setReady(true);
    });
    resize.observe(el);
    const sight = new IntersectionObserver(([e]) => {
      live.inSight = e.isIntersecting;
      if (live.seen || e.intersectionRatio < 0.3) return;
      live.seen = true;
      live.start = performance.now();
      redraw();
    }, { threshold: [0, 0.3] });
    sight.observe(el);

    // The stylesheet hands the canvas its colours, one per property, so they follow the theme.
    const recolor = () => {
      const c = getComputedStyle(canvas.current!);
      live.scene.colors = { ink: c.color, wash: c.fill, rule: c.stroke, accent: c.caretColor, paper: c.outlineColor, font: `${c.fontSize} ${c.fontFamily}` };
      redraw();
    };
    recolor();
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', recolor);
    document.fonts.load(live.scene.colors.font).then(redraw, () => {});

    // A trackpad pinch arrives as a wheel event with ctrl held. Plain scrolling still scrolls the page.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      stop.current();
      const { view: v, frame: f } = live.scene;
      look(zoomAt(v, f, v.k * Math.exp(-between(-50, e.deltaY, 50) * 0.01), ...local(e)));
    };
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('touchmove', pinch, { passive: false });
    return () => {
      resize.disconnect(); sight.disconnect(); theme.disconnect(); dark.removeEventListener('change', recolor);
      el.removeEventListener('wheel', wheel); el.removeEventListener('touchmove', pinch);
      cancelAnimationFrame(live.request); clearTimeout(live.settle); live.request = 0;
    };
  }, []);

  useEffect(redraw);
  useEffect(() => { live.start = performance.now(); }, [flow, good]);
  useEffect(name, [ranked, place, state]);

  const close = view.k > 1;
  useEffect(() => {
    if (close) import('../../data/trade-1890-fine.json').then((m) => setFine(m.default as unknown as Geography), () => {});
  }, [close]);

  useEffect(() => {
    setPart(null);
    live.scene.spread = 0;
    const c = ships.current!.getContext('2d')!;
    if (place === null) { c.clearRect(0, 0, c.canvas.width, c.canvas.height); return; }
    const still = ease(500, (t) => { live.scene.spread = t; redraw(); });
    if (calm()) return still;
    let id = requestAnimationFrame(function tick(ms) {
      if (live.inSight) sail(c, live.scene, ms);
      id = requestAnimationFrame(tick);
    });
    return () => { still(); cancelAnimationFrame(id); };
  }, [place, flow]);

  /** Zooms smoothly on the middle of the frame. */
  const zoomBy = (by: number) => {
    stop.current();
    const from = live.scene.view;
    stop.current = ease(280, (t) => look(zoomAt(from, frame, from.k * by ** t, frame.w / 2, frame.h / 2)));
  };
  /** Chooses a place or a state, or neither. */
  const choose = (t: Target | null) => {
    setPlace(typeof t === 'number' ? t : null);
    setState(typeof t === 'string' ? t : null);
    // The source does not give goods by port, so a state is shown for all goods.
    if (typeof t === 'string') setGood(null);
  };
  /** Chooses from a list, bringing the map and the place into sight. */
  const show = (t: Target) => {
    choose(t);
    const target = typeof t === 'number' ? places[t].at : ports.find((p) => p.state === t)!.at;
    const from = live.scene.view;
    const [x, y] = spot(target, from, frame);
    if (x < 20 || x > frame.w - 20 || y < 20 || y > frame.h - 20) {
      const to = hold({ ...from, x: target[0], y: target[1] }, frame);
      stop.current();
      stop.current = ease(400, (t) => look({ k: from.k, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }));
    }
    map.current!.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  };
  function local(e: { clientX: number; clientY: number }): Point {
    const box = map.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  }
  const under = (e: { clientX: number; clientY: number }, reach: number) => find(canvas.current!.getContext('2d')!, live.scene, ...local(e), reach);
  const down = (e: PointerEvent) => {
    stop.current();
    if (fingers.current.size === 0) dragged.current = false;
    fingers.current.set(e.pointerId, local(e));
  };
  const move = (e: PointerEvent) => {
    const old = fingers.current.get(e.pointerId);
    if (!old) { if (e.pointerType === 'mouse') setHover(under(e, 7)); return; }
    const at = local(e);
    if (!dragged.current && fingers.current.size === 1 && Math.hypot(at[0] - old[0], at[1] - old[1]) < 5) return;
    if (!dragged.current) {
      dragged.current = true;
      setHover(null);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1] ?? null;
    fingers.current.set(e.pointerId, at);
    const v = live.scene.view, s = fit(frame) * v.k;
    const drag = (a: Point, b: Point) => hold({ ...v, x: v.x - (b[0] - a[0]) / s, y: v.y - (b[1] - a[1]) / s }, frame);
    if (!other) { look(drag(old, at)); return; }
    const mid = (p: Point): Point => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
    const apart = (p: Point) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
    look(zoomAt(drag(mid(old), mid(at)), frame, (v.k * apart(at)) / apart(old), ...mid(at)));
  };
  const up = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  const keys = (e: KeyboardEvent) => {
    const v = live.scene.view, step = 60 / (fit(frame) * v.k);
    const by: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.target !== e.currentTarget) return;
    if (e.key === '+' || e.key === '=') zoomBy(1.6);
    else if (e.key === '-') zoomBy(1 / 1.6);
    else if (by[e.key]) look(hold({ ...v, x: v.x + by[e.key][0], y: v.y + by[e.key][1] }, frame));
    else return;
    e.preventDefault();
  };

  const direction = flow === 'i' ? 'Imports' : 'Exports';
  const scaleKey = key(flow, good);
  const change = (next: Flow) => {
    setFlow(next);
    setHover(null);
    if (good !== null && !goods[next].includes(good)) setGood(null);
  };
  const site = (t: Target) => (typeof t === 'number' ? places[t] : { ...states[t], at: ports.find((p) => p.state === t)?.at ?? [0, 0] as Point });
  const tip = hover !== null && hover !== place && hover !== state && (() => {
    const p = site(hover);
    // With a place or a state chosen, pointing at its partners gives the trade between the two.
    const chosen = place ?? state;
    const shared = chosen !== null && typeof chosen !== typeof hover ? partners(chosen, flow).find(([k]) => k === hover)?.[1] ?? 0 : null;
    const [x, y] = spot(p.at, live.scene.view, frame);
    const w = 224;
    const style: CSSProperties = { width: w, left: between(0, x > frame.w / 2 ? x - w - 14 : x + 14, frame.w - w) };
    if (y > frame.h / 2) style.bottom = Math.max(0, frame.h - y + 14); else style.top = Math.max(0, y + 14);
    return (
      <div className="tm-tip num" style={style}>
        <strong>{p.name}</strong>
        {good !== null && typeof hover === 'number' && <span>{good}: {dollars(value(places[hover], flow, good))}</span>}
        {shared !== null && <span>{direction} {flow === 'i' ? 'from' : 'to'} {places[(typeof hover === 'number' ? hover : place)!].name} through {states[(typeof hover === 'string' ? hover : state)!].name}: {dollars(shared)}</span>}
        <span className="tm-pair"><span>Imports</span><span>{dollars(p.i)}</span></span>
        <span className="tm-pair"><span>Exports</span><span>{dollars(p.e)}</span></span>
      </div>
    );
  })();

  const rows = place === null ? [] : more.parts ? split(places[place], flow, Infinity) : parts;
  const ways = place === null ? [] : partners(place, flow).filter(([, v]) => v >= 0.05).slice(0, 3);
  const met = state === null ? [] : partners(state, flow).filter(([, v]) => v >= 0.05) as [number, number][];
  const other = state === null ? 0 : states[state][flow] - met.reduce((s, [, v]) => s + v, 0);
  const stateTrade = state !== null && (
    <div className="tm-parts" data-side={frame.w > 0 && spot(site(state).at, view, frame)[0] > frame.w / 2 ? 'left' : 'right'}>
      <p><strong>{direction} through {states[state].name}</strong> <button type="button" onClick={() => choose(null)}>Close</button></p>
      <p className="num">{dollars(states[state][flow])}, {share(states[state][flow], total[flow])} of the total</p>
      <ul>
        {met.slice(0, more.parts ? undefined : PARTS).map(([i, v]) => (
          <li key={i}>
            <button type="button" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(i); }} onPointerLeave={() => setHover(null)} onClick={() => { setHover(null); show(i); }}>
              <i style={{ width: `${Math.max(3, (100 * v) / met[0][1])}%` }} />
              <span>{places[i].name}</span><span className="num">{dollars(v)}</span>
            </button>
          </li>
        ))}
        {(more.parts || met.length <= PARTS) && other >= 0.05 && <li className="tm-rest"><span>All other places</span><span className="num">{dollars(other)}</span></li>}
      </ul>
      {met.length > PARTS && (
        <button type="button" className="tm-more" onClick={() => setMore({ ...more, parts: !more.parts })}>{more.parts ? 'Show fewer' : `Show all ${met.length}`}</button>
      )}
    </div>
  );
  const breakdown = place !== null && (
    <div className="tm-parts" data-side={spot(places[place].at, view, frame)[0] > frame.w / 2 ? 'left' : 'right'}>
      <p><strong>{direction} {flow === 'i' ? 'from' : 'to'} {places[place].name}</strong> <button type="button" onClick={() => choose(null)}>Close</button></p>
      <p className="num">{dollars(places[place][flow])}, {share(places[place][flow], total[flow])} of the total</p>
      {ways.length > 0 && <p className="num">Through {ways.map(([k, v]) => `${states[k].name} ${share(v, places[place][flow])}`).join(', ')}</p>}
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

  const list = (kind: 'places' | 'states' | 'goods', rows: { key: string; name: string; v: number; on: boolean; pick: () => void }[]) => {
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
    <figure className="tm" data-figure="trade"
      onKeyDown={(e) => { if (e.key === 'Escape') { choose(null); setGood(null); } }}>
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
          onKeyDown={keys}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setHover(null)}
          onClick={(e) => {
            if (dragged.current) return;
            const p = under(e, (e.nativeEvent as globalThis.PointerEvent).pointerType === 'mouse' ? 7 : 16);
            choose(p === place || p === state ? null : p);
            setHover(null);
          }}>
          {/* The page arrives with a drawing of the widest view, which the canvas replaces. */}
          {!ready && (
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <path className="tm-land" d={geography.land.map(([, d]) => d).join('')} />
              <g className="tm-routes">{[...web.legs, ...web.lanes].map((s) => [0, ...(s.wraps ? [-W] : [])].map((dx) => (
                <path key={`${s.head} ${s.index}${dx}`} d={svgPath(placed(s, 1), s.head)} strokeWidth={Math.max(0.25, s.width * 0.85)} transform={dx ? `translate(${dx})` : undefined} />
              )))}</g>
            </svg>
          )}
          <canvas ref={canvas} role="img" data-on={hover !== null ? '' : undefined} aria-label={`${text.title}. ${direction}${good === null ? '' : `, ${good}`}: ${dollars(amount)}.`} />
          <canvas ref={ships} aria-hidden="true" />
          {tip}
        </div>
        <div className="tm-zoom" role="group" aria-label="Zoom">
          {view.k > 1 && <button type="button" onClick={() => zoomBy(1 / view.k)}>Reset</button>}
          <button type="button" aria-label="Zoom out" disabled={view.k <= 1} onClick={() => zoomBy(1 / 2)}>−</button>
          <button type="button" aria-label="Zoom in" disabled={view.k >= CLOSEST} onClick={() => zoomBy(2)}>+</button>
        </div>
        {breakdown}
        {stateTrade}
      </div>

      <div className="tm-under">
        <figcaption>{text.note}</figcaption>
        <p className="tm-key num"><svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <line x1="0" x2="44" y1="22" y2="22" strokeWidth={scaleKey.width * thinning(view.k) * fit(frame) * view.k} /></svg>{`$${scaleKey.amount}M`}</p>
      </div>

      <div className="tm-now">
        <p><strong>{direction}{good !== null && `, ${good}`}</strong> <span className="num">{dollars(amount)}</span></p>
        {good !== null && <button type="button" onClick={() => setGood(null)}>Clear</button>}
      </div>
      <div className="tm-lists">
        <section aria-label="Places">
          <h3>{good === null ? 'Places' : `Places: ${good}`}</h3>
          {list('places', ranked.map((i) => ({ key: places[i].name, name: places[i].name, v: value(places[i], flow, good), on: place === i, pick: () => (place === i ? choose(null) : show(i)) })))}
        </section>
        <section aria-label="States">
          <h3>States</h3>
          {list('states', stateList.map((k) => ({ key: k, name: states[k].name, v: states[k][flow], on: state === k, pick: () => (state === k ? choose(null) : show(k)) })))}
        </section>
        <section aria-label="Goods">
          <h3>Goods</h3>
          {list('goods', goodsList.map((g) => ({ key: g.name, name: g.name, v: g.v, on: good === g.name, pick: () => { setState(null); setGood(good === g.name ? null : g.name); } })))}
        </section>
      </div>
    </figure>
  );
}
