import { useEffect, useRef, type RefObject } from 'react';
import { PLACES, HOODS, RATING_MAX, photoSrc } from '../data/places';
import { closeCard, openStreet, stepPlace, STREETS, useStore } from '../store';
import { SliceIcon } from './icons';

export function ReviewCard({ placeId }: { placeId: string | null }) {
  const body = useRef<HTMLDivElement>(null);
  // keep showing the last place while the panel slides out
  const last = useRef(placeId);
  if (placeId) last.current = placeId;
  const p = PLACES.find(x => x.id === last.current);

  useEffect(() => { if (placeId && body.current) body.current.scrollTop = 0; }, [placeId]);

  const open = !!placeId;
  return (
    <aside className={'panel card' + (open ? ' open' : '')} id="card" inert={!open}>
      {p && <Card p={p} body={body} />}
    </aside>
  );
}

function Card({ p, body }: { p: (typeof PLACES)[number]; body: RefObject<HTMLDivElement | null> }) {
  const i = PLACES.indexOf(p), h = HOODS[p.hood], has = p.rating != null, photos = p.photos.filter(s => s != null);
  const street = useStore().street;
  const filled = has ? Math.round((p.rating! / RATING_MAX) * 5) : 0;
  const photo = (k: number) => photos[k] && <img className="photo" key={photos[k]} src={photoSrc(photos[k])} alt={`Pizza at ${p.name}, photo ${k + 1}`} />;
  return (<>
    <div className="bar">
      <b>{h.name}<small>{h.sub}</small></b>
      <button className="shut" aria-label="Close" onClick={() => closeCard()}>✕</button>
    </div>
    <div className="cardin" ref={body}>
      <h2>{p.name}</h2>
      <p className="addr">{p.address}</p>
      <a className="gmaps" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`} target="_blank" rel="noopener noreferrer">
        Open in Google Maps<span aria-hidden="true"> ↗</span><span className="sr"> (opens in a new tab)</span>
      </a>
      {STREETS.includes(p.id) && !street && <button className="btn primary tostreet" onClick={openStreet}>Step onto the street</button>}
      {has && <div className="score"><b>{p.rating}</b>/{RATING_MAX}<span className="slices" aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <SliceIcon key={k} fill={k < filled} />)}</span></div>}
      {photo(0)}
      {p.review && <><h3>My review</h3><p className="review">{p.review}</p></>}
      {photo(1)}
      {!(has && p.review) && <p className="none">{has ? 'Review coming soon.' : p.review ? 'Rating coming soon.' : 'Rating and review coming soon.'}</p>}
    </div>
    <nav className="bar">
      <button onClick={() => stepPlace(-1)}>← Prev</button>
      <span>{i + 1} of {PLACES.length}</span>
      <button onClick={() => stepPlace(1)}>Next →</button>
    </nav>
  </>);
}
