import { Fragment } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gathering } from '../data/types';
import { go, useApp, useLoad } from '../lib/store';
import { fromDate, weekdayShort } from '../lib/time';
import { Back, ErrorNote, Spinner } from '../ui/bits';

/** Everyone taps the times they're free; the host then picks one. Like a LettuceMeet, but with your people. */
export function PlanView({ id }: { id: string }) {
  const { backend, me, people, toast } = useApp();
  const { data: g, error, reload, setData } = useLoad(() => backend.gathering(id), [id]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (g?.plan) { setPicked(new Set(g.plan.free[me.id] ?? [])); setDirty(false); } }, [g?.id]);

  if (error) return <><Back /><ErrorNote error={error} retry={reload} /></>;
  if (!g) return <Spinner />;
  if (!g.plan || g.start) { go(`#/event/${g.id}`); return <Spinner />; }

  const plan = g.plan;
  const isHost = g.hostId === me.id;
  const others = Object.entries(plan.free).filter(([pid]) => pid !== me.id);
  const othersFree = (key: string) => others.filter(([, keys]) => keys.includes(key)).map(([pid]) => pid);
  const invitedNames = g.guests.filter((x) => x.personId !== me.id).map((x) => people.get(x.personId)?.name ?? 'someone');
  const answeredCount = others.length;
  const allKeys = plan.days.flatMap((d) => plan.slots.map((s) => `${d}|${s.id}`));
  const total = (key: string) => othersFree(key).length + (picked.has(key) ? 1 : 0);
  const everyone = answeredCount + 1;
  const best = allKeys.filter((k) => total(k) > 0).sort((a, b) => total(b) - total(a)).slice(0, 3);
  const fullMatches = allKeys.filter((k) => total(k) === everyone && everyone > 1).length;

  const toggle = (key: string) => {
    const n = new Set(picked);
    if (n.has(key)) n.delete(key); else n.add(key);
    setPicked(n); setDirty(true);
  };

  const run = async (fn: () => Promise<Gathering>, msg: string) => {
    setBusy(true);
    try { const u = await fn(); setData(u); setDirty(false); toast(msg); if (u.start) go(`#/event/${u.id}`); }
    catch (e) { toast(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };

  const keyLabel = (key: string) => {
    const [d, s] = key.split('|');
    return `${weekdayShort(fromDate(d))} ${fromDate(d).getDate()} · ${plan.slots.find((x) => x.id === s)?.label}`;
  };

  const otherName = invitedNames.length === 1 ? invitedNames[0] : 'the others';

  return (
    <div>
      <Back />
      <div class="eyebrow teal">Plan</div>
      <h1 class="title">{g.title}</h1>
      <p class="muted lead">
        {isHost ? `You asked ${invitedNames.join(', ') || 'your people'}.` : `${people.get(g.hostId)?.name ?? 'Someone'} asked.`}{' '}
        Tap the times you're free. A dot means {otherName} {invitedNames.length === 1 ? 'is' : 'are'} free then; more dots, more people.
      </p>
      {g.description && <p class="body-text">{g.description}</p>}

      <div class="card grid-card">
        <div class="grid" style={{ gridTemplateColumns: `68px repeat(${plan.days.length}, minmax(0, 1fr))` }}>
          <span />
          {plan.days.map((d) => (
            <span class="grid-head" key={d}>{weekdayShort(fromDate(d))}<br /><span class="muted">{fromDate(d).getDate()}</span></span>
          ))}
          {plan.slots.map((s) => (
            <Fragment key={s.id}>
              <span class="grid-label">{s.label}</span>
              {plan.days.map((d) => {
                const key = `${d}|${s.id}`;
                const mineOn = picked.has(key);
                const free = othersFree(key);
                const match = mineOn && free.length > 0 && free.length === others.length;
                const names = free.map((pid) => people.get(pid)?.name).join(', ');
                return (
                  <button
                    key={key}
                    class={`cell ${mineOn ? 'mine' : ''} ${match ? 'match' : ''}`}
                    aria-pressed={mineOn}
                    aria-label={`${keyLabel(key)}${mineOn ? ', you are free' : ''}${names ? `, free: ${names}` : ''}`}
                    onClick={() => toggle(key)}
                  >
                    <span class="dots" aria-hidden="true">{free.slice(0, 4).map((pid) => <span key={pid} class="dot" />)}</span>
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      <p class={`match-line ${fullMatches ? 'teal' : 'muted'}`}>
        {everyone === 1 ? 'Nobody else has answered yet.' : fullMatches ? `${fullMatches} ${fullMatches === 1 ? 'time works' : 'times work'} for everyone who answered.` : 'No time works for everyone yet. Tap a few more?'}
      </p>

      {!isHost && (
        <button class="btn btn-coral wide" disabled={busy || (!dirty && (plan.free[me.id]?.length ?? 0) > 0)} onClick={() => run(() => backend.setFree(g.id, [...picked]), `Sent. ${people.get(g.hostId)?.name ?? 'The host'} picks the final time.`)}>
          {!dirty && (plan.free[me.id]?.length ?? 0) > 0 ? `Sent. ${people.get(g.hostId)?.name ?? 'The host'} picks the time.` : 'Send my times'}
        </button>
      )}

      {isHost && (
        <>
          {dirty && <button class="btn btn-outline-teal wide" disabled={busy} onClick={() => run(() => backend.setFree(g.id, [...picked]), 'Your times are saved.')}>Save my times</button>}
          {best.length > 0 && everyone > 1 && (
            <div class="card list">
              <div class="strong">Pick the time</div>
              <div class="muted small">{answeredCount} of {invitedNames.length} answered. Picking turns this plan into a hangout and tells everyone.</div>
              {best.map((k) => (
                <div class="list-row" key={k}>
                  <span>{keyLabel(k)} <span class="muted small">· {total(k)} of {everyone} free</span></span>
                  <button class="chip" disabled={busy} onClick={() => run(() => backend.chooseTime(g.id, k), 'Time picked. Everyone will see it.')}>Pick</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
