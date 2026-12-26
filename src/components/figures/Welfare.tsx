import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import welfare from '../../data/welfare.json';
import { figures } from '../../data/site';
import './Welfare.css';

const cases = [
  { key: 'act', label: 'Whole Act', subject: 'The whole Act' },
  { key: 'sugar', label: 'Sugar clause', subject: 'The sugar clause alone' },
  { key: 'rest', label: 'All but sugar', subject: 'Everything but sugar' },
] as const;
type Case = (typeof cases)[number]['key'];

const { first, step } = welfare;
const count = welfare.act.kept.length;
const last = first + (count - 1) * step;
const elasticity = (i: number) => first + i * step;
const BASELINE = Math.round((2.6 - first) / step);

// One scale for every setting, so switching never moves the axis.
const TOP = 2;
const BOTTOM = -1;
// The bars share one scale too, wide enough for the largest gain and loss.
const REACH = 1.9;

const sum = (parts: number[]) => parts.reduce((a, b) => a + b, 0);
const percent = (n: number) => {
  const text = Math.abs(n).toFixed(2);
  return `${text === '0.00' ? '' : n < 0 ? '−' : '+'}${text}%`;
};
const left = (i: number) => `${(i / (count - 1)) * 100}%`;
const down = (y: number) => `${((TOP - y) / (TOP - BOTTOM)) * 100}%`;

export default function Welfare() {
  const [picked, setPicked] = useState<Case>('act');
  const [returned, setReturned] = useState(true);
  const [at, setAt] = useState(BASELINE);

  const results = (key: Case) => welfare[key][returned ? 'returned' : 'kept'];
  const parts = results(picked)[at];
  const total = sum(parts);
  const rows = [
    { label: 'Real labor income', value: parts[0] },
    { label: 'Tariff revenue', value: returned ? parts[1] : null },
    { label: 'Other income', value: parts[parts.length - 1] },
  ];
  // Names sit at the line ends, at least a line of text apart.
  const names = cases.map((c) => ({ ...c, y: sum(results(c.key)[count - 1]) })).sort((a, b) => b.y - a.y);
  names.forEach((n, i) => { if (i) n.y = Math.min(n.y, names[i - 1].y - 0.24); });
  const theta = elasticity(at).toFixed(2).replace(/0$/, '');

  function read(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.type === 'pointermove' && !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width) * (count - 1));
    // The baseline is the value to come back to, so it pulls in a pointer within 6px.
    const near = (Math.abs(i - BASELINE) / (count - 1)) * box.width < 6;
    setAt(near ? BASELINE : Math.min(count - 1, Math.max(0, i)));
  }
  function move(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -count, End: count }[e.key];
    if (!by) return;
    e.preventDefault();
    setAt(Math.min(count - 1, Math.max(0, at + by)));
  }

  return (
    <figure className="wf">
      <p className="wf-title">{figures.welfare.title}</p>

      <div className="wf-controls">
        <div role="group" aria-label="Part of the Act">
          {cases.map((c) => <button key={c.key} type="button" aria-pressed={c.key === picked} onClick={() => setPicked(c.key)}>{c.label}</button>)}
        </div>
        <div role="group" aria-label="Tariff revenue">
          <button type="button" aria-pressed={returned} onClick={() => setReturned(true)}>Households get the revenue</button>
          <button type="button" aria-pressed={!returned} onClick={() => setReturned(false)}>They don’t</button>
        </div>
      </div>

      <p className="wf-read num" aria-live="polite">
        {cases.find((c) => c.key === picked)!.subject} <strong>{total < 0 ? 'lowers' : 'raises'} welfare by {Math.abs(total).toFixed(2)}%</strong>{' '}
        {returned ? 'when households get the tariff revenue.' : 'when the change in tariff revenue never reaches households.'}
      </p>

      <dl className="wf-parts num">
        {[...rows, { label: 'Welfare', value: total }].map((row) => (
          <div key={row.label} data-total={row.label === 'Welfare' || undefined}>
            <dt>{row.label}</dt>
            <dd className="wf-bar" aria-hidden="true">
              {row.value !== null && (
                <i data-loss={row.value < 0 || undefined}
                  style={{ left: `${((Math.min(row.value, 0) + REACH) / (2 * REACH)) * 100}%`, width: `${(Math.abs(row.value) / (2 * REACH)) * 100}%` }} />
              )}
            </dd>
            <dd>{row.value === null ? 'Not received' : percent(row.value)}</dd>
          </div>
        ))}
      </dl>

      <p className="wf-axis num">Welfare change, by trade elasticity <strong>{theta}</strong></p>
      <div className="wf-frame num">
        <div className="wf-plot" role="slider" tabIndex={0} aria-label="Trade elasticity" aria-valuemin={first} aria-valuemax={Number(last.toFixed(2))}
          aria-valuenow={Number(theta)} aria-valuetext={`${theta}, welfare ${percent(total)}`}
          onPointerDown={read} onPointerMove={read} onKeyDown={move}>
          <svg viewBox={`0 ${-TOP} ${count - 1} ${TOP - BOTTOM}`} preserveAspectRatio="none" aria-hidden="true">
            {[-1, 0, 1, 2].map((t) => <line key={t} className={t === 0 ? 'wf-zero' : 'wf-grid'} x1={0} x2={count - 1} y1={-t} y2={-t} />)}
            {[...cases].sort((a, b) => Number(a.key === picked) - Number(b.key === picked)).map((c) => (
              <path key={c.key} className={c.key === picked ? 'wf-on' : undefined} d={`M${results(c.key).map((p, i) => `${i} ${(-sum(p)).toFixed(4)}`).join('L')}`} />
            ))}
          </svg>
          <div aria-hidden="true">
            {[-1, 0, 1, 2].map((t) => <span key={t} className="wf-y" style={{ top: down(t) }}>{t < 0 ? `−${-t}` : t}%</span>)}
            {[1, 2, 3, 4, 5, 6, 7, 8].map((t) => <span key={t} className="wf-x" style={{ left: left((t - first) / step) }}>{t}</span>)}
            {names.map((n) => <span key={n.key} className="wf-name" data-on={n.key === picked || undefined} style={{ top: down(n.y) }}>{n.label}</span>)}
            <span className="wf-hair" style={{ left: left(at) }} />
            <span className="wf-dot" style={{ left: left(at), top: down(total) }} />
            {at === BASELINE && <span className="wf-base" style={{ left: left(BASELINE) }}>Baseline</span>}
          </div>
        </div>
      </div>
      <figcaption>{figures.welfare.note}</figcaption>
    </figure>
  );
}
