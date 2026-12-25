import { useEffect, useRef, useState } from 'react';
import { closeStreet, pauseMap } from '../store';
import { PLACES } from '../data/places';
import type { StreetHandle } from '../street/street';

/** Inside a pizzeria, with its street outside the window. The scene (and its download) only loads when it is opened. */
export function StreetView({ id }: { id: string }) {
  const name = PLACES.find(p => p.id === id)!.name, host = useRef<HTMLDivElement>(null), street = useRef<StreetHandle | null>(null), [pct, setPct] = useState(0), [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    const ctl = new AbortController();
    import('../street/street').then(m => m.createStreet(host.current!, id, {
      base: import.meta.env.BASE_URL, still: matchMedia('(prefers-reduced-motion: reduce)').matches, signal: ctl.signal,
      onProgress: k => { if (!ctl.signal.aborted) setPct(Math.round(k * 100)); }, onReady: () => { setState('ready'); pauseMap(true); },
      aside: () => (innerWidth > 760 ? 412 : 0),
    })).then(r => { if (ctl.signal.aborted) r?.destroy(); else street.current = r; }).catch(e => { if (!ctl.signal.aborted) { console.error(e); setState('failed'); } });
    return () => { ctl.abort(); street.current?.destroy(); street.current = null; pauseMap(false); };
  }, [id]);
  return (
    <div className={'street ' + state}>
      <div className="streethost" ref={host} role="application" aria-label={`Inside ${name}. Drag or use the arrow keys to look around.`} />
      {state !== 'ready' && <div className="streetload" role="status">{state === 'failed' ? 'The shop could not load. Go back to the map and try again.' : `Stepping inside… ${pct}%`}</div>}
      <button className="btn streetback" onClick={closeStreet}>← Back to the map</button>
      {state === 'ready' && <div className="streethint">Drag to look around</div>}
      <p className="streetcredits">Buildings: NYC Open Data · textures and sky: ambientCG, Poly Haven (CC0) · wall pictures and shops other than {name} are invented</p>
    </div>
  );
}
