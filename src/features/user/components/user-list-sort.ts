import { Schema } from "effect";

import type { User } from "@/features/user/domain/user";

export const SortColumn = Schema.Literals(["name", "username", "email"]);

export type SortColumn = typeof SortColumn.Type;

export const Sort = Schema.Struct({
  column: SortColumn,
  direction: Schema.Literals(["asc", "desc"]),
});

export type Sort = typeof Sort.Type;

export const columns: ReadonlyArray<{
  readonly key: SortColumn;
  readonly label: string;
}> = [
  { key: "name", label: "Name" },
  { key: "username", label: "Username" },
  { key: "email", label: "Email" },
];

export const nextSort = (
  sort: Sort | null,
  column: SortColumn,
): Sort | null => {
  if (sort?.column !== column) return { column, direction: "asc" };

  if (sort.direction === "asc") return { column, direction: "desc" };

  return null;
};

export const sortUsers = (
  users: ReadonlyArray<User>,
  sort: Sort | null,
): ReadonlyArray<User> => {
  if (sort === null) return users;

  const ascending = users.toSorted((a, b) =>
    a[sort.column].localeCompare(b[sort.column], undefined, {
      sensitivity: "base",
    }),
  );

  if (sort.direction === "asc") return ascending;

  return ascending.toReversed();
};

export const directionOf = (sort: Sort | null, column: SortColumn) => {
  if (sort?.column === column) return sort.direction;

  return null;
};

export const ariaSort = (direction: "asc" | "desc" | null) => {
  if (direction === "asc") return "ascending";

  if (direction === "desc") return "descending";

  return "none";
};

export const sortAnnouncement = (sort: Sort | null) => {
  if (sort === null) return "Sort cleared";

  return `Sorted by ${sort.column}, ${ariaSort(sort.direction)}`;
};
