import type { Gathering, Person, Presence } from '../data/types';
import { useApp, useLoad } from '../lib/store';
import { clock, DAY, dayLabel, monthShort, startOfDay } from '../lib/time';
import { ErrorNote, KindTag, Logo, Puzzle, Spinner } from '../ui/bits';
import { audienceLabel } from '../ui/audience';

export function Week() {
  const { backend, me, people, features, toast } = useApp();
  const { data, error, reload, setData } = useLoad(() => backend.upcoming(), []);
  const where = useLoad(() => (features.places ? Promise.all([backend.presences(), backend.places()]) : Promise.resolve(null)), []);

  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Spinner />;

  const mine = (g: Gathering) => g.guests.find((x) => x.personId === me.id);
  const today = startOfDay(new Date()).getTime();
  const inDays = (g: Gathering) => (g.start ? Math.floor((startOfDay(new Date(g.start)).getTime() - today) / DAY) : -1);

  // asks waiting for me: someone invited me and I haven't answered yet
  // plans waiting for my times go on top; invitations with a date show in their day, with answer buttons
  const invited = (g: Gathering) => g.hostId !== me.id && mine(g)?.answer === 'invited';
  const asks = data.filter((g) => invited(g) && (!g.start || inDays(g) >= 7));
  const askIds = new Set(asks.map((g) => g.id));
  const dated = data.filter((g) => g.start && !askIds.has(g.id) && mine(g)?.answer !== 'cant').sort((a, b) => a.start!.localeCompare(b.start!));
  const thisWeek = dated.filter((g) => inDays(g) < 7);
  const later = dated.filter((g) => inDays(g) >= 7 && inDays(g) < 31);
  const finding = data.filter((g) => g.kind === 'plan' && !g.start && !askIds.has(g.id) && mine(g)?.answer !== 'cant');

  const byDay = new Map<string, Gathering[]>();
  for (const g of thisWeek) {
    const label = dayLabel(new Date(g.start!));
    byDay.set(label, [...(byDay.get(label) || []), g]);
  }

  const quickAnswer = async (g: Gathering, answer: 'going' | 'cant') => {
    try {
      const updated = await backend.answer(g.id, answer);
      setData(data.map((x) => (x.id === g.id ? updated : x)));
      toast(answer === 'going' ? `You're in for ${g.title}.` : `Okay, you can't make ${g.title}. No problem.`);
    } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  };

  const hello = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Hi' : 'Good evening';

  return (
    <div>
      <p class="hello">{hello} {me.name}</p>
      <h1 class="title">This week with your cliques</h1>

      {!features.events && (
        <div class="card soft-sand">
          <strong>Events are on their way.</strong>
          <div class="muted">You're signed in to {backend.serverName}. Hangouts, plans and events will show up here once the server has Click's events. Your cliques and news already work.</div>
        </div>
      )}

      {asks.map((g) => (
        <div class="card soft-teal ask" key={g.id}>
          <div>
            <strong>{people.get(g.hostId)?.name ?? 'Someone'}</strong>{' '}
            {g.kind === 'plan' ? 'asks: ' : 'invites you: '}
            <a href={`#/${g.kind === 'plan' ? 'plan' : 'event'}/${g.id}`}>{g.title}</a>
            {g.start && <span class="muted"> · {dayLabel(new Date(g.start))} {clock(new Date(g.start))}</span>}
          </div>
          <div class="row">
            {g.kind === 'plan' ? (
              <a class="btn btn-teal" href={`#/plan/${g.id}`}>Pick times</a>
            ) : (
              <button class="btn btn-teal" onClick={() => quickAnswer(g, 'going')}>I'm in</button>
            )}
            <button class="btn btn-outline-teal" onClick={() => quickAnswer(g, 'cant')}>{g.kind === 'plan' ? 'Not this time' : "Can't"}</button>
          </div>
        </div>
      ))}

      {features.places && where.data && (
        <WhereYourPeople presences={where.data[0]} followed={where.data[1].followed} placeIds={where.data[1].all} reload={where.reload} />
      )}

      {[...byDay.entries()].map(([label, list]) => (
        <section key={label}>
          <h2 class="section-title">{label}</h2>
          {list.map((g) => (
            <div key={g.id}>
              <GatheringCard g={g} people={people} meId={me.id} />
              {invited(g) && (
                <div class="card soft-teal ask under">
                  <div><strong>{people.get(g.hostId)?.name ?? 'Someone'}</strong> invited you. Are you in?</div>
                  <div class="row">
                    <button class="btn btn-teal" onClick={() => quickAnswer(g, 'going')}>I'm in</button>
                    <a class="btn btn-outline-teal" href={`#/event/${g.id}`}>Maybe or can't</a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>
      ))}

      {finding.length > 0 && (
        <section>
          <h2 class="section-title">Still finding a time</h2>
          {finding.map((g) => {
            const iDone = (g.plan?.free[me.id]?.length ?? 0) > 0;
            const status = g.hostId === me.id ? (Object.keys(g.plan?.free ?? {}).length > 1 ? 'Pick the time' : 'Waiting for answers') : iDone ? 'Your times are in' : 'Pick times';
            return (
              <a class="card plan-card" href={`#/plan/${g.id}`} key={g.id}>
                <span>
                  <span class="eyebrow teal">Plan</span>
                  <span class="card-title">{g.title}</span>
                </span>
                <span class="plan-status">{status}</span>
              </a>
            );
          })}
        </section>
      )}

      {later.length > 0 && (
        <section>
          <h2 class="section-title">Later this month</h2>
          {later.map((g) => <GatheringCard key={g.id} g={g} people={people} meId={me.id} compact />)}
        </section>
      )}

      {data.length === 0 && features.events && (
        <div class="empty">
          <p><strong>Nothing planned yet.</strong></p>
          <p class="muted">Ask a friend for coffee, or start a plan and let everyone pick a time.</p>
          <a class="btn btn-coral" href="#/new">Make a plan</a>
        </div>
      )}

      <div class="row two quick-links">
        {features.places && <a class="btn btn-sand" href="#/where">Say where you'll be</a>}
        {features.discover && <a class="btn btn-sand" href="#/around">What's on around you</a>}
      </div>

      <div class="the-end">
        <Logo size={32} muted />
        <div class="strong">That's everything for this week.</div>
        <div class="muted">Nothing more to scroll. See you out there.</div>
      </div>
    </div>
  );
}

export function GatheringCard({ g, people, meId, compact }: { g: Gathering; people: Map<string, Person>; meId: string; compact?: boolean }) {
  const start = g.start ? new Date(g.start) : undefined;
  const going = g.guests.filter((x) => x.answer === 'going').length;
  const href = `#/${g.kind === 'plan' && !g.start ? 'plan' : 'event'}/${g.id}`;

  if (g.audience.kind === 'public' || compact) {
    return (
      <a class="card date-card" href={href}>
        {start && (
          <span class="date-chip" aria-hidden="true">
            <span class="small strong">{monthShort(start)}</span>
            <span class="date-num">{start.getDate()}</span>
          </span>
        )}
        <span class="grow">
          <span class={`eyebrow ${g.audience.kind === 'public' ? 'coral' : 'teal'}`}>{g.audience.kind === 'public' ? 'Public event' : g.kind}</span>
          <span class="card-title">{g.title}</span>
          <span class="muted small">
            {start && clock(start)}{g.place ? ` · ${g.place}` : ''}
            {g.friendsInterested ? ` · ${g.friendsInterested} of your people interested` : ''}
          </span>
        </span>
      </a>
    );
  }

  return (
    <a class="card cover-card" href={href}>
      <span class="cover" style={{ background: g.color }}>
        <svg width="110" height="70" viewBox="0 0 110 70" aria-hidden="true" class="cover-art"><rect x="8" y="10" width="26" height="26" rx="5" fill="#fff" /><rect x="44" y="26" width="26" height="26" rx="5" fill="#fff" /><circle cx="88" cy="22" r="11" fill="#fff" /></svg>
        <KindTag kind={g.kind} />
      </span>
      <span class="cover-body">
        <span class="card-title big">{g.title}</span>
        <span class="muted small">
          {start && clock(start)}
          {g.coverLabel ? ` · ${g.coverLabel}` : ` · ${audienceLabel(g.audience)}`}
          {` · ${going} going`}
        </span>
        <Puzzle guests={g.guests} people={people} meId={meId} />
      </span>
    </a>
  );
}


function WhereYourPeople({ presences, followed, placeIds, reload }: { presences: Presence[]; followed: string[]; placeIds: { id: string; name: string }[]; reload: () => void }) {
  const { backend, me, people, toast } = useApp();
  if (!presences.length) return null;
  const followedNames = new Set(placeIds.filter((p) => followed.includes(p.id)).map((p) => p.name.toLowerCase()));
  const isFollowed = (p: Presence) => (p.placeId ? followed.includes(p.placeId) : followedNames.has(p.place.toLowerCase()));
  // places you follow first, then by time; nothing else decides the order
  const list = [...presences].sort((a, b) => Number(isFollowed(b)) - Number(isFollowed(a)) || a.from.localeCompare(b.from));
  const now = Date.now();
  const end = async (p: Presence) => {
    try { await backend.endPresence(p.id); toast('Taken away.'); reload(); } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <section>
      <h2 class="section-title">Where your people will be</h2>
      {list.map((p) => {
        const from = new Date(p.from);
        const until = new Date(p.until);
        const nowThere = from.getTime() <= now;
        const who = p.personId === me.id ? 'You' : people.get(p.personId)?.name ?? 'Someone';
        return (
          <div class={`card where-card ${isFollowed(p) ? 'followed' : ''}`} key={p.id}>
            <span class="grow">
              <span class="strong">{who}</span> {nowThere ? (p.personId === me.id ? 'are at' : 'is at') : 'will be at'} <strong>{p.place}</strong>
              <span class="muted small block">
                {nowThere ? `Until ${clock(until)}` : `${dayLabel(from)}, ${clock(from)} to ${clock(until)}`}
                {isFollowed(p) ? ' · a place you follow' : ''}
              </span>
              {p.note && <span class="small block">“{p.note}”</span>}
            </span>
            {p.personId === me.id && <button class="btn btn-ghost" onClick={() => end(p)}>End now</button>}
          </div>
        );
      })}
    </section>
  );
}
