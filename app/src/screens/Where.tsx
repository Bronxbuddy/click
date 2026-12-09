import { useState } from 'preact/hooks';
import type { Audience, Clique, Person, Place, Presence, Ring } from '../data/types';
import { go, useApp, useLoad } from '../lib/store';
import { addDays, at, clock, dayLabel, isoDate } from '../lib/time';
import { audienceLabel, audienceNote } from '../ui/audience';
import { AudiencePicker } from '../ui/AudiencePicker';
import { Back, ErrorNote, Spinner } from '../ui/bits';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "I'll be at…": say where you'll be, for a while. Nothing is tracked, and it ends by itself. */
export function Where() {
  const { backend, me, features } = useApp();
  const data = useLoad(() => Promise.all([backend.people(), backend.rings(), backend.cliques(), backend.places(), backend.presences()]), []);
  if (!features.places) {
    return (
      <div>
        <Back />
        <h1 class="title">Not yet on this server</h1>
        <p class="muted">{backend.serverName} can't share where you'll be yet. Once it's updated, you can do it here.</p>
      </div>
    );
  }
  if (data.error) return <><Back /><ErrorNote error={data.error} retry={data.reload} /></>;
  if (!data.data) return <Spinner />;
  const [people, rings, cliques, places, presences] = data.data;
  return (
    <div>
      <Back />
      <h1 class="title">Say where you'll be</h1>
      <p class="muted lead">Going to work at a café, or be at the park this afternoon? Tell the people you pick, so they can drop by. Click doesn't track where you are: it only shows what you type here, and it disappears by itself when the time is up.</p>
      <WhereForm people={people.filter((p) => p.id !== me.id)} rings={rings} cliques={cliques} places={places.all} />
      <Mine presences={presences.filter((p) => p.personId === me.id)} cliques={cliques} people={new Map(people.map((p) => [p.id, p]))} reload={data.reload} />
      <Places places={places.all} followed={places.followed} reload={data.reload} />
    </div>
  );
}

function WhereForm({ people, rings, cliques, places }: { people: Person[]; rings: Ring[]; cliques: Clique[]; places: Place[] }) {
  const { backend, toast } = useApp();
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0);
  const preset = decodeURIComponent(location.hash.split('/')[2] ?? '');
  const [place, setPlace] = useState(places.find((p) => p.id === preset)?.name ?? '');
  const [day, setDay] = useState(isoDate(now));
  const [from, setFrom] = useState(hhmm(now));
  const [until, setUntil] = useState(hhmm(new Date(now.getTime() + 2 * 3600_000)));
  const [note, setNote] = useState('');
  const [audience, setAudience] = useState<Audience>({ kind: 'invite', personIds: [] });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const chosen = audience.kind === 'clique' ? cliques.find((c) => c.id === audience.cliqueId) : undefined;
  const spotsOf = chosen?.spots ?? [];
  const cliqueName = chosen?.name ?? '';
  // a private spot belongs to its clique: it may only be shared with that clique
  const privateSpot = cliques.flatMap((c) => (c.spots ?? []).filter((sp) => sp.private).map((sp) => ({ sp, c }))).find(({ sp }) => sp.name.toLowerCase() === place.trim().toLowerCase());

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!place.trim()) return setProblem('Say where you will be.');
    if (privateSpot && !(audience.kind === 'clique' && audience.cliqueId === privateSpot.c.id)) return setProblem(`${privateSpot.sp.name} is a private spot of ${privateSpot.c.name}. Pick ${privateSpot.c.name} under "Who can see it" to share it.`);
    if (audience.kind === 'invite' && audience.personIds.length === 0) return setProblem('Pick at least one person who can see it.');
    if (audience.kind === 'clique' && !audience.cliqueId) return setProblem('Pick which clique.');
    const start = at(day, from);
    // "until 01:00" after "from 22:00" means the next night
    let end = at(day, until);
    if (end <= start) end = at(isoDate(addDays(new Date(start), 1)), until);
    setProblem('');
    setBusy(true);
    try {
      await backend.sayWhere({ place: place.trim(), from: start, until: end, note: note.trim() || undefined, audience });
      toast(`Shared. It ends by itself at ${clock(new Date(end))}.`);
      go('#/');
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate class="card">
      <label class="label" for="where-place">Where</label>
      <input id="where-place" class="input" list="where-places" value={place} onInput={(e) => setPlace(e.currentTarget.value)} placeholder="Café Belge, the library, Ladeuzeplein…" maxLength={120} />
      <datalist id="where-places">{places.map((p) => <option key={p.id} value={p.name} />)}</datalist>

      <div class="row three">
        <div>
          <label class="label" for="where-day">Day</label>
          <input id="where-day" class="input" type="date" value={day} min={isoDate(new Date())} onInput={(e) => setDay(e.currentTarget.value)} />
        </div>
        <div>
          <label class="label" for="where-from">From</label>
          <input id="where-from" class="input" type="time" value={from} onInput={(e) => setFrom(e.currentTarget.value)} />
        </div>
        <div>
          <label class="label" for="where-until">Until</label>
          <input id="where-until" class="input" type="time" value={until} onInput={(e) => setUntil(e.currentTarget.value)} />
        </div>
      </div>

      <label class="label" for="where-note">A short note <span class="muted">(optional)</span></label>
      <input id="where-note" class="input" value={note} onInput={(e) => setNote(e.currentTarget.value)} placeholder="Come say hi, I'm by the window" maxLength={140} />

      <div class="label">Who can see it</div>
      <AudiencePicker value={audience} onChange={setAudience} people={people} rings={rings} cliques={cliques} allowPublic={false} />
      <p class="muted small">{audienceNote(audience, cliques)}</p>
      {spotsOf.length > 0 && (
        <>
          <div class="label">{cliqueName}'s spots</div>
          <div class="chips">
            {spotsOf.map((sp) => <button type="button" key={sp.id} class={`pill ${place === sp.name ? 'on' : ''}`} aria-pressed={place === sp.name} onClick={() => setPlace(sp.name)}>{sp.name}</button>)}
          </div>
        </>
      )}

      {problem && <p class="problem" role="alert">{problem}</p>}
      <button class="btn btn-coral wide" disabled={busy}>{busy ? 'Sharing…' : "I'll be there"}</button>
    </form>
  );
}

function Mine({ presences, cliques, people, reload }: { presences: Presence[]; cliques: Clique[]; people: Map<string, Person>; reload: () => void }) {
  const { backend, toast } = useApp();
  if (!presences.length) return null;
  const end = async (p: Presence) => {
    try { await backend.endPresence(p.id); toast(`Taken away. Nobody sees ${p.place} any more.`); reload(); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <section>
      <h2 class="section-title">What you shared</h2>
      {presences.map((p) => (
        <div class="card list-row" key={p.id}>
          <span>
            <strong>{p.place}</strong>
            <span class="muted small block">{dayLabel(new Date(p.from))}, {clock(new Date(p.from))} to {clock(new Date(p.until))} · {audienceLabel(p.audience, cliques, people)}</span>
          </span>
          <button class="btn btn-ghost" onClick={() => end(p)}>End now</button>
        </div>
      ))}
    </section>
  );
}

function Places({ places, followed, reload }: { places: Place[]; followed: string[]; reload: () => void }) {
  const { backend, toast } = useApp();
  if (!places.length) return null;
  const toggle = async (p: Place, on: boolean) => {
    try { await backend.followPlace(p.id, on); toast(on ? `You'll see on This week when your people are at ${p.name}.` : `You stopped following ${p.name}.`); reload(); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <section>
      <h2 class="section-title">Places you like</h2>
      <p class="muted small">Follow a place to see it on This week when people you know say they'll be there. You never get a ping for it: it waits until you look.</p>
      <div class="card list">
        {places.map((p) => {
          const on = followed.includes(p.id);
          return (
            <div class="list-row" key={p.id}>
              <span><strong>{p.name}</strong>{p.kind && <span class="muted small block">{p.kind}</span>}</span>
              <button class={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(p, !on)}>{on ? 'Following ✓' : 'Follow'}</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
