import { useEffect, useRef } from 'react';
import { PLACES } from './data/places';
import {
  useStore, getState, onHashChange, back, stepPlace,
  showOverview, toggleList, rotate, panMap,
} from './store';
import { MapView } from './components/MapView';
import { ReviewCard } from './components/ReviewCard';
import { ListPanel } from './components/ListPanel';
import { HoodBar } from './components/HoodBar';
import { Grain } from './components/Grain';
import { StreetView } from './components/StreetView';
import { ChevronIcon } from './components/icons';

export default function App() {
  const s = useStore();

  // address changes + keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back();
      if (getState().street) return; // the street scene has its own keys
      if (getState().curPlace && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) stepPlace(e.key === 'ArrowRight' ? 1 : -1);
      else if (e.key.startsWith('Arrow') && !(e.target instanceof HTMLInputElement)) {
        const d = 80, k = e.key.slice(5);
        panMap(k === 'Left' ? d : k === 'Right' ? -d : 0, k === 'Up' ? d : k === 'Down' ? -d : 0);
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !(e.target instanceof HTMLInputElement)) {
        if (e.key === 'q' || e.key === 'Q') rotate(1);
        if (e.key === 'e' || e.key === 'E') rotate(-1);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    document.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('hashchange', onHashChange); document.removeEventListener('keydown', onKey); };
  }, []);

  // "Whole map" leads back to the opening view, so it shows only away from it; hiding, it hands the keyboard's focus to its neighbour
  const held = useRef(false), list = useRef<HTMLButtonElement>(null), home = s.mode === 'overview' && !s.away;
  useEffect(() => { if (home && held.current) { held.current = false; list.current!.focus(); } }, [home]);

  const cls = ['app', s.mode !== 'overview' && 'zoomed', s.curPlace && 'panel-open', s.street && 'in-street'].filter(Boolean).join(' ');
  return (
    <div className={cls}>
      <MapView />
      {s.street && <StreetView key={s.curPlace} id={s.curPlace!} />}
      <Grain />

      <header>
        <h1>Slice by Slice</h1>
        <p>{PLACES.length} pizzerias in NYC and Hoboken. Pick a pin to read my review.</p>
      </header>

      <div className="controls">
        <button className="btn" hidden={home} onClick={showOverview} onFocus={() => { held.current = true; }} onBlur={e => { held.current = !!e.currentTarget.hidden; /* browsers drop the focus of a button that hides */ }}>Whole map</button>
        <button className="btn" ref={list} aria-expanded={s.listOpen} aria-controls="list" onClick={toggleList}>All {PLACES.length} spots<ChevronIcon /></button>
      </div>

      <div className="hint">Drag to turn · scroll to zoom · click a place to fly there</div>
      <HoodBar hood={s.mode === 'hood' ? s.curHood : null} curPlace={s.curPlace} />
      <ReviewCard placeId={s.curPlace} />
      <ListPanel open={s.listOpen} by={s.listBy} />
    </div>
  );
}
