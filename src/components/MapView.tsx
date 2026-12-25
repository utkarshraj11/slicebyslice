import { useEffect, useRef, useState } from 'react';
import type { MapHandle } from '../air/air';
import { attachMap, mapView, openPlace, focusHood, tapBackground, syncRot, setAway, getState, useStore } from '../store';

const TOD = ['☀ Day', '◐ Dusk'];

/** The map. React renders an empty host and overlay once; the engine (air/air.ts, loaded on demand) owns the canvas, pins and labels. */
export function MapView() {
  const host = useRef<HTMLDivElement>(null), overlay = useRef<HTMLDivElement>(null), map = useRef<MapHandle | null>(null);
  const bar = useRef<HTMLDivElement>(null), barLabel = useRef<HTMLSpanElement>(null), pct = useRef<HTMLSpanElement>(null);
  const [tod, setTod] = useState(0), time = useRef(0), [state, setState] = useState<number | 'ready' | 'failed' | 'nogl'>(0);
  const street = useStore().street, [wanted, setWanted] = useState(!street); // a link straight to a street builds the city only once you leave it
  useEffect(() => { if (!street) setWanted(true); }, [street]);

  useEffect(() => {
    if (!wanted) return;
    if (!document.createElement('canvas').getContext('webgl2')) { setState('nogl'); return; } // the list and the cards still work
    const ctl = new AbortController(); let m: MapHandle | null = null; setState(0);
    import('../air/air').then(a => a.createAir(host.current!, overlay.current!, {
      getView: mapView, onPin: openPlace, onHood: focusHood, onBackground: tapBackground, onRotate: syncRot, onAway: setAway,
      // written straight to the DOM: this runs on camera frames
      onScale: (m, px, z) => { bar.current!.style.width = px.toFixed(1) + 'px'; barLabel.current!.textContent = m >= 1000 ? m / 1000 + ' km' : m + ' m'; pct.current!.textContent = z + '%'; },
    }, getState().rot, { base: import.meta.env.BASE_URL, still: matchMedia('(prefers-reduced-motion: reduce)').matches, signal: ctl.signal, onProgress: k => { if (!ctl.signal.aborted) setState(Math.round(k * 100)); } }))
      .then(h => {
        if (ctl.signal.aborted) return h?.destroy(); if (!h) return;
        const s = getState(); map.current = m = h; attachMap(h); h.setTime(time.current); h.setOverview(s.mode === 'overview'); h.setActivePin(s.curPlace); if (s.mode === 'overview') h.home(0); else h.refit(0); if (s.street) h.pause(true); setState('ready');
      })
      .catch(e => { if (!ctl.signal.aborted) { console.error(e); setState('failed'); } });
    return () => { ctl.abort(); attachMap(null); map.current = null; m?.destroy(); };
  }, [wanted]);

  const nextTod = () => { const k = time.current = (tod + 1) % TOD.length; setTod(k); map.current?.setTime(k); }, ready = state === 'ready';
  return (<>
    <div id="map" className={ready ? 'ready' : ''} ref={host} role="application" aria-label="Map of New York City and Hoboken pizza spots" />
    <div className="overlay" ref={overlay} hidden={!ready} />
    {typeof state === 'number' && <p className="airload" role="status">Building the city… {state}%</p>}
    {state === 'failed' && <p className="nomap" role="alert">The map could not load. Reload the page to try again. Every spot is still in the list.</p>}
    {state === 'nogl' && <p className="nomap" role="alert">The 3D map can’t be drawn in this browser (it needs WebGL). Every spot is still in the list.</p>}
    <div className="mapui" hidden={!ready}>
      <div className="looks"><button className="btn" onClick={nextTod} title="Change the light">{TOD[tod]}</button></div>
      <p className="credits">© OpenStreetMap contributors · NYC Open Data · NJGIN · Mapillary · Wikimedia Commons · <a href={import.meta.env.BASE_URL + 'models/CREDITS.txt'} target="_blank" rel="noreferrer">3D models</a></p>
      <div className="scalebar" aria-hidden="true"><span ref={barLabel} /><div ref={bar} /></div>
      <div className="zoomctl" role="group" aria-label="Zoom">
        <button aria-label="Zoom in" title="Zoom in" onClick={() => map.current?.zoomBy(1 / 1.5)}>+</button>
        <span ref={pct} />
        <button aria-label="Zoom out" title="Zoom out" onClick={() => map.current?.zoomBy(1.5)}>−</button>
      </div>
    </div>
  </>);
}
