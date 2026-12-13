import { useEffect, useState } from 'preact/hooks';
import { useApp } from '../lib/store';
import { Avatar } from '../ui/bits';

interface InstallEvent extends Event { prompt: () => Promise<void>; }
let deferred: InstallEvent | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallEvent; });

export function You() {
  const { backend, me, signOut } = useApp();
  const [canInstall, setCanInstall] = useState(!!deferred);
  const [sure, setSure] = useState(false);
  const installed = matchMedia('(display-mode: standalone)').matches;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    const on = () => setCanInstall(true);
    addEventListener('beforeinstallprompt', on);
    return () => removeEventListener('beforeinstallprompt', on);
  }, []);

  return (
    <div>
      <div class="row">
        <Avatar person={me} size={56} />
        <div>
          <h1 class="title tight">{me.name}</h1>
          <div class="muted small">{me.handle ?? ''}</div>
        </div>
      </div>

      <div class="card">
        <div class="strong">Where your account lives</div>
        <div class="muted">{backend.serverName}</div>
        {backend.mode === 'demo' && <p class="small">This is the demo: made-up people and plans, kept only on this device. Nothing is sent anywhere.</p>}
      </div>

      {!installed && (
        <div class="card">
          <div class="strong">Put Click on your home screen</div>
          {canInstall && deferred ? (
            <button class="btn btn-teal" onClick={async () => { await deferred!.prompt(); deferred = null; setCanInstall(false); }}>Install Click</button>
          ) : ios ? (
            <p class="small">In Safari, tap the Share button, then "Add to Home Screen".</p>
          ) : (
            <p class="small">In your browser's menu, pick "Install app" or "Add to Home screen".</p>
          )}
          <p class="muted small">No app store, and it updates by itself.</p>
        </div>
      )}

      {backend.accountPageUrl && (
        <div class="card">
          <div class="strong">Your data</div>
          <p class="small">Download everything you made, or delete your account, on your server's account page. Each takes one step.</p>
          <a class="btn btn-sand" href={backend.accountPageUrl} target="_blank" rel="noopener">Open account page</a>
        </div>
      )}

      <div class="card">
        <div class="strong">What Click promises</div>
        <ul class="small promises">
          <li>You decide who sees each plan and post. Click never shows it to more people than you picked.</li>
          <li>No ads, no tracking, no engagement tricks. The news ends, and nothing autoplays.</li>
          <li>Your RSVPs and likes are never broadcast.</li>
          <li>Leaving is as easy as joining.</li>
        </ul>
      </div>

      {sure ? (
        <div class="card">
          <p>{backend.mode === 'demo' ? 'Start over? The demo plans and changes on this device are wiped.' : `Sign out of ${backend.serverName} on this device?`}</p>
          <div class="row two">
            <button class="btn btn-ghost" onClick={() => setSure(false)}>Stay</button>
            <button class="btn btn-outline-coral" onClick={signOut}>{backend.mode === 'demo' ? 'Start over' : 'Sign out'}</button>
          </div>
        </div>
      ) : (
        <button class="btn btn-ghost wide" onClick={() => setSure(true)}>{backend.mode === 'demo' ? 'Leave the demo' : 'Sign out'}</button>
      )}
      <p class="muted small center">Click {__APP_VERSION__} · free software (AGPL-3.0)</p>
    </div>
  );
}
