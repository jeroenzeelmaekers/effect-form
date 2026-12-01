import { Context, Effect, Layer, Schema } from "effect";
import { HttpClientRequest } from "effect/http";

import { User, UserForm } from "@/domains/user/model";
import { type ApiError, ApiClient } from "@/shared/api/client";

interface UserServiceInterface {
  readonly getUsers: Effect.Effect<ReadonlyArray<User>, ApiError>;
  readonly createUser: (formValues: UserForm) => Effect.Effect<User, ApiError>;
}

export class UserService extends Context.Service<
  UserService,
  UserServiceInterface
>()("effect-form/domains/user/UserService") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const client = yield* ApiClient;

      const getUsers = client
        .json(HttpClientRequest.get("/users"), Schema.Array(User), {
          timeout: "10 seconds",
        })
        .pipe(
          Effect.tap((users) =>
            Effect.logInfo("Fetched users").pipe(
              Effect.annotateLogs({ count: users.length }),
            ),
          ),
          Effect.withSpan("UserService.getUsers"),
        );

      const createUser = Effect.fn("UserService.createUser")(function* (
        formValues: UserForm,
      ) {
        const request = HttpClientRequest.post("/users").pipe(
          HttpClientRequest.bodyJsonUnsafe(formValues),
        );

        const user = yield* client.json(request, User, {
          timeout: "15 seconds",
        });

        yield* Effect.logInfo("Created user").pipe(
          Effect.annotateLogs({ userId: user.id }),
        );

        return user;
      });

      return UserService.of({ getUsers, createUser });
    }),
  );
}
