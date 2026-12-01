import { Positioning } from "@effect/ui-kit";
import { HtmlCommand } from "@effect/ui/html";
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing";
import { Locator } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  getFuzzySuggestions,
  UserFilter,
  UserFilterEvents,
} from "./user-filter";

const input = HtmlLocator.role("combobox", { name: "Filter users" });

const options = HtmlLocator.role("option");

const chip = (label: string) =>
  HtmlLocator.role("button", { name: `Select filter ${label}` });

const remove = (label: string) =>
  HtmlLocator.role("button", { name: `Remove filter ${label}` });

const focused = { found: true };

const below: Positioning.Placement = {
  side: "bottom",
  align: "start",
  anchorHidden: false,
  arrowUncentered: false,
};

const requested = (query: string) => UserFilterEvents.RequestedQuery({ query });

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

describe("UserFilter", () => {
  describe("Typing tokens", () => {
    it.effect("commits the typed token on Enter", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "name:john").keydown(input, "Enter");
        assert.isTrue(s.defaultPrevented);

        s.emitted(requested("name:john")).expect(input).toHaveValue("");
      }),
    );

    it.effect("commits the typed token on Space", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "john").keydown(input, " ").emitted(requested("john"));
      }),
    );

    it.effect("appends to the filter that is already active", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "name:john" });

        s.type(input, "OR")
          .mounted(Positioning.TrackPosition, below)
          .keydown(input, "Enter")
          .emitted(requested("name:john OR"));
      }),
    );

    it.effect("commits what was typed when the input loses focus", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "email:*@acme.com")
          .fire(input, "blur")
          .emitted(requested("email:*@acme.com"));
      }),
    );

    it.effect("leaves Enter to an IME composition", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "john")
          .keydown(input, "Enter", { composing: true })
          .expectIgnored();
        assert.isFalse(s.defaultPrevented);

        s.expect(input).toHaveValue("john");
      }),
    );

    it.effect("labels the input visibly and turns off autocorrect", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.expect(HtmlLocator.role("search"))
          .toExist()
          .expect(input)
          .toHaveAttribute("autocorrect", "off")
          .expect(input)
          .toHaveAttribute("spellcheck", "false");
      }),
    );

    it.effect("ignores a closing parenthesis with nothing to close", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "name:john" });

        s.type(input, ")")
          .keydown(input, "Enter")
          .emitted(requested("name:john"));
      }),
    );
  });

  describe("Suggestions", () => {
    const listbox = HtmlLocator.role("listbox", { name: "Filter suggestions" });

    it.effect("keeps the listbox the input controls in the document", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.expect(Locator.attr("id", "user-filter-suggestions"))
          .toHaveAttribute("role", "listbox")
          .expect(input)
          .toHaveAttribute("aria-controls", "user-filter-suggestions");
      }),
    );

    it.effect("shows the suggestions on the side they were placed", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "na")
          .expect(listbox)
          .toHaveAttribute("data-side", "bottom")
          .mounted(Positioning.TrackPosition, { ...below, side: "top" })
          .expect(listbox)
          .toHaveAttribute("data-side", "top");
      }),
    );

    it.effect("lists matching suggestions while typing", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.expect(options)
          .toBeAbsent()
          .type(input, "na")
          .mounted(Positioning.TrackPosition, below)
          .expect(options)
          .toHaveCount(2)
          .expect(input)
          .toHaveAttribute("aria-expanded", "true");
      }),
    );

    it.effect("fills the input with a highlighted field prefix", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "na")
          .mounted(Positioning.TrackPosition, below)
          .keydown(input, "ArrowDown")
          .expect(input)
          .toHaveAttribute("aria-activedescendant", /option-0$/)
          .keydown(input, "Enter")
          .resolve(HtmlCommand.Focus, focused)
          .expect(input)
          .toHaveValue("name:");
      }),
    );

    it.effect("commits a highlighted operator", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "name:john" });

        s.type(input, "an")
          .mounted(Positioning.TrackPosition, below)
          .keydown(input, "ArrowDown")
          .keydown(input, "Tab")
          .emitted(requested("name:john AND"));
      }),
    );

    it.effect("dismisses the suggestions on Escape", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.type(input, "na")
          .mounted(Positioning.TrackPosition, below)
          .keydown(input, "Escape")
          .expect(options)
          .toBeAbsent()
          .expect(input)
          .toHaveValue("");
      }),
    );
  });

  describe("Chips", () => {
    const query = "name:john OR email:*biz";

    it.effect("draws a chip per filter and a label per operator", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query });

        s.expect(chip("name:john"))
          .toExist()
          .expect(chip("email:*biz"))
          .toExist()
          .expect(Locator.testId("filter-operator"))
          .toExist();
      }),
    );

    it.effect("removes a chip and the operator left dangling", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query });

        s.click(remove("email:*biz"))
          .emitted(requested("name:john"))
          .resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("removes the last chip on Backspace in an empty input", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query });

        s.keydown(input, "Backspace")
          .emitted(requested("name:john"))
          .resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("removes both parentheses of a pair together", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, {
          query: "( name:john OR email:*biz )",
        });

        s.click(
          HtmlLocator.role("button", { name: "Remove opening parenthesis" }),
        )
          .emitted(requested(query))
          .resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("wraps a shift-selected range in parentheses", () =>
      Effect.gen(function* () {
        const wrap = HtmlLocator.role("button", {
          name: "Wrap selection in parentheses",
        });

        const s = yield* HtmlScene.make(UserFilter, { query });

        s.expect(wrap)
          .toBeAbsent()
          .click(chip("name:john"))
          .fire(chip("email:*biz"), "click", { shift: true })
          .expect(chip("email:*biz"))
          .toHaveAttribute("aria-pressed", "true")
          .fire(wrap, "mousedown")
          .emitted(requested("( name:john OR email:*biz )"))
          .expect(wrap)
          .toBeAbsent();
      }),
    );

    it.effect("edits a chip in place", () =>
      Effect.gen(function* () {
        const edit = HtmlLocator.role("textbox", {
          name: "Edit filter: name:john",
        });

        const s = yield* HtmlScene.make(UserFilter, { query });

        s.keydown(chip("name:john"), "F2")
          .resolve(HtmlCommand.Focus, focused)
          .expect(edit)
          .toHaveValue("name:john")
          .type(edit, "name:jane")
          .keydown(edit, "Enter")
          .emitted(requested("name:jane OR email:*biz"))
          .resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("cancels an edit on Escape", () =>
      Effect.gen(function* () {
        const edit = HtmlLocator.role("textbox", {
          name: "Edit filter: name:john",
        });

        const s = yield* HtmlScene.make(UserFilter, { query });

        s.fire(chip("name:john"), "dblclick")
          .resolve(HtmlCommand.Focus, focused)
          .type(edit, "name:jane")
          .keydown(edit, "Escape")
          .resolve(HtmlCommand.Focus, focused)
          .expect(edit)
          .toBeAbsent()
          .expect(chip("name:john"))
          .toExist();
      }),
    );
  });

  describe("Clearing", () => {
    it.effect("clears every filter from the clear button", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "name:john" });

        s.click(HtmlLocator.role("button", { name: "Clear all filters" }))
          .emitted(requested(""))
          .resolve(HtmlCommand.Focus, focused)
          .expect(HtmlLocator.role("status"))
          .toHaveText("All filters cleared.");
      }),
    );

    it.effect("clears every filter on Escape", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "name:john" });

        s.keydown(input, "Escape")
          .emitted(requested(""))
          .resolve(HtmlCommand.Focus, focused);
      }),
    );

    it.effect("offers no clear button while there is nothing to clear", () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(UserFilter, { query: "" });

        s.expect(
          HtmlLocator.role("button", { name: "Clear all filters" }),
        ).toBeAbsent();
      }),
    );
  });
});
