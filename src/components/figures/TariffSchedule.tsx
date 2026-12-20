import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import schedule from '../../data/schedule.json';
import { figures } from '../../data/site';
import './TariffSchedule.css';

/** One tariff line: 1883 rate, 1890 rate (both %), and imports relative to the largest line. */
interface Line { a: number; b: number; w: number; name?: string }
type Change = 'raised' | 'cut' | 'same';
type Year = '1883' | '1890';

const lines: Line[] = schedule;
const changeOf = (l: Line): Change => (l.b > l.a ? 'raised' : l.b < l.a ? 'cut' : 'same');
const count = (c: Change) => lines.filter((l) => changeOf(l) === c).length;
const shows: { change: Change; label: string; n: number }[] = [
  { change: 'raised', label: 'Raised', n: count('raised') },
  { change: 'cut', label: 'Cut', n: count('cut') },
  { change: 'same', label: 'Unchanged', n: count('same') },
];

// Drawing units: 5 per percentage point, with room around 0 and 100 for the circles.
const UNIT = 5;
const PAD = 26;
const TOP = 520;
const SIZE = TOP + PAD;
const TICKS = [0, 25, 50, 75, 100];
const radius = (l: Line) => Math.max(2, 20 * Math.sqrt(l.w));
const left = (rate: number) => `${((rate * UNIT + PAD) / SIZE) * 100}%`;
const top = (rate: number) => `${((TOP - rate * UNIT) / SIZE) * 100}%`;

// Unchanged lines go underneath. Within a group the data is already sorted large to small.
const drawn = [...lines.filter((l) => l.a === l.b), ...lines.filter((l) => l.a !== l.b)];

const percent = (n: number) => `${n.toFixed(1)}%`;
const points = (l: Line) => {
  const d = l.b - l.a;
  return d === 0 ? 'No change' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} points`;
};

const tableRows = lines
  .map((l, i) => ({ ...l, label: l.name ?? `Line ${i + 1}` }))
  .sort((p, q) => Number(!!q.name) - Number(!!p.name) || Math.abs(q.b - q.a) - Math.abs(p.b - p.a));

export default function TariffSchedule({ variant = 'full' }: { variant?: 'compact' | 'full' }) {
  // Opens on the 1883 schedule, then moves to 1890 once the figure is in view.
  // Without JavaScript the CSS shows the 1890 positions and hides the controls.
  const [year, setYear] = useState<Year>('1883');
  const [show, setShow] = useState<Change | null>(null);
  const [active, setActive] = useState<Line | null>(null);
  const figure = useRef<HTMLElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setYear('1890');
    let timer: ReturnType<typeof setTimeout>;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      timer = setTimeout(() => { if (!touched.current) setYear('1890'); }, 700);
    }, { threshold: 0.5 });
    observer.observe(figure.current!);
    return () => { observer.disconnect(); clearTimeout(timer); };
  }, []);

  const rateNow = (l: Line) => (year === '1883' ? l.a : l.b);

  function pick(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    let best: Line | null = null;
    let bestGap = 24 / matrix.a;
    for (const l of drawn) {
      if (show && changeOf(l) !== show) continue;
      const gap = Math.hypot(p.x - l.a * UNIT, p.y + rateNow(l) * UNIT) - radius(l);
      // Inside overlapping circles the smallest one wins, so small lines stay reachable.
      if (gap < bestGap || (gap <= 0 && best && radius(l) < radius(best))) { best = l; bestGap = Math.max(gap, 0); }
    }
    setActive(best);
  }

  const circles = useMemo(() => drawn.map((l, i) => (
    <circle
      key={i}
      data-line=""
      data-change={changeOf(l)}
      cx={+(l.a * UNIT).toFixed(1)}
      cy={+(-l.b * UNIT).toFixed(1)}
      r={+radius(l).toFixed(1)}
      style={{ '--dy': `${((l.b - l.a) * UNIT).toFixed(1)}px`, '--wait': `${Math.round(l.a * 2.5)}ms` } as CSSProperties}
    />
  )), []);

  const alike = active ? lines.filter((l) => l.a === active.a && l.b === active.b).length : 0;
  const summary = shows.map((s) => `${s.n} ${s.label.toLowerCase()}`).join(', ');

  return (
    <figure ref={figure} className="ts" data-figure="schedule" data-variant={variant} data-year={year} data-show={show ?? undefined}>
      <p className="ts-title">{figures.schedule.title}</p>

      <div className="ts-controls">
        <div role="group" aria-label="Tariff schedule">
          {(['1883', '1890'] as const).map((y) => (
            <button key={y} type="button" className="ts-year" aria-pressed={year === y}
              onClick={() => { touched.current = true; setActive(null); setYear(y); }}>{y}</button>
          ))}
        </div>
        <div role="group" aria-label="Show">
          {shows.map((s) => (
            <button key={s.change} type="button" aria-pressed={show === s.change}
              onClick={() => { setActive(null); setShow(show === s.change ? null : s.change); }}>
              <i data-change={s.change} aria-hidden="true" />{s.label} <span className="num">{s.n}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ts-frame">
        <div className="ts-plot">
          <svg viewBox={`${-PAD} ${-TOP} ${SIZE} ${SIZE}`} role="img" aria-label={`${figures.schedule.title}: 1883 tariff against 1890 tariff. ${summary}.`}
            onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}>
            {TICKS.map((t) => (
              <g key={t} className="ts-grid">
                <line x1={-PAD} x2={TOP} y1={-t * UNIT} y2={-t * UNIT} />
                <line y1={-TOP} y2={PAD} x1={t * UNIT} x2={t * UNIT} />
              </g>
            ))}
            <line className="ts-diagonal" x1={-PAD} y1={PAD} x2={TOP} y2={-TOP} />
            {circles}
            {active && <circle className="ts-ring" cx={active.a * UNIT} cy={-rateNow(active) * UNIT} r={radius(active) + 1.5} />}
          </svg>

          <div aria-hidden="true">
            {TICKS.map((t) => <span key={`x${t}`} className="ts-tick ts-tick-x num" style={{ left: left(t) }}>{t}%</span>)}
            {TICKS.map((t) => <span key={`y${t}`} className="ts-tick ts-tick-y num" style={{ top: top(t) }}>{t}%</span>)}
            <span className="ts-nochange" style={{ left: left(88), top: top(88) }}>no change</span>
            {lines.filter((l) => l.name).map((l) => (
              <span key={l.name} className="ts-label num" data-name={l.name} style={{ left: left(l.a), top: top(l.b) }}>
                <strong>{l.name}</strong><br />{Math.round(l.a)}% → {Math.round(l.b)}%
              </span>
            ))}
            {active && (
              <div className="ts-tip num" data-side={active.a > 50 ? 'left' : 'right'} data-below={rateNow(active) > 80 || undefined}
                style={{ left: left(active.a), top: top(rateNow(active)) }}>
                {(active.name || alike > 1) && <span>{active.name ?? `${alike} lines`}</span>}
                <strong>{percent(active.a)} → {percent(active.b)}</strong>
                <span>{points(active)}</span>
              </div>
            )}
          </div>
        </div>
        <span className="ts-axis-y" aria-hidden="true">1890 tariff</span>
        <span className="ts-axis-x" aria-hidden="true">1883 tariff</span>
      </div>

      <figcaption>{figures.schedule.note}</figcaption>

      {variant === 'full' && (
        <details>
          <summary>View as table</summary>
          <div className="ts-scroll" role="region" aria-label={figures.schedule.title} tabIndex={0}>
            <table className="num">
              <thead><tr><th scope="col">Line</th><th scope="col">1883</th><th scope="col">1890</th><th scope="col">Change</th></tr></thead>
              <tbody>
                {tableRows.map((l) => (
                  <tr key={l.label}><th scope="row">{l.label}</th><td>{percent(l.a)}</td><td>{percent(l.b)}</td><td>{points(l)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
