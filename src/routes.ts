import { Route } from "@effect/ui";
import { Schema } from "effect";

export const AppRoute = Route.union({
  Home: Route.make("/", {
    search: { filter: Schema.optional(Schema.String) },
  }),
  About: Route.make("/about"),
  NotFound: Route.make("/*"),
});
