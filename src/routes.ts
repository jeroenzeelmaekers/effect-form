import { Route } from "@effect/ui";
import { Schema } from "effect";

/**
 * The application's routes.
 *
 * - `Home` (`/`) keeps the user filter in its `filter` search param, so a
 *   link or a reload shows the same filtered list.
 * - `About` (`/about`).
 * - `NotFound` catches every other path.
 *
 * Build URLs with `AppRoute.<Tag>.href()`, never by hand.
 */
export const AppRoute = Route.union({
  Home: Route.make("/", {
    search: { filter: Schema.optional(Schema.String) },
  }),
  About: Route.make("/about"),
  NotFound: Route.make("/*"),
});
