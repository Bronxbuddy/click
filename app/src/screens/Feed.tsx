import { useState } from 'preact/hooks';
import type { Audience } from '../data/types';
import { useApp, useLoad } from '../lib/store';
import { ago } from '../lib/time';
import { audienceNote } from '../ui/audience';
import { AudiencePicker } from '../ui/AudiencePicker';
import { Avatar, ErrorNote, Logo, Spinner } from '../ui/bits';

/** News from your people: newest first, only the last week, and then it ends. No strangers, no ranking, no counts. */
export function Feed() {
  const { backend, people, me } = useApp();
  const { data, error, reload, setData } = useLoad(() => backend.feed(), []);
  const [writing, setWriting] = useState(false);

  if (error) return <ErrorNote error={error} retry={reload} />;
  if (!data) return <Spinner />;

  return (
    <div>
      <div class="row spread">
        <h1 class="title">News from your people</h1>
      </div>
      {writing ? (
        <Composer onDone={(p) => { setWriting(false); if (p) setData([p, ...data]); }} />
      ) : (
        <button class="btn btn-sand wide" onClick={() => setWriting(true)}>Write a post</button>
      )}

      {data.map((p) => (
        <article class="card post" key={p.id}>
          <div class="post-head">
            <Avatar person={people.get(p.authorId)} size={36} />
            <div>
              <div class="strong">{p.authorId === me.id ? 'You' : people.get(p.authorId)?.name ?? 'Someone'}</div>
              <div class="muted small">{ago(p.at)} · {p.audienceLabel}</div>
            </div>
          </div>
          <p class="post-text">{p.text}</p>
        </article>
      ))}

      <div class="the-end">
        <Logo size={32} muted />
        <div class="strong">You're all caught up.</div>
        <div class="muted">That's everything from the last week. Go do something nice.</div>
      </div>
    </div>
  );
}

function Composer({ onDone }: { onDone: (p?: import('../data/types').Post) => void }) {
  const { backend, toast } = useApp();
  const data = useLoad(() => Promise.all([backend.people(), backend.rings(), backend.cliques(), backend.me()]), []);
  const [text, setText] = useState('');
  const [audience, setAudience] = useState<Audience>({ kind: 'ring', ring: 'friends' });
  const [busy, setBusy] = useState(false);
  if (!data.data) return <Spinner />;
  const [people, rings, cliques, me] = data.data;
  // with no rings (plain server) start from the narrowest choice that exists
  const value: Audience = !rings.length && audience.kind === 'ring' ? { kind: 'invite', personIds: [] } : audience;

  const send = async (e: Event) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try { const p = await backend.post(text.trim(), value); toast('Posted.'); onDone(p); }
    catch (err) { toast(err instanceof Error ? err.message : String(err)); setBusy(false); }
  };

  return (
    <form class="card" onSubmit={send}>
      <label class="label" for="post">Your post</label>
      <textarea id="post" class="input" rows={4} value={text} onInput={(e) => setText(e.currentTarget.value)} maxLength={2000} />
      <div class="label">Who can see it</div>
      <AudiencePicker value={value} onChange={setAudience} people={people.filter((p) => p.id !== me.id)} rings={rings} cliques={cliques} />
      <p class="muted small">{audienceNote(value, cliques)}</p>
      <div class="row two">
        <button type="button" class="btn btn-ghost" onClick={() => onDone()}>Cancel</button>
        <button class="btn btn-coral" disabled={busy || !text.trim()}>Post</button>
      </div>
    </form>
  );
}
