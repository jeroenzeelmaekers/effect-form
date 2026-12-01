import { afterEach, describe, expect, it, vi } from "@effect/vitest";
import { Option } from "effect";

import { readStorage, writeStorage } from "./storage";

const memoryStorage = () => {
  const storage = new Map<string, string>();

  return {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
};

const blockedStorage = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("SecurityError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("storage", () => {
  it("reads a missing key as none", () => {
    vi.stubGlobal("localStorage", memoryStorage());

    expect(readStorage("key")).toEqual(Option.none());
  });

  it("writes and reads back a value", () => {
    vi.stubGlobal("localStorage", memoryStorage());

    writeStorage("key", Option.some("value"));

    expect(readStorage("key")).toEqual(Option.some("value"));
  });

  it("removes the key when writing none", () => {
    vi.stubGlobal("localStorage", memoryStorage());

    writeStorage("key", Option.some("value"));
    writeStorage("key", Option.none());

    expect(readStorage("key")).toEqual(Option.none());
  });

  it("treats blocked storage as empty and skips writes", () => {
    vi.stubGlobal("localStorage", blockedStorage);

    expect(() => writeStorage("key", Option.some("value"))).not.toThrow();
    expect(readStorage("key")).toEqual(Option.none());
  });
});
