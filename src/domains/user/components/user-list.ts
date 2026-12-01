import { Command, Component, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { ArrowDown, ArrowUp } from "lucide";

import { applyFilter, parseFilterQuery } from "@/domains/user/filter";
import type { User } from "@/domains/user/model";
import { ListUsers, UsersTag } from "@/domains/user/queries/list-users";
import { Button } from "@/shared/components/ui/button";
import { ErrorBlock } from "@/shared/components/ui/error";
import { Icon } from "@/shared/components/ui/icon";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
} from "@/shared/components/ui/table";

const SortColumn = Schema.Literals(["name", "username", "email"]);

type SortColumn = typeof SortColumn.Type;

const Sort = Schema.Struct({
  column: SortColumn,
  direction: Schema.Literals(["asc", "desc"]),
});

type Sort = typeof Sort.Type;

const columns: ReadonlyArray<{
  readonly key: SortColumn;
  readonly label: string;
}> = [
  { key: "name", label: "Name" },
  { key: "username", label: "Username" },
  { key: "email", label: "Email" },
];

export const UserListMessage = UiSchema.TaggedEnum({
  ClickedSort: { column: SortColumn },
  ClickedRetry: {},
});

/**
 * Refetches the users after a failed load. It has nothing to report: the
 * query's new result re-renders the list.
 */
export class RefetchUsers extends Command.Service<RefetchUsers>()(
  "users/RefetchUsers",
  { invalidates: () => [UsersTag] },
) {
  static readonly layer = this.toLayer(Effect.succeed(() => Effect.void));
}

/** Cycles a column through ascending, descending and unsorted. */
const nextSort = (sort: Sort | null, column: SortColumn): Sort | null => {
  if (sort?.column !== column) return { column, direction: "asc" };

  if (sort.direction === "asc") return { column, direction: "desc" };

  return null;
};

const sortUsers = (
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

const directionOf = (sort: Sort | null, column: SortColumn) => {
  if (sort?.column === column) return sort.direction;

  return null;
};

const ariaSort = (direction: "asc" | "desc" | null) => {
  if (direction === "asc") return "ascending";

  if (direction === "desc") return "descending";

  return "none";
};

/** What the status region says after a sort changed. */
const sortAnnouncement = (sort: Sort | null) => {
  if (sort === null) return "Sort cleared";

  return `Sorted by ${sort.column}, ${ariaSort(sort.direction)}`;
};

/** A negative id marks an optimistic row that is still being saved. */
const isSaving = (user: User) => user.id < 0;

const rowClass = (user: User) => {
  if (isSaving(user)) return "text-muted-foreground";

  return undefined;
};

const CAPTION_ID = "user-list-caption";

const emptyMessage = (isFiltered: boolean) => {
  if (isFiltered) return "No users match your filter.";

  return "No users yet. Create one to get started.";
};

const supportMail = (subject: string, traceId?: string) => {
  const mail = `mailto:contact@jeroenzeelmaekers.com?subject=${encodeURIComponent(subject)}`;

  if (traceId === undefined) return mail;

  return `${mail}&body=${encodeURIComponent(`\n\n\n---\nDo not remove this information:\nTrace ID: ${traceId}`)}`;
};

const UserListDef = Html.component({
  name: "UserList",
  props: Schema.Struct({ filter: Schema.String }),
  model: Schema.Struct({
    sort: Schema.NullOr(Sort),
    // What the sort status region says: empty until a sort changed.
    announcement: Schema.String,
  }),
  message: UserListMessage,
  queries: { users: { query: ListUsers, args: () => ({}) } },
  slots: ["filter"],
});

/**
 * The skeleton table shown while the users load. It is also what a server
 * render shows in place of the list, whose data only loads in the browser.
 */
export const UserListLoading = <M>(h: Html.H<M>) =>
  h.div.attr("data-testid", "user-list-loading").children(
    h.p.attr("role", "status").class("sr-only").children("Loading users…"),
    Table(h, { containerClass: "rounded-md border" })
      .attr("aria-hidden", "true")
      .children(
        TableHeader(h).children(
          TableRow(h).children(
            columns.map((column) =>
              TableHead(h).key(column.key).children(column.label),
            ),
          ),
        ),
        TableBody(h).children(
          Array.from({ length: 10 }, (_, row) =>
            TableRow(h)
              .key(String(row))
              .children(
                columns.map((column) =>
                  TableCell(h)
                    .key(column.key)
                    .children(Skeleton(h, { class: "h-4 w-24" })),
                ),
              ),
          ),
        ),
      ),
  );

const SortIcon = <M>(h: Html.H<M>, direction: "asc" | "desc" | null) => {
  if (direction === "asc") {
    return Icon(h, ArrowUp, { class: "text-muted-foreground" });
  }

  if (direction === "desc") {
    return Icon(h, ArrowDown, { class: "text-muted-foreground" });
  }

  return null;
};

/** The first column names its row, so it renders as a row header. */
const UserCell = <M>(h: Html.H<M>, column: SortColumn, user: User) => {
  const text = user[column];

  if (column !== "name") {
    return TableCell(h).key(column).attr("title", text).children(text);
  }

  return TableRowHead(h)
    .key(column)
    .attr("title", text)
    .children(
      text,
      isSaving(user) &&
        h.span
          .attr("data-testid", "saving")
          .class("ml-2 text-[0.65rem] italic")
          .children("Saving…"),
    );
};

const dataTable = UserListDef.fragment(
  (
    h,
    users: ReadonlyArray<User>,
    sort: Sort | null,
    isFiltered: boolean,
    announcement: string,
  ) =>
    h.div.children(
      // One status region for every re-sort: it is always rendered, so the
      // change of its text is what assistive technology announces.
      h.p
        .attrs({ role: "status", "data-testid": "sort-status" })
        .class("sr-only")
        .children(announcement),
      Table(h, {
        labelledBy: CAPTION_ID,
        containerClass: "rounded-md border",
      }).children(
        TableCaption(h)
          .attr("id", CAPTION_ID)
          .children("List of registered users"),
        TableHeader(h).children(
          TableRow(h).children(
            columns.map((column) => {
              const direction = directionOf(sort, column.key);

              return TableHead(h, { class: "p-0" })
                .key(column.key)
                .attr("aria-sort", ariaSort(direction))
                .children(
                  Button(h, {
                    variant: "ghost",
                    class: "h-full w-full justify-start rounded-none",
                  })
                    .attr("data-testid", `sort-${column.key}`)
                    .on(
                      "click",
                      UserListMessage.ClickedSort({ column: column.key }),
                    )
                    .children(
                      column.label,
                      h.span
                        .attr("aria-hidden", "true")
                        .class(
                          "ml-2 inline-flex size-4 items-center justify-center",
                        )
                        .children(SortIcon(h, direction)),
                    ),
                );
            }),
          ),
        ),
        TableBody(h).children(
          users.map((user) =>
            TableRow(h, { class: rowClass(user) })
              .key(String(user.id))
              .attr("data-testid", `user-row-${user.id}`)
              .children(columns.map((column) => UserCell(h, column.key, user))),
          ),
          users.length === 0 &&
            TableRow(h)
              .attr("data-testid", "empty-row")
              .children(
                TableCell(h, { class: "h-24 text-center" })
                  .attr("colspan", String(columns.length))
                  .children(emptyMessage(isFiltered)),
              ),
        ),
      ),
    ),
);

const failure = UserListDef.fragment(
  (
    h,
    options: {
      readonly title: string;
      readonly message: string;
      readonly subject: string;
      readonly traceId?: string | undefined;
    },
  ) =>
    ErrorBlock(h, {
      title: options.title,
      description: [
        `${options.message} If the issue keeps happening `,
        h.a
          .class("underline underline-offset-2")
          .attr("href", supportMail(options.subject, options.traceId))
          .children("contact Customer Care."),
      ],
      actions: [
        Button(h)
          .attr("data-testid", "error-refresh")
          .on("click", UserListMessage.ClickedRetry())
          .children("Try Again"),
      ],
    }),
);

/**
 * Displays the list of users from the {@link ListUsers} query.
 *
 * Renders a skeleton table while the first fetch is in progress. Once data
 * is available the list is filtered client-side with the `filter` prop and
 * shown in a table whose column headers cycle through ascending, descending
 * and unsorted.
 *
 * Typed failures — `NotFoundError`, `NetworkError`, `ValidationError` — and
 * a generic fallback each render a distinct error block with a mailto link
 * that pre-fills the OTel trace ID for support.
 *
 * The `filter` slot holds the filter input, which the parent owns because
 * the active filter lives in the URL.
 */
export const UserListNoDeps = UserListDef.make({
  init: () => ({ sort: null, announcement: "" }),
  update: {
    ClickedSort: ($, { column }) => {
      const sort = nextSort($.model.sort, column);

      return $.evolve({ sort, announcement: sortAnnouncement(sort) });
    },
    ClickedRetry: ($) => $.set($.model).run(RefetchUsers.make()),
  },
  view: (h, model) => {
    const ast = parseFilterQuery(h.props.filter);
    const result = h.queries.users;

    const section = h.section
      .attr("aria-label", "Users")
      .class("min-w-0 flex-1");

    // A refetch after a failure shows the skeleton again, not the old error.
    if (AsyncResult.isWaiting(result) && !AsyncResult.isSuccess(result)) {
      return section.children(
        h.div
          .class("flex flex-col gap-2")
          .children(h.slots.filter, UserListLoading(h)),
      );
    }

    return section.children(
      AsyncResult.builder(result)
        .onInitial(() =>
          h.div
            .class("flex flex-col gap-2")
            .children(h.slots.filter, UserListLoading(h)),
        )
        .onErrorTag("NotFoundError", (error) =>
          failure(h, {
            title: "Unable to find users",
            message:
              "We where unable to fetch the users due to a technical issue on our end. Please try fetching the users again.",
            subject: "Effect form: Users not found",
            traceId: error.traceId,
          }),
        )
        .onErrorTag("NetworkError", (error) =>
          failure(h, {
            title: "Connection failed",
            message:
              "We couldn't connect to the server. Please check your internet connection and try again.",
            subject: "Effect form: Connection failed",
            traceId: error.traceId,
          }),
        )
        .onErrorTag("ValidationError", (error) =>
          failure(h, {
            title: "Invalid data received",
            message:
              "The server returned data in an unexpected format. This is likely a temporary issue. Please try again later.",
            subject: "Effect form: Invalid data received",
            traceId: error.traceId,
          }),
        )
        .onFailure(() =>
          failure(h, {
            title: "Something went wrong",
            message:
              "An unexpected error occurred while loading the users. Please try again later.",
            subject: "Effect form: Unexpected error",
          }),
        )
        .onSuccess((users) =>
          h.div
            .class("flex flex-col gap-2")
            .children(
              h.slots.filter,
              dataTable(
                h,
                sortUsers(applyFilter(Array.from(users), ast), model.sort),
                model.sort,
                ast !== null,
                model.announcement,
              ),
            ),
        )
        .render(),
    );
  },
});

// The API is only reachable from the browser (through the `/api` proxy), so
// these Layers stay off the server: it renders the caller's fallback and the
// browser builds the list after hydration.
export const UserList = Component.provide(
  UserListNoDeps,
  Layer.mergeAll(ListUsers.layerLive, RefetchUsers.layer),
  { server: false },
);
