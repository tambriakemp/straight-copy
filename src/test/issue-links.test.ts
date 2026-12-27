// A brief row's task references. The linking these used to do pointed at
// an external board that no longer exists; what survives is the chip
// expansion, because a chip reading "326" on its own does not say which
// project it belongs to.
import { describe, it, expect } from "vitest";
import { refChips, textSegments } from "../lib/issueLinks";

describe("refChips", () => {
  it("gives a bare number the project of the id before it", () => {
    // The brief routine sends them compactly; expanded, each chip says
    // what it is on its own.
    expect(refChips(["CRE-325", "326", "327"])).toEqual(["CRE-325", "CRE-326", "CRE-327"]);
  });

  it("switches project when a new prefixed id appears", () => {
    expect(refChips(["CRE-1", "2", "MEN-9", "10"]))
      .toEqual(["CRE-1", "CRE-2", "MEN-9", "MEN-10"]);
  });

  it("leaves a bare number alone when nothing precedes it", () => {
    expect(refChips(["326"])).toEqual(["326"]);
  });

  it("passes anything else through untouched", () => {
    // "+4" is an overflow marker the brief sends, not an id.
    expect(refChips(["CRE-1", "+4"])).toEqual(["CRE-1", "+4"]);
  });

  it("is empty for an empty list", () => {
    expect(refChips([])).toEqual([]);
  });
});

describe("textSegments", () => {
  it("returns the text as written", () => {
    expect(textSegments("Ship CRE-335 before Friday")).toEqual(["Ship CRE-335 before Friday"]);
  });

  it("renders nothing for empty text rather than one empty segment", () => {
    expect(textSegments("")).toEqual([]);
  });
});
