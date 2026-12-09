// The shapes the screens work with. Both the demo and a real Click server
// are turned into these, so the screens never care where the data came from.

export type Kind = 'hangout' | 'plan' | 'event';
export type Answer = 'going' | 'maybe' | 'cant';
export type RingId = 'closest' | 'friends' | 'clicked' | 'followers';
export type CliqueKind = 'crew' | 'community' | 'organisation' | 'family' | 'neighbourhood';

export interface Person {
  id: string;
  name: string;
  handle?: string;
  /** set when this person is on another fediverse server */
  remote?: boolean;
  avatar?: string;
}

/**
 * Who can see something. Click never widens this on its own: it is always
 * what the person picked, and the narrowest choice ("people I invite") is the default.
 */
export type Audience =
  | { kind: 'invite'; personIds: string[] }
  | { kind: 'clique'; cliqueId: string }
  | { kind: 'ring'; ring: 'closest' | 'friends' }
  | { kind: 'public' };

export interface Guest {
  personId: string;
  answer: Answer | 'invited';
  /** a plus-one hangs off the person who brought them */
  plusOneOf?: string;
}

export interface BringItem {
  id: string;
  label: string;
  personId?: string;
}

export interface ChatMessage {
  id: string;
  personId: string;
  text: string;
  at: string;
}

/** A plan is a gathering without a time yet: everyone marks when they are free. */
export interface PlanGrid {
  /** ISO dates (yyyy-mm-dd) the plan is choosing between */
  days: string[];
  slots: { id: string; label: string; startsAt: string }[];
  /** personId -> list of "day|slot" keys they are free */
  free: Record<string, string[]>;
  /** set once the host picks the time */
  chosen?: string;
}

export interface Gathering {
  id: string;
  kind: Kind;
  title: string;
  description?: string;
  /** ISO date-time; empty for a plan that has no time yet */
  start?: string;
  end?: string;
  place?: string;
  hostId: string;
  audience: Audience;
  /** shown on the cover: the clique's name for a clique hangout */
  coverLabel?: string;
  color: string;
  guests: Guest[];
  bring: BringItem[];
  chat: ChatMessage[];
  plan?: PlanGrid;
  /** a short note on getting there together, such as a shared train */
  travel?: string;
  /** for public events from elsewhere: how many of my people are interested */
  friendsInterested?: number;
  /** web address of the event, for sharing outside Click */
  url?: string;
}

export interface Ring {
  id: RingId;
  name: string;
  note: string;
  personIds: string[];
}

export interface Clique {
  id: string;
  name: string;
  kind: CliqueKind;
  personIds: string[];
  summary?: string;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  at: string;
  audienceLabel: string;
}

export interface NewGathering {
  kind: Kind;
  title: string;
  description?: string;
  start?: string;
  end?: string;
  place?: string;
  audience: Audience;
  bring: string[];
  plan?: { days: string[] };
}

/** What a server can do, so the app hides what it can't instead of showing dead buttons. */
export interface Features {
  events: boolean;
  plans: boolean;
  bringLists: boolean;
  chat: boolean;
  cliques: boolean;
  posting: boolean;
}

export interface Backend {
  readonly mode: 'demo' | 'server';
  readonly serverName: string;
  features(): Promise<Features>;
  me(): Promise<Person>;
  people(): Promise<Person[]>;
  rings(): Promise<Ring[]>;
  cliques(): Promise<Clique[]>;
  createClique(name: string, kind: CliqueKind, personIds: string[]): Promise<Clique>;
  leaveOrDeleteClique(id: string): Promise<void>;
  upcoming(): Promise<Gathering[]>;
  gathering(id: string): Promise<Gathering>;
  create(input: NewGathering): Promise<Gathering>;
  answer(id: string, answer: Answer | null): Promise<Gathering>;
  claim(id: string, itemId: string, mine: boolean): Promise<Gathering>;
  setFree(id: string, keys: string[]): Promise<Gathering>;
  chooseTime(id: string, key: string): Promise<Gathering>;
  say(id: string, text: string): Promise<Gathering>;
  feed(): Promise<Post[]>;
  post(text: string, audience: Audience): Promise<Post>;
  /** where the person can export or delete their account (a server page) */
  accountPageUrl?: string;
  signOut(): Promise<void>;
}
