// Custom fields on a task.
//
// Two scopes and no third: a field is on every project, or on one. That
// is the whole model, and it is what keeps the Fields section from
// becoming the place where the same idea gets three names.
//
// Everything above the hook is pure. The part worth testing is not the
// reading — it is what gets HIDDEN. The mock's "Hide 6 empty fields" is
// the real behaviour: a task with twelve defined fields and three filled
// in should show three, with a line saying what it is not showing. Get
// that wrong in the other direction and every task page is nine rows of
// the word "Empty".

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";

export type FieldKind = "text" | "select" | "number" | "percent" | "boolean" | "date";
export type FieldScope = "global" | "project";

export interface FieldDef {
  id: string;
  scope: FieldScope;
  client_project_id: string | null;
  key: string;
  label: string;
  kind: FieldKind;
  options: string[];
  help: string | null;
  order_index: number;
  archived: boolean;
}

/** Keyed by field id. jsonb on the way in, so anything can arrive. */
export type FieldValues = Record<string, unknown>;

export interface FieldRow {
  def: FieldDef;
  value: unknown;
  /** What to print. Empty string means there is nothing set. */
  display: string;
  filled: boolean;
}

/** A value counts as set when it would print something.
 *
 *  `false` and `0` are set. That is the case this exists for: a Billable
 *  field reading No, and a Progress field reading 0%, are both answers,
 *  and a loose truthiness check hides exactly those two. */
export function isFilled(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export function formatValue(def: FieldDef, value: unknown): string {
  if (!isFilled(value)) return "";
  switch (def.kind) {
    case "boolean":
      return value === true || value === "true" ? "Yes" : "No";
    case "percent": {
      const n = Number(value);
      return Number.isFinite(n) ? `${Math.round(n)}%` : String(value);
    }
    case "number": {
      const n = Number(value);
      return Number.isFinite(n) ? String(n) : String(value);
    }
    case "date": {
      const t = Date.parse(String(value));
      return Number.isNaN(t)
        ? String(value)
        : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    }
    default:
      return String(value);
  }
}

/** The percent for a bar, or null when this is not a percent field. */
export function percentOf(def: FieldDef, value: unknown): number | null {
  if (def.kind !== "percent" || !isFilled(value)) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, n));
}

/**
 * The fields that apply to a task, in the order they should be drawn.
 *
 * Global first, then this project's, each by `order_index` and then by
 * label so the order never depends on insertion. Archived defs are gone,
 * but a value already on a task survives the def being archived — it just
 * stops being shown, which is recoverable, where deleting it is not.
 */
export function fieldRows(
  defs: FieldDef[], values: FieldValues, projectId: string | null,
): FieldRow[] {
  return defs
    .filter((d) => !d.archived)
    .filter((d) => d.scope === "global" || (projectId !== null && d.client_project_id === projectId))
    .sort((a, b) =>
      (a.scope === b.scope ? 0 : a.scope === "global" ? -1 : 1)
      || a.order_index - b.order_index
      || a.label.localeCompare(b.label))
    .map((def) => {
      const value = values[def.id];
      return { def, value, display: formatValue(def, value), filled: isFilled(value) };
    });
}

export interface FieldView {
  shown: FieldRow[];
  /** How many are defined for this task but have nothing in them. */
  emptyCount: number;
}

/** What to draw, given whether the empty ones are being shown. */
export function fieldView(rows: FieldRow[], showEmpty: boolean): FieldView {
  const emptyCount = rows.filter((r) => !r.filled).length;
  return { shown: showEmpty ? rows : rows.filter((r) => r.filled), emptyCount };
}

export function scopeLabel(def: FieldDef): string {
  return def.scope === "global" ? "All projects" : "This project";
}

// ------------------------------------------------------------------ hook

export interface TaskFieldsState {
  defs: FieldDef[];
  values: FieldValues;
  notMigrated: boolean;
  loading: boolean;
  reload: () => void;
  setValue: (fieldId: string, value: unknown) => Promise<void>;
}

interface RawDef extends Omit<FieldDef, "options"> { options: unknown }

function normaliseDef(row: RawDef): FieldDef {
  return {
    ...row,
    scope: row.scope === "global" ? "global" : "project",
    options: Array.isArray(row.options) ? row.options.map((o) => String(o)) : [],
  };
}

export function useTaskFields(
  taskId: string | undefined, projectId: string | null,
): TaskFieldsState {
  const [defs, setDefs] = useState<FieldDef[]>([]);
  const [values, setValues] = useState<FieldValues>({});
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!taskId) { setLoading(false); return; }
    setLoading(true);

    type Q = {
      from: (t: string) => {
        select: (c: string) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }> & {
          eq: (c: string, v: string) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }>;
        };
      };
    };
    const db = supabase as unknown as Q;

    const [defsRes, valsRes] = await Promise.all([
      db.from("task_field_defs").select("id, scope, client_project_id, key, label, kind, options, help, order_index, archived"),
      db.from("task_field_values").select("field_id, value").eq("task_id", taskId),
    ]);

    if (isMissingRelation(defsRes.error) || isMissingRelation(valsRes.error)) {
      setNotMigrated(true);
      setDefs([]);
      setValues({});
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    setDefs(((defsRes.data ?? []) as RawDef[]).map(normaliseDef));
    const next: FieldValues = {};
    for (const row of (valsRes.data ?? []) as { field_id: string; value: unknown }[]) {
      next[row.field_id] = row.value;
    }
    setValues(next);
    setLoading(false);
  }, [taskId]);

  useEffect(() => { void load(); }, [load]);

  const setValue = useCallback(async (fieldId: string, value: unknown) => {
    if (!taskId) return;
    // Optimistic: a select that waits for a round trip before showing the
    // new value reads as a field that did not take.
    setValues((v) => ({ ...v, [fieldId]: value }));
    await (supabase as unknown as {
      from: (t: string) => {
        upsert: (v: Record<string, unknown>, o: { onConflict: string }) =>
          Promise<{ error: { message: string } | null }>;
      };
    }).from("task_field_values").upsert(
      { task_id: taskId, field_id: fieldId, value, updated_at: new Date().toISOString() },
      { onConflict: "task_id,field_id" },
    );
  }, [taskId]);

  return { defs, values, notMigrated, loading, reload: () => { void load(); }, setValue };
}
