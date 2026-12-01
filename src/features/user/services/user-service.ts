import { Context, Effect, Layer, Schema } from "effect";
import { HttpClientRequest } from "effect/http";

import { User, UserForm } from "@/features/user/domain/user";
import {
  type ApiError,
  ApiClient,
  ApiLive,
  RequestTimeout,
} from "@/shared/api/client";
import { ValidationError } from "@/shared/api/errors";

const USERS_PATH = "/users";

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
        .json(HttpClientRequest.get(USERS_PATH), Schema.Array(User), {
          timeout: RequestTimeout.read,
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
        const request = yield* HttpClientRequest.post(USERS_PATH).pipe(
          HttpClientRequest.schemaBodyJson(UserForm)(formValues),
          Effect.mapError((cause) => new ValidationError({ cause })),
        );

        const user = yield* client.json(request, User, {
          timeout: RequestTimeout.write,
        });

        yield* Effect.logInfo("Created user").pipe(
          Effect.annotateLogs({ userId: user.id }),
        );

        return user;
      });

      return UserService.of({ getUsers, createUser });
    }),
  );

  static readonly layerLive = this.layer.pipe(Layer.provide(ApiLive));
}
