import type { User } from "@/features/user/domain/user";

export type RawToken =
  | { kind: "field"; field: FieldKey; value: string }
  | { kind: "text"; value: string }
  | { kind: "op"; op: "AND" | "OR" }
  | { kind: "lparen" }
  | { kind: "rparen" };

export type FieldKey = "name" | "username" | "email";

export const FIELD_KEYS: ReadonlyArray<FieldKey> = [
  "name",
  "username",
  "email",
];

const FIELD_PATTERN = /^(name|username|email):(.+)$/i;

const OP_PATTERN = /^(AND|OR)$/i;

function isFieldKey(value: string): value is FieldKey {
  return value === "name" || value === "username" || value === "email";
}

export const FILTER_FIELD_PREFIXES: ReadonlyArray<`${FieldKey}:`> = [
  "name:",
  "username:",
  "email:",
];

export function tokenize(query: string): RawToken[] {
  const parts = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((part) => {
      const pieces: string[] = [];
      let s = part;

      while (s.startsWith("(")) {
        pieces.push("(");
        s = s.slice(1);
      }

      const tail: string[] = [];

      while (s.endsWith(")")) {
        tail.unshift(")");
        s = s.slice(0, -1);
      }

      if (s) pieces.push(s);

      return [...pieces, ...tail];
    })
    .filter(Boolean);

  return parts.map((part): RawToken => {
    if (part === "(") return { kind: "lparen" };

    if (part === ")") return { kind: "rparen" };

    if (OP_PATTERN.test(part)) {
      const op = part.toUpperCase();

      if (op === "AND") return { kind: "op", op: "AND" };

      return { kind: "op", op: "OR" };
    }

    const match = FIELD_PATTERN.exec(part);

    if (match) {
      const field = match[1].toLowerCase();

      if (!isFieldKey(field)) return { kind: "text", value: part };

      return {
        kind: "field",
        field,
        value: match[2],
      };
    }

    return { kind: "text", value: part };
  });
}

export type FilterNode =
  | { kind: "field"; field: FieldKey; value: string }
  | { kind: "text"; value: string }
  | { kind: "and"; left: FilterNode; right: FilterNode }
  | { kind: "or"; left: FilterNode; right: FilterNode };

const PRECEDENCE = { OR: 1, AND: 2 } as const;

function parseExpression(
  tokens: RawToken[],
  minPrec: number,
): FilterNode | null {
  const initial = parsePrimary(tokens);

  if (!initial) return null;

  let left: FilterNode = initial;

  while (tokens.length > 0) {
    const next = tokens[0];

    if (next.kind !== "op") {
      if (PRECEDENCE.AND <= minPrec) break;
      const right = parseExpression(tokens, PRECEDENCE.AND);

      if (!right) break;
      left = { kind: "and", left, right };
      continue;
    }

    const prec = PRECEDENCE[next.op];

    if (prec <= minPrec) break;

    tokens.shift();
    const right = parseExpression(tokens, prec);

    if (!right) break;

    if (next.op === "AND") {
      left = { kind: "and", left, right };
    } else {
      left = { kind: "or", left, right };
    }
  }

  return left;
}

function parsePrimary(tokens: RawToken[]): FilterNode | null {
  if (tokens.length === 0) return null;
  const t = tokens[0];

  if (t.kind === "lparen") {
    tokens.shift();
    const inner = parseExpression(tokens, 0);

    if (tokens.length > 0 && tokens[0].kind === "rparen") {
      tokens.shift();
    }

    return inner;
  }

  if (t.kind === "op" || t.kind === "rparen") return null;
  tokens.shift();

  if (t.kind === "field") {
    return { kind: "field", field: t.field, value: t.value };
  }

  return { kind: "text", value: t.value };
}

export function parseFilterQuery(query: string): FilterNode | null {
  const tokens = tokenize(query);

  if (tokens.length === 0) return null;

  return parseExpression(tokens, 0);
}

export function matchValue(pattern: string, haystack: string): boolean {
  const p = pattern.toLowerCase();
  const h = haystack.toLowerCase();

  if (!p.includes("*")) {
    return h.includes(p);
  }

  const regex = new RegExp(
    "^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$",
  );

  return regex.test(h);
}

function evaluateNode(node: FilterNode, user: User): boolean {
  switch (node.kind) {
    case "field": {
      return matchValue(node.value, user[node.field]);
    }

    case "text": {
      return (
        matchValue(node.value, user.name) ||
        matchValue(node.value, user.username) ||
        matchValue(node.value, user.email)
      );
    }

    case "and":
      return evaluateNode(node.left, user) && evaluateNode(node.right, user);
    case "or":
      return evaluateNode(node.left, user) || evaluateNode(node.right, user);
  }
}

export function applyFilter(users: User[], ast: FilterNode | null): User[] {
  if (!ast) return users;

  return users.filter((user) => evaluateNode(ast, user));
}

export function serializeTokens(tokens: RawToken[]): string {
  return tokens
    .map((token) => {
      switch (token.kind) {
        case "op":
          return token.op;
        case "field":
          return `${token.field}:${token.value}`;
        case "lparen":
          return "(";
        case "rparen":
          return ")";
        case "text":
          return token.value;
      }
    })
    .join(" ");
}

export function queryToSegments(query: string): RawToken[] {
  return tokenize(query);
}
