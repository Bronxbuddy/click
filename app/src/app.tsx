import { useEffect, useMemo, useState } from 'preact/hooks';
import { BonfireBackend, finishSignIn, savedSession } from './data/bonfire';
import { DemoBackend } from './data/demo';
import type { ComponentChildren } from 'preact';
import type { Backend, Features, Person } from './data/types';
import { AppCtx, useApp, useRoute, type AppState } from './lib/store';
import { Around } from './screens/Around';
import { EventView } from './screens/EventView';
import { Feed } from './screens/Feed';
import { NewThing } from './screens/NewThing';
import { People } from './screens/People';
import { PlanView } from './screens/PlanView';
import { Week } from './screens/Week';
import { Welcome } from './screens/Welcome';
import { Where } from './screens/Where';
import { You } from './screens/You';
import { Avatar, Logo, Spinner } from './ui/bits';

function pickBackend(): Backend | null {
  const s = savedSession();
  if (s) return new BonfireBackend(s);
  if (DemoBackend.exists()) return new DemoBackend();
  return null;
}

export function App() {
  const [backend, setBackend] = useState<Backend | null | undefined>(undefined);
  const [boot, setBoot] = useState<{ me: Person; people: Map<string, Person>; features: Features } | null>(null);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [n, setN] = useState(0);

  // returning from the server's sign-in page?
  useEffect(() => {
    finishSignIn().then(() => setBackend(pickBackend())).catch((e) => { setError(e.message); setBackend(null); });
  }, []);

  useEffect(() => {
    if (!backend) { setBoot(null); return; }
    Promise.all([backend.me(), backend.features()])
      .then(async ([me, features]) => {
        const list = await backend.people();
        const people = new Map(list.map((p) => [p.id, p]));
        people.set(me.id, me);
        setBoot({ me, people, features });
      })
      .catch((e) => { setError(e.message); if (!savedSession() && backend.mode === 'server') setBackend(null); });
  }, [backend, n]);

  useEffect(() => { if (toastMsg) { const t = setTimeout(() => setToastMsg(''), 3500); return () => clearTimeout(t); } }, [toastMsg]);

  const state: AppState | null = useMemo(() => backend && boot ? {
    backend, ...boot,
    refresh: () => setN((x) => x + 1),
    toast: setToastMsg,
    signOut: async () => { await backend.signOut(); location.hash = '#/'; setBackend(null); },
  } : null, [backend, boot]);

  if (backend === undefined) return <Spinner />;
  if (backend === null) return <Welcome error={error} onDemo={(name) => setBackend(new DemoBackend(name))} />;
  if (!state) return error ? <div class="screen"><p class="problem">{error}</p><button class="btn btn-sand" onClick={() => setN(n + 1)}>Try again</button></div> : <Spinner />;

  return (
    <AppCtx.Provider value={state}>
      <Shell toast={toastMsg} />
    </AppCtx.Provider>
  );
}

function Shell({ toast }: { toast: string }) {
  const route = useRoute();
  const [page, id] = route;
  const screen = (() => {
    switch (page) {
      case 'event': return <EventView id={id} />;
      case 'plan': return <PlanView id={id} />;
      case 'new': return <NewThing />;
      case 'people': return <People />;
      case 'news': return <Feed />;
      case 'you': return <You />;
      case 'where': return <Where />;
      case 'around': return <Around />;
      default: return <Week />;
    }
  })();
  const tab = page === 'people' ? 'people' : page === 'news' ? 'news' : page === 'around' ? 'around' : page === 'new' ? 'new' : page === 'you' ? 'you' : 'week';
  return (
    <div class="shell">
      <Header />
      <main class="screen" id="main">{screen}</main>
      <nav class="tabs" aria-label="Main">
        <Tab href="#/" on={tab === 'week'} label="This week" icon={<path d="M3 10h18M8 3v4M16 3v4" />} extra={<rect x="3" y="5" width="18" height="16" rx="4" />} />
        <Tab href="#/news" on={tab === 'news'} label="News" icon={<path d="M7 9h10M7 13h10M7 17h6" />} extra={<rect x="3" y="4" width="18" height="17" rx="4" />} />
        <a class="tab-new" href="#/new" aria-label="Make a hangout, plan, event or trip" aria-current={tab === 'new' ? 'page' : undefined}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </a>
        <Tab href="#/people" on={tab === 'people'} label="Cliques" icon={<><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>} extra={<circle cx="12" cy="12" r="9" />} />
        <Tab href="#/around" on={tab === 'around'} label="Around" icon={<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />} extra={<circle cx="12" cy="10" r="2.2" />} />
      </nav>
      <div class={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}

function Header() {
  return (
    <header class="top">
      <a class="brand" href="#/" aria-label="Click, this week">
        <Logo size={28} />
        <span class="wordmark">click</span>
      </a>
      <MeChip />
    </header>
  );
}

function MeChip() {
  const { me } = useApp();
  return <a href="#/you" aria-label="You"><Avatar person={me} size={40} /></a>;
}

function Tab({ href, on, label, icon, extra }: { href: string; on: boolean; label: string; icon: ComponentChildren; extra: ComponentChildren }) {
  return (
    <a class={`tab ${on ? 'on' : ''}`} href={href} aria-current={on ? 'page' : undefined}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">{extra}{icon}</svg>
      {label}
    </a>
  );
}
