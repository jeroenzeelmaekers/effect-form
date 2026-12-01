import { type RawToken, tokenize } from "@/features/user/domain/user-filter";

export function segmentKey(segment: RawToken, index: number): string {
  switch (segment.kind) {
    case "field":
      return `field-${segment.field}:${segment.value}-${index}`;
    case "text":
      return `text-${segment.value}-${index}`;
    case "op":
      return `op-${segment.op}-${index}`;
    case "lparen":
    case "rparen":
      return `${segment.kind}-${index}`;
  }
}

export function segmentLabel(segment: RawToken | undefined): string {
  if (segment === undefined) return "";

  if (segment.kind === "field") return `${segment.field}:${segment.value}`;

  if (segment.kind === "text") return segment.value;

  return "";
}

export const isChip = (segment: RawToken | undefined) =>
  segment?.kind === "field" || segment?.kind === "text";

export function appendTokens(
  segments: ReadonlyArray<RawToken>,
  raw: string,
): ReadonlyArray<RawToken> | undefined {
  const token = raw.trim();

  if (!token) return undefined;

  const newTokens = tokenize(token);

  if (newTokens.length === 0) return undefined;

  const merged = [...segments];

  for (const t of newTokens) {
    const last = merged[merged.length - 1];

    if (t.kind === "op" && last?.kind === "op") continue;

    if (t.kind === "rparen") {
      const openCount = merged.filter((x) => x.kind === "lparen").length;
      const closeCount = merged.filter((x) => x.kind === "rparen").length;

      if (closeCount >= openCount) continue;
    }

    merged.push(t);
  }

  return merged;
}

export function removeSegmentAt(
  segments: ReadonlyArray<RawToken>,
  index: number,
): ReadonlyArray<RawToken> {
  const token = segments[index];
  const indicesToRemove = new Set([index]);

  if (token?.kind === "lparen") {
    let depth = 0;

    for (let i = index; i < segments.length; i++) {
      if (segments[i]?.kind === "lparen") depth++;
      else if (segments[i]?.kind === "rparen") {
        depth--;

        if (depth === 0) {
          indicesToRemove.add(i);
          break;
        }
      }
    }
  } else if (token?.kind === "rparen") {
    let depth = 0;

    for (let i = index; i >= 0; i--) {
      if (segments[i]?.kind === "rparen") depth++;
      else if (segments[i]?.kind === "lparen") {
        depth--;

        if (depth === 0) {
          indicesToRemove.add(i);
          break;
        }
      }
    }
  }

  const next = segments.filter((_, i) => !indicesToRemove.has(i));

  return next.filter((t, i) => {
    if (t.kind !== "op") return true;
    const prev = next[i - 1];
    const after = next[i + 1];

    if (!prev || !after) return false;

    if (prev.kind === "op") return false;

    return true;
  });
}

export function wrapRange(
  segments: ReadonlyArray<RawToken>,
  start: number,
  end: number,
): ReadonlyArray<RawToken> {
  return [
    ...segments.slice(0, start),
    { kind: "lparen" },
    ...segments.slice(start, end + 1),
    { kind: "rparen" },
    ...segments.slice(end + 1),
  ];
}

export function replaceSegmentAt(
  segments: ReadonlyArray<RawToken>,
  index: number,
  replacement: ReadonlyArray<RawToken>,
): ReadonlyArray<RawToken> {
  return [
    ...segments.slice(0, index),
    ...replacement,
    ...segments.slice(index + 1),
  ];
}
