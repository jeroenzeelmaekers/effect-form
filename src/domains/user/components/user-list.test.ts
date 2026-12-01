import { Component } from "@effect/ui";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Locator } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import { type User, UserId } from "@/domains/user/model";
import {
  NetworkError,
  NotFoundError,
  ValidationError,
} from "@/shared/api/errors";

import { RefetchUsers, UserListNoDeps } from "./user-list";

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
  });
});
