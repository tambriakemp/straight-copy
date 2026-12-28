import { describe, expect, it } from "vitest";
import { readAllTaskRows, readTaskRowsByIds } from "../../supabase/functions/_shared/task-list-reads";

describe("task list reads", () => {
  it("splits agency-wide attachment and activity filters without losing tasks", async () => {
    const ids = Array.from({ length: 624 }, (_, i) => String(i));
    const batches: string[][] = [];
    const rows = await readTaskRowsByIds(ids, async (batch, from) => {
      if (from) return { data: [], error: null };
      batches.push(batch);
      return { data: batch, error: null };
    });
    expect(batches.map(b => b.length)).toEqual([100, 100, 100, 100, 100, 100, 24]);
    expect(rows).toEqual(ids);
  });

  it("continues from actual returned rows when the API cap is smaller than requested", async () => {
    const source = Array.from({ length: 1203 }, (_, i) => i);
    const rows = await readAllTaskRows(async (from) => ({ data: source.slice(from, from + 73), error: null }));
    expect(rows).toEqual(source);
  });

  it("does not query attachments or activity for an empty task list", async () => {
    let calls = 0;
    expect(await readTaskRowsByIds([], async () => {
      calls++;
      return { data: [], error: null };
    })).toEqual([]);
    expect(calls).toBe(0);
  });

  it("reports a failed batch rather than returning incomplete results", async () => {
    const error = { message: "read failed" };
    await expect(readTaskRowsByIds(["task"], async () => ({ data: null, error }))).rejects.toEqual(error);
  });
});