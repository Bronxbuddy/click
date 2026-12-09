// The demo: a made-up week with made-up friends, kept only in this browser
// (localStorage). Nothing leaves the device. "Start over" in You wipes it.

import type {
  Answer, Audience, Backend, Clique, CliqueKind, Features, Gathering, NewGathering, Person, Post, Ring,
} from './types';
import { addDays, at, isoDate, startOfDay } from '../lib/time';
import { colorFor } from '../ui/colors';

const KEY = 'click-demo-v1';
const ME = 'me';

interface State {
  myName: string;
  people: Person[];
  rings: Ring[];
  cliques: Clique[];
  gatherings: Gathering[];
  posts: Post[];
  seq: number;
}

/** the next given weekday (0 = Sunday) after today, at least `min` days away */
function next(dow: number, min = 1): Date {
  let d = addDays(startOfDay(new Date()), min);
  while (d.getDay() !== dow) d = addDays(d, 1);
  return d;
}

const LUNCH = { id: 'lunch', label: 'Lunch', startsAt: '12:30' };
const AFTERNOON = { id: 'afternoon', label: 'Afternoon', startsAt: '15:00' };
const EVENING = { id: 'evening', label: 'Evening', startsAt: '19:00' };

function seed(myName: string): State {
  const p = (id: string, name: string, extra: Partial<Person> = {}): Person => ({ id, name, handle: `@${id}@click.example`, ...extra });
  const people: Person[] = [
    p(ME, myName),
    p('sam', 'Sam'), p('noor', 'Noor'), p('jamal', 'Jamal'), p('luca', 'Luca'),
    p('ines', 'Inès'), p('mira', 'Mira'), p('tom', 'Tom'), p('elif', 'Elif'),
    p('ruben', 'Ruben', { handle: '@ruben@mastodon.social', remote: true }),
    p('an', 'An'), p('kobe', 'Kobe'), p('lotte', 'Lotte'),
  ];
  const rings: Ring[] = [
    { id: 'closest', name: 'Closest', note: 'The few you would call at 3 am', personIds: ['sam', 'noor', 'luca'] },
    { id: 'friends', name: 'Friends', note: 'People you clicked with and see often', personIds: ['sam', 'noor', 'luca', 'jamal', 'ines', 'mira'] },
    { id: 'clicked', name: 'Clicked', note: 'Everyone you clicked with', personIds: ['sam', 'noor', 'luca', 'jamal', 'ines', 'mira', 'tom', 'elif', 'ruben'] },
    { id: 'followers', name: 'Followers', note: 'They follow you; you did not click', personIds: ['an', 'kobe', 'lotte'] },
  ];
  const cliques: Clique[] = [
    { id: 'boardgames', name: 'Board game night', kind: 'crew', personIds: ['sam', 'noor', 'jamal', 'luca'] },
    { id: 'climbing', name: 'Climbing Leuven', kind: 'community', personIds: ['ines', 'tom', 'elif', 'ruben'] },
    { id: 'housemates', name: 'Housemates', kind: 'crew', personIds: ['mira', 'luca'] },
    { id: 'repair', name: 'Neighbourhood repair café', kind: 'organisation', personIds: ['an', 'kobe', 'tom'] },
    { id: 'family', name: 'Family', kind: 'family', personIds: ['lotte'] },
  ];

  const fri = next(5, 1), sat = next(6, 1), tue = next(2, 3);
  const nextMon = next(1, 2);
  const planDays = [0, 1, 2, 3, 4].map((i) => isoDate(addDays(nextMon, i)));
  const key = (i: number, slot: string) => `${planDays[i]}|${slot}`;
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const gatherings: Gathering[] = [
    {
      id: 'coffee-noor', kind: 'plan', title: 'Coffee one afternoon', hostId: 'noor',
      description: 'Catching up before the holidays. The place near the station?',
      audience: { kind: 'invite', personIds: [ME] }, color: colorFor('coffee-noor'),
      guests: [{ personId: 'noor', answer: 'going' }, { personId: ME, answer: 'invited' }], bring: [], chat: [],
      plan: { days: planDays, slots: [AFTERNOON], free: { noor: [key(1, 'afternoon'), key(2, 'afternoon'), key(4, 'afternoon')] } },
    },
    {
      id: 'boardgames-fri', kind: 'hangout', title: "Board games at Sam's", hostId: 'sam',
      start: at(isoDate(fri), '19:30'), place: "Sam's place, Leuven",
      audience: { kind: 'clique', cliqueId: 'boardgames' }, coverLabel: 'Board game night', color: '#7A4B8C',
      guests: [
        { personId: 'sam', answer: 'going' }, { personId: 'noor', answer: 'going' },
        { personId: 'jamal', answer: 'going' }, { personId: 'luca', answer: 'maybe' },
        { personId: ME, answer: 'invited' },
      ],
      bring: [{ id: 'b1', label: 'Snacks', personId: 'jamal' }, { id: 'b2', label: 'A two-player game' }, { id: 'b3', label: 'Something to drink' }],
      chat: [{ id: 'c1', personId: 'sam', text: 'Wingspan is back from repair, so we can finally finish that game.', at: hoursAgo(5) }],
      travel: 'Noor is taking the 18:52 train from Brussels-Central. Join her?',
    },
    {
      id: 'market-sat', kind: 'event', title: 'Winter market walk', hostId: 'an', coverLabel: 'Neighbourhood repair café',
      start: at(isoDate(sat), '14:00'), end: at(isoDate(sat), '17:00'), place: 'Ladeuzeplein, Leuven',
      description: 'A slow walk past the stalls, then soup at the repair café. Bring a mug.',
      audience: { kind: 'public' }, color: '#C8432B', guests: [{ personId: 'tom', answer: 'going' }, { personId: 'an', answer: 'maybe' }],
      bring: [], chat: [], friendsInterested: 3,
    },
    {
      id: 'lunch-sam', kind: 'plan', title: 'Lunch with Sam', hostId: ME,
      audience: { kind: 'invite', personIds: ['sam'] }, color: colorFor('lunch-sam'),
      guests: [{ personId: ME, answer: 'going' }, { personId: 'sam', answer: 'going' }], bring: [], chat: [],
      plan: {
        days: planDays, slots: [LUNCH, AFTERNOON, EVENING],
        free: {
          sam: [key(0, 'afternoon'), key(1, 'lunch'), key(2, 'lunch'), key(3, 'evening'), key(4, 'lunch'), key(4, 'afternoon')],
          [ME]: [key(1, 'lunch'), key(0, 'evening')],
        },
      },
    },
    {
      id: 'climb-tue', kind: 'event', title: 'Beginners bouldering evening', hostId: 'ines',
      start: at(isoDate(tue), '19:00'), end: at(isoDate(tue), '21:30'), place: 'Klimzaal Boulder Leuven',
      description: 'Shoes can be rented at the desk. We meet by the lockers.',
      audience: { kind: 'clique', cliqueId: 'climbing' }, coverLabel: 'Climbing Leuven', color: '#1F6F68',
      guests: [{ personId: 'ines', answer: 'going' }, { personId: 'tom', answer: 'going' }, { personId: 'elif', answer: 'maybe' }],
      bring: [], chat: [],
    },
  ];

  const posts: Post[] = [
    { id: 'p1', authorId: 'luca', text: 'Finished fixing the bike lights. The repair café folks are wizards.', at: hoursAgo(3), audienceLabel: 'Friends' },
    { id: 'p2', authorId: 'noor', text: 'Anyone up for the Christmas concert at the Predikherenkerk next week? I have two spare tickets.', at: hoursAgo(20), audienceLabel: 'Closest' },
    { id: 'p3', authorId: 'ines', text: 'New routes are up at the climbing gym. The yellow one is evil.', at: hoursAgo(30), audienceLabel: 'Climbing Leuven' },
    { id: 'p4', authorId: 'mira', text: 'Soup night at ours on Sunday, there is enough for everyone in the house.', at: hoursAgo(52), audienceLabel: 'Housemates' },
  ];

  return { myName, people, rings, cliques, gatherings, posts, seq: 1 };
}

export class DemoBackend implements Backend {
  readonly mode = 'demo' as const;
  readonly serverName = 'Demo (only on this device)';
  private s: State;

  constructor(myName?: string) {
    const saved = localStorage.getItem(KEY);
    this.s = saved ? (JSON.parse(saved) as State) : seed(myName || 'Friend');
    this.save();
  }

  static exists() { return !!localStorage.getItem(KEY); }

  private save() { localStorage.setItem(KEY, JSON.stringify(this.s)); }
  private id(prefix: string) { return `${prefix}-${Date.now().toString(36)}-${this.s.seq++}`; }
  private find(id: string): Gathering {
    const g = this.s.gatherings.find((x) => x.id === id);
    if (!g) throw new Error('This plan is gone. Maybe it was cancelled.');
    return g;
  }
  private done<T>(v: T): Promise<T> { this.save(); return Promise.resolve(structuredClone(v)); }

  async features(): Promise<Features> {
    return { events: true, plans: true, bringLists: true, chat: true, cliques: true, posting: true };
  }
  async me() { return structuredClone(this.s.people.find((p) => p.id === ME)!); }
  async people() { return structuredClone(this.s.people); }
  async rings() { return structuredClone(this.s.rings); }
  async cliques() { return structuredClone(this.s.cliques); }

  createClique(name: string, kind: CliqueKind, personIds: string[]) {
    const c: Clique = { id: this.id('clique'), name, kind, personIds };
    this.s.cliques.push(c);
    return this.done(c);
  }

  leaveOrDeleteClique(id: string) {
    this.s.cliques = this.s.cliques.filter((c) => c.id !== id);
    return this.done(undefined);
  }

  async upcoming() {
    const cutoff = startOfDay(new Date()).getTime();
    return structuredClone(this.s.gatherings.filter((g) => !g.start || new Date(g.start).getTime() >= cutoff));
  }

  async gathering(id: string) { return structuredClone(this.find(id)); }

  create(input: NewGathering) {
    const g: Gathering = {
      id: this.id(input.kind), kind: input.kind, title: input.title, description: input.description,
      start: input.start, end: input.end, place: input.place, hostId: ME, audience: input.audience,
      coverLabel: input.audience.kind === 'clique' ? this.s.cliques.find((c) => c.id === (input.audience as { cliqueId: string }).cliqueId)?.name : undefined,
      color: colorFor(input.title), guests: [{ personId: ME, answer: 'going' }, ...this.invitees(input.audience).map((personId) => ({ personId, answer: 'invited' as const }))],
      bring: input.bring.filter(Boolean).map((label, i) => ({ id: `b${i}`, label })), chat: [],
      plan: input.plan ? { days: input.plan.days, slots: [LUNCH, AFTERNOON, EVENING], free: {} } : undefined,
    };
    this.s.gatherings.push(g);
    return this.done(g);
  }

  /** the people a gathering is sent to, worked out from the audience the person picked */
  private invitees(a: Audience): string[] {
    if (a.kind === 'invite') return a.personIds;
    if (a.kind === 'clique') return this.s.cliques.find((c) => c.id === a.cliqueId)?.personIds ?? [];
    if (a.kind === 'ring') return this.s.rings.find((r) => r.id === a.ring)?.personIds ?? [];
    return [];
  }

  answer(id: string, answer: Answer | null) {
    const g = this.find(id);
    const mine = g.guests.find((x) => x.personId === ME);
    if (answer === null) g.guests = g.guests.filter((x) => x.personId !== ME);
    else if (mine) mine.answer = answer;
    else g.guests.push({ personId: ME, answer });
    return this.done(g);
  }

  claim(id: string, itemId: string, mine: boolean) {
    const g = this.find(id);
    const item = g.bring.find((b) => b.id === itemId);
    if (item) item.personId = mine ? ME : undefined;
    return this.done(g);
  }

  setFree(id: string, keys: string[]) {
    const g = this.find(id);
    if (g.plan) g.plan.free[ME] = keys;
    const mine = g.guests.find((x) => x.personId === ME);
    if (mine && mine.answer === 'invited') mine.answer = 'going';
    return this.done(g);
  }

  chooseTime(id: string, key: string) {
    const g = this.find(id);
    if (!g.plan) return this.done(g);
    const [day, slotId] = key.split('|');
    const slot = g.plan.slots.find((s) => s.id === slotId)!;
    g.plan.chosen = key;
    g.start = at(day, slot.startsAt);
    g.kind = 'hangout';
    return this.done(g);
  }

  say(id: string, text: string) {
    const g = this.find(id);
    g.chat.push({ id: this.id('msg'), personId: ME, text, at: new Date().toISOString() });
    return this.done(g);
  }

  async feed() {
    const weekAgo = Date.now() - 7 * 86400_000;
    return structuredClone(this.s.posts.filter((p) => new Date(p.at).getTime() > weekAgo).sort((a, b) => b.at.localeCompare(a.at)));
  }

  post(text: string, audience: Audience) {
    const label = audience.kind === 'public' ? 'Public'
      : audience.kind === 'clique' ? this.s.cliques.find((c) => c.id === audience.cliqueId)?.name ?? 'A clique'
      : audience.kind === 'ring' ? (audience.ring === 'closest' ? 'Closest' : 'Friends')
      : 'People you picked';
    const p: Post = { id: this.id('post'), authorId: ME, text, at: new Date().toISOString(), audienceLabel: label };
    this.s.posts.push(p);
    return this.done(p);
  }

  async signOut() { localStorage.removeItem(KEY); }
}
