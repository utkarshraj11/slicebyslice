import { PLACES, HOODS, HOOD_ORDER, type Place } from '../data/places';
import { closeList, openPlace, setListBy, type State } from '../store';

/** The street is enough where the group says the rest; elsewhere the neighborhood goes with it. A place without a rating shows none. */
function Item({ p, rank, hood }: { p: Place; rank?: number; hood?: boolean }) {
  const street = p.address.split(',')[0];
  return (
    <button className="item" onClick={() => openPlace(p.id)}>
      {rank != null && <span className="rk">{rank}</span>}
      <span className="nm">{p.name}<small>{hood ? `${street}, ${HOODS[p.hood].name}` : street}</small></span>
      {p.rating != null && <span className="bd">{p.rating}</span>}
    </button>
  );
}

const Group = ({ name, sub, places }: { name: string; sub?: string; places: Place[] }) => (
  <section className="grp">
    <h3>{name}{sub && <small>{sub}</small>}</h3>
    {places.map(p => <Item key={p.id} p={p} hood={!sub} />)}
  </section>
);

export function ListPanel({ open, by }: { open: boolean; by: State['listBy'] }) {
  const rated = PLACES.filter(p => p.rating != null).sort((a, b) => b.rating! - a.rating!);
  const unrated = PLACES.filter(p => p.rating == null);
  return (
    <aside className={'panel list' + (open ? ' open' : '')} id="list" inert={!open}>
      <h2 className="sr">All {PLACES.length} spots</h2>
      <div className="bar">
        <button aria-pressed={by === 'hood'} onClick={() => setListBy('hood')}>By neighborhood</button>
        <button aria-pressed={by === 'rank'} onClick={() => setListBy('rank')}>By rating</button>
        <button className="shut" aria-label="Close" onClick={() => closeList()}>✕</button>
      </div>
      <div className="rows" key={by /* switching starts at the top again */}>
        {by === 'hood'
          ? HOOD_ORDER.map(id => <Group key={id} name={HOODS[id].name} sub={HOODS[id].sub} places={PLACES.filter(p => p.hood === id)} />)
          : <>
            {rated.length ? rated.map((p, k) => <Item key={p.id} p={p} rank={k + 1} hood />) : <p>The ranking appears here once ratings are in.</p>}
            {unrated.length > 0 && <Group name="Not rated yet" places={unrated} />}
          </>}
      </div>
    </aside>
  );
}
