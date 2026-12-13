import { useEffect, useState } from 'preact/hooks';
import { sameOriginServer, startSignIn } from '../data/bonfire';
import { Logo } from '../ui/bits';

export function Welcome({ onDemo, error }: { onDemo: (name: string) => void; error?: string }) {
  const [server, setServer] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(error || '');
  const [mode, setMode] = useState<'pick' | 'demo' | 'server'>('pick');

  useEffect(() => { sameOriginServer().then((s) => { if (s) { setServer(s.startsWith('https://') ? new URL(s).host : s); setMode('server'); } }); }, []);

  const signIn = async (e: Event) => {
    e.preventDefault();
    if (!server.trim()) return setProblem('Type the address of your Click server, for example click.example.org.');
    setBusy(true); setProblem('');
    try { await startSignIn(server); } catch (err) { setProblem(err instanceof Error ? err.message : String(err)); setBusy(false); }
  };

  return (
    <div class="welcome">
      <div class="welcome-logo"><Logo size={56} /><span class="wordmark big">click</span></div>
      <h1 class="title center">Make plans with your people, then go meet them.</h1>
      <p class="muted center lead">Hangouts, plans and events with your cliques. On the fediverse, so you're never locked in.</p>

      {mode === 'pick' && (
        <div class="stack">
          <button class="btn btn-coral wide" onClick={() => setMode('server')}>Sign in to a Click server</button>
          <button class="btn btn-sand wide" onClick={() => setMode('demo')}>Look around first (demo)</button>
        </div>
      )}

      {mode === 'server' && (
        <form class="card" onSubmit={signIn}>
          <label class="label" for="server">Your Click server</label>
          <input id="server" class="input" inputMode="url" autoCapitalize="off" autoCorrect="off" placeholder="click.example.org" value={server} onInput={(e) => setServer(e.currentTarget.value)} />
          <p class="muted small">You sign in on your server's own page; Click never sees your password. Any Bonfire server works.</p>
          {problem && <p class="problem" role="alert">{problem}</p>}
          <div class="row two">
            <button type="button" class="btn btn-ghost" onClick={() => setMode('pick')}>Back</button>
            <button class="btn btn-coral" disabled={busy}>{busy ? 'Opening…' : 'Continue'}</button>
          </div>
        </form>
      )}

      {mode === 'demo' && (
        <form class="card" onSubmit={(e) => { e.preventDefault(); onDemo(name.trim()); }}>
          <label class="label" for="name">What should the demo call you? <span class="muted">(optional)</span></label>
          <input id="name" class="input" value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="Your first name" maxLength={40} />
          <p class="muted small">The demo has made-up friends and plans. Everything stays on this device.</p>
          <div class="row two">
            <button type="button" class="btn btn-ghost" onClick={() => setMode('pick')}>Back</button>
            <button class="btn btn-coral">Start the demo</button>
          </div>
        </form>
      )}
    </div>
  );
}
