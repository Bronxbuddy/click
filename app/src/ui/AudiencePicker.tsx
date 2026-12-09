import { useEffect, useState } from 'preact/hooks';
import type { Audience, Clique, Person, Ring } from '../data/types';
import { Avatar } from './bits';

interface Props {
  value: Audience;
  onChange: (a: Audience) => void;
  people: Person[];
  rings: Ring[];
  cliques: Clique[];
  allowPublic?: boolean;
}

/**
 * Who should see this? The first choice, and the default, is the narrowest one.
 * Nothing here ever picks a wider audience by itself.
 */
export function AudiencePicker({ value, onChange, people, rings, cliques, allowPublic = true }: Props) {
  const [search, setSearch] = useState('');
  useEffect(() => {
    // if public isn't allowed any more (say, an event became a hangout), fall back to the narrowest choice
    if (!allowPublic && value.kind === 'public') onChange({ kind: 'invite', personIds: [] });
  }, [allowPublic]);

  const ringPeople = (id: string) => rings.find((r) => r.id === id)?.personIds.length ?? 0;
  const options: { kind: Audience['kind']; label: string }[] = [
    { kind: 'invite', label: 'People I pick' },
    ...(cliques.length ? [{ kind: 'clique' as const, label: 'A clique' }] : []),
    ...(rings.length ? [{ kind: 'ring' as const, label: 'My rings' }] : []),
    ...(allowPublic ? [{ kind: 'public' as const, label: 'Public' }] : []),
  ];

  const pick = (kind: Audience['kind']) => {
    if (kind === value.kind) return;
    if (kind === 'invite') onChange({ kind, personIds: [] });
    else if (kind === 'clique') onChange({ kind, cliqueId: '' });
    else if (kind === 'ring') onChange({ kind, ring: 'closest' });
    else onChange({ kind: 'public' });
  };

  // people you clicked with first: they are the ones you'd invite
  const clicked = new Set(rings.find((r) => r.id === 'clicked')?.personIds ?? []);
  const closeness = (id: string) => ['closest', 'friends', 'clicked'].findIndex((r) => rings.find((x) => x.id === r)?.personIds.includes(id));
  const rank = (id: string) => { const i = closeness(id); return i < 0 ? 9 : i; };
  const followers = new Set(rings.find((r) => r.id === 'followers')?.personIds ?? []);
  const invitable = people
    .filter((p) => !followers.has(p.id) || clicked.has(p.id))
    .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));

  return (
    <div>
      <div class="chips" role="radiogroup" aria-label="Who can see it">
        {options.map((o) => (
          <button type="button" role="radio" aria-checked={value.kind === o.kind} key={o.kind} class={`pill ${value.kind === o.kind ? 'on' : ''}`} onClick={() => pick(o.kind)}>{o.label}</button>
        ))}
      </div>

      {value.kind === 'invite' && (
        <div class="picker">
          {people.length > 8 && (
            <>
              <label class="sr-only" for="who-search">Find someone</label>
              <input id="who-search" class="input" placeholder="Find someone" value={search} onInput={(e) => setSearch(e.currentTarget.value)} />
            </>
          )}
          {invitable.length === 0 && <p class="muted small">Nobody to pick yet. Click with someone first, from their profile.</p>}
          {invitable.map((p) => {
            const on = value.personIds.includes(p.id);
            return (
              <label class={`person-row ${on ? 'on' : ''}`} key={p.id}>
                <input type="checkbox" checked={on} onChange={() => onChange({ kind: 'invite', personIds: on ? value.personIds.filter((x) => x !== p.id) : [...value.personIds, p.id] })} />
                <Avatar person={p} size={32} />
                <span class="grow">{p.name}{p.remote && <span class="muted small"> · {p.handle}</span>}</span>
              </label>
            );
          })}
        </div>
      )}

      {value.kind === 'clique' && (
        <div class="picker">
          {cliques.map((c) => (
            <label class={`person-row ${value.cliqueId === c.id ? 'on' : ''}`} key={c.id}>
              <input type="radio" name="clique" checked={value.cliqueId === c.id} onChange={() => onChange({ kind: 'clique', cliqueId: c.id })} />
              <span class="grow">{c.name} <span class="muted small">· {c.personIds.length} people</span></span>
            </label>
          ))}
        </div>
      )}

      {value.kind === 'ring' && (
        <div class="picker">
          {(['closest', 'friends'] as const).map((r) => (
            <label class={`person-row ${value.ring === r ? 'on' : ''}`} key={r}>
              <input type="radio" name="ring" checked={value.ring === r} onChange={() => onChange({ kind: 'ring', ring: r })} />
              <span class="grow">{r === 'closest' ? 'Closest' : 'Friends (and Closest)'} <span class="muted small">· {ringPeople(r)} people</span></span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
