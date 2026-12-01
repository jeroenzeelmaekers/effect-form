import { assert, describe, it } from "@effect/vitest";

import { getFuzzySuggestions } from "./user-filter-suggestions";

describe("getFuzzySuggestions", () => {
  it("suggests nothing for empty input", () => {
    assert.deepStrictEqual(getFuzzySuggestions("  "), []);
  });

  it("ranks tighter matches first", () => {
    assert.deepStrictEqual(
      getFuzzySuggestions("na").map((suggestion) => suggestion.label),
      ["name:", "username:"],
    );
  });

  it("suggests the boolean operators", () => {
    assert.deepStrictEqual(
      getFuzzySuggestions("or").map((suggestion) => suggestion.label),
      ["OR"],
    );
  });
});
