import { useEffect, useRef, useState } from 'react';
import { createMap, type MapHandle } from '../world/map';
import { attachMap, mapView, openPlace, focusHood, tapBackground, syncRot, getState } from '../store';

const TOD = ['☀ Day', '◐ Dusk', '☾ Night'];
const STYLES = ['▦ Pixel', '✎ Sketch'];

/** The map. React renders an empty host and overlay once; the engine (world/map.ts) owns the canvas, pins and labels. */
export function MapView() {
  const host = useRef<HTMLDivElement>(null), overlay = useRef<HTMLDivElement>(null);
  const [tod, setTod] = useState(0), [style, setStyle] = useState(0); // Pixel, Day on every screen
  const map = useRef<MapHandle | null>(null), bar = useRef<HTMLDivElement>(null), barLabel = useRef<HTMLSpanElement>(null), pct = useRef<HTMLSpanElement>(null);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let m: MapHandle;
    try { m = createMap(host.current!, overlay.current!, {
      getView: mapView,
      onPin: openPlace,
      onHood: focusHood,
      onBackground: tapBackground,
      onRotate: syncRot,
      // written straight to the DOM: this runs on camera frames
      onScale: (m, px, z) => {
        bar.current!.style.width = px.toFixed(1) + 'px';
        barLabel.current!.textContent = m >= 1000 ? m / 1000 + ' km' : m + ' m';
        pct.current!.textContent = z + '%';
      },
    }, getState().rot); } catch (e) { console.error(e); setFailed(true); return; } // no WebGL: the list and the cards still work
    map.current = m;
    const s = getState();
    m.setOverview(s.mode === 'overview');
    m.setActivePin(s.curPlace);
    m.setStyle(style);
    attachMap(m);
    return () => { attachMap(null); map.current = null; m.destroy(); };
  }, []);

  const nextTod = () => { const k = (tod + 1) % TOD.length; setTod(k); map.current?.setTime(k); };
  const nextStyle = () => { const k = (style + 1) % STYLES.length; setStyle(k); map.current?.setStyle(k); };
  return (<>
    <div id="map" ref={host} role="application" aria-label="Isometric map of New York City and Hoboken pizza spots" />
    <div className="overlay" ref={overlay} />
    {failed ? <p className="nomap" role="alert">The 3D map can’t be drawn in this browser (it needs WebGL). Every spot is still in the list.</p> : <>
    <div className="looks" role="group" aria-label="Look">
      <button onClick={nextStyle} title="Switch between pixel art and a hand-drawn sketch">{STYLES[style]}</button>
      <button onClick={nextTod} title="Change the light">{TOD[tod]}</button>
    </div>
    {/* the real rows show in both styles; the real context and its aerial roofs only in Sketch */}
    <p className="credits">© OpenStreetMap contributors · NYC Open Data · NJGIN · Mapillary · Wikimedia Commons{style === 1 && ' · NYS ITS / NJOGIS aerials'}</p>
    <div className="scalebar" aria-hidden="true"><span ref={barLabel} /><div ref={bar} /></div>
    <div className="zoomctl" role="group" aria-label="Zoom">
      <button aria-label="Zoom in" title="Zoom in" onClick={() => map.current?.zoomBy(1 / 1.5)}>+</button>
      <span ref={pct} />
      <button aria-label="Zoom out" title="Zoom out" onClick={() => map.current?.zoomBy(1.5)}>−</button>
    </div>
    </>}
  </>);
}
