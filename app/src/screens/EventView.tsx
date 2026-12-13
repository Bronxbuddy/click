import { useState } from 'preact/hooks';
import type { Answer, Gathering } from '../data/types';
import { downloadIcs } from '../lib/ics';
import { useApp, useLoad } from '../lib/store';
import { ago, clock, dayLabel } from '../lib/time';
import { audienceLabel } from '../ui/audience';
import { Avatar, Back, ErrorNote, KindTag, Puzzle, Spinner } from '../ui/bits';

const ANSWERS: [Answer, string][] = [['going', "I'm in"], ['maybe', 'Maybe'], ['cant', "Can't"]];
const MODE_LABEL = { train: 'By train', car: 'By car', bike: 'By bike', walk: 'On foot' } as const;

export function EventView({ id }: { id: string }) {
  const app = useApp();
  const { backend, me, people, features, toast } = app;
  const { data: g, error, reload, setData } = useLoad(() => backend.gathering(id), [id]);
  const cliques = useLoad(() => backend.cliques(), []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  if (error) return <><Back /><ErrorNote error={error} retry={reload} /></>;
  if (!g) return <Spinner />;

  const run = async (fn: () => Promise<Gathering>, msg?: string) => {
    setBusy(true);
    try { setData(await fn()); if (msg) toast(msg); } catch (e) { toast(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const mine = g.guests.find((x) => x.personId === me.id)?.answer;
  const isHost = g.hostId === me.id;
  const going = g.guests.filter((x) => x.answer === 'going');
  const maybe = g.guests.filter((x) => x.answer === 'maybe');
  const open = g.guests.filter((x) => x.answer === 'invited');
  const start = g.start ? new Date(g.start) : undefined;
  const end = g.end ? new Date(g.end) : undefined;

  const puzzleLine = mine === 'going'
    ? open.length ? `You clicked in. ${open.length} piece${open.length > 1 ? 's' : ''} still open.` : 'You clicked in. The puzzle is complete.'
    : mine === 'invited' || mine === undefined ? 'One piece is missing. Is it you?'
    : `${going.length} going${maybe.length ? `, ${maybe.length} maybe` : ''}.`;

  const share = async () => {
    const url = g.url || location.href;
    if (navigator.share) { try { await navigator.share({ title: g.title, url }); } catch { /* closed */ } }
    else { await navigator.clipboard.writeText(url); toast('Link copied.'); }
  };

  return (
    <div>
      <Back />
      <div class="hero" style={{ background: g.color }}>
        <svg viewBox="0 0 390 120" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" class="hero-art"><rect x="200" y="20" width="44" height="44" rx="8" fill="#fff" /><rect x="260" y="56" width="44" height="44" rx="8" fill="#fff" /><circle cx="320" cy="34" r="18" fill="#fff" /></svg>
        {g.coverLabel && <span class="hero-label">{g.coverLabel}</span>}
      </div>

      <div class="row tags">
        <KindTag kind={g.kind} publicEvent={g.audience.kind === 'public'} />
        <span class="tag tag-quiet">{g.audience.kind === 'public' ? 'Anyone can see it' : `Only ${audienceLabel(g.audience, cliques.data, people)} can see it`}</span>
      </div>
      <h1 class="title">{g.title}</h1>
      <p class="muted lead">
        {start ? <>{dayLabel(start)}, {clock(start)}{end ? ` to ${clock(end)}` : ''}</> : 'No time picked yet'}
        {g.place && <><br />{g.place}</>}
        <br />Hosted by {isHost ? 'you' : people.get(g.hostId)?.name ?? 'someone'}
      </p>
      {g.description && <p class="body-text">{g.description}</p>}

      <div class="answers" role="group" aria-label="Are you coming?">
        {ANSWERS.map(([a, label]) => (
          <button
            key={a}
            class={`answer ${mine === a ? 'on' : ''}`}
            aria-pressed={mine === a}
            disabled={busy}
            onClick={() => run(() => backend.answer(g.id, mine === a ? null : a), mine === a ? 'Answer taken back.' : undefined)}
          >{label}</button>
        ))}
      </div>
      {mine && mine !== 'invited' && <p class="muted small center">Changed your mind? Tap your answer again to take it back.</p>}

      <div class="card">
        <div class="strong">Who's coming</div>
        <div class="muted small">{puzzleLine}</div>
        <Puzzle guests={g.guests} people={people} meId={me.id} size={48} />
      </div>

      {features.bringLists && g.bring.length > 0 && (
        <div class="card list">
          <div class="strong">Bring something?</div>
          {g.bring.map((b) => (
            <div class="list-row" key={b.id}>
              <span>{b.label}</span>
              {b.personId && b.personId !== me.id ? (
                <span class="muted">{people.get(b.personId)?.name}</span>
              ) : (
                <button class={`chip ${b.personId === me.id ? 'on' : ''}`} disabled={busy} onClick={() => run(() => backend.claim(g.id, b.id, b.personId !== me.id))}>
                  {b.personId === me.id ? 'You ✓' : "I'll bring it"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {g.trip && (() => {
        const t = g.trip;
        const riders = t.riders ?? [];
        const iRide = riders.includes(me.id);
        const left = (t.seats ?? 0) - riders.length;
        return (
          <div class="card trip-card">
            <div class="strong">{MODE_LABEL[t.mode]}</div>
            <div class="trip-line">
              <span><span class="muted small block">From</span>{t.from}</span>
              <span class="trip-arrow" aria-hidden="true">→</span>
              <span><span class="muted small block">To</span>{g.place ?? 'somewhere nice'}</span>
            </div>
            {t.mode === 'car' && (
              <>
                <div class="muted small">
                  {riders.length ? `Riding along: ${riders.map((r) => (r === me.id ? 'you' : people.get(r)?.name ?? 'someone')).join(', ')}. ` : ''}
                  {left > 0 ? `${left} seat${left > 1 ? 's' : ''} free.` : 'The car is full.'}
                </div>
                {!isHost && (iRide ? (
                  <button class="btn btn-outline-teal" disabled={busy} onClick={() => run(() => backend.ride(g.id, false), 'Seat given back.')}>Give my seat back</button>
                ) : left > 0 && (
                  <button class="btn btn-teal" disabled={busy} onClick={() => run(() => backend.ride(g.id, true), `You have a seat with ${people.get(g.hostId)?.name ?? 'the driver'}.`)}>Take a seat</button>
                ))}
              </>
            )}
            {t.mode === 'train' && <div class="muted small">Tap "I'm in" and you'll travel together. Everyone buys their own ticket.</div>}
          </div>
        );
      })()}

      {g.travel && (
        <div class="card">
          <div class="strong">Getting there</div>
          <div class="muted">{g.travel}</div>
        </div>
      )}

      <div class="row two">
        {start && <button class="btn btn-sand" onClick={() => downloadIcs(g)}>Add to my calendar</button>}
        <button class="btn btn-sand" onClick={share}>{g.audience.kind === 'public' ? 'Share link' : 'Send link'}</button>
      </div>

      {features.chat && (
        <div class="card chat">
          <div class="strong">Talk it over</div>
          <div class="muted small">Only the people invited see this.</div>
          {g.chat.map((m) => (
            <div class="msg" key={m.id}>
              <Avatar person={people.get(m.personId)} size={32} />
              <div>
                <div class="small"><strong>{m.personId === me.id ? 'You' : people.get(m.personId)?.name}</strong> <span class="muted">{ago(m.at)}</span></div>
                <div>{m.text}</div>
              </div>
            </div>
          ))}
          <form
            class="say"
            onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(() => backend.say(g.id, text.trim())).then(() => setText('')); }}
          >
            <label class="sr-only" for="say">Write a message</label>
            <input id="say" value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder="Running late? Say it here" />
            <button class="btn btn-teal" disabled={busy || !text.trim()}>Send</button>
          </form>
        </div>
      )}
    </div>
  );
}
