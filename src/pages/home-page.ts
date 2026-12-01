import { Command, Component, Head, Router, UiSchema } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";

import { FeatureFlag } from "@/domains/analytics/feature-flag";
import { UserFilter } from "@/domains/user/components/user-filter";
import { CreateUserForm } from "@/domains/user/components/user-form";
import { UserList, UserListLoading } from "@/domains/user/components/user-list";
import { Analytics } from "@/infrastructure/analytics";
import { AppRoute } from "@/routes";

const HomeRoute = AppRoute.subset(["Home"]);

export const HomePageMessage = UiSchema.TaggedEnum({
  RequestedQueryFilter: { query: Schema.String },
});

/**
 * The home route (`/`).
 *
 * The active user filter lives in the route's `filter` search param, so the
 * page holds no copy of it: it passes the param down and writes every
 * requested change back to the URL.
 *
 * The create-user form only shows while the PostHog feature flag
 * `allow-user-creation` is enabled, so it can be toggled remotely without a
 * deploy. The user list is always shown.
 */
export const HomePageNoDeps = Html.component({
  name: "HomePage",
  props: Schema.Struct({ route: HomeRoute }),
  model: Schema.Struct({}),
  message: HomePageMessage,
  queries: {
    userCreation: {
      query: FeatureFlag,
      args: () => ({ flag: "allow-user-creation" }),
    },
  },
}).make({
  init: () => ({}),
  update: {
    // Replaces the history entry, so typing a filter doesn't fill the back
    // button. The new route comes back as props, through the root.
    RequestedQueryFilter: ($, { query }) =>
      $.set($.model).run(
        Router.patchSearch(AppRoute, $.props.route, {
          filter: query || undefined,
        }).pipe(Command.asNoop),
      ),
  },
  head: () => [
    Head.title("Users"),
    HtmlHead.meta({
      name: "description",
      content: "Browse, filter and create users in the Effect Form demo.",
    }),
  ],
  view: (h) => {
    const filter = h.props.route.search.filter ?? "";
    const userCreation = h.queries.userCreation;

    const canCreateUsers =
      AsyncResult.isSuccess(userCreation) && userCreation.value;

    return h.div
      .class("flex min-h-screen flex-col items-baseline p-3 antialiased")
      .children(
        h.h1
          .class("pl-3 text-2xl leading-loose font-semibold text-balance")
          .children("Effect Form Demo"),
        h.div.class("flex w-full flex-col gap-3 lg:flex-row").children(
          canCreateUsers && CreateUserForm(h, {}),
          UserList(h, {
            props: { filter },
            // Shown by the server render, which cannot reach the API.
            fallback: () =>
              h.section
                .attr("aria-label", "Users")
                .class("min-w-0 flex-1")
                .children(UserListLoading(h)),
            slots: {
              filter: UserFilter(h, {
                props: { query: filter },
                onEmit: {
                  RequestedQuery: ({ query }) =>
                    HomePageMessage.RequestedQueryFilter({ query }),
                },
              }),
            },
          }),
        ),
      );
  },
});

export const HomePage = HomePageNoDeps.pipe(
  Component.provide(FeatureFlag.layer.pipe(Layer.provide(Analytics.layer))),
);
