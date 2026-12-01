import { Context, Effect, Layer, Option, Schema } from "effect";

import { readStorage, writeStorage } from "@/shared/lib/storage";

const STORAGE_KEYS = {
  simulation: "debug:simulation:v1",
  otel: "debug:otel:v1",
  flags: "debug:flags:v1",
} as const;

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

export const DebugSettings = Schema.Struct({
  simulationEnabled: Schema.Boolean,
  otelEnabled: Schema.Boolean,
  flagsForced: Schema.Boolean,
});

export interface DebugSettings extends Schema.Schema.Type<
  typeof DebugSettings
> {}

const decodeBoolean = Schema.decodeUnknownOption(
  Schema.Literals(["true", "false"]),
);

const readBoolean = (key: StorageKey, defaultValue: boolean): boolean =>
  readStorage(key).pipe(
    Option.flatMap(decodeBoolean),
    Option.match({
      onNone: () => defaultValue,
      onSome: (stored) => stored === "true",
    }),
  );

const writeBoolean = (key: StorageKey, value: boolean): void =>
  writeStorage(key, Option.some(String(value)));

export const getDebugSettingsSync = (): DebugSettings => ({
  simulationEnabled: readBoolean(STORAGE_KEYS.simulation, false),
  otelEnabled: readBoolean(STORAGE_KEYS.otel, false),
  flagsForced: readBoolean(STORAGE_KEYS.flags, false),
});

export interface DebugServiceInterface {
  readonly get: Effect.Effect<DebugSettings>;
  readonly setSimulationEnabled: (enabled: boolean) => Effect.Effect<void>;
  readonly setOtelEnabled: (enabled: boolean) => Effect.Effect<void>;
  readonly setFlagsForced: (enabled: boolean) => Effect.Effect<void>;
}

const storeAndReload = (name: string, key: StorageKey) =>
  Effect.fn(name)(function* (enabled: boolean) {
    yield* Effect.sync(() => {
      writeBoolean(key, enabled);
      window.location.reload();
    });
  });

export class DebugService extends Context.Service<
  DebugService,
  DebugServiceInterface
>()("effect-form/domains/debug/DebugService") {
  static readonly layer = Layer.succeed(this)(
    this.of({
      get: Effect.sync(getDebugSettingsSync).pipe(
        Effect.withSpan("DebugService.get"),
      ),
      setSimulationEnabled: storeAndReload(
        "DebugService.setSimulationEnabled",
        STORAGE_KEYS.simulation,
      ),
      setOtelEnabled: storeAndReload(
        "DebugService.setOtelEnabled",
        STORAGE_KEYS.otel,
      ),
      setFlagsForced: storeAndReload(
        "DebugService.setFlagsForced",
        STORAGE_KEYS.flags,
      ),
    }),
  );
}
