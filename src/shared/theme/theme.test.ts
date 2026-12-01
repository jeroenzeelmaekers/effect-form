import { describe, expect, it } from "vite-plus/test";

import { themeClass, themeColor } from "./theme";

describe("themeClass", () => {
  it("pins an explicit theme with its class", () => {
    expect(themeClass("light")).toEqual(["light"]);
    expect(themeClass("dark")).toEqual(["dark"]);
  });

  it("leaves the system theme to the stylesheet's media query", () => {
    expect(themeClass("system")).toEqual([]);
  });
});

describe("themeColor", () => {
  it("uses the background of an explicit theme for every meta", () => {
    expect(themeColor("dark", "(prefers-color-scheme: light)")).toBe("#0c0a09");
    expect(themeColor("light", "(prefers-color-scheme: dark)")).toBe("#ffffff");
  });

  it("keeps each meta's own scheme for the system theme", () => {
    expect(themeColor("system", "(prefers-color-scheme: dark)")).toBe(
      "#0c0a09",
    );
    expect(themeColor("system", "(prefers-color-scheme: light)")).toBe(
      "#ffffff",
    );
  });
});
