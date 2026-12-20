import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import aggregate from '../../data/aggregate.json';
import { figures } from '../../data/site';
import './AggregateTariff.css';

const series = [
  { key: 'dutiable', label: 'On dutiable imports' },
  { key: 'all', label: 'On all imports' },
] as const;

const FIRST = aggregate[0].year;
const LAST = aggregate[aggregate.length - 1].year;
const MAX = 60;
const row = (year: number) => aggregate[year - FIRST];
const left = (year: number) => `${((year - FIRST) / (LAST - FIRST)) * 100}%`;
const top = (rate: number) => `${(1 - rate / MAX) * 100}%`;
const path = (key: 'dutiable' | 'all') => `M${aggregate.map((d) => `${d.year - FIRST} ${MAX - d[key]}`).join('L')}`;

export default function AggregateTariff() {
  const [year, setYear] = useState<number | null>(null);

  // The SVG stretches to fill its box, so its width is the whole year range.
  function pick(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = (e.clientX - box.left) / box.width;
    setYear(FIRST + Math.round(Math.min(1, Math.max(0, t)) * (LAST - FIRST)));
  }
  function step(e: KeyboardEvent) {
    if (e.key === 'Escape') setYear(null);
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    setYear(Math.min(LAST, Math.max(FIRST, (year ?? 1890) + by)));
  }

  return (
    <figure className="at" data-figure="aggregate">
      <p className="at-title">{figures.aggregate.title}</p>
      <p className="at-axis">Duties collected, % of import value</p>

      <div className="at-frame">
        <div className="at-plot" role="group" aria-label={`${figures.aggregate.title}. Left and right arrow keys read each year.`} tabIndex={0}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setYear(null); }}
          onKeyDown={step} onBlur={() => setYear(null)}>
          <svg viewBox={`0 0 ${LAST - FIRST} ${MAX}`} preserveAspectRatio="none" role="img" aria-label={figures.aggregate.title}>
            <rect className="at-band" x={1890.5 - FIRST} width={4} y={0} height={MAX} />
            {[0, 20, 40, 60].map((t) => <line key={t} className="at-grid" x1={0} x2={LAST - FIRST} y1={MAX - t} y2={MAX - t} />)}
            {series.map((s) => <path key={s.key} data-series={s.key} d={path(s.key)} />)}
          </svg>

          <div aria-hidden="true">
            {[0, 20, 40, 60].map((t) => <span key={t} className="at-tick-y num" style={{ top: top(t) }}>{t}%</span>)}
            {[1870, 1880, 1890, 1900, 1910].map((y) => <span key={y} className="at-tick-x num" style={{ left: left(y) }}>{y}</span>)}
            <span className="at-act" style={{ left: left(1892.5) }}>McKinley<br />Tariff</span>
            {series.map((s) => <span key={s.key} className="at-name" data-series={s.key} style={{ top: top(row(LAST)[s.key]) }}>{s.label}</span>)}
            {series.flatMap((s) => [1890, 1892].map((y) => (
              <span key={s.key + y} className="at-point num" data-series={s.key} data-year={y} style={{ left: left(y), top: top(row(y)[s.key]) }}>
                <b>{`${Math.round(row(y)[s.key])}%`}</b>
              </span>
            )))}
            {year !== null && <span className="at-hair" style={{ left: left(year) }} />}
          </div>
          <div className="at-live" aria-live="polite">
            {year !== null && (
              <div className="at-tip num" data-side={year > (FIRST + LAST) / 2 ? 'left' : 'right'} style={{ left: left(year) }}>
                <span>{year}</span>
                {series.map((s) => (
                  <span key={s.key}><i data-series={s.key} /><strong>{row(year)[s.key].toFixed(1)}%</strong> {s.label}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <figcaption>{figures.aggregate.note}</figcaption>

      <details>
        <summary>View as table</summary>
        <div className="at-scroll" role="region" aria-label={figures.aggregate.title} tabIndex={0}>
          <table className="num">
            <thead><tr><th scope="col">Year</th>{series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead>
            <tbody>
              {aggregate.map((d) => <tr key={d.year}><th scope="row">{d.year}</th><td>{d.dutiable.toFixed(1)}%</td><td>{d.all.toFixed(1)}%</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
