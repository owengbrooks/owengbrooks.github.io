import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import schedule from '../../data/schedule.json';
import { figures } from '../../data/site';
import './TariffSchedule.css';

/** One tariff line: rate paid under the 1883 and 1890 tariffs (%), 1889–90 imports ($ million), and the duty in the law. */
interface Line { name: string; group: string; a: number; b: number; m: number; law?: string[] }
type Change = 'raised' | 'cut' | 'same';
type Year = '1883' | '1890';
type Sort = 'name' | 'a' | 'b' | 'change' | 'm';

const lines = schedule as Line[]; // largest imports first
const groups = Object.entries(figures.schedule.groups);

// Rates drift a little with prices even where the law stood still, so small moves count as no change.
const changeOf = (l: Line): Change => (l.b - l.a > 2 ? 'raised' : l.a - l.b > 2 ? 'cut' : 'same');
const shows: { change: Change; label: string }[] = [
  { change: 'raised', label: 'Higher' },
  { change: 'cut', label: 'Lower' },
  { change: 'same', label: 'Steady' },
];

// Drawing units: 5 per percentage point, with room around 0 and 100 for the circles.
const UNIT = 5;
const PAD = 26;
const TOP = 520;
const SIZE = TOP + PAD;
const TICKS = [0, 25, 50, 75, 100];
const radius = (l: Line) => Math.max(2.2, 24 * Math.sqrt(l.m / lines[0].m));
const left = (rate: number) => `${((rate * UNIT + PAD) / SIZE) * 100}%`;
const top = (rate: number) => `${((TOP - rate * UNIT) / SIZE) * 100}%`;

const charted = lines.filter((l) => l.a <= 100 && l.b <= 100);
const drawn = [...charted.filter((l) => changeOf(l) === 'same'), ...charted.filter((l) => changeOf(l) !== 'same')];
const isFree = (l: Line) => l.a < 0.5 && l.b < 0.5;

const percent = (n: number) => `${n.toFixed(1)}%`;
const points = (l: Line) => {
  const d = +(l.b - l.a).toFixed(1);
  return d === 0 ? '0' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`;
};
const dollars = (l: Line) => (l.m ? `$${l.m.toFixed(1)}M` : 'under $0.1M');
const law = (l: Line) => l.law && (l.law[0] === l.law[1] ? l.law[0] : l.law.join(' → '));

interface Box { x: number; y: number; w: number; h: number }
const meet = (p: Box, q: Box) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

/** Names beside the circles, most important first, each placed only where it covers no other name or larger circle. */
function place(shown: Line[], width: number, limit: number) {
  const k = width / SIZE;
  const at = (l: Line) => ({ x: (l.a * UNIT + PAD) * k, y: (TOP - l.b * UNIT) * k, r: radius(l) * k });
  const free = shown.filter(isFree);
  const weight = (l: Line) => (l.m + 0.3) * (1 + Math.abs(l.b - l.a) / 15);
  const queue = shown.filter((l) => l === free[0] || !isFree(l)).sort((p, q) => weight(q) - weight(p));
  const placed: (Box & { key: string; text: string })[] = [];
  for (const l of queue) {
    if (placed.length >= limit) break;
    const { x, y, r } = at(l);
    const corner = l === free[0];
    const text = corner ? `${l.name}, free` : l.name;
    const w = text.length * 6.9 + 4;
    const h = 16;
    const spots = [
      [x + r + 4, y - h / 2], [x - r - 4 - w, y - h / 2], [x - w / 2, y - r - h - 1], [x - w / 2, y + r + 1],
      [x + r * 0.7 + 2, y - r * 0.7 - h], [x - r * 0.7 - 2 - w, y - r * 0.7 - h],
      [x + r * 0.7 + 2, y + r * 0.7], [x - r * 0.7 - 2 - w, y + r * 0.7],
      ...(corner ? [[x - r, y - r - h - 1]] : []),
    ];
    for (const [bx, by] of spots) {
      const box = { x: bx, y: by, w, h };
      if (bx < -1 || by < 0 || bx + w > width + 4 || by + h > width) continue;
      if (placed.some((p) => meet(box, p))) continue;
      const covers = shown.some((o) => {
        if (o === l || (isFree(o) && isFree(l))) return false;
        const c = at(o);
        // The free corner is crowded, so its one name may sit over the smallest circles.
        if (corner && width > 450 && c.r < 5) return false;
        const s = c.r * 0.8;
        return meet(box, { x: c.x - s, y: c.y - s, w: 2 * s, h: 2 * s });
      });
      if (covers) continue;
      placed.push({ ...box, key: l.name, text });
      break;
    }
  }
  return placed;
}

export default function TariffSchedule() {
  // Opens on the 1883 schedule, then moves to 1890 once the figure is in view.
  // Without JavaScript the CSS shows the 1890 positions and hides the controls.
  const [year, setYear] = useState<Year>('1883');
  const [show, setShow] = useState<Change | null>(null);
  const [group, setGroup] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('m');
  const [active, setActive] = useState<Line[]>([]);
  const [pinned, setPinned] = useState(false);
  const [width, setWidth] = useState(600);
  const figure = useRef<HTMLElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    const resize = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    resize.observe(plot.current!);
    return () => resize.disconnect();
  }, []);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setYear('1890');
    let timer: ReturnType<typeof setTimeout>;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timer = setTimeout(() => { if (!touched.current) setYear('1890'); }, 700);
    }, { threshold: 0.5 });
    observer.observe(plot.current!);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, []);

  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return new Set(lines.filter((l) => (!group || l.group === group) && words.every((w) => l.name.toLowerCase().includes(w))));
  }, [group, query]);
  const visible = useMemo(() => new Set([...matches].filter((l) => !show || changeOf(l) === show)), [matches, show]);
  const filtered = visible.size < lines.length;

  const rateNow = (l: Line) => (year === '1883' ? l.a : l.b);
  const clear = () => { setActive([]); setPinned(false); };

  function pick(e: PointerEvent<SVGSVGElement>) {
    if (e.type === 'pointermove' && (pinned || e.pointerType !== 'mouse')) return;
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    let best: Line | null = null;
    let bestGap = 24 / matrix.a;
    for (const l of drawn) {
      if (!visible.has(l)) continue;
      const gap = Math.hypot(p.x - l.a * UNIT, p.y + rateNow(l) * UNIT) - radius(l);
      // Inside overlapping circles the smallest one wins, so small lines stay reachable.
      if (gap < bestGap || (gap <= 0 && best && radius(l) < radius(best))) { best = l; bestGap = Math.max(gap, 0); }
    }
    // Lines at the same spot are shown together, largest first.
    const near = (l: Line) => Math.abs(l.a - best!.a) < 0.5 && Math.abs(l.b - best!.b) < 0.5;
    setActive(best ? charted.filter((l) => visible.has(l) && near(l)) : []);
    if (e.type === 'pointerdown') setPinned(!!best);
  }

  function choose(l: Line) {
    touched.current = true;
    setYear('1890');
    setActive([l]);
    setPinned(true);
    plot.current?.scrollIntoView({ block: 'nearest' });
  }

  const circles = useMemo(() => drawn.map((l) => (
    <circle
      key={l.name}
      data-line=""
      data-change={changeOf(l)}
      data-off={visible.has(l) ? undefined : ''}
      cx={+(l.a * UNIT).toFixed(1)}
      cy={+(-l.b * UNIT).toFixed(1)}
      r={+radius(l).toFixed(1)}
      style={{ '--dy': `${((l.b - l.a) * UNIT).toFixed(1)}px`, '--wait': `${Math.round(l.a * 2.5)}ms` } as CSSProperties}
    />
  )), [visible]);

  const labels = useMemo(
    () => place(charted.filter((l) => visible.has(l)), width, Math.round(width / (filtered ? 26 : 38))),
    [visible, width, filtered],
  );

  const rows = useMemo(() => {
    const by: Record<Sort, (p: Line, q: Line) => number> = {
      name: (p, q) => p.name.localeCompare(q.name),
      a: (p, q) => q.a - p.a,
      b: (p, q) => q.b - p.b,
      change: (p, q) => (q.b - q.a) - (p.b - p.a),
      m: () => 0,
    };
    return lines.filter((l) => visible.has(l)).sort(by[sort]);
  }, [visible, sort]);

  const heads: { key: Sort; label: string }[] = [
    { key: 'name', label: 'Line' }, { key: 'a', label: '1883' }, { key: 'b', label: '1890' },
    { key: 'change', label: 'Change' }, { key: 'm', label: 'Imports' },
  ];
  const first = active[0];
  const onChart = first && first.a <= 100 && first.b <= 100;
  const summary = shows.map((s) => `${lines.filter((l) => changeOf(l) === s.change).length} ${s.label.toLowerCase()}`).join(', ');

  const tip = first && (() => {
    const k = width / SIZE;
    const w = Math.min(256, width);
    const x = (Math.min(first.a, 100) * UNIT + PAD) * k;
    const y = (TOP - Math.min(rateNow(first), 100) * UNIT) * k;
    const gap = radius(first) * k + 10;
    const style: CSSProperties = { width: w, left: Math.max(0, Math.min(width - w, x - w / 2)) };
    if (y > width / 2) style.bottom = width - y + gap; else style.top = y + gap;
    return (
      <div className="ts-tip num" style={style}>
        {active.length === 1 ? (
          <>
            <strong>{first.name}</strong>
            <span className="ts-rates">{percent(first.a)} → {percent(first.b)}</span>
            {first.law && <span>In the law: {law(first)}</span>}
            <span>Imports: {dollars(first)}</span>
          </>
        ) : (
          <>
            <strong>{active.length} lines, {active.every(isFree) ? 'free under both' : `${percent(first.a)} → ${percent(first.b)}`}</strong>
            {active.slice(0, 6).map((l) => <span key={l.name} className="ts-pair"><span>{l.name}</span><span>{dollars(l)}</span></span>)}
            {active.length > 6 && <span>and {active.length - 6} more</span>}
          </>
        )}
      </div>
    );
  })();

  return (
    <figure ref={figure} className="ts" data-figure="schedule" data-year={year}
      onKeyDown={(e) => { if (e.key === 'Escape') clear(); }}>
      <p className="ts-title">{figures.schedule.title}</p>

      <div className="ts-controls">
        <div role="group" aria-label="Tariff schedule">
          {(['1883', '1890'] as const).map((y) => (
            <button key={y} type="button" className="ts-year" aria-pressed={year === y}
              onClick={() => { touched.current = true; clear(); setYear(y); }}>{y}</button>
          ))}
        </div>
        <div role="group" aria-label="Show">
          {shows.map((s) => (
            <button key={s.change} type="button" aria-pressed={show === s.change}
              onClick={() => { clear(); setShow(show === s.change ? null : s.change); }}>
              <i data-change={s.change} aria-hidden="true" />{s.label}{' '}
              <span className="num">{[...matches].filter((l) => changeOf(l) === s.change).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="ts-controls ts-find">
        <select aria-label="Goods" value={group} onChange={(e) => { clear(); setGroup(e.target.value); }}>
          <option value="">All goods</option>
          {groups.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <input type="search" aria-label="Find a line" placeholder="Find a line" value={query} maxLength={40}
          onChange={(e) => { clear(); setQuery(e.target.value); }} />
      </div>

      <div className="ts-frame">
        <div className="ts-plot" ref={plot}>
          <svg viewBox={`${-PAD} ${-TOP} ${SIZE} ${SIZE}`} role="img" aria-label={`${figures.schedule.title}: 1883 tariff against 1890 tariff. ${summary}.`}
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !pinned) setActive([]); }}>
            {TICKS.map((t) => (
              <g key={t} className="ts-grid">
                <line x1={-PAD} x2={TOP} y1={-t * UNIT} y2={-t * UNIT} />
                <line y1={-TOP} y2={PAD} x1={t * UNIT} x2={t * UNIT} />
              </g>
            ))}
            <line className="ts-diagonal" x1={-PAD} y1={PAD} x2={TOP} y2={-TOP} />
            {circles}
            {onChart && <circle className="ts-ring" cx={first.a * UNIT} cy={-rateNow(first) * UNIT} r={radius(first) + 1.5} />}
          </svg>

          <div aria-hidden="true">
            {TICKS.map((t) => <span key={`x${t}`} className="ts-tick ts-tick-x num" style={{ left: left(t) }}>{t}%</span>)}
            {TICKS.map((t) => <span key={`y${t}`} className="ts-tick ts-tick-y num" style={{ top: top(t) }}>{t}%</span>)}
            {labels.map((l) => (
              <span key={l.key} className="ts-label" data-off={first ? '' : undefined}
                style={{ left: `${(l.x / width) * 100}%`, top: `${(l.y / width) * 100}%`, width: l.w }}>{l.text}</span>
            ))}
            {onChart && tip}
          </div>
        </div>
        <span className="ts-axis-y" aria-hidden="true">1890 tariff</span>
        <span className="ts-axis-x" aria-hidden="true">1883 tariff</span>
      </div>

      <figcaption>{figures.schedule.note}</figcaption>

      <details>
        <summary>{filtered ? `Read these ${visible.size} lines` : `Read all ${lines.length} lines`}</summary>
        <div className="ts-scroll" role="region" aria-label={figures.schedule.title} tabIndex={0}>
          <table className="num">
            <thead><tr>
              {heads.map((h) => (
                <th key={h.key} scope="col" className={h.key === 'change' ? 'ts-change' : undefined} aria-sort={sort === h.key ? (h.key === 'name' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" onClick={() => setSort(h.key)}>{h.label}</button>
                </th>
              ))}
            </tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.name} aria-current={pinned && first === l ? 'true' : undefined}>
                  <th scope="row">
                    {l.a <= 100 && l.b <= 100 ? <button type="button" onClick={() => choose(l)}>{l.name}</button> : l.name}
                    {l.law && <small>{law(l)}</small>}
                  </th>
                  <td>{percent(l.a)}</td><td>{percent(l.b)}</td><td className="ts-change">{points(l)}</td><td>{dollars(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
