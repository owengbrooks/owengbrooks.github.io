import { useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import curves from '../../data/salt.json';
import { tax } from '../../data/site';
import { money, names, path, points, states, taxAt, type State } from './TaxCurves';
import './TaxCurves.css';
import './SaltCurves.css';

const MIN = 150_000;
const MAX = 500_000;
const TOP = 9000;
const ticks = [0, 2000, 4000, 6000, 8000];
// Each state stores two lines: federal tax saved, then state income tax.
const saved = states.map((s) => points(curves[s][0]));
const owed = states.map((s) => points(curves[s][1]));
const MOST = Math.max(...saved.flat().map(([, y]) => y));

const left = (x: number) => `${((x - MIN) / (MAX - MIN)) * 100}%`;
const down = (y: number) => `${((TOP - y) / TOP) * 100}%`;

export default function SaltCurves() {
  const [state, setState] = useState<State>('OR');
  const [wages, setWages] = useState(300_000);

  const i = states.indexOf(state);
  const line = saved[i];
  const saving = taxAt(line, wages);
  const bill = taxAt(owed[i], wages);

  const wagesAt = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const box = e.currentTarget.getBoundingClientRect();
    return MIN + Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (MAX - MIN);
  };
  const read = (e: PointerEvent<HTMLDivElement>) => setWages(Math.round(wagesAt(e) / 1000) * 1000);
  // Clicking picks the nearest line. Mouse only: a finger is too wide to choose among them.
  function choose(e: MouseEvent<HTMLDivElement>) {
    if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = wagesAt(e);
    const y = TOP - ((e.clientY - box.top) / box.height) * TOP;
    // Lines lying flat on zero or on the cap sit on top of each other, so there is no nearest one.
    const away = saved.map((l) => {
      const at = taxAt(l, x);
      return at < 1 || at > MOST - 1 ? Infinity : Math.abs(at - y);
    });
    const nearest = Math.min(...away);
    if ((nearest / TOP) * box.height < 12) setState(states[away.indexOf(nearest)]);
  }
  function move(e: KeyboardEvent) {
    const by = e.key === 'ArrowLeft' ? -5000 : e.key === 'ArrowRight' ? 5000 : 0;
    if (!by) return;
    e.preventDefault();
    setWages(Math.min(MAX, Math.max(MIN, wages + by)));
  }

  return (
    <figure className="tc sc">
      <p className="tc-title">{tax.salt.title}</p>
      <div className="tc-read num">
        A single person in{' '}
        <select aria-label="State" value={state} onChange={(e) => setState(e.target.value as State)}>
          {states.map((s) => <option key={s} value={s}>{names[s]}</option>)}
        </select>{' '}
        <span aria-live="polite">
          earning {money(wages)} owes {money(bill)} in state tax and saves{' '}
          <strong>{saving < 1 ? 'nothing' : money(saving)}</strong> in federal tax.
        </span>
      </div>

      <div className="tc-frame num">
        <div className="tc-plot" role="group" tabIndex={0}
          aria-label={`${names[state]}, federal tax saved by wages. Left and right arrow keys change the wages.`}
          onPointerMove={read} onPointerDown={read} onClick={choose} onKeyDown={move}>
          <svg viewBox={`${MIN} ${-TOP} ${MAX - MIN} ${TOP}`} preserveAspectRatio="none" aria-hidden="true">
            {ticks.map((t) => <line key={t} className={t === 0 ? 'tc-zero' : 'tc-grid'} x1={MIN} x2={MAX} y1={-t} y2={-t} />)}
            <line className="sc-cap" x1={MIN} x2={MAX} y1={-MOST} y2={-MOST} />
            {saved.map((l, n) => <path key={states[n]} d={path(l)} />)}
            <path className="tc-on" d={path(line)} />
          </svg>
          <div aria-hidden="true">
            {ticks.map((t) => <span key={t} className="tc-y" style={{ top: down(t) }}>{money(t)}</span>)}
            {[200_000, 300_000, 400_000, 500_000].map((x) => <span key={x} className="tc-x" style={{ left: left(x) }}>{money(x)}{x === 200_000 && <i> wages</i>}</span>)}
            <span className="sc-label" style={{ top: down(MOST) }}>{tax.salt.cap}</span>
            <span className="tc-hair" style={{ left: left(wages) }} />
            <span className="tc-dot" style={{ left: left(wages), top: down(saving) }} />
            <span className="tc-name" style={{ top: down(line[line.length - 1][1]) }}>{state === 'DC' ? 'D.C.' : names[state]}</span>
          </div>
        </div>
      </div>
      <figcaption>{tax.salt.note}</figcaption>
    </figure>
  );
}
