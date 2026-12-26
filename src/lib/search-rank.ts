/**
 * Shared isomorphic relevance ranking and compact logo encoding utilities
 * used by both server API routes and the zero-dependency client search engine.
 */

export const NCAA_LOGO_BASE =
  'https://www.ncaa.com/sites/default/files/images/logos/schools/bgl/';

export function compactLogo(url?: string): string {
  if (!url) return '';
  if (url.startsWith(NCAA_LOGO_BASE)) {
    return url.slice(NCAA_LOGO_BASE.length);
  }
  return url;
}

export function expandLogo(encoded?: string): string | undefined {
  if (!encoded) return undefined;
  if (
    encoded.startsWith('http://') ||
    encoded.startsWith('https://') ||
    encoded.startsWith('/')
  ) {
    return encoded;
  }
  return `${NCAA_LOGO_BASE}${encoded}`;
}

export interface NamedSearchable {
  nameLower: string;
}

/**
 * 3-tier O(N) relevance ranking for school / sport names:
 * 1) Prefix match ("Stanford..." for "stan")
 * 2) Word-boundary match ("University of Alabama", "Miami (OH)" for "ala"/"oh")
 * 3) Substring match ("Augustana" for "stan")
 */
export function rankByName<T extends NamedSearchable>(
  items: readonly T[],
  rawQuery: string
): T[] {
  const needle = rawQuery.trim().toLowerCase();
  if (!needle) return [];

  const spaceNeedle = ` ${needle}`;
  const dashNeedle = `-${needle}`;
  const parenNeedle = `(${needle}`;

  const prefixMatches: T[] = [];
  const wordMatches: T[] = [];
  const substringMatches: T[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const lower = item.nameLower;
    if (lower.startsWith(needle)) {
      prefixMatches.push(item);
    } else if (
      lower.includes(spaceNeedle) ||
      lower.includes(dashNeedle) ||
      lower.includes(parenNeedle)
    ) {
      wordMatches.push(item);
    } else if (lower.includes(needle)) {
      substringMatches.push(item);
    }
  }

  return prefixMatches.concat(wordMatches, substringMatches);
}

export interface CoachSearchable {
  firstLower: string;
  lastLower: string;
  fullLower: string;
  schoolLower?: string;
}

/**
 * 3-tier O(N) relevance ranking for coaches supporting single-term and multi-word
 * queries ("First Last" and "Last First"):
 * 1) Direct prefix match on full name, first name, or last name
 * 2) All query tokens match at word/field boundaries
 * 3) All query tokens appear anywhere in the coach name
 */
export function rankCoaches<T extends CoachSearchable>(
  items: readonly T[],
  rawQuery: string
): T[] {
  const normalized = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return [];

  const tokens = normalized.split(' ').slice(0, 4);
  const prefixMatches: T[] = [];
  const wordMatches: T[] = [];
  const substringMatches: T[] = [];

  if (tokens.length === 1) {
    const needle = tokens[0];
    const spaceNeedle = ` ${needle}`;
    const dashNeedle = `-${needle}`;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (
        item.firstLower.startsWith(needle) ||
        item.lastLower.startsWith(needle) ||
        item.fullLower.startsWith(needle)
      ) {
        prefixMatches.push(item);
      } else if (
        item.fullLower.includes(spaceNeedle) ||
        item.fullLower.includes(dashNeedle)
      ) {
        wordMatches.push(item);
      } else if (item.fullLower.includes(needle)) {
        substringMatches.push(item);
      }
    }

    return prefixMatches.concat(wordMatches, substringMatches);
  }

  // Multi-word query (e.g. "Nick Saban" or "Saban Nick")
  const firstToken = tokens[0];
  const restJoined = tokens.slice(1).join(' ');

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const full = item.fullLower;

    // Every token must match somewhere in the coach's full name
    let allFound = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!full.includes(tokens[t])) {
        allFound = false;
        break;
      }
    }
    if (!allFound) continue;

    if (
      full.startsWith(normalized) ||
      (item.firstLower.startsWith(firstToken) &&
        item.lastLower.startsWith(restJoined)) ||
      (item.lastLower.startsWith(firstToken) &&
        item.firstLower.startsWith(restJoined))
    ) {
      prefixMatches.push(item);
    } else {
      let allBoundary = true;
      for (let t = 0; t < tokens.length; t++) {
        const tok = tokens[t];
        if (
          !item.firstLower.startsWith(tok) &&
          !item.lastLower.startsWith(tok) &&
          !full.includes(` ${tok}`) &&
          !full.includes(`-${tok}`)
        ) {
          allBoundary = false;
          break;
        }
      }
      if (allBoundary) {
        wordMatches.push(item);
      } else {
        substringMatches.push(item);
      }
    }
  }

  return prefixMatches.concat(wordMatches, substringMatches);
}
