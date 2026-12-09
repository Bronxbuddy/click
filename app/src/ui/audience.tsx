import type { Audience, Clique, Person } from '../data/types';

export function audienceLabel(a: Audience, cliques?: Clique[], people?: Map<string, Person>): string {
  switch (a.kind) {
    case 'public': return 'Public';
    case 'ring': return a.ring === 'closest' ? 'Your Closest ring' : 'Your Friends ring';
    case 'clique': return cliques?.find((c) => c.id === a.cliqueId)?.name ?? 'One clique';
    case 'invite': {
      if (!people) return 'Invited people';
      const names = a.personIds.map((id) => people.get(id)?.name).filter(Boolean) as string[];
      return names.length <= 2 ? names.join(' and ') || 'Invited people' : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
    }
  }
}

/** Plain words on who will see it, shown right under the choice. */
export function audienceNote(a: Audience, cliques: Clique[]): string {
  switch (a.kind) {
    case 'invite': return a.personIds.length ? `Only the ${a.personIds.length === 1 ? 'person' : `${a.personIds.length} people`} you invite will see it.` : 'Only the people you invite will see it. Pick them below.';
    case 'clique': { const c = cliques.find((x) => x.id === a.cliqueId); return c ? `Everyone in ${c.name} (${c.personIds.length}) will see it, and nobody else.` : 'Pick a clique below.'; }
    case 'ring': return a.ring === 'closest' ? 'Only your Closest ring will see it.' : 'Your Friends ring will see it (that includes Closest).';
    case 'public': return 'Anyone can find it, also on other fediverse sites. Pick this only for open events.';
  }
}
