import { useState } from 'preact/hooks';
import type { Audience, Clique, Kind, Person, Place, Ring, TripMode } from '../data/types';
import { go, useApp, useLoad } from '../lib/store';
import { addDays, at, fromDate, isoDate, startOfDay, weekdayShort } from '../lib/time';
import { audienceNote } from '../ui/audience';
import { ErrorNote, Spinner } from '../ui/bits';
import { AudiencePicker } from '../ui/AudiencePicker';

const KINDS: { id: Kind; name: string; note: string }[] = [
  { id: 'hangout', name: 'Hangout', note: 'Small, with a friend or a clique. You know when.' },
  { id: 'plan', name: 'Plan', note: 'Not sure when yet? Everyone taps the times they are free.' },
  { id: 'event', name: 'Event', note: 'Bigger, maybe public. People can find it and bring friends.' },
  { id: 'trip', name: 'Trip', note: 'Going somewhere together. Share a train, or offer seats in your car.' },
];

const MODES: [TripMode, string][] = [['train', 'Train'], ['car', 'Car'], ['bike', 'Bike'], ['walk', 'Walk']];

type DayChoice = 'next-week' | 'weekend' | 'next-7';

function planDays(choice: DayChoice): string[] {
  const today = startOfDay(new Date());
  if (choice === 'next-7') return [1, 2, 3, 4, 5, 6, 7].map((i) => isoDate(addDays(today, i)));
  if (choice === 'weekend') {
    let d = addDays(today, 1);
    while (d.getDay() !== 5) d = addDays(d, 1);
    return [0, 1, 2].map((i) => isoDate(addDays(d, i)));
  }
  let d = addDays(today, 1);
  while (d.getDay() !== 1) d = addDays(d, 1);
  return [0, 1, 2, 3, 4].map((i) => isoDate(addDays(d, i)));
}

export function NewThing() {
  const { backend, features } = useApp();
  const data = useLoad(() => Promise.all([backend.people(), backend.rings(), backend.cliques(), backend.me(), backend.places()]), []);
  if (data.error) return <ErrorNote error={data.error} retry={data.reload} />;
  if (!data.data) return <Spinner />;
  if (!features.events) {
    return (
      <div>
        <h1 class="title">Not yet on this server</h1>
        <p class="muted">{backend.serverName} doesn't have Click's hangouts and events yet. Once it's updated, you can make them here.</p>
        <a class="btn btn-sand" href="#/">Back to this week</a>
      </div>
    );
  }
  const [people, rings, cliques, me, places] = data.data;
  return <Form people={people.filter((p) => p.id !== me.id)} rings={rings} cliques={cliques} places={places.all} />;
}

function Form({ people, rings, cliques, places }: { people: Person[]; rings: Ring[]; cliques: Clique[]; places: Place[] }) {
  const { backend, features, toast } = useApp();
  const first = location.hash.includes('trip') && features.trips ? 'trip' : 'hangout';
  const [kind, setKind] = useState<Kind>(first);
  const [from, setFrom] = useState('');
  const [mode, setMode] = useState<TripMode>('train');
  const [seats, setSeats] = useState(3);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(isoDate(addDays(new Date(), 1)));
  const [time, setTime] = useState('19:00');
  const [endTime, setEndTime] = useState('');
  const [days, setDays] = useState<DayChoice>('next-week');
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<Audience>({ kind: 'invite', personIds: [] });
  const [bring, setBring] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const kinds = KINDS.filter((k) => (k.id !== 'plan' || features.plans) && (k.id !== 'trip' || features.trips));
  const isTrip = kind === 'trip';

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!title.trim()) return setProblem('Give it a name, so people know what it is.');
    if (audience.kind === 'invite' && audience.personIds.length === 0) return setProblem('Pick at least one person to invite.');
    if (audience.kind === 'clique' && !audience.cliqueId) return setProblem('Pick which clique.');
    if (kind !== 'plan' && !date) return setProblem('Pick a day.');
    if (isTrip && (!from.trim() || !place.trim())) return setProblem('Say where you leave from and where you are going.');
    setProblem('');
    setBusy(true);
    try {
      const g = await backend.create({
        kind, title: title.trim(), description: description.trim() || undefined, place: place.trim() || undefined, audience,
        start: kind === 'plan' ? undefined : at(date, time || '12:00'),
        end: kind !== 'plan' && endTime ? at(date, endTime) : undefined,
        bring: bring.map((b) => b.trim()).filter(Boolean),
        plan: kind === 'plan' ? { days: planDays(days) } : undefined,
        trip: isTrip ? { from: from.trim(), mode, seats: mode === 'car' ? seats : undefined } : undefined,
      });
      toast(kind === 'plan' ? 'Plan sent. Now pick your own free times.' : 'Made. The people you chose can see it now.');
      go(kind === 'plan' ? `#/plan/${g.id}` : `#/event/${g.id}`);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <h1 class="title">What are you making?</h1>
      <div class="stack" role="radiogroup" aria-label="Kind">
        {kinds.map((k) => (
          <button type="button" role="radio" aria-checked={kind === k.id} key={k.id} class={`choice ${kind === k.id ? 'on' : ''}`} onClick={() => setKind(k.id)}>
            <span class="card-title">{k.name}</span>
            <span class="muted small">{k.note}</span>
          </button>
        ))}
      </div>

      <label class="label" for="title">Name it</label>
      <input id="title" class="input" value={title} onInput={(e) => setTitle(e.currentTarget.value)} placeholder={kind === 'event' ? 'Repair café, winter edition' : isTrip ? 'Day trip to Ghent' : 'Pancakes on Sunday?'} maxLength={120} />

      {kind === 'plan' ? (
        <>
          <div class="label">Which days could work?</div>
          <div class="chips">
            {([['next-week', 'Next week'], ['weekend', 'The weekend'], ['next-7', 'The next 7 days']] as [DayChoice, string][]).map(([id, label]) => (
              <button type="button" key={id} class={`pill ${days === id ? 'on' : ''}`} aria-pressed={days === id} onClick={() => setDays(id)}>{label}</button>
            ))}
          </div>
          <p class="muted small">{planDays(days).map((d) => `${weekdayShort(fromDate(d))} ${fromDate(d).getDate()}`).join(', ')}. Lunch, afternoon and evening for each.</p>
        </>
      ) : (
        <div class="row three">
          <div>
            <label class="label" for="date">Day</label>
            <input id="date" class="input" type="date" value={date} min={isoDate(new Date())} onInput={(e) => setDate(e.currentTarget.value)} />
          </div>
          <div>
            <label class="label" for="time">{isTrip ? 'Leaving at' : 'From'}</label>
            <input id="time" class="input" type="time" value={time} onInput={(e) => setTime(e.currentTarget.value)} />
          </div>
          <div>
            <label class="label" for="end">{isTrip ? 'Back' : 'Until'} <span class="muted small">(optional)</span></label>
            <input id="end" class="input" type="time" value={endTime} onInput={(e) => setEndTime(e.currentTarget.value)} />
          </div>
        </div>
      )}

      {isTrip && (
        <>
          <div class="label">How are you going?</div>
          <div class="chips" role="radiogroup" aria-label="How are you going?">
            {MODES.map(([id, label]) => (
              <button type="button" role="radio" key={id} class={`pill ${mode === id ? 'on' : ''}`} aria-checked={mode === id} onClick={() => setMode(id)}>{label}</button>
            ))}
          </div>
          {mode === 'car' && (
            <>
              <label class="label" for="seats">Free seats in your car</label>
              <input id="seats" class="input short" type="number" min={1} max={8} value={seats} onInput={(e) => setSeats(Math.max(1, Math.min(8, Number(e.currentTarget.value) || 1)))} />
              <p class="muted small">People who can see the trip can take a seat, until it's full.</p>
            </>
          )}
          <label class="label" for="from">Leaving from</label>
          <input id="from" class="input" value={from} onInput={(e) => setFrom(e.currentTarget.value)} placeholder={mode === 'train' ? 'Leuven station, platform 6' : 'In front of my place'} />
        </>
      )}

      <label class="label" for="place">{isTrip ? 'Going to' : <>Where <span class="muted">(optional)</span></>}</label>
      <input id="place" class="input" list="known-places" value={place} onInput={(e) => setPlace(e.currentTarget.value)} placeholder={isTrip ? 'Ghent' : 'My place, the park, Café Belge…'} />
      <datalist id="known-places">
        {(audience.kind === 'clique' ? cliques.find((c) => c.id === audience.cliqueId)?.spots ?? [] : []).filter((sp) => !places.some((p) => p.id === sp.placeId)).map((sp) => <option key={sp.id} value={sp.name} />)}
        {places.map((p) => <option key={p.id} value={p.name} />)}
      </datalist>

      <label class="label" for="desc">Anything to add? <span class="muted">(optional)</span></label>
      <textarea id="desc" class="input" rows={3} value={description} onInput={(e) => setDescription(e.currentTarget.value)} />

      <div class="label">Who can see it</div>
      <AudiencePicker value={audience} onChange={setAudience} people={people} rings={rings} cliques={cliques} allowPublic={kind === 'event'} />
      <p class="muted small">{audienceNote(audience, cliques)}</p>

      {features.bringLists && kind !== 'plan' && (
        <>
          <div class="label">Things to bring <span class="muted">(optional)</span></div>
          {bring.map((b, i) => (
            <div class="row" key={i}>
              <label class="sr-only" for={`bring-${i}`}>Thing {i + 1}</label>
              <input id={`bring-${i}`} class="input" value={b} onInput={(e) => setBring(bring.map((x, j) => (j === i ? e.currentTarget.value : x)))} placeholder="Snacks" />
              <button type="button" class="btn btn-ghost" aria-label={`Remove ${b || 'this thing'}`} onClick={() => setBring(bring.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" class="btn btn-ghost" onClick={() => setBring([...bring, ''])}>+ Add a thing</button>
        </>
      )}

      {problem && <p class="problem" role="alert">{problem}</p>}
      <button class="btn btn-coral wide" disabled={busy}>{busy ? 'Making it…' : `Make this ${kind}`}</button>
      {features.places && <p class="muted small center">Just letting people know where you'll be? <a href="#/where">Say where you'll be</a> instead.</p>}
    </form>
  );
}
