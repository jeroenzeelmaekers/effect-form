import { Router } from "@effect/ui";
import { Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { AppRoute } from "@/routes";

import { HomePageMessage, HomePageNoDeps } from "./home-page";

const route = AppRoute.Home({ search: { filter: "name:john" } });

describe("HomePage", () => {
  it.effect("writes a requested filter to the URL", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(HomePageNoDeps, { route });

      s.loaded("userCreation", false)
        .send(HomePageMessage.RequestedQueryFilter({ query: "email:*biz" }))
        .expectExact(Router.PatchSearch);

      assert.deepInclude(s.pending[0]?.command.args, {
        patch: { filter: "email:*biz" },
        history: "replace",
      });

      s.resolve(Router.PatchSearch, "navigated");
    }),
  );

  it.effect("removes the search param when the filter is cleared", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(HomePageNoDeps, { route });

      s.loaded("userCreation", false)
        .send(HomePageMessage.RequestedQueryFilter({ query: "" }))
        .expectExact(Router.PatchSearch);

      assert.deepInclude(s.pending[0]?.command.args, {
        patch: { filter: undefined },
      });

      s.resolve(Router.PatchSearch, "navigated");
    }),
  );
});
