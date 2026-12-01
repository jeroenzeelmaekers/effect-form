import { Component } from "@effect/ui";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  AccountMenuEvents,
  AccountMenuMessage,
  AccountMenuNoDeps,
  SetDebugFlag,
} from "./account-menu";

const settings = {
  simulationEnabled: false,
  otelEnabled: true,
  flagsForced: false,
};

describe("AccountMenu", () => {
  it.effect("asks its parent for a picked theme", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AccountMenuNoDeps, { theme: "system" });

      s.loaded("debug", settings)
        .send(AccountMenuMessage.PickedTheme({ theme: "dark" }))
        .emitted(AccountMenuEvents.PickedTheme({ theme: "dark" }));
    }),
  );

  it.effect("persists a toggled debug flag", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AccountMenuNoDeps, { theme: "system" });

      s.loaded("debug", settings)
        .send(
          AccountMenuMessage.ToggledDebugFlag({
            flag: "simulation",
            enabled: true,
          }),
        )
        .expectExact(SetDebugFlag.make({ flag: "simulation", enabled: true }))
        .resolve(SetDebugFlag, Component.noop);
    }),
  );

  it.effect("opens one submenu at a time, and closes them with the menu", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(AccountMenuNoDeps, { theme: "system" });

      s.loaded("debug", settings)
        .send(AccountMenuMessage.RequestedOpenMenu())
        .send(AccountMenuMessage.RequestedOpenTheme())
        .send(AccountMenuMessage.RequestedOpenDebug());

      assert.deepStrictEqual(s.model, {
        open: true,
        themeOpen: false,
        debugOpen: true,
      });

      s.send(AccountMenuMessage.RequestedCloseMenu());

      assert.deepStrictEqual(s.model, {
        open: false,
        themeOpen: false,
        debugOpen: false,
      });
    }),
  );

  it.effect("names its trigger for assistive technology", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AccountMenuNoDeps, { theme: "system" });

      s.loaded("debug", settings)
        .expect(HtmlLocator.role("button", { name: "Open account menu" }))
        .toHaveAttribute("aria-haspopup", "menu");
    }),
  );
});

describe("AccountMenu groups", () => {
  it.effect("names the theme choices and the debug settings", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(AccountMenuNoDeps, { theme: "system" });

      s.loaded("debug", settings)
        .expect(HtmlLocator.role("group", { name: "Theme", hidden: true }))
        .toExist()
        .expect(
          HtmlLocator.role("group", { name: "Debug Settings", hidden: true }),
        )
        .toExist();
    }),
  );
});
