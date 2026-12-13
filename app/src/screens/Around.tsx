import { useState } from 'preact/hooks';
import type { Gathering } from '../data/types';
import { useApp, useLoad } from '../lib/store';
import { clock, dayLabel, monthShort } from '../lib/time';
import { ErrorNote, Logo, Spinner } from '../ui/bits';

/**
 * Open events nearby: from Click and from other event sites on the fediverse.
 * Just by date, soonest first. Nothing is ranked, boosted or picked for you, and the list ends.
 */
export function Around() {
  const { backend, me, features } = useApp();
  const { data, error, reload } = useLoad(() => backend.discover(), []);
  const [cat, setCat] = useState('');

  if (!features.discover) {
    return (
      <div>
        <h1 class="title">Around you</h1>
        <p class="muted">{backend.serverName} can't list open events yet. Once it's updated, you'll find concerts, film nights, repair cafés and more here.</p>
      </div>
    );
  }
  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Spinner />;

  const cats = [...new Set(data.map((g) => g.category).filter(Boolean) as string[])].sort();
  const shown = cat ? data.filter((g) => g.category === cat) : data;
  const byDay = new Map<string, Gathering[]>();
  for (const g of shown) {
    const label = dayLabel(new Date(g.start!));
    byDay.set(label, [...(byDay.get(label) || []), g]);
  }

  return (
    <div>
      <h1 class="title">Around you</h1>
      <p class="muted lead">Open events anyone can join, from Click and from event sites like Gancio and Mobilizon. Sorted by date, nothing else.</p>

      {cats.length > 1 && (
        <div class="chips" role="group" aria-label="Show only">
          <button class={`pill ${cat === '' ? 'on' : ''}`} aria-pressed={cat === ''} onClick={() => setCat('')}>Everything</button>
          {cats.map((c) => <button key={c} class={`pill ${cat === c ? 'on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      )}

      {[...byDay.entries()].map(([label, list]) => (
        <section key={label}>
          <h2 class="section-title">{label}</h2>
          {list.map((g) => {
            const start = new Date(g.start!);
            const mine = g.guests.find((x) => x.personId === me.id)?.answer;
            return (
              <a class="card date-card" href={`#/event/${g.id}`} key={g.id}>
                <span class="date-chip" aria-hidden="true">
                  <span class="small strong">{monthShort(start)}</span>
                  <span class="date-num">{start.getDate()}</span>
                </span>
                <span class="grow">
                  <span class="eyebrow coral">{g.category ?? 'Open event'}{mine === 'going' ? ' · You are going' : ''}</span>
                  <span class="card-title">{g.title}</span>
                  <span class="muted small">
                    {clock(start)}{g.place ? ` · ${g.place}` : ''}
                    {g.friendsInterested ? ` · ${g.friendsInterested} of your people interested` : ''}
                  </span>
                  <span class="muted small block">From {g.source ?? 'Click'}</span>
                </span>
              </a>
            );
          })}
        </section>
      ))}

      {shown.length === 0 && (
        <div class="empty">
          <p><strong>No open events {cat ? `in ${cat} ` : ''}for now.</strong></p>
          <p class="muted">Making one yourself? Pick "Public" when you choose who can see it.</p>
        </div>
      )}

      <div class="the-end">
        <Logo size={32} muted />
        <div class="strong">That's all that's on.</div>
        <div class="muted">Found something? Send it to a friend and go together.</div>
      </div>
    </div>
  );
}
