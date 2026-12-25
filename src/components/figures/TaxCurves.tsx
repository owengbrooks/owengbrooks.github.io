import { useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import curves from '../../data/tax-curves.json';
import { tax } from '../../data/site';
import './TaxCurves.css';

const names = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};
type State = keyof typeof names;
const states = Object.keys(names) as State[];
// Same order as the three curves stored for each state.
const households = [
  { label: 'Single parent, two children', who: 'A single parent of two' },
  { label: 'Married, two children', who: 'A married couple with two children' },
  { label: 'Single, no children', who: 'A single person' },
];

const MAX = 150_000;
type Point = [wages: number, tax: number];
// Stored flat as wages, tax, wages, tax. The tax is a straight line between neighbours.
const points = (state: State, household: number): Point[] => {
  const flat = curves[state][household];
  return Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
};
const taxAt = (line: Point[], wages: number) => {
  const i = Math.max(1, line.findIndex(([x]) => x >= wages));
  const [x0, y0] = line[i - 1];
  const [x1, y1] = line[i];
  return y0 + ((y1 - y0) * (wages - x0)) / (x1 - x0);
};
// A step is a jump across a single dollar.
const stepsIn = (line: Point[]) =>
  line.slice(1).flatMap(([x, y], i) => (x - line[i][0] === 1 && Math.abs(y - line[i][1]) >= 50 ? [{ wages: x, before: line[i][1], after: y }] : []));

const range = (lines: Point[][]) => {
  const all = lines.flat().map(([, y]) => y);
  return [Math.min(0, ...all), Math.max(1000, ...all)];
};
const path = (line: Point[]) => `M${line.map(([x, y]) => `${x} ${-y}`).join('L')}`;
const money = (n: number) => `${Math.round(n) < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;

const owes = (n: number) => (Math.round(n) < 0 ? `gets ${money(-n)} back` : `owes ${money(n)}`);
const place = (s: State) => (s === 'DC' ? 'the District of Columbia' : names[s]);

export default function TaxCurves() {
  const [state, setState] = useState<State>('OR');
  const [household, setHousehold] = useState(0);
  const [wages, setWages] = useState(60_000);

  const all = states.map((s) => points(s, household));
  const line = all[states.indexOf(state)];
  const steps = stepsIn(line);
  const step = steps.find((s) => s.wages === wages);
  const now = taxAt(line, wages);

  // One scale for every state, so switching state never moves the axis.
  const [min, max] = range(all);
  const bottom = Math.floor(min / 1000) * 1000;
  const top = Math.ceil(max / 1000) * 1000;
  const ticks = [-5000, 0, 5000, 10_000].filter((t) => t >= bottom && t <= top);
  const left = (x: number) => `${(x / MAX) * 100}%`;
  const down = (y: number) => `${((top - y) / (top - bottom)) * 100}%`;

  const wagesAt = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * MAX;
  };
  function read(e: PointerEvent<HTMLDivElement>) {
    const x = wagesAt(e);
    // A jump is one dollar wide, so the pointer snaps to one within 7px.
    const reach = (7 / e.currentTarget.clientWidth) * MAX;
    const near = steps.filter((s) => Math.abs(s.wages - x) < reach).sort((a, b) => Math.abs(a.wages - x) - Math.abs(b.wages - x))[0];
    setWages(near ? near.wages : Math.round(x / 1000) * 1000);
  }
  // Clicking picks the nearest line. Mouse only: a finger is too wide to choose among fifty-one.
  function choose(e: MouseEvent<HTMLDivElement>) {
    if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = wagesAt(e);
    const y = top - ((e.clientY - box.top) / box.height) * (top - bottom);
    const away = all.map((l) => Math.abs(taxAt(l, x) - y));
    const nearest = Math.min(...away);
    if ((nearest / (top - bottom)) * box.height < 12) setState(states[away.indexOf(nearest)]);
  }
  function move(e: KeyboardEvent) {
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = by > 0 ? Math.floor(wages / 1000 + 1) * 1000 : Math.ceil(wages / 1000 - 1) * 1000;
    const between = steps.filter((s) => (by > 0 ? s.wages > wages && s.wages < next : s.wages < wages && s.wages > next));
    const stop = by > 0 ? between[0] : between[between.length - 1];
    setWages(Math.min(MAX, Math.max(0, stop ? stop.wages : next)));
  }

  return (
    <figure className="tc">
      <div className="tc-head">
        <p className="tc-title">{tax.curves.title}</p>
        <div className="tc-households" role="group" aria-label="Household">
          {households.map((h, i) => (
            <button key={h.label} type="button" aria-pressed={i === household} onClick={() => setHousehold(i)}>{h.label}</button>
          ))}
        </div>
      </div>

      <p className="tc-read num" aria-live="polite">
        {households[household].who} in <strong>{place(state)}</strong> earning {money(wages)} <strong>{owes(now)}</strong> in state tax.
        {step && <span> With $1 less in wages: {owes(step.before)}.</span>}
      </p>

      <div className="tc-frame num">
        <div className="tc-plot" role="group" tabIndex={0}
          aria-label={`${names[state]}, state income tax by wages. Left and right arrow keys change the wages.`}
          onPointerMove={read} onPointerDown={read} onClick={choose} onKeyDown={move}>
          <svg viewBox={`0 ${-top} ${MAX} ${top - bottom}`} preserveAspectRatio="none" aria-hidden="true">
            {ticks.map((t) => <line key={t} className={t === 0 ? 'tc-zero' : 'tc-grid'} x1={0} x2={MAX} y1={-t} y2={-t} />)}
            {all.map((l, i) => <path key={states[i]} d={path(l)} />)}
            <path className="tc-on" d={path(line)} />
          </svg>
          <div aria-hidden="true">
            {ticks.map((t) => <span key={t} className="tc-y" style={{ top: down(t) }}>{money(t)}</span>)}
            {[0, 50_000, 100_000, 150_000].map((x) => <span key={x} className="tc-x" data-first={x === 0 || undefined} style={{ left: left(x) }}>{money(x)}{x === 0 && <i> wages</i>}</span>)}
            <span className="tc-hair" style={{ left: left(wages) }} />
            {steps.map((s) => <span key={s.wages} className="tc-step" style={{ left: left(s.wages), top: down((s.before + s.after) / 2) }} />)}
            <span className="tc-dot" style={{ left: left(wages), top: down(now) }} />
            <span className="tc-name" style={{ top: down(line[line.length - 1][1]) }}>{state === 'DC' ? 'D.C.' : names[state]}</span>
          </div>
        </div>
      </div>

      <div className="tc-all" role="group" aria-label="State">
        {states.map((s, i) => (
          <button key={s} type="button" aria-pressed={s === state} aria-label={names[s]} title={names[s]} onClick={() => setState(s)}>
            <svg viewBox={`0 ${-max} ${MAX} ${max - min}`} preserveAspectRatio="none" aria-hidden="true">
              <line className="tc-zero" x1={0} x2={MAX} y1={0} y2={0} />
              <path d={path(all[i])} />
            </svg>
            <span>{s}</span>
          </button>
        ))}
      </div>
      <figcaption>{tax.curves.note}</figcaption>
    </figure>
  );
}
