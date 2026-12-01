import { Command, Mount, UiSchema } from "@effect/ui";
import { Positioning } from "@effect/ui-kit";
import { Html, HtmlCommand } from "@effect/ui/html";
import { cn } from "cn";
import { Schema } from "effect";
import { X } from "lucide";

import {
  FILTER_FIELD_PREFIXES,
  queryToSegments,
  type RawToken,
  serializeTokens,
  tokenize,
} from "@/domains/user/filter";
import { booleanAttribute, popupSideOffset } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Icon } from "@/shared/ui/icon";

interface Suggestion {
  readonly label: string;
  readonly hint: string;
}

const BASE_SUGGESTIONS: ReadonlyArray<Suggestion> = [
  ...FILTER_FIELD_PREFIXES.map((p) => ({ label: p, hint: "field filter" })),
  { label: "AND", hint: "both must match" },
  { label: "OR", hint: "either must match" },
];

const LISTBOX_ID = "user-filter-suggestions";

const HINT_ID = "user-filter-hint";

const INPUT_ID = "user-filter-input";

const CONSECUTIVE_MATCH_WEIGHT = 2;

const MIN_EDIT_WIDTH_CH = 3;

function fuzzyScore(candidate: string, query: string): number {
  if (!query) return 0;
  const c = candidate.toLowerCase();
  const q = query.toLowerCase();

  let ci = 0;
  let qi = 0;
  let score = 0;
  let consecutive = 0;

  while (ci < c.length && qi < q.length) {
    if (c[ci] === q[qi]) {
      consecutive++;
      score += consecutive * CONSECUTIVE_MATCH_WEIGHT;
      qi++;
    } else {
      consecutive = 0;
    }

    ci++;
  }

  if (qi < q.length) return -1;

  return score;
}

export function getFuzzySuggestions(input: string): ReadonlyArray<Suggestion> {
  if (!input.trim()) return [];

  return BASE_SUGGESTIONS.flatMap((s) => {
    const score = fuzzyScore(s.label, input);

    if (score < 0) return [];

    return [{ ...s, score }];
  })
    .toSorted((a, b) => b.score - a.score)
    .map(({ label, hint }) => ({ label, hint }));
}

function matchedIndexes(label: string, query: string): ReadonlySet<number> {
  const q = query.toLowerCase();
  const l = label.toLowerCase();
  const matched = new Set<number>();
  let qi = 0;

  for (let i = 0; i < l.length && qi < q.length; i++) {
    if (l[i] === q[qi]) {
      matched.add(i);
      qi++;
    }
  }

  return matched;
}

function segmentKey(segment: RawToken, index: number): string {
  switch (segment.kind) {
    case "field":
      return `field-${segment.field}:${segment.value}-${index}`;
    case "text":
      return `text-${segment.value}-${index}`;
    case "op":
      return `op-${segment.op}-${index}`;
    case "lparen":
    case "rparen":
      return `${segment.kind}-${index}`;
  }
}

function segmentLabel(segment: RawToken | undefined): string {
  if (segment === undefined) return "";

  if (segment.kind === "field") return `${segment.field}:${segment.value}`;

  if (segment.kind === "text") return segment.value;

  return "";
}

const isChip = (segment: RawToken | undefined) =>
  segment?.kind === "field" || segment?.kind === "text";

function appendTokens(
  segments: ReadonlyArray<RawToken>,
  raw: string,
): ReadonlyArray<RawToken> | undefined {
  const token = raw.trim();

  if (!token) return undefined;

  const newTokens = tokenize(token);

  if (newTokens.length === 0) return undefined;

  const merged = [...segments];

  for (const t of newTokens) {
    const last = merged[merged.length - 1];

    if (t.kind === "op" && last?.kind === "op") continue;

    if (t.kind === "rparen") {
      const openCount = merged.filter((x) => x.kind === "lparen").length;
      const closeCount = merged.filter((x) => x.kind === "rparen").length;

      if (closeCount >= openCount) continue;
    }

    merged.push(t);
  }

  return merged;
}

function removeSegmentAt(
  segments: ReadonlyArray<RawToken>,
  index: number,
): ReadonlyArray<RawToken> {
  const token = segments[index];
  const indicesToRemove = new Set([index]);

  if (token?.kind === "lparen") {
    let depth = 0;

    for (let i = index; i < segments.length; i++) {
      if (segments[i]?.kind === "lparen") depth++;
      else if (segments[i]?.kind === "rparen") {
        depth--;

        if (depth === 0) {
          indicesToRemove.add(i);
          break;
        }
      }
    }
  } else if (token?.kind === "rparen") {
    let depth = 0;

    for (let i = index; i >= 0; i--) {
      if (segments[i]?.kind === "rparen") depth++;
      else if (segments[i]?.kind === "lparen") {
        depth--;

        if (depth === 0) {
          indicesToRemove.add(i);
          break;
        }
      }
    }
  }

  const next = segments.filter((_, i) => !indicesToRemove.has(i));

  return next.filter((t, i) => {
    if (t.kind !== "op") return true;
    const prev = next[i - 1];
    const after = next[i + 1];

    if (!prev || !after) return false;

    if (prev.kind === "op") return false;

    return true;
  });
}

const stepOf = (key: string) => {
  if (key === "ArrowRight") return 1;

  return -1;
};

const removeParenLabel = (symbol: "(" | ")") => {
  if (symbol === "(") return "Remove opening parenthesis";

  return "Remove closing parenthesis";
};

const activeOptionId = (activeIndex: number) => {
  if (activeIndex < 0) return undefined;

  return `${LISTBOX_ID}-option-${activeIndex}`;
};

const placeholderFor = (segmentCount: number) => {
  if (segmentCount > 0) return "";

  return "Filter users… e.g. name:john OR email:*@gmail.com";
};

const Range = Schema.Struct({ start: Schema.Number, end: Schema.Number });

const Key = {
  key: Schema.String,
  shift: Schema.Boolean,
  mod: Schema.Boolean,
};

export const UserFilterMessage = UiSchema.TaggedEnum({
  UpdatedInput: { value: Schema.String },
  PressedInputKey: Key,
  BlurredInput: {},
  ClickedInput: {},
  ClickedBar: { shift: Schema.Boolean },
  ClickedChip: { index: Schema.Number, shift: Schema.Boolean },
  DoubleClickedChip: { index: Schema.Number },
  PressedChipKey: { index: Schema.Number, ...Key },
  ClickedRemove: { index: Schema.Number },
  UpdatedEdit: { value: Schema.String },
  PressedEditKey: { key: Schema.String },
  BlurredEdit: {},
  PressedWrap: {},
  ClickedClear: {},
  PressedSuggestion: { index: Schema.Number },
  HoveredSuggestion: { index: Schema.Number },
  ChangedSuggestionsPlacement: { placement: Positioning.Placement },
});

export const UserFilterEvents = UiSchema.TaggedEnum({
  RequestedQuery: { query: Schema.String },
});

const FilterInput = Html.ref("UserFilter.input", "input");

const EditInput = Html.ref("UserFilter.edit", "input");

const Chip = Html.ref("UserFilter.chip", "button");

const focusInput = HtmlCommand.Focus.make({ ref: FilterInput }).pipe(
  Command.asNoop,
);

const focusEdit = HtmlCommand.Focus.make({ ref: EditInput }).pipe(
  Command.asNoop,
);

const focusChip = (index: number) =>
  HtmlCommand.Focus.make({ ref: Chip.at(String(index)) }).pipe(Command.asNoop);

const UserFilterDef = Html.component({
  name: "UserFilter",
  props: Schema.Struct({ query: Schema.String }),
  model: Schema.Struct({
    input: Schema.String,
    activeIndex: Schema.Number,
    editing: Schema.NullOr(
      Schema.Struct({ index: Schema.Number, value: Schema.String }),
    ),
    selected: Schema.NullOr(Range),
    announcement: Schema.String,
    placement: Schema.NullOr(Positioning.Placement),
  }),
  message: UserFilterMessage,
  events: UserFilterEvents,
  restore: false,
});

const requestQuery = (segments: ReadonlyArray<RawToken>) =>
  UserFilterEvents.RequestedQuery({ query: serializeTokens([...segments]) });

const commitToken = UserFilterDef.update(($) => {
  const segments = queryToSegments($.props.query);
  const next = appendTokens(segments, $.model.input);

  if (next === undefined) return $.model;

  return $.evolve({
    input: "",
    activeIndex: -1,
    announcement: `Filter "${$.model.input.trim()}" added.`,
  }).emit(requestQuery(next));
});

const acceptSuggestion = (label: string) =>
  UserFilterDef.update(($) => {
    if (label.endsWith(":")) {
      return $.evolve({ input: label, activeIndex: -1 }).run(focusInput);
    }

    const next = appendTokens(queryToSegments($.props.query), label);

    if (next === undefined) return $.model;

    return $.evolve({
      input: "",
      activeIndex: -1,
      announcement: `Filter "${label}" added.`,
    }).emit(requestQuery(next));
  });

const removeSegment = (index: number) =>
  UserFilterDef.update(($) =>
    $.evolve({ editing: null, announcement: "Filter removed." })
      .run(focusInput)
      .emit(
        requestQuery(removeSegmentAt(queryToSegments($.props.query), index)),
      ),
  );

const wrapSelection = UserFilterDef.update(($) => {
  const selected = $.model.selected;

  if (selected === null) return $.model;

  const segments = queryToSegments($.props.query);

  const next: ReadonlyArray<RawToken> = [
    ...segments.slice(0, selected.start),
    { kind: "lparen" },
    ...segments.slice(selected.start, selected.end + 1),
    { kind: "rparen" },
    ...segments.slice(selected.end + 1),
  ];

  return $.evolve({
    selected: null,
    announcement: "Selection wrapped in parentheses.",
  }).emit(requestQuery(next));
});

const clearAll = UserFilterDef.update(($) =>
  $.evolve({
    input: "",
    activeIndex: -1,
    selected: null,
    announcement: "All filters cleared.",
  })
    .run(focusInput)
    .emit(UserFilterEvents.RequestedQuery({ query: "" })),
);

const selectChip = (index: number, shift: boolean) =>
  UserFilterDef.update(($) => {
    if (!isChip(queryToSegments($.props.query)[index])) return $.model;

    const selected = $.model.selected;

    if (!shift || selected === null) {
      return $.evolve({ selected: { start: index, end: index } });
    }

    return $.evolve({
      selected: {
        start: Math.min(selected.start, index),
        end: Math.max(selected.end, index),
      },
    });
  });

const startEdit = (index: number) =>
  UserFilterDef.update(($) => {
    const segment = queryToSegments($.props.query)[index];

    if (segment?.kind !== "field" && segment?.kind !== "text") return $.model;

    return $.evolve({
      selected: null,
      editing: { index, value: segmentLabel(segment) },
    }).run(focusEdit);
  });

const commitEdit = UserFilterDef.update(($) => {
  const editing = $.model.editing;

  if (editing === null) return $.model;

  const segments = queryToSegments($.props.query);
  const trimmed = editing.value.trim();
  const newTokens = tokenize(trimmed);

  if (newTokens.length === 0) {
    return $.combine(removeSegment(editing.index));
  }

  const next = [
    ...segments.slice(0, editing.index),
    ...newTokens,
    ...segments.slice(editing.index + 1),
  ];

  return $.evolve({
    editing: null,
    announcement: `Filter updated to "${trimmed}".`,
  })
    .run(focusInput)
    .emit(requestQuery(next));
});

const pressedInputKey = UserFilterDef.update(
  "PressedInputKey",
  ($, { key, mod }) => {
    const { activeIndex, input, selected } = $.model;
    const segments = queryToSegments($.props.query);
    const suggestions = getFuzzySuggestions(input);
    const isOpen = suggestions.length > 0;

    if (isOpen) {
      if (key === "ArrowDown") {
        return $.evolve({
          activeIndex: Math.min(activeIndex + 1, suggestions.length - 1),
        });
      }

      if (key === "ArrowUp") {
        return $.evolve({ activeIndex: Math.max(activeIndex - 1, -1) });
      }

      const active = suggestions[activeIndex];

      if ((key === "Tab" || key === "Enter") && active !== undefined) {
        return $.combine(acceptSuggestion(active.label));
      }

      if (key === "Escape") return $.evolve({ input: "", activeIndex: -1 });
    }

    if (key === "Escape") return $.combine(clearAll);

    if (key === "Enter" || key === " ") return $.combine(commitToken);

    if (key === "ArrowLeft") {
      return $.set($.model).run(focusChip(segments.length - 1));
    }

    if (mod && key === "g" && selected !== null) {
      return $.combine(wrapSelection);
    }

    if (key === "Backspace") {
      return $.combine(removeSegment(segments.length - 1));
    }

    return $.model;
  },
);

const pressedChipKey = UserFilterDef.update(
  "PressedChipKey",
  ($, { index, key, mod, shift }) => {
    const segments = queryToSegments($.props.query);

    if (key === "Enter" || key === "F2") return $.combine(startEdit(index));

    if (shift && (key === "ArrowRight" || key === "ArrowLeft")) {
      const target = index + stepOf(key);

      if (target < 0 || target >= segments.length) return $.model;

      return $.combine(selectChip(target, true)).run(focusChip(target));
    }

    if (key === "ArrowRight") {
      if (index >= segments.length - 1) return $.set($.model).run(focusInput);

      return $.set($.model).run(focusChip(index + 1));
    }

    if (key === "ArrowLeft") {
      if (index === 0) return $.model;

      return $.set($.model).run(focusChip(index - 1));
    }

    if (mod && key === "g" && $.model.selected !== null) {
      return $.combine(wrapSelection);
    }

    if (key === "Escape") {
      return $.evolve({ selected: null }).run(focusInput);
    }

    return $.model;
  },
);

const chipClass =
  "border-border h-5 gap-0.5 rounded-sm border px-1.5 py-0 font-mono text-xs";

const removeButtonClass =
  "-my-1 -mr-1.5 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-60 transition-opacity hover:opacity-100 focus-visible:ring-1 focus-visible:ring-current focus-visible:outline-none";

const CHIP_KEYS: ReadonlySet<string> = new Set([
  "Enter",
  "F2",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
]);

const EDIT_KEYS: ReadonlySet<string> = new Set(["Enter", "Tab", "Escape"]);

const userFilterView = UserFilterDef.view((h, model) => {
  const segments = queryToSegments(h.props.query);
  const suggestions = getFuzzySuggestions(model.input);
  const isOpen = suggestions.length > 0;
  const hasFilter = segments.length > 0 || model.input.length > 0;
  const { activeIndex, editing, selected } = model;
  const matched = (label: string) => matchedIndexes(label, model.input);

  const chip = (segment: RawToken, index: number) => {
    const label = segmentLabel(segment);

    const isSelected =
      selected !== null && index >= selected.start && index <= selected.end;

    return Badge(h, {
      variant: "secondary",
      class: cn(
        chipClass,
        "transition-colors",
        isSelected && "ring-primary/50 bg-primary/10 ring-2",
      ),
    })
      .key(segmentKey(segment, index))
      .children(
        h.button
          .ref(Chip.at(String(index)))
          .attrs({
            type: "button",
            "aria-label": `Select filter ${label}`,
            "aria-pressed": booleanAttribute(isSelected),
          })
          .class(
            "focus-visible:ring-primary cursor-pointer rounded-sm focus-visible:ring-2 focus-visible:outline-none",
          )
          .on("click", ({ shift }) =>
            UserFilterMessage.ClickedChip({ index, shift }),
          )
          .on("dblclick", UserFilterMessage.DoubleClickedChip({ index }))
          .on(
            "keydown",
            ({ ctrl, key, meta, shift }) => {
              const mod = ctrl || meta;

              if (!CHIP_KEYS.has(key) && !(mod && key === "g"))
                return undefined;

              return UserFilterMessage.PressedChipKey({
                index,
                key,
                shift,
                mod,
              });
            },
            { preventDefault: true },
          )
          .children(label),
        h.button
          .attrs({ type: "button", "aria-label": `Remove filter ${label}` })
          .class(removeButtonClass)
          .on("click", UserFilterMessage.ClickedRemove({ index }))
          .children(Icon(h, X, { class: "size-2.5" })),
      );
  };

  const editingChip = (segment: RawToken, index: number, value: string) =>
    Badge(h, {
      variant: "secondary",
      class: cn(chipClass, "border-ring ring-ring/40 ring-2"),
    })
      .key(segmentKey(segment, index))
      .children(
        h.input
          .ref(EditInput)
          .attrs({
            type: "text",
            "aria-label": `Edit filter: ${segmentLabel(segment)}`,
          })
          .class("min-w-0 bg-transparent outline-none")
          .style({ width: `${Math.max(value.length, MIN_EDIT_WIDTH_CH)}ch` })
          .value(value)
          .on("input", ({ value }) => UserFilterMessage.UpdatedEdit({ value }))
          .on(
            "keydown",
            ({ composing, key }) => {
              if (composing || !EDIT_KEYS.has(key)) return undefined;

              return UserFilterMessage.PressedEditKey({ key });
            },
            { preventDefault: true },
          )
          .on("blur", UserFilterMessage.BlurredEdit()),
      );

  const paren = (segment: RawToken, index: number, symbol: "(" | ")") =>
    Badge(h, {
      variant: "outline",
      class: cn(chipClass, "text-muted-foreground"),
    })
      .key(segmentKey(segment, index))
      .children(
        h.span.attr("aria-hidden", "true").children(symbol),
        h.button
          .attrs({
            type: "button",
            "aria-label": removeParenLabel(symbol),
          })
          .class(removeButtonClass)
          .on("click", UserFilterMessage.ClickedRemove({ index }))
          .children(Icon(h, X, { class: "size-2.5" })),
      );

  const segmentView = (segment: RawToken, index: number) => {
    switch (segment.kind) {
      case "op":
        return h.span
          .key(segmentKey(segment, index))
          .attr("data-testid", "filter-operator")
          .class(
            "text-muted-foreground px-0.5 font-mono text-[0.6rem] font-semibold tracking-wider uppercase select-none",
          )
          .children(
            h.span.attr("aria-hidden", "true").children(segment.op),
            h.span.class("sr-only").children(segment.op.toLowerCase()),
          );
      case "lparen":
        return paren(segment, index, "(");
      case "rparen":
        return paren(segment, index, ")");
      case "field":
      case "text":
        if (editing?.index === index) {
          return editingChip(segment, index, editing.value);
        }

        return chip(segment, index);
    }
  };

  const barId = h.id("bar");

  const trackArgs = Positioning.trackArgs(
    { sideOffset: popupSideOffset },
    {
      side: "bottom",
      collisionAvoidance: Positioning.dropdownCollisionAvoidance,
      anchorSelector: `[id="${barId}"]`,
    },
  );

  const listbox = h.ul
    .attrs({
      id: LISTBOX_ID,
      role: "listbox",
      "aria-label": "Filter suggestions",
      style: Positioning.positionerStyle(trackArgs.positionMethod),
      "data-side": model.placement?.side ?? trackArgs.options.side,
    })
    .popover("manual", isOpen)
    .class(
      "bg-popover text-popover-foreground border-border m-0 max-h-(--available-height) w-(--anchor-width) min-w-48 overflow-auto rounded-md border p-0 shadow-md",
    )
    .children(
      suggestions.map((suggestion, index) => {
        const hits = matched(suggestion.label);

        return h.li
          .key(suggestion.label)
          .attrs({
            id: `${LISTBOX_ID}-option-${index}`,
            role: "option",
            "aria-selected": booleanAttribute(index === activeIndex),
            "aria-label": suggestion.label,
          })
          .class(
            "text-muted-foreground flex cursor-pointer items-center justify-between gap-4 px-3 py-1.5 font-mono text-xs transition-colors",
            index === activeIndex && "bg-accent text-accent-foreground",
          )
          .on("mousedown", UserFilterMessage.PressedSuggestion({ index }), {
            preventDefault: true,
          })
          .on("pointerenter", UserFilterMessage.HoveredSuggestion({ index }))
          .children(
            h.span.attr("aria-hidden", "true").children(
              suggestion.label.split("").map((character, i) => {
                if (!hits.has(i)) {
                  return h.span.key(String(i)).children(character);
                }

                return h.mark
                  .key(String(i))
                  .class("text-foreground bg-transparent font-semibold")
                  .children(character);
              }),
            ),
            h.span
              .class("text-muted-foreground/60 font-sans text-[0.6rem]")
              .children(suggestion.hint),
          );
      }),
    );

  const placedListbox = () => {
    if (!isOpen) return listbox;

    return listbox.onMount(
      Positioning.TrackPosition(trackArgs).pipe(
        Mount.map((placement) =>
          UserFilterMessage.ChangedSuggestionsPlacement({ placement }),
        ),
      ),
    );
  };

  return h.search.class("relative flex w-full flex-col gap-1.5").children(
    h.label
      .attr("for", INPUT_ID)
      .class("text-xs font-medium")
      .children("Filter users"),
    h.span
      .attrs({ role: "status", "aria-live": "polite", "aria-atomic": "true" })
      .class("sr-only")
      .children(model.announcement),
    selected !== null &&
      h.button
        .attrs({
          type: "button",
          "aria-label": "Wrap selection in parentheses",
          "aria-keyshortcuts": "Control+G Meta+G",
          tabindex: "-1",
        })
        .class(
          "border-primary/50 text-primary hover:bg-primary/10 bg-popover absolute -top-7 left-1/2 z-10 flex -translate-x-1/2 cursor-pointer items-center gap-0.5 rounded border px-1.5 py-0.5 font-mono text-xs whitespace-nowrap shadow-sm transition-colors",
        )
        .on("mousedown", UserFilterMessage.PressedWrap(), {
          preventDefault: true,
        })
        .children("( ) wrap"),
    h.div
      .id(barId)
      .class(
        "bg-input/20 dark:bg-input/30 border-input focus-within:border-ring focus-within:ring-ring/30 flex min-h-8 w-full cursor-text flex-wrap items-center gap-1 rounded-md border px-2 py-1 text-sm transition-colors focus-within:ring-2",
      )
      .on("click", ({ shift }) => UserFilterMessage.ClickedBar({ shift }))
      .children(
        h.div
          .class("flex flex-wrap items-center gap-1")
          .children(segments.map(segmentView)),
        h.input
          .ref(FilterInput)
          .id(INPUT_ID)
          .attrs({
            type: "text",
            role: "combobox",
            autocomplete: "off",
            autocorrect: "off",
            autocapitalize: "none",
            spellcheck: "false",
            "aria-expanded": booleanAttribute(isOpen),
            "aria-haspopup": "listbox",
            "aria-controls": LISTBOX_ID,
            "aria-autocomplete": "list",
            "aria-activedescendant": activeOptionId(activeIndex),
            "aria-describedby": HINT_ID,
            placeholder: placeholderFor(segments.length),
          })
          .class(
            "placeholder:text-muted-foreground min-w-32 flex-1 bg-transparent text-xs outline-none",
          )
          .value(model.input)
          .on("input", ({ value }) => UserFilterMessage.UpdatedInput({ value }))
          .on(
            "keydown",
            ({ composing, ctrl, key, meta, shift }) => {
              if (composing) return undefined;

              const mod = ctrl || meta;
              const empty = model.input === "" && segments.length > 0;

              const handled =
                key === "Enter" ||
                key === " " ||
                (isOpen && (key === "ArrowDown" || key === "ArrowUp")) ||
                (isOpen && key === "Tab" && activeIndex >= 0) ||
                (key === "Escape" && (isOpen || hasFilter)) ||
                (empty && (key === "ArrowLeft" || key === "Backspace")) ||
                (mod && key === "g" && selected !== null);

              if (!handled) return undefined;

              return UserFilterMessage.PressedInputKey({ key, shift, mod });
            },
            { preventDefault: true },
          )
          .on("click", UserFilterMessage.ClickedInput())
          .on("blur", UserFilterMessage.BlurredInput()),
        hasFilter &&
          h.button
            .attrs({ type: "button", "aria-label": "Clear all filters" })
            .class(
              "text-muted-foreground hover:text-foreground -my-1 ml-auto inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors focus-visible:ring-1 focus-visible:ring-current focus-visible:outline-none",
            )
            .on("click", UserFilterMessage.ClickedClear())
            .children(Icon(h, X, { class: "size-3.5" })),
      ),
    h.span
      .attr("id", HINT_ID)
      .class("sr-only")
      .children(
        "Type to filter users. Use field:value syntax, for example name:john or email:star@gmail.com. Use AND or OR to combine filters. Press Space or Enter to commit a token. Press Backspace on empty input to remove the last filter. Use Arrow Left to navigate into filter chips; press Enter or F2 on a chip to edit it. Press Ctrl+G to wrap a selection in parentheses.",
      ),
    placedListbox(),
  );
});

export const UserFilter = UserFilterDef.make({
  init: () => ({
    input: "",
    activeIndex: -1,
    editing: null,
    selected: null,
    announcement: "",
    placement: null,
  }),
  update: {
    UpdatedInput: ($, { value }) => $.evolve({ input: value, activeIndex: -1 }),
    PressedInputKey: pressedInputKey,
    BlurredInput: ($) => {
      if ($.model.editing !== null) return $.model;

      return $.combine(commitToken);
    },
    ClickedInput: ($) => $.evolve({ selected: null }),
    ClickedBar: ($, { shift }) => {
      if (shift) return $.model;

      return $.set($.model).run(focusInput);
    },
    ClickedChip: ($, { index, shift }) => $.combine(selectChip(index, shift)),
    DoubleClickedChip: ($, { index }) => $.combine(startEdit(index)),
    PressedChipKey: pressedChipKey,
    ClickedRemove: ($, { index }) => $.combine(removeSegment(index)),
    UpdatedEdit: ($, { value }) =>
      $.evolve({
        editing: (editing) => editing && { ...editing, value },
      }),
    PressedEditKey: ($, { key }) => {
      if (key === "Escape") return $.evolve({ editing: null }).run(focusInput);

      return $.combine(commitEdit);
    },
    BlurredEdit: commitEdit,
    PressedWrap: wrapSelection,
    ClickedClear: clearAll,
    PressedSuggestion: ($, { index }) => {
      const suggestion = getFuzzySuggestions($.model.input)[index];

      if (suggestion === undefined) return $.model;

      return $.combine(acceptSuggestion(suggestion.label));
    },
    HoveredSuggestion: ($, { index }) => $.evolve({ activeIndex: index }),
    ChangedSuggestionsPlacement: ($, { placement }) => $.evolve({ placement }),
  },
  view: userFilterView,
});
