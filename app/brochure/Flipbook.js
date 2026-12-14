'use client';
import Link from 'next/link';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {CloseIcon} from '../../lib/ui';

const src = n => `/assets/brochure/page-${String(n).padStart(2, '0')}.jpg`;
const CHEV = d => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

const TURN_MS = 1100;
const DIP = .09; // how far the lifted corner dips while it travels (fraction of the page width)
/* decoded before a turn starts, so no page is ever blank mid-turn */
const ready = new Map();
const load = n => {
  if (!n) return Promise.resolve();
  if (!ready.has(n)) { const im = new Image(); im.src = src(n); ready.set(n, im.decode().catch(() => {})); }
  return ready.get(n);
};
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Keeps the part of a polygon on one side of the line through m with normal n (Sutherland–Hodgman). */
function clip(poly, m, n, keepPositive) {
  const side = p => ((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]) * (keepPositive ? 1 : -1);
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], da = side(a), db = side(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}
const poly = p => (p.length > 2 ? `polygon(${p.map(q => `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`).join(',')})` : 'polygon(0 0,0 0,0 0)');

/* Brochure as a book: the cover sits alone in the centre, then two pages per spread.
   Spread s shows page 2s on the left and 2s+1 on the right (0 = no page).
   A turn peels the page from its top outer corner: the sheet is folded along a moving line,
   the lifted part is mirrored across that line and shows the back of the leaf. */
export default function Flipbook({pages, pdf}) {
  const last = Math.floor(pages / 2);
  const L = s => (s > 0 && 2 * s <= pages ? 2 * s : 0);
  const R = s => (2 * s + 1 <= pages ? 2 * s + 1 : 0);
  const [s, setS] = useState(0);
  // {to, dir, phase} while a page is turning. phase: 'prep' (turning page drawn over the old spread, nothing moves yet),
  // 'run' (animating), 'land' (turned page lies flat on the new page, about to be removed)
  const [flip, setFlip] = useState(null);
  const book = useRef(null), front = useRef(null), flap = useRef(null), flapIn = useRef(null), fold = useRef(null), cast = useRef(null);

  const queued = useRef(0), busy = useRef(false);
  const turn = dir => {
    // a click during a turn is remembered and played right after it, instead of being lost
    if (busy.current) { queued.current = dir; return; }
    const to = s + dir;
    if (to < 0 || to > last) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setS(to);
    busy.current = true;
    const pics = [L(to), R(to), dir > 0 ? R(s) : L(s)];
    Promise.race([Promise.all(pics.map(load)), new Promise(r => setTimeout(r, 450))]).then(() => setFlip({from: s, to, dir, phase: 'prep'}));
  };
  useEffect(() => {
    if (flip) return;
    busy.current = false;
    const q = queued.current; queued.current = 0;
    if (q) turn(q);
  }, [flip, s]);

  /* Every swap of a page image happens while another, already painted layer covers it, so nothing can flash:
     prep  -> the turning page (front) is painted exactly over the old page; two frames later the page under it is swapped
     run   -> the fold animates
     land  -> the turned page lies flat over the page it landed on; that page is swapped under it, two frames later it goes */
  const key = flip ? flip.to + ':' + flip.dir : '';
  useLayoutEffect(() => {
    if (!flip) return;
    const w = book.current.clientWidth / 2, h = book.current.clientHeight;
    const page = [[0, 0], [w, 0], [w, h], [0, h]];
    let raf, t0, dead = false;
    // which flat pages lie under the turn (a missing one is the empty table beside a cover)
    const fwdT = flip.dir > 0;
    const hasL = fwdT ? L(flip.from) : L(flip.to), hasR = fwdT ? R(flip.to) : R(flip.from);
    const pose = t => {
      const a = Math.PI * ease(t);
      // keep what is visible centred, frame by frame, so no empty gap opens beside a lone cover
      const own = w * (1 + Math.cos(a)) / 2, other = Math.max(0, -w * Math.cos(a));
      const lx = fwdT ? (hasL ? w : other) : (hasL ? w : own), rx = fwdT ? (hasR ? w : own) : (hasR ? w : other);
      book.current.style.transform = `translateX(${((lx - rx) / 2).toFixed(1)}px)`;
      const P = [w * Math.cos(a), DIP * w * Math.sin(a)];           // where the lifted corner is now
      const dx = w - P[0], dy = -P[1], d = Math.hypot(dx, dy);
      // at the very start the fold has no direction yet: the page is still flat, nothing is lifted
      if (d < .5) {
        front.current.style.clipPath = 'none'; flapIn.current.style.clipPath = 'polygon(0 0,0 0,0 0)';
        cast.current.style.opacity = 0; fold.current.style.opacity = 0;
        return;
      }
      const n = [dx / d, dy / d];                                  // fold normal, pointing at the lifted side
      const m = [(w + P[0]) / 2, P[1] / 2];                        // a point on the fold line
      const k = 2 * (m[0] * n[0] + m[1] * n[1]), ang = Math.atan2(n[1], n[0]) * 180 / Math.PI;
      front.current.style.clipPath = poly(clip(page, m, n, false));
      flapIn.current.style.clipPath = poly(clip(page, m, n, true));
      // mirror the lifted part across the fold line
      flap.current.style.transform = `matrix(${1 - 2 * n[0] * n[0]},${-2 * n[0] * n[1]},${-2 * n[0] * n[1]},${1 - 2 * n[1] * n[1]},${k * n[0]},${k * n[1]})`;
      const strip = `translate(${m[0]}px,${m[1]}px) rotate(${ang}deg) translate(0,-50%)`;
      fold.current.style.transform = strip; fold.current.style.width = Math.max(d / 2, 1) + 'px';
      cast.current.style.transform = strip; cast.current.style.width = Math.max(d * .22, 1) + 'px';
      cast.current.style.opacity = Math.sin(a);
      // the crease shading fades out as the page lands, so the landed page matches the page under it exactly
      fold.current.style.opacity = Math.sin(a);
    };
    const after2 = fn => { raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { if (!dead) fn(); }); }); };
    const done = () => { if (dead) return; dead = true; setS(flip.to); setFlip(null); };
    const land = () => {
      setS(flip.to);
      setFlip(f => f && {...f, phase: 'land'});
      after2(() => { dead = true; setFlip(null); });
    };
    const frame = now => {
      if (dead) return;
      t0 ??= now;
      const t = Math.min(1, (now - t0) / TURN_MS);
      pose(t);
      if (t < 1) raf = requestAnimationFrame(frame); else land();
    };
    pose(0);
    after2(() => { setFlip(f => f && {...f, phase: 'run'}); raf = requestAnimationFrame(frame); });
    // if frames stop coming (hidden tab), finish the turn anyway
    const safety = setTimeout(done, TURN_MS + 900);
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(safety); };
  }, [key]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  // warm the neighbouring spreads so a turn never shows a blank page
  useEffect(() => {
    [s + 1, s - 1, s + 2].forEach(k => { if (k >= 0 && k <= last) { load(L(k)); load(R(k)); } });
  }, [s]);

  // plain functions, not components: the page images keep their DOM nodes across renders (no re-decode, no flicker)
  const img = (n, flipX) => n > 0 && <img key={n} src={src(n)} alt="" draggable="false" decoding="sync" style={flipX ? {transform: 'scaleX(-1)'} : undefined} />;
  const pg = (n, side) => <div className={'fb-pg ' + side + (n ? '' : ' none')}>{n > 0 && <img key={n} src={src(n)} alt={`Brochure page ${n}`} draggable="false" decoding="sync" />}</div>;
  const fwd = flip && flip.dir > 0, back = flip && flip.dir < 0;
  const ph = flip ? flip.phase : '';
  // the page the turn uncovers is swapped once the turning page covers it; the page it lands on, once it lies on it
  const under = {l: back && ph !== 'prep' || fwd && ph === 'land' ? L(flip.to) : L(s), r: fwd && ph !== 'prep' || back && ph === 'land' ? R(flip.to) : R(s)};
  const view = flip ? flip.to : s; // where the book is heading: a lone cover / last page slides to the centre
  const shift = !L(view) ? -25 : !R(view) ? 25 : 0;
  // at rest the book is placed here; during a turn the frame loop moves it in step with the page
  useLayoutEffect(() => { if (!flip) book.current.style.transform = `translateX(${shift}%)`; });
  const label = [L(view), R(view)].filter(Boolean).join('–');

  return (
    <div className="fb-stage">
      <Link className="close fb-x" href="/home" aria-label="Close brochure">{CloseIcon}</Link>
      <div className="fb">
        <div className="fb-in" ref={book}>
          {/* under the turning page: the side it leaves already shows the next spread */}
          {under.l > 0 && <i className="fb-sh l" />}
          {under.r > 0 && <i className="fb-sh r" />}
          {pg(under.l, 'l')}
          {pg(under.r, 'r')}
          {/* a backward turn is the forward turn mirrored about the spine */}
          {flip && <div className="fb-turn-clip"><div className={'fb-turn' + (back ? ' prev' : '')}>
            <div className="fb-cast-box"><i className="fb-cast" ref={cast} /></div>
            <div className="fb-front" ref={front}>{img(fwd ? R(flip.from) : L(flip.from), back)}</div>
            <div className="fb-flap" ref={flap}>
              <div className="fb-flap-in" ref={flapIn}>{img(fwd ? L(flip.to) : R(flip.to), fwd)}<i className="fb-spine" /><i className="fb-fold" ref={fold} /></div>
            </div>
          </div></div>}
          <button className="fb-hit l" type="button" tabIndex={-1} aria-hidden="true" onClick={() => turn(-1)} />
          <button className="fb-hit r" type="button" tabIndex={-1} aria-hidden="true" onClick={() => turn(1)} />
        </div>
        <button className="fb-arrow l" type="button" aria-label="Previous pages" disabled={view === 0} onClick={() => turn(-1)}>{CHEV('M10 3L5 8l5 5')}</button>
        <button className="fb-arrow r" type="button" aria-label="Next pages" disabled={view === last} onClick={() => turn(1)}>{CHEV('M6 3l5 5-5 5')}</button>
      </div>
      <div className="fb-foot">
        <span aria-live="polite">Page {label} / {pages}</span>
        {pdf && <a href={pdf} target="_blank" rel="noopener">Open PDF in a new tab ↗</a>}
      </div>
    </div>
  );
}
