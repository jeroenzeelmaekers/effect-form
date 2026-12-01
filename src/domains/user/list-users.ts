import { Query } from "@effect/ui";
import { Effect, Layer, Schema } from "effect";

import { User } from "@/domains/user/model";
import { UserService } from "@/domains/user/service";
import {
  NetworkError,
  NotFoundError,
  RequestTimeoutError,
  UnexpectedStatusError,
  ValidationError,
} from "@/shared/api/errors";

export const UsersTag = Query.Tag("users");

export const ListUsersError = Schema.Union([
  NetworkError,
  RequestTimeoutError,
  UnexpectedStatusError,
  NotFoundError,
  ValidationError,
]);

export type ListUsersError = typeof ListUsersError.Type;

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

  static readonly layerLive = this.layer.pipe(
    Layer.provide(UserService.layerLive),
    Layer.orDie,
  );
}
