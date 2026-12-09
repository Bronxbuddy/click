import { useState } from 'preact/hooks';
import type { Clique, CliqueKind } from '../data/types';
import { useApp, useLoad } from '../lib/store';
import { Avatar, ErrorNote, Spinner } from '../ui/bits';
import { C } from '../ui/colors';

const KIND: Record<CliqueKind, { label: string; color: string; note: string }> = {
  crew: { label: 'Crew', color: '#5E3870', note: 'A private friend group you keep' },
  community: { label: 'Community', color: C.teal, note: 'Open, anyone on the fediverse can join' },
  organisation: { label: 'Organisation', color: C.coralDark, note: 'A club, venue or association' },
  family: { label: 'Family', color: '#7A5A0E', note: 'Your family' },
  neighbourhood: { label: 'Neighbourhood', color: '#2F5E8C', note: 'The people around you' },
};

export function People() {
  const { backend, people, me, features, toast } = useApp();
  const rings = useLoad(() => backend.rings(), []);
  const cliques = useLoad(() => backend.cliques(), []);
  const [openRing, setOpenRing] = useState<string | null>(null);
  const [openClique, setOpenClique] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  if (rings.error) return <ErrorNote error={rings.error} retry={rings.reload} />;
  if (cliques.error) return <ErrorNote error={cliques.error} retry={cliques.reload} />;
  if (!rings.data || !cliques.data) return <Spinner />;

  const remove = async (c: Clique) => {
    try {
      await backend.leaveOrDeleteClique(c.id);
      cliques.setData(cliques.data!.filter((x) => x.id !== c.id));
      toast(`${c.name} is gone.`);
    } catch (e) { toast(e instanceof Error ? e.message : String(e)); }
    setConfirm(null);
  };

  return (
    <div>
      <h1 class="title">Your people</h1>
      <p class="muted lead">Every plan and post asks who should see it. You always choose.</p>

      {rings.data.length > 0 && (
        <>
          <div class="rings-art">
            <svg width="230" height="230" viewBox="0 0 230 230" role="img" aria-label="Your rings: Closest in the middle, then Friends, then everyone you clicked with, then followers">
              <circle cx="115" cy="115" r="110" fill={C.sand} /><circle cx="115" cy="115" r="82" fill={C.tealSoft} /><circle cx="115" cy="115" r="54" fill={C.coralSoft} /><circle cx="115" cy="115" r="26" fill={C.coral} />
              <text x="115" y="120" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">you</text>
              <text x="115" y="80" text-anchor="middle" font-size="11" font-weight="800" fill={C.coralDark}>Closest</text>
              <text x="115" y="51" text-anchor="middle" font-size="11" font-weight="800" fill={C.teal}>Friends</text>
              <text x="115" y="22" text-anchor="middle" font-size="11" font-weight="800" fill={C.muted}>Clicked</text>
            </svg>
          </div>
          <div class="stack">
            {rings.data.map((r) => (
              <div class="card ring" key={r.id}>
                <button class="ring-head" aria-expanded={openRing === r.id} onClick={() => setOpenRing(openRing === r.id ? null : r.id)}>
                  <span><span class="strong block">{r.name}</span><span class="muted small">{r.note}</span></span>
                  <span class="count">{r.personIds.length}</span>
                </button>
                {openRing === r.id && (
                  <div class="faces">
                    {r.personIds.length === 0 && <span class="muted small">Nobody here yet.</span>}
                    {r.personIds.map((id) => <span class="face" key={id}><Avatar person={people.get(id)} size={36} /><span class="small">{people.get(id)?.name ?? '…'}</span></span>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <h2 class="section-title">Cliques</h2>
      {cliques.data.length === 0 && <p class="muted">No cliques yet. A clique is any group you do things with: housemates, a team, the book club.</p>}
      <div class="stack">
        {cliques.data.map((c) => (
          <div class="card ring" key={c.id}>
            <button class="ring-head" aria-expanded={openClique === c.id} onClick={() => setOpenClique(openClique === c.id ? null : c.id)}>
              <span><span class="strong block">{c.name}</span><span class="small strong" style={{ color: KIND[c.kind]?.color ?? C.muted }}>{(KIND[c.kind]?.label ?? 'Clique').toUpperCase()}</span></span>
              <span class="count">{c.personIds.length}</span>
            </button>
            {openClique === c.id && (
              <>
                <div class="faces">
                  {c.personIds.map((id) => <span class="face" key={id}><Avatar person={people.get(id)} size={36} /><span class="small">{id === me.id ? 'You' : people.get(id)?.name ?? '…'}</span></span>)}
                </div>
                {confirm === c.id ? (
                  <div class="row">
                    <span class="grow small">Remove {c.name}? Plans already made stay.</span>
                    <button class="btn btn-ghost" onClick={() => setConfirm(null)}>Keep it</button>
                    <button class="btn btn-outline-coral" onClick={() => remove(c)}>Remove</button>
                  </div>
                ) : (
                  <button class="btn btn-ghost" onClick={() => setConfirm(c.id)}>Remove this clique</button>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {making ? (
        <NewClique
          onDone={(c) => { setMaking(false); if (c) cliques.setData([...cliques.data!, c]); }}
          canType={features.cliques}
        />
      ) : (
        <button class="btn btn-sand wide" onClick={() => setMaking(true)}>+ New clique</button>
      )}
    </div>
  );
}

function NewClique({ onDone, canType }: { onDone: (c?: Clique) => void; canType: boolean }) {
  const { backend, people, me, toast } = useApp();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CliqueKind>('crew');
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const others = [...people.values()].filter((p) => p.id !== me.id).sort((a, b) => a.name.localeCompare(b.name));

  const save = async (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try { const c = await backend.createClique(name.trim(), kind, ids); toast(`${c.name} is ready.`); onDone(c); }
    catch (err) { toast(err instanceof Error ? err.message : String(err)); setBusy(false); }
  };

  return (
    <form class="card" onSubmit={save}>
      <label class="label" for="clique-name">Name</label>
      <input id="clique-name" class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="Sunday football" />
      {canType && (
        <>
          <div class="label">What kind?</div>
          <div class="chips">
            {(Object.keys(KIND) as CliqueKind[]).map((k) => (
              <button type="button" key={k} class={`pill ${kind === k ? 'on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND[k].label}</button>
            ))}
          </div>
          <p class="muted small">{KIND[kind].note}.</p>
        </>
      )}
      <div class="label">Who's in it</div>
      <div class="picker">
        {others.length === 0 && <p class="muted small">You can add people later.</p>}
        {others.map((p) => (
          <label class={`person-row ${ids.includes(p.id) ? 'on' : ''}`} key={p.id}>
            <input type="checkbox" checked={ids.includes(p.id)} onChange={() => setIds(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id])} />
            <Avatar person={p} size={32} />
            <span class="grow">{p.name}</span>
          </label>
        ))}
      </div>
      <p class="muted small">People aren't told they were added, and members can't see each other's other cliques.</p>
      <div class="row two">
        <button type="button" class="btn btn-ghost" onClick={() => onDone()}>Cancel</button>
        <button class="btn btn-coral" disabled={busy || !name.trim()}>Make clique</button>
      </div>
    </form>
  );
}
