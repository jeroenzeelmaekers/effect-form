import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { Component } from "effect/ui";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { type User, UserId } from "@/features/user/domain/user";
import {
  NetworkError,
  NotFoundError,
  RequestTimeoutError,
  UnexpectedStatusError,
  ValidationError,
} from "@/shared/api/errors";
import { PaginationElement } from "@/shared/ui/pagination";

import { RefetchUsers, UserListNoDeps } from "./user-list";
import { PAGE_SIZE } from "./user-list-paging";

const alice: User = {
  id: Schema.decodeSync(UserId)(1),
  name: "Alice",
  username: "alice",
  email: "alice@test.com",
};

const bob: User = {
  id: Schema.decodeSync(UserId)(2),
  name: "Bob",
  username: "bob",
  email: "bob@test.com",
};

const optimisticUser: User = {
  id: Schema.decodeSync(UserId)(-1),
  name: "Charlie",
  username: "charlie",
  email: "charlie@test.com",
};

const rows = Locator.attr("data-testid", /^user-row-/);

const loading = Locator.testId("user-list-loading");

const errorTitle = Locator.testId("error-title");

const sortName = Locator.testId("sort-name");

const sortStatus = Locator.testId("sort-status");

const makeScene = (filter = "") => HtmlScene.make(UserListNoDeps, { filter });

describe("UserList", () => {
  describe("Handle loading state", () => {
    it.effect("shows skeleton on initial load", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.expect(loading).toExist().keepPending("users");
      }),
    );

    it.effect("shows data table during revalidation", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice], { waiting: true })
          .expect(loading)
          .toBeAbsent()
          .expect(Locator.testId("user-row-1"))
          .toExist();
      }),
    );
  });

  describe("Render users table", () => {
    it.effect("renders user rows", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice, bob])
          .expect(rows)
          .toHaveCount(2)
          .expect(Locator.testId("user-row-1"))
          .toHaveText(/Alice.*alice.*alice@test\.com/)
          .expect(Locator.testId("user-row-2"))
          .toHaveText(/Bob/);
      }),
    );

    it.effect("shows empty state when no users", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [])
          .expect(Locator.testId("empty-row"))
          .toHaveText("No users yet. Create one to get started.");
      }),
    );

    it.effect("shows a filter-specific empty state", () =>
      Effect.gen(function* () {
        const s = yield* makeScene("name:zed");

        s.loaded("users", [alice, bob])
          .expect(Locator.testId("empty-row"))
          .toHaveText("No users match your filter.");
      }),
    );

    it.effect("filters rows with the filter prop", () =>
      Effect.gen(function* () {
        const s = yield* makeScene("name:ali");

        s.loaded("users", [alice, bob])
          .expect(rows)
          .toHaveCount(1)
          .expect(Locator.testId("user-row-1"))
          .toExist();
      }),
    );

    it.effect("styles optimistic rows with muted text", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice, optimisticUser])
          .expect(Locator.testId("user-row--1"))
          .toHaveAttribute("class", /text-muted-foreground/)
          .expect(Locator.testId("user-row-1"))
          .toHaveAttribute("class", /^(?!.*text-muted-foreground)/);
      }),
    );

    it.effect("says in text that an optimistic row is saving", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice, optimisticUser])
          .expect(Locator.testId("saving"))
          .toHaveCount(1)
          .expect(Locator.testId("user-row--1"))
          .toHaveText(/Saving…/);
      }),
    );

    it.effect("makes the table a named, focusable scroll region", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice])
          .expect(
            HtmlLocator.role("region", { name: "List of registered users" }),
          )
          .toHaveAttribute("tabindex", "0")
          .expect(HtmlLocator.role("rowheader", { name: "Alice" }))
          .toHaveAttribute("title", "Alice")
          .expect(HtmlLocator.role("columnheader", { name: "Email" }))
          .toHaveAttribute("scope", "col");
      }),
    );
  });

  describe("Sorting", () => {
    const names = (s: {
      readonly all: (locator: Locator.Locator) => ReadonlyArray<Locator.Node>;
    }) => s.all(rows).map((row) => Locator.textOf(row).slice(0, 3));

    it.effect("cycles ascending, descending and unsorted", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [bob, alice]);
        assert.deepStrictEqual(names(s), ["Bob", "Ali"]);

        s.expect(sortStatus).toHaveText("");

        s.click(sortName)
          .expect(sortStatus)
          .toHaveText("Sorted by name, ascending");
        assert.deepStrictEqual(names(s), ["Ali", "Bob"]);

        s.click(sortName)
          .expect(sortStatus)
          .toHaveText("Sorted by name, descending");
        assert.deepStrictEqual(names(s), ["Bob", "Ali"]);

        s.click(sortName).expect(sortStatus).toHaveText("Sort cleared");
        assert.deepStrictEqual(names(s), ["Bob", "Ali"]);
      }),
    );

    it.effect("reports the sort direction to assistive technology", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice])
          .expect(Locator.attr("aria-sort", "ascending"))
          .toBeAbsent()
          .click(sortName)
          .expect(Locator.attr("aria-sort", "ascending"))
          .toHaveCount(1)
          .expect(HtmlLocator.role("button", { name: "Name" }))
          .toExist();
      }),
    );
  });

  describe("Paging", () => {
    const userName = (id: number) => `User ${String(id).padStart(2, "0")}`;

    const user = (id: number): User => ({
      id: Schema.decodeSync(UserId)(id),
      name: userName(id),
      username: `user${id}`,
      email: `user${id}@test.com`,
    });

    // Two full pages and two users on the third.
    const threePagesOfUsers = Array.from(
      { length: PAGE_SIZE * 2 + 2 },
      (_, index) => user(index + 1),
    );

    const pagination = Locator.testId("pagination");

    const choosePage = (page: number) => (s: Parameters<typeof firstRow>[0]) =>
      s.fireElement(PaginationElement, pagination, "pagechange", {
        value: page,
      });

    const firstRow = (s: {
      readonly all: (locator: Locator.Locator) => ReadonlyArray<Locator.Node>;
      readonly fireElement: HtmlScene.Steps<
        typeof UserListNoDeps
      >["fireElement"];
    }) => Locator.textOf(s.all(rows)[0]!).slice(0, 7);

    it.effect("shows one page of users at a time", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", threePagesOfUsers)
          .expect(rows)
          .toHaveCount(PAGE_SIZE)
          .expect(Locator.testId("pagination-page-1"))
          .toHaveAttribute("aria-current", "page")
          .expect(Locator.testId("pagination-previous"))
          .toHaveAttribute("aria-disabled", "true")
          .expect(Locator.testId("pagination-page-3"))
          .toExist();
      }),
    );

    it.effect("follows the page the element reports", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", threePagesOfUsers);
        choosePage(3)(s)
          .expect(rows)
          .toHaveCount(2)
          .expect(Locator.testId("pagination-page-3"))
          .toHaveAttribute("aria-current", "page")
          .expect(Locator.testId("pagination-next"))
          .toHaveAttribute("aria-disabled", "true");
        assert.strictEqual(firstRow(s), userName(PAGE_SIZE * 2 + 1));
      }),
    );

    it.effect("goes back to the first page when the sort changes", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", threePagesOfUsers);
        choosePage(2)(s);
        assert.strictEqual(firstRow(s), userName(PAGE_SIZE + 1));

        s.click(sortName);
        assert.strictEqual(firstRow(s), userName(1));
      }),
    );

    it.effect("hides the pagination when one page fits every user", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", [alice, bob]).expect(pagination).toBeAbsent();
      }),
    );

    it.effect("shows the last page for a page past the end", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loaded("users", threePagesOfUsers);
        choosePage(9)(s)
          .expect(rows)
          .toHaveCount(2)
          .expect(Locator.testId("pagination-page-3"))
          .toHaveAttribute("aria-current", "page");
      }),
    );
  });

  describe("Handle error state", () => {
    const link = HtmlLocator.role("link");

    it.effect("shows not found error with trace id", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed("users", new NotFoundError({ traceId: "trace-1" }))
          .expect(Locator.testId("error"))
          .toExist()
          .expect(errorTitle)
          .toHaveText("Unable to find users")
          .expect(link)
          .toHaveAttribute("href", /trace-1/);
      }),
    );

    it.effect("refetches on try again click", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed("users", new NotFoundError({ traceId: "trace-1" }))
          .click(Locator.testId("error-refresh"))
          .expectExact(RefetchUsers)
          .resolve(RefetchUsers, Component.noop);
      }),
    );

    it.effect("shows network error with trace id", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed("users", new NetworkError({ traceId: "trace-2" }))
          .expect(errorTitle)
          .toHaveText("Connection failed")
          .expect(link)
          .toHaveAttribute("href", /trace-2/);
      }),
    );

    it.effect("shows validation error with trace id", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed("users", new ValidationError({ traceId: "trace-3" }))
          .expect(errorTitle)
          .toHaveText("Invalid data received")
          .expect(link)
          .toHaveAttribute("href", /trace-3/);
      }),
    );

    it.effect("shows timeout error with trace id", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed("users", new RequestTimeoutError({ traceId: "trace-4" }))
          .expect(errorTitle)
          .toHaveText("Request timed out")
          .expect(link)
          .toHaveAttribute("href", /trace-4/);
      }),
    );

    it.effect("shows server error with status and trace id", () =>
      Effect.gen(function* () {
        const s = yield* makeScene();

        s.loadFailed(
          "users",
          new UnexpectedStatusError({ status: 503, traceId: "trace-5" }),
        )
          .expect(errorTitle)
          .toHaveText("Server error")
          .expect(link)
          .toHaveAttribute("href", /trace-5/);
      }),
    );
  });
});
