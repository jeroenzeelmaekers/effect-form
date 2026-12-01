import { FILTER_FIELD_PREFIXES } from "@/features/user/domain/user-filter";

export interface Suggestion {
  readonly label: string;
  readonly hint: string;
}

const BASE_SUGGESTIONS: ReadonlyArray<Suggestion> = [
  ...FILTER_FIELD_PREFIXES.map((p) => ({ label: p, hint: "field filter" })),
  { label: "AND", hint: "both must match" },
  { label: "OR", hint: "either must match" },
];

const CONSECUTIVE_MATCH_WEIGHT = 2;

function fuzzyScore(candidate: string, query: string): number {
  if (!query) return 0;
  const c = candidate.toLowerCase();
  const q = query.toLowerCase();

  let ci = 0;
  let qi = 0;
  let score = 0;
  let consecutive = 0;

  while (ci < c.length && qi < q.length) {
    if (c[ci] === q[qi]) {
      consecutive++;
      score += consecutive * CONSECUTIVE_MATCH_WEIGHT;
      qi++;
    } else {
      consecutive = 0;
    }

    ci++;
  }

  if (qi < q.length) return -1;

  return score;
}

export function getFuzzySuggestions(input: string): ReadonlyArray<Suggestion> {
  if (!input.trim()) return [];

  return BASE_SUGGESTIONS.flatMap((s) => {
    const score = fuzzyScore(s.label, input);

    if (score < 0) return [];

    return [{ ...s, score }];
  })
    .toSorted((a, b) => b.score - a.score)
    .map(({ label, hint }) => ({ label, hint }));
}

export function matchedIndexes(
  label: string,
  query: string,
): ReadonlySet<number> {
  const q = query.toLowerCase();
  const l = label.toLowerCase();
  const matched = new Set<number>();
  let qi = 0;

  for (let i = 0; i < l.length && qi < q.length; i++) {
    if (l[i] === q[qi]) {
      matched.add(i);
      qi++;
    }
  }

  return matched;
}
