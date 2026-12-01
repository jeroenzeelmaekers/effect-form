import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Layer, Ref } from "effect";
import { TestClock } from "effect/testing";

import { UserService } from "@/features/user/services/user-service";
import {
  NotFoundError,
  RequestTimeoutError,
  ValidationError,
} from "@/shared/api/errors";
import {
  createMockApiClient,
  createMockResponse,
  type MockHandler,
} from "@/shared/api/mock-client";

const createTestLayer = (handler: MockHandler) =>
  UserService.layer.pipe(Layer.provide(createMockApiClient(handler)));

const john = {
  id: 1,
  name: "John Doe",
  username: "johndoe",
  email: "john@example.com",
};

const jane = {
  id: 2,
  name: "Jane Doe",
  username: "janedoe",
  email: "jane@example.com",
};

const validFormData = {
  name: "Test User",
  username: "testuser",
  email: "test@example.com",
  language: "en",
};

describe("UserService", () => {
  describe("Get users", () => {
    it.effect("returns the decoded users", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        expect(yield* service.getUsers).toEqual([john, jane]);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(createMockResponse(200, [john, jane])),
          ),
        ),
      ),
    );

    it.effect("sends GET /users to the configured base URL", () =>
      Effect.gen(function* () {
        const urls = yield* Ref.make<ReadonlyArray<string>>([]);

        yield* Effect.gen(function* () {
          const service = yield* UserService;

          yield* service.getUsers;
        }).pipe(
          Effect.provide(
            createTestLayer((request) =>
              Ref.update(urls, (all) => [
                ...all,
                `${request.method} ${request.url}`,
              ]).pipe(Effect.as(createMockResponse(200, []))),
            ),
          ),
        );

        expect(yield* Ref.get(urls)).toEqual(["GET http://test/users"]);
      }),
    );

    it.effect("fails with ValidationError on an invalid body", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const error = yield* Effect.flip(service.getUsers);

        expect(error).toBeInstanceOf(ValidationError);
        expect(error).toHaveProperty("cause");
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(createMockResponse(200, [{ invalid: "data" }])),
          ),
        ),
      ),
    );

    it.effect("fails with NotFoundError on a 404", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const error = yield* Effect.flip(service.getUsers);

        expect(error).toBeInstanceOf(NotFoundError);
        expect(error).toMatchObject({ detail: "No users" });
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(
              createMockResponse(404, {
                type: "about:blank",
                status: 404,
                detail: "No users",
              }),
            ),
          ),
        ),
      ),
    );

    it.effect("fails with RequestTimeoutError when the request times out", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const fiber = yield* service.getUsers.pipe(
          Effect.flip,
          Effect.forkChild,
        );

        yield* TestClock.adjust("15 seconds");

        expect(yield* Fiber.join(fiber)).toBeInstanceOf(RequestTimeoutError);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.sleep("15 seconds").pipe(
              Effect.as(createMockResponse(200, [])),
            ),
          ),
        ),
      ),
    );
  });

  describe("Create user", () => {
    it.effect("rejects invalid form values without sending a request", () =>
      Effect.gen(function* () {
        const sent = yield* Ref.make(0);

        const error = yield* Effect.gen(function* () {
          const service = yield* UserService;

          return yield* Effect.flip(
            service.createUser({ ...validFormData, name: "" }),
          );
        }).pipe(
          Effect.provide(
            createTestLayer(() =>
              Ref.update(sent, (count) => count + 1).pipe(
                Effect.as(createMockResponse(201, {})),
              ),
            ),
          ),
        );

        expect(error).toBeInstanceOf(ValidationError);
        expect(yield* Ref.get(sent)).toBe(0);
      }),
    );

    it.effect("returns the created user", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const user = yield* service.createUser(validFormData);

        expect(user).toEqual({ id: 1, ...validFormData });
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(
              createMockResponse(201, { id: 1, ...validFormData }),
            ),
          ),
        ),
      ),
    );

    it.effect("fails with ValidationError on an invalid body", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const error = yield* Effect.flip(service.createUser(validFormData));

        expect(error).toBeInstanceOf(ValidationError);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.succeed(createMockResponse(201, { invalid: "data" })),
          ),
        ),
      ),
    );

    it.effect("fails with RequestTimeoutError when the request times out", () =>
      Effect.gen(function* () {
        const service = yield* UserService;

        const fiber = yield* service
          .createUser(validFormData)
          .pipe(Effect.flip, Effect.forkChild);

        yield* TestClock.adjust("20 seconds");

        expect(yield* Fiber.join(fiber)).toBeInstanceOf(RequestTimeoutError);
      }).pipe(
        Effect.provide(
          createTestLayer(() =>
            Effect.sleep("20 seconds").pipe(
              Effect.as(createMockResponse(201, {})),
            ),
          ),
        ),
      ),
    );
  });
});
