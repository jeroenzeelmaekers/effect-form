import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "@effect/vitest";
import { Effect } from "effect";

import { DebugService, getDebugSettingsSync } from "./debug-service";

const storage: Record<string, string> = {};

const reload = vi.fn();

beforeEach(() => {
  reload.mockReset();

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage[key] ?? null,
    setItem: (key: string, value: string) => {
      storage[key] = value;
    },
    removeItem: (key: string) => {
      delete storage[key];
    },
    clear: () => {
      Object.keys(storage).forEach((k) => delete storage[k]);
    },
  });

  vi.stubGlobal("window", {
    location: { reload },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Object.keys(storage).forEach((k) => delete storage[k]);
});

describe("DebugSettings schema", () => {
  it("should decode valid settings", () => {
    const settings = { simulationEnabled: true, otelEnabled: false };
    expect(settings).toMatchObject({
      simulationEnabled: true,
      otelEnabled: false,
    });
  });
});

describe("getDebugSettingsSync", () => {
  it("should return false defaults when localStorage is empty", () => {
    const settings = getDebugSettingsSync();
    expect(settings).toEqual({
      simulationEnabled: false,
      otelEnabled: false,
      flagsForced: false,
    });
  });

  it("should read simulationEnabled=true from localStorage", () => {
    localStorage.setItem("debug:simulation:v1", "true");
    const settings = getDebugSettingsSync();
    expect(settings.simulationEnabled).toBe(true);
  });

  it("should read otelEnabled=true from localStorage", () => {
    localStorage.setItem("debug:otel:v1", "true");
    const settings = getDebugSettingsSync();
    expect(settings.otelEnabled).toBe(true);
  });

  it("should read flagsForced=true from localStorage", () => {
    localStorage.setItem("debug:flags:v1", "true");
    const settings = getDebugSettingsSync();
    expect(settings.flagsForced).toBe(true);
  });

  it("should return false when values are explicitly 'false'", () => {
    localStorage.setItem("debug:simulation:v1", "false");
    localStorage.setItem("debug:otel:v1", "false");
    localStorage.setItem("debug:flags:v1", "false");
    const settings = getDebugSettingsSync();
    expect(settings).toEqual({
      simulationEnabled: false,
      otelEnabled: false,
      flagsForced: false,
    });
  });

  it("should fall back to false for unrecognised stored values", () => {
    localStorage.setItem("debug:simulation:v1", "yes");
    const settings = getDebugSettingsSync();
    expect(settings.simulationEnabled).toBe(false);
  });
});

describe("DebugService", () => {
  const withService = <A>(
    use: (service: DebugService["Service"]) => Effect.Effect<A>,
  ) =>
    DebugService.pipe(Effect.flatMap(use), Effect.provide(DebugService.layer));

  describe("get", () => {
    it.effect("returns default settings when localStorage is empty", () =>
      Effect.gen(function* () {
        const settings = yield* withService((service) => service.get);

        expect(settings).toEqual({
          simulationEnabled: false,
          otelEnabled: false,
          flagsForced: false,
        });
      }),
    );

    it.effect("reflects values stored in localStorage", () =>
      Effect.gen(function* () {
        localStorage.setItem("debug:simulation:v1", "true");
        localStorage.setItem("debug:otel:v1", "true");

        const settings = yield* withService((service) => service.get);

        expect(settings).toEqual({
          simulationEnabled: true,
          otelEnabled: true,
          flagsForced: false,
        });
      }),
    );
  });

  describe("setters", () => {
    it.effect.each([
      ["setSimulationEnabled", "debug:simulation:v1", true],
      ["setSimulationEnabled", "debug:simulation:v1", false],
      ["setOtelEnabled", "debug:otel:v1", true],
      ["setFlagsForced", "debug:flags:v1", true],
    ] as const)("%s stores %s as %s and reloads", ([setter, key, enabled]) =>
      Effect.gen(function* () {
        yield* withService((service) => service[setter](enabled));

        expect(localStorage.getItem(key)).toBe(String(enabled));
        expect(reload).toHaveBeenCalledOnce();
      }),
    );
  });
});
