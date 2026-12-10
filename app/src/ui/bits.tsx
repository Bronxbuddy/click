import type { ComponentChildren } from 'preact';
import type { Answer, Guest, Kind, Person } from '../data/types';
import { C, colorFor, initials } from './colors';

export function Logo({ size = 30, muted = false }: { size?: number; muted?: boolean }) {
  return (
    <svg width={size * 1.3} height={size} viewBox="0 0 34 26" aria-hidden="true">
      <path d="M2 5 H15 V9 a3.2 3.2 0 1 1 0 6.4 V21 H2 Z" fill={muted ? C.lineStrong : C.coral} />
      <path d="M16.5 5 H31 V21 H16.5 V15.4 a3.2 3.2 0 1 0 0 -6.4 Z" fill={muted ? C.lineStrong : C.teal} />
    </svg>
  );
}

/** A jigsaw piece with someone's initials: the guest list is a puzzle that fills up. */
export function Piece({ person, answer, size = 40, you = false }: { person?: Person; answer: Answer | 'invited' | 'empty'; size?: number; you?: boolean }) {
  const solid = answer === 'going';
  const fill = person ? colorFor(person.id) : C.cream;
  const label = you ? 'YOU' : person ? initials(person.name) : '?';
  const bg = solid ? (you ? C.coral : fill) : answer === 'maybe' ? '#fff' : C.cream;
  const stroke = solid ? (you ? C.coral : fill) : answer === 'maybe' ? fill : '#C9B1A1';
  const ink = solid ? '#fff' : answer === 'maybe' ? fill : C.muted;
  const title = person ? `${you ? 'You' : person.name}: ${answer === 'going' ? 'going' : answer === 'maybe' ? 'maybe' : answer === 'cant' ? "can't come" : 'not answered yet'}` : 'An open spot';
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={title}>
      <title>{title}</title>
      <path d="M4 8 H14 a4 4 0 1 1 8 0 H32 V16 a4 4 0 1 1 0 8 V36 H4 Z" fill={bg} stroke={stroke} stroke-width="2" stroke-dasharray={solid ? '0' : answer === 'maybe' ? '0' : '4 3'} />
      <text x="18" y="27" text-anchor="middle" font-size={label.length > 2 ? 9.5 : 12} font-weight="800" fill={ink} font-family="Nunito, sans-serif">{label}</text>
    </svg>
  );
}

export function Puzzle({ guests, people, meId, size = 34 }: { guests: Guest[]; people: Map<string, Person>; meId: string; size?: number }) {
  const shown = guests.filter((g) => g.answer !== 'cant');
  const order = (g: Guest) => (g.answer === 'going' ? 0 : g.answer === 'maybe' ? 1 : 2);
  const sorted = [...shown].sort((a, b) => order(a) - order(b));
  return (
    <div class="puzzle">
      {sorted.slice(0, 12).map((g) => (
        <Piece key={g.personId} person={people.get(g.personId)} answer={g.answer} size={size} you={g.personId === meId} />
      ))}
      {sorted.length > 12 && <span class="muted small">+{sorted.length - 12}</span>}
    </div>
  );
}

const KIND_LABEL: Record<Kind, string> = { hangout: 'Hangout', plan: 'Plan', event: 'Event', trip: 'Trip' };
export function KindTag({ kind, publicEvent }: { kind: Kind; publicEvent?: boolean }) {
  return <span class={`tag tag-${kind}`}>{publicEvent ? 'Public event' : KIND_LABEL[kind]}</span>;
}

export function Avatar({ person, size = 40 }: { person?: Person; size?: number }) {
  const name = person?.name ?? '?';
  if (person?.avatar) return <img class="avatar" src={person.avatar} alt="" width={size} height={size} style={{ borderRadius: size * 0.35 }} />;
  return (
    <span class="avatar" aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.35, background: C.coralSoft, color: C.coralDark, fontSize: size * 0.4 }}>
      {initials(name)}
    </span>
  );
}

export function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="section">
      <h2 class="section-title">{title}</h2>
      {children}
    </section>
  );
}

export function Back({ label = 'This week', href = '#/' }: { label?: string; href?: string }) {
  return <a class="back" href={href}>← {label}</a>;
}

export function Spinner() {
  return <div class="spinner" role="status" aria-label="Loading"><Logo size={28} muted /></div>;
}

export function ErrorNote({ error, retry }: { error: unknown; retry?: () => void }) {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    <div class="card note-error" role="alert">
      <strong>Something went wrong.</strong>
      <div class="muted">{msg}</div>
      {retry && <button class="btn btn-ghost" onClick={retry}>Try again</button>}
    </div>
  );
}
