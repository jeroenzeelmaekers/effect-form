import { Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { ApplyThemeColor, StoreTheme } from "@/domains/theme/theme";
import { AppRoute } from "@/routes";

import { AppMessage, AppNoDeps } from "./app";

const props = { route: AppRoute.Home({ search: {} }) };

describe("App", () => {
  it.effect("starts from its route, on the system theme", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, props);

      assert.deepStrictEqual(s.model, {
        route: props.route,
        theme: "system",
      });
    }),
  );

  it.effect("follows the Router", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, props);
      const about = AppRoute.About({});

      s.send(AppMessage.ChangedRoute({ route: about }));

      assert.deepStrictEqual(s.model.route, about);
    }),
  );

  it.effect("applies and remembers a theme picked in the account menu", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, props);

      s.send(AppMessage.PickedAccountTheme({ theme: "dark" })).expectExact(
        StoreTheme.make({ theme: "dark" }),
        ApplyThemeColor.make({ theme: "dark" }),
      );

      assert.strictEqual(s.model.theme, "dark");

      s.resolve(StoreTheme, undefined);
      s.resolve(ApplyThemeColor, undefined);
    }),
  );

  it.effect("takes the theme stored on an earlier visit", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AppNoDeps, props);

      assert.include(s.subscriptions.join(), "stored-theme");

      s.send(AppMessage.LoadedStoredTheme({ theme: "dark" })).expectExact(
        ApplyThemeColor.make({ theme: "dark" }),
      );

      assert.strictEqual(s.model.theme, "dark");

      s.resolve(ApplyThemeColor, undefined);
    }),
  );
});
