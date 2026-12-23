import { useEffect, useRef, useState } from 'react';
import { closeStreet, pauseMap } from '../store';
import type { StreetHandle } from '../street/street';

/** The realistic street outside a pizzeria: look around from across the street, or step inside. The scene (and its download) only loads when it is opened. */
export function StreetView() {
  const host = useRef<HTMLDivElement>(null), street = useRef<StreetHandle | null>(null), [inside, setInside] = useState(false), [pct, setPct] = useState(0), [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    const ctl = new AbortController();
    import('../street/street').then(m => m.createStreet(host.current!, {
      base: import.meta.env.BASE_URL, still: matchMedia('(prefers-reduced-motion: reduce)').matches, signal: ctl.signal,
      onProgress: k => { if (!ctl.signal.aborted) setPct(Math.round(k * 100)); }, onReady: () => { setState('ready'); pauseMap(true); },
      onInside: setInside, aside: () => (innerWidth > 760 ? 412 : 0),
    })).then(r => { if (ctl.signal.aborted) r?.destroy(); else street.current = r; }).catch(e => { if (!ctl.signal.aborted) { console.error(e); setState('failed'); } });
    return () => { ctl.abort(); street.current?.destroy(); street.current = null; pauseMap(false); };
  }, []);
  return (
    <div className={'street ' + state}>
      <div className="streethost" ref={host} role="application" aria-label="The street outside. Drag or use the arrow keys to look around." />
      {state !== 'ready' && <div className="streetload" role="status">{state === 'failed' ? 'The street could not load. Go back to the map and try again.' : `Walking over… ${pct}%`}</div>}
      <button className="btn streetback" onClick={closeStreet}>← Back to the map</button>
      {state === 'ready' && <button className="btn primary streetdoor" onClick={() => street.current?.go(!inside)}>{inside ? 'Step outside' : 'Step inside'}</button>}
      {state === 'ready' && <div className="streethint">{inside ? 'Drag to look around' : 'Drag to look around · click Joe’s to step inside'}</div>}
      <p className="streetcredits">Buildings and trees: NYC Open Data · textures and sky: ambientCG, Poly Haven (CC0) · shops other than Joe’s are invented</p>
    </div>
  );
}
