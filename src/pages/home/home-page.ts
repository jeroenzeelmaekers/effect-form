import { Command, Component, Head, Router, UiSchema } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Effect, Layer, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";

import { Analytics } from "@/features/analytics/services/analytics";
import { UserCreation } from "@/features/user/components/user-creation";
import { UserFilter } from "@/features/user/components/user-filter";
import {
  UserList,
  UserListLoading,
} from "@/features/user/components/user-list";
import { FeatureFlag, FeatureFlagKey } from "@/queries/feature-flag";
import { AppRoute } from "@/routes";
import { Skeleton } from "@/shared/ui/skeleton";

const HomeRoute = AppRoute.subset(["Home"]);

export const HomePageMessage = UiSchema.TaggedEnum({
  RequestedQueryFilter: { query: Schema.String },
});

export const HomePageNoDeps = Html.component({
  name: "HomePage",
  props: Schema.Struct({ route: HomeRoute }),
  model: Schema.Struct({}),
  message: HomePageMessage,
  queries: {
    userCreation: {
      query: FeatureFlag,
      args: () => ({ flag: FeatureFlagKey.allowUserCreation }),
    },
  },
}).make({
  init: () => ({}),
  update: {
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
          canCreateUsers &&
            UserCreation.render(h, {
              props: {},
              fallback: () =>
                Skeleton(h, {
                  class: "h-96 w-full lg:max-w-sm lg:min-w-sm",
                }),
            }),
          UserList(h, {
            props: { filter },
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

const UserCreationLive = Layer.unwrap(
  Effect.promise(() => import("@/features/user/components/user-form")).pipe(
    Effect.map(({ CreateUserForm }) => UserCreation.toLayer(CreateUserForm)),
  ),
);

export const HomePage = HomePageNoDeps.pipe(
  Component.provide([
    FeatureFlag.layer.pipe(Layer.provide(Analytics.layer)),
    UserCreationLive,
  ]),
);
