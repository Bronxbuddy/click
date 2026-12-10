// Talks to a real Click server (Bonfire with the bonfire_click extension).
//
// Signing in uses the server's standard Mastodon-style OAuth, so the password
// is only ever typed on the server's own page, never in this app.
// Events, plans, rings and cliques use Click's own API (/api/click/v1). Where a
// server doesn't have that yet, the app falls back to what plain Bonfire offers:
// the Mastodon home timeline for the feed and the GraphQL API for circles.

import type {
  Answer, Audience, Backend, Clique, CliqueKind, Features, Gathering, NewGathering, NewPresence, Person, Place, Post, Presence, Ring, Spot,
} from './types';
import { colorFor } from '../ui/colors';

const SESSION = 'click-session-v1';
const PENDING = 'click-login-pending-v1';
const SCOPES = 'read write follow';

interface Session { server: string; token: string; }

export function savedSession(): Session | null {
  try { return JSON.parse(localStorage.getItem(SESSION) || 'null'); } catch { return null; }
}

/** the page the server sends people back to after they sign in */
function redirectUri() { return location.origin + location.pathname; }

export function normaliseServer(input: string): string {
  let s = input.trim().replace(/\/+$/, '');
  // a bare address means https, except on this computer (localhost), which is only ever plain http
  if (!/^https?:\/\//.test(s)) s = (/^(localhost|127\.0\.0\.1)(:|$)/.test(s) ? 'http://' : 'https://') + s;
  return new URL(s).origin;
}

function b64url(bytes: ArrayBuffer | Uint8Array) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Step 1 of signing in: register this app with the server, then go to its sign-in page. */
export async function startSignIn(serverInput: string): Promise<void> {
  const server = normaliseServer(serverInput);
  const reg = await fetch(`${server}/api/v1/apps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'Click', redirect_uris: redirectUri(), scopes: SCOPES, website: redirectUri() }),
  }).catch(() => { throw new Error(`Could not reach ${server}. Check the address, or ask the person who runs it.`); });
  if (!reg.ok) throw new Error(`${server} did not accept the Click app (error ${reg.status}).`);
  const app = await reg.json();
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem(PENDING, JSON.stringify({ server, clientId: app.client_id, clientSecret: app.client_secret, verifier, state }));
  const q = new URLSearchParams({
    client_id: app.client_id, redirect_uri: redirectUri(), response_type: 'code', scope: SCOPES,
    state, code_challenge: challenge, code_challenge_method: 'S256',
  });
  location.assign(`${server}/oauth/authorize?${q}`);
}

/** Step 2: the server sent us back with a code; swap it for a token. Returns false if this isn't a sign-in return. */
export async function finishSignIn(): Promise<boolean> {
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  if (!code) return false;
  const pending = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
  history.replaceState(null, '', redirectUri() + location.hash);
  if (!pending || pending.state !== params.get('state')) throw new Error('That sign-in link was not started here. Please try again.');
  sessionStorage.removeItem(PENDING);
  const res = await fetch(`${pending.server}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code', code, client_id: pending.clientId, client_secret: pending.clientSecret,
      redirect_uri: redirectUri(), code_verifier: pending.verifier, scope: SCOPES,
    }),
  });
  if (!res.ok) throw new Error(`Signing in did not work (error ${res.status}). Please try again.`);
  const tok = await res.json();
  localStorage.setItem(SESSION, JSON.stringify({ server: pending.server, token: tok.access_token }));
  return true;
}

/** If this app is served by a Click server itself (at /app), that server is the obvious one to suggest. */
export async function sameOriginServer(): Promise<string | null> {
  // the Click server serves the app at /app; anywhere else (a preview page) there is no server to ask
  if (!location.pathname.startsWith('/app')) return null;
  try {
    const r = await fetch(`${location.origin}/api/v1/instance`, { headers: { Accept: 'application/json' } });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) return location.origin;
  } catch { /* not a server */ }
  return null;
}

// Mastodon account -> Person
interface MastoAccount { id: string; display_name?: string; username: string; acct: string; avatar?: string; url?: string; }
const toPerson = (a: MastoAccount): Person => ({
  id: a.id, name: a.display_name || a.username, handle: '@' + a.acct, remote: a.acct.includes('@'),
  avatar: a.avatar && !/missing|default/.test(a.avatar) ? a.avatar : undefined,
});

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  doc.querySelectorAll('p').forEach((p) => p.append('\n\n'));
  return (doc.body.textContent || '').trim();
}

export class BonfireBackend implements Backend {
  readonly mode = 'server' as const;
  readonly serverName: string;
  readonly accountPageUrl: string;
  private s: Session;
  private click: Features | null | undefined;
  private clickFeatures = new Set<string>();
  private known = new Map<string, Person>();

  constructor(s: Session) {
    this.s = s;
    this.serverName = new URL(s.server).host;
    this.accountPageUrl = `${s.server}/settings/user/account`;
  }

  private async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(this.s.server + path, {
      ...init,
      headers: { Accept: 'application/json', Authorization: `Bearer ${this.s.token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
    });
    if (res.status === 401) { localStorage.removeItem(SESSION); throw new Error('You were signed out. Please sign in again.'); }
    if (!res.ok) {
      let msg = `The server said no (error ${res.status}).`;
      try { const j = await res.json(); if (j.error) msg = typeof j.error === 'string' ? j.error : msg; } catch { /* keep msg */ }
      throw new Error(msg);
    }
    return res.status === 204 ? (undefined as T) : res.json();
  }

  private gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    return this.req<{ data: T; errors?: { message: string }[] }>('/api/graphql', { method: 'POST', body: JSON.stringify({ query, variables }) })
      .then((r) => { if (r.errors?.length) throw new Error(r.errors[0].message); return r.data; });
  }

  /** Click's own API; null when this server doesn't have it yet. */
  private async clickApi(): Promise<Features | null> {
    if (this.click !== undefined) return this.click;
    try {
      const info = await this.req<{ features: string[] }>('/api/click/v1');
      const f = new Set(info.features);
      this.clickFeatures = f;
      this.click = { events: f.has('events'), plans: f.has('plans'), bringLists: f.has('bring_lists'), chat: f.has('chat'), cliques: f.has('cliques'), posting: f.has('posting'), trips: f.has('trips'), places: f.has('places'), discover: f.has('discover') };
    } catch {
      this.click = null;
    }
    return this.click;
  }

  private needClick(): never {
    throw new Error('This server does not have Click\'s events yet. Ask the person who runs it to update Click.');
  }

  async features(): Promise<Features> {
    const f = await this.clickApi();
    return f ?? { events: false, plans: false, bringLists: false, chat: false, cliques: true, posting: true, trips: false, places: false, discover: false };
  }

  async me(): Promise<Person> {
    const p = toPerson(await this.req<MastoAccount>('/api/v1/accounts/verify_credentials'));
    this.known.set(p.id, p);
    return p;
  }

  async people(): Promise<Person[]> {
    if (await this.clickApi()) {
      const list = await this.req<Person[]>('/api/click/v1/people');
      list.forEach((p) => this.known.set(p.id, p));
    }
    return [...this.known.values()];
  }

  async rings(): Promise<Ring[]> {
    if (await this.clickApi()) return this.req<Ring[]>('/api/click/v1/rings');
    return [];
  }

  async cliques(): Promise<Clique[]> {
    if ((await this.clickApi())?.cliques) return this.req<Clique[]>('/api/click/v1/cliques');
    // plain Bonfire: show its circles, with their members
    const d = await this.gql<{ myCircles: { id: string; name: string; summary?: string }[] }>('query { myCircles(limit: 50, filter: { excludeStereotypes: true, excludeBuiltIns: true }) { id name summary } }');
    return Promise.all(d.myCircles.map(async (c) => {
      const m = await this.gql<{ circleMembers: { entries: { subjectId: string; subject?: { id: string; profile?: { name?: string }; character?: { username?: string } } }[] } }>(
        'query($id: ID!) { circleMembers(circleId: $id, limit: 100) { entries { subjectId subject { id profile { name } character { username } } } } }', { id: c.id },
      ).catch(() => ({ circleMembers: { entries: [] } }));
      for (const e of m.circleMembers.entries) {
        if (!this.known.has(e.subjectId)) this.known.set(e.subjectId, { id: e.subjectId, name: e.subject?.profile?.name || e.subject?.character?.username || 'Someone' });
      }
      return { id: c.id, name: c.name, summary: c.summary, kind: 'crew' as CliqueKind, personIds: m.circleMembers.entries.map((e) => e.subjectId) };
    }));
  }

  async createClique(name: string, kind: CliqueKind, personIds: string[]): Promise<Clique> {
    if ((await this.clickApi())?.cliques) return this.req<Clique>('/api/click/v1/cliques', { method: 'POST', body: JSON.stringify({ name, kind, person_ids: personIds }) });
    const d = await this.gql<{ createCircle: { id: string; name: string } }>('mutation($c: CircleInput!) { createCircle(circle: $c) { id name } }', { c: { name } });
    if (personIds.length) await this.gql('mutation($id: ID!, $s: [ID!]!) { addToCircle(circleId: $id, subjectIds: $s) }', { id: d.createCircle.id, s: personIds });
    return { id: d.createCircle.id, name, kind, personIds };
  }

  async setSpots(cliqueId: string, spots: Omit<Spot, 'id'>[]): Promise<Clique> {
    if (!(await this.clickApi())?.places) throw new Error("This server can't keep hangout spots yet.");
    return this.req<Clique>(`/api/click/v1/cliques/${encodeURIComponent(cliqueId)}/spots`, { method: 'PUT', body: JSON.stringify({ spots: spots.map((sp) => ({ name: sp.name, place_id: sp.placeId, private: sp.private })) }) });
  }

  async leaveOrDeleteClique(id: string): Promise<void> {
    if ((await this.clickApi())?.cliques) return this.req<void>(`/api/click/v1/cliques/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await this.gql('mutation($id: ID!) { deleteCircle(id: $id) }', { id });
  }

  private fix(g: Gathering): Gathering {
    return { ...g, color: g.color || colorFor(g.title), guests: g.guests || [], bring: g.bring || [], chat: g.chat || [] };
  }

  async upcoming(): Promise<Gathering[]> {
    if (!(await this.clickApi())?.events) return [];
    return (await this.req<Gathering[]>('/api/click/v1/gatherings')).map((g) => this.fix(g));
  }

  async gathering(id: string) {
    if (!(await this.clickApi())?.events) this.needClick();
    return this.fix(await this.req<Gathering>(`/api/click/v1/gatherings/${encodeURIComponent(id)}`));
  }

  async create(input: NewGathering) {
    if (!(await this.clickApi())?.events) this.needClick();
    return this.fix(await this.req<Gathering>('/api/click/v1/gatherings', { method: 'POST', body: JSON.stringify(input) }));
  }

  private act(id: string, what: string, body: unknown, method = 'POST') {
    return this.req<Gathering>(`/api/click/v1/gatherings/${encodeURIComponent(id)}/${what}`, { method, body: JSON.stringify(body) }).then((g) => this.fix(g));
  }

  answer(id: string, answer: Answer | null) {
    return answer ? this.act(id, 'answer', { answer }) : this.act(id, 'answer', {}, 'DELETE');
  }
  claim(id: string, itemId: string, mine: boolean) { return this.act(id, 'bring', { item_id: itemId, mine }); }
  setFree(id: string, keys: string[]) { return this.act(id, 'free', { keys }); }
  chooseTime(id: string, key: string) { return this.act(id, 'choose', { key }); }
  say(id: string, text: string) { return this.act(id, 'chat', { text }); }

  ride(id: string, mine: boolean) { return this.act(id, 'ride', { mine }); }
  async presences(): Promise<Presence[]> { return this.clickFeatures.has('places') ? this.req<Presence[]>('/api/click/v1/presences') : []; }
  sayWhere(input: NewPresence) { return this.req<Presence>('/api/click/v1/presences', { method: 'POST', body: JSON.stringify(input) }); }
  endPresence(id: string) { return this.req<void>(`/api/click/v1/presences/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  async places() { return this.clickFeatures.has('places') ? this.req<{ all: Place[]; followed: string[] }>('/api/click/v1/places') : { all: [], followed: [] }; }
  followPlace(id: string, follow: boolean) { return this.req<void>(`/api/click/v1/places/${encodeURIComponent(id)}/follow`, { method: follow ? 'POST' : 'DELETE' }); }

  async discover(): Promise<Gathering[]> {
    if (!this.clickFeatures.has('discover')) return [];
    return (await this.req<Gathering[]>('/api/click/v1/discover')).map((g) => this.fix(g));
  }

  async feed(): Promise<Post[]> {
    if ((await this.clickApi()) && this.clickFeatures.has('feed')) return this.req<Post[]>('/api/click/v1/feed');
    // plain Bonfire: the Mastodon home timeline, newest first, only the last week, and it ends
    const weekAgo = Date.now() - 7 * 86400_000;
    const statuses = await this.req<{ id: string; account: MastoAccount; content: string; created_at: string; visibility: string; reblog?: unknown }[]>('/api/v1/timelines/home?limit=40');
    return statuses
      .filter((s) => !s.reblog && new Date(s.created_at).getTime() > weekAgo)
      .map((s) => {
        const p = toPerson(s.account);
        this.known.set(p.id, p);
        const label = s.visibility === 'public' ? 'Public' : s.visibility === 'unlisted' ? 'Quiet public' : s.visibility === 'private' ? 'Followers' : 'Only people mentioned';
        return { id: s.id, authorId: p.id, text: stripHtml(s.content), at: s.created_at, audienceLabel: label };
      });
  }

  async post(text: string, audience: Audience): Promise<Post> {
    if ((await this.clickApi())?.posting) return this.req<Post>('/api/click/v1/posts', { method: 'POST', body: JSON.stringify({ text, audience }) });
    // plain Mastodon API can only do public or followers: refuse anything narrower rather than widen it
    if (audience.kind === 'clique' || audience.kind === 'ring' || audience.kind === 'invite') {
      throw new Error('This server can\'t post to a clique or ring yet, and Click won\'t post it more widely than you chose.');
    }
    const s = await this.req<{ id: string; created_at: string; account: MastoAccount }>('/api/v1/statuses', { method: 'POST', body: JSON.stringify({ status: text, visibility: 'public' }) });
    return { id: s.id, authorId: s.account.id, text, at: s.created_at, audienceLabel: 'Public' };
  }

  async signOut() {
    localStorage.removeItem(SESSION);
  }
}
