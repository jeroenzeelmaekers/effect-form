import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber, Ref, Schema } from "effect";
import { HttpClientRequest } from "effect/http";
import { TestClock } from "effect/testing";

import {
  createMockApiClient,
  createMockResponse,
  type MockHandler,
  transportError,
} from "@/shared/api/mock-client";

import { ApiClient } from "./client";
import { NetworkError, NotFoundError, UnexpectedStatusError } from "./errors";

const Item = Schema.Struct({ id: Schema.Number });

const failingCall = (
  request: HttpClientRequest.HttpClientRequest,
  handler: MockHandler,
) =>
  Effect.gen(function* () {
    const attempts = yield* Ref.make(0);

    const fiber = yield* Effect.gen(function* () {
      const client = yield* ApiClient;

      return yield* client.json(request, Item, { timeout: "1 minute" });
    }).pipe(
      Effect.provide(
        createMockApiClient((sent) =>
          Ref.update(attempts, (n) => n + 1).pipe(
            Effect.andThen(handler(sent)),
          ),
        ),
      ),
      Effect.flip,
      Effect.forkChild,
    );

    yield* TestClock.adjust("30 seconds");

    const error = yield* Fiber.join(fiber);

    return { attempts: yield* Ref.get(attempts), error };
  });

describe("ApiClient", () => {
  it.effect("fails a 404 with NotFoundError instead of decoding it", () =>
    Effect.gen(function* () {
      const { attempts, error } = yield* failingCall(
        HttpClientRequest.get("/items/1"),
        () => Effect.succeed(createMockResponse(404, { detail: "Gone" })),
      );

      expect(error).toBeInstanceOf(NotFoundError);
      expect(attempts).toBe(1);
    }),
  );

  it.effect(
    "retries a GET on a 503, then fails with UnexpectedStatusError",
    () =>
      Effect.gen(function* () {
        const { attempts, error } = yield* failingCall(
          HttpClientRequest.get("/items"),
          () => Effect.succeed(createMockResponse(503, {})),
        );

        expect(error).toBeInstanceOf(UnexpectedStatusError);
        expect(error).toHaveProperty("status", 503);
        expect(attempts).toBe(4);
      }),
  );

  it.effect("retries a GET on a transport error", () =>
    Effect.gen(function* () {
      const { attempts, error } = yield* failingCall(
        HttpClientRequest.get("/items"),
        (request) => Effect.fail(transportError(request)),
      );

      expect(error).toBeInstanceOf(NetworkError);
      expect(error).toHaveProperty("cause");
      expect(attempts).toBe(4);
    }),
  );

  it.effect("sends a POST once, even on a 503", () =>
    Effect.gen(function* () {
      const { attempts, error } = yield* failingCall(
        HttpClientRequest.post("/items"),
        () => Effect.succeed(createMockResponse(503, {})),
      );

      expect(error).toBeInstanceOf(UnexpectedStatusError);
      expect(attempts).toBe(1);
    }),
  );

  it.effect("sends a POST once, even on a transport error", () =>
    Effect.gen(function* () {
      const { attempts } = yield* failingCall(
        HttpClientRequest.post("/items"),
        (request) => Effect.fail(transportError(request)),
      );

      expect(attempts).toBe(1);
    }),
  );
});
