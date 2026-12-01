import { Query } from "@effect/ui";
import { Effect, Layer, Schema } from "effect";

import { User } from "@/domains/user/model";
import { UserService } from "@/domains/user/service";
import { ApiLive } from "@/shared/api/client";
import {
  NetworkError,
  NotFoundError,
  ValidationError,
} from "@/shared/api/errors";

/**
 * Invalidation tag of every query that reads users. A Command that changes
 * users lists it in `invalidates`, and those queries refetch.
 */
export const UsersTag = Query.Tag("users");

/** The typed failures of {@link ListUsers}. */
export const ListUsersError = Schema.Union([
  NetworkError,
  NotFoundError,
  ValidationError,
]);

export type ListUsersError = typeof ListUsersError.Type;

/**
 * Fetches the full list of users from the API.
 *
 * Components declare it in `queries` and read the result from `h.queries`.
 * The cache keeps one entry, shared by every component that watches it, and
 * `CreateUser` patches it optimistically while a create is in flight.
 */
export class ListUsers extends Query.Service<ListUsers>()("users/ListUsers", {
  success: Schema.Array(User),
  error: ListUsersError,
  staleTime: "30 seconds",
  tags: [UsersTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const users = yield* UserService;

      return () => users.getUsers;
    }),
  );

  /** The query with `UserService` and the API client provided. */
  static readonly layerLive = this.layer.pipe(
    Layer.provide(UserService.layer),
    Layer.provide(ApiLive),
    // A missing `VITE_API_BASE_URL` is a deployment mistake, not a state the
    // UI can recover from.
    Layer.orDie,
  );
}
