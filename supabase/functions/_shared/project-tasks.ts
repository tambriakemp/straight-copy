// Shared helpers for project tasks (REST + MCP).
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { readAllTaskRows, readTaskRowsByIds } from "./task-list-reads.ts";

export const TASK_STATUSES = [
  "backlog", "ready_for_claude", "in_progress", "needs_review", "blocked", "complete",
] as const;
export type TaskStatus = typeof TASK_STATUSES[number];
export const TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TaskPriority = typeof TASK_PRIORITIES[number];
export const ASSIGNEE_KINDS = ["unassigned", "admin", "claude", "ara", "auto", "client", "agency"] as const;
export type AssigneeKind = typeof ASSIGNEE_KINDS[number];

export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

export const TASK_SIZES = ["S", "M", "L"] as const;
export type TaskSize = typeof TASK_SIZES[number];
export const TASK_PLATFORMS = ["web", "native", "backend", "all"] as const;
export type TaskPlatform = typeof TASK_PLATFORMS[number];

export interface AcceptanceCriterion {
  id: string;
  text: string;
  done: boolean;
}

export const TASK_FIELDS =
  "id, client_project_id, parent_task_id, epic_id, name, description, status, priority, " +
  "assignee_kind, assignee_admin_id, url, due_date, tags, order_index, created_by, completed_at, created_at, updated_at, " +
  "acceptance_criteria, design_url, blocked_by, manual_prereqs, size, platform, journey_item_key, auto_key, " +
  // The claim columns are what let the board say "a worker is on this" rather
  // than leaving every in-progress task ambiguous. Read-only to the UI.
  "claimed_by, claimed_at";

export interface TaskInput {
  client_project_id?: string;
  parent_task_id?: string | null;
  epic_id?: string | null;
  name?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_kind?: AssigneeKind;
  assignee_admin_id?: string | null;
  url?: string | null;
  due_date?: string | null;
  tags?: string[];
  order_index?: number;
  acceptance_criteria?: AcceptanceCriterion[];
  design_url?: string | null;
  blocked_by?: string[];
  manual_prereqs?: string | null;
  size?: TaskSize | null;
  platform?: TaskPlatform | null;
}

function normalizeCriteria(input: unknown): AcceptanceCriterion[] {
  if (!Array.isArray(input)) return [];
  const out: AcceptanceCriterion[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const text = typeof r.text === "string" ? r.text : "";
    if (!text.trim()) continue;
    out.push({
      id: typeof r.id === "string" && r.id ? r.id : crypto.randomUUID(),
      text,
      done: r.done === true,
    });
  }
  return out;
}

export async function listTasks(
  sb: SupabaseClient,
  projectId: string | null,
) {
  const [taskRows, epicRows] = await Promise.all([
    readAllTaskRows<any>((from, to) => {
      const query = sb.from("project_tasks").select(TASK_FIELDS)
        .order("order_index", { ascending: true })
        .order("created_at", { ascending: true }).order("id").range(from, to);
      return projectId ? query.eq("client_project_id", projectId) : query;
    }),
    readAllTaskRows<any>((from, to) => {
      const query = sb.from("project_task_epics").select("*")
        .order("order_index").order("id").range(from, to);
      return projectId ? query.eq("client_project_id", projectId) : query;
    }),
  ]);

  const taskIds = taskRows.map((t: any) => t.id);

  const actByTask = new Map<string, any[]>();
  const attachByTask = new Map<string, any[]>();

  // Everything below was previously unconditional, including a
  // project_task_attachments select("*") with NO scoping at all — the
  // entire table, every call, regardless of projectId. That full-table
  // fetch grew with agency-wide attachment volume and is what made
  // list_tasks time out and 502 at the edge (CRE-535). Scope it the same
  // way project_task_activity already was, and skip both entirely when
  // there are no tasks to attach to.
  if (taskIds.length) {
    const [activityRows, attachmentRows] = await Promise.all([
      readTaskRowsByIds<any>(taskIds, (ids, from, to) => sb.from("project_task_activity")
        .select("id, task_id, occurred_at, kind, message, metadata")
        .in("task_id", ids)
        .order("occurred_at", { ascending: false }).order("id").range(from, to)),
      readTaskRowsByIds<any>(taskIds, (ids, from, to) => sb.from("project_task_attachments")
        .select("*").in("task_id", ids).order("id").range(from, to)),
    ]);

    for (const a of activityRows) {
      const arr = actByTask.get(a.task_id) ?? [];
      arr.push(a); actByTask.set(a.task_id, arr);
    }

    const allAttachments = attachmentRows;
    for (const a of allAttachments) {
      const arr = attachByTask.get(a.task_id) ?? [];
      arr.push(a);
      attachByTask.set(a.task_id, arr);
    }

    if (allAttachments.length) {
      const byBucket = new Map<string, any[]>();
      for (const a of allAttachments) {
        const bucket = (a as any).bucket || "project-task-attachments";
        const arr = byBucket.get(bucket) ?? [];
        arr.push(a);
        byBucket.set(bucket, arr);
      }
      // One storage round-trip per bucket, in parallel — this used to be a
      // sequential for-loop, stacking each bucket's latency on top of the
      // last.
      await Promise.all(Array.from(byBucket.entries()).map(async ([bucket, atts]) => {
        const signed = await sb.storage
          .from(bucket)
          .createSignedUrls(atts.map((a: any) => a.storage_path), 3600);
        if (!signed.error) {
          signed.data?.forEach((s, i) => { (atts[i] as any).signed_url = s.signedUrl; });
        }
      }));
    }
  }

  const tasks = taskRows.map((t: any) => ({
    ...t,
    attachments: attachByTask.get(t.id) ?? [],
    activity: actByTask.get(t.id) ?? [],
  }));

  let projects: Array<{ id: string; name: string; client_id: string; client_name: string | null }> = [];
  if (!projectId) {
    const projectIds: string[] = Array.from(new Set(taskRows.map((t: any) => t.client_project_id)));
    if (projectIds.length) {
      const projRows = await readTaskRowsByIds<any>(projectIds, (ids, from, to) => sb.from("client_projects")
        .select("id, name, client_id, clients(business_name)")
        .in("id", ids).order("id").range(from, to));
      projects = (projRows ?? []).map((p: any) => ({
        id: p.id, name: p.name, client_id: p.client_id,
        client_name: p.clients?.business_name ?? null,
      }));
    }
  }

  return { tasks, epics: epicRows, projects };
}


export async function createTask(sb: SupabaseClient, input: TaskInput, createdBy: string | null) {
  if (!input.client_project_id || !input.name) {
    throw new Error("client_project_id and name are required");
  }
  // Default order_index = max + 1 within (project, status)
  const status = input.status ?? "backlog";
  const { data: maxRow } = await sb.from("project_tasks")
    .select("order_index")
    .eq("client_project_id", input.client_project_id)
    .eq("status", status)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (maxRow?.order_index ?? 0) + 1;

  const { data, error } = await sb.from("project_tasks").insert({
    client_project_id: input.client_project_id,
    parent_task_id: input.parent_task_id ?? null,
    epic_id: input.epic_id ?? null,
    name: input.name,
    description: input.description ?? null,
    status,
    priority: input.priority ?? "normal",
    assignee_kind: input.assignee_kind ?? "unassigned",
    assignee_admin_id: input.assignee_admin_id ?? null,
    url: input.url ?? null,
    due_date: input.due_date ?? null,
    tags: input.tags ?? [],
    order_index: input.order_index ?? nextOrder,
    created_by: createdBy,
    acceptance_criteria: normalizeCriteria(input.acceptance_criteria ?? []),
    design_url: input.design_url ?? null,
    blocked_by: input.blocked_by ?? [],
    manual_prereqs: input.manual_prereqs ?? null,
    size: input.size ?? null,
    platform: input.platform ?? null,
  }).select(TASK_FIELDS).single();
  if (error) throw error;
  return data;
}

export async function updateTask(sb: SupabaseClient, id: string, input: TaskInput) {
  const patch: Record<string, unknown> = {};
  for (const k of [
    "parent_task_id", "epic_id", "name", "description", "status", "priority",
    "assignee_kind", "assignee_admin_id", "url", "due_date", "tags", "order_index",
    "design_url", "blocked_by", "manual_prereqs", "size", "platform",
  ] as const) {
    if (k in input) patch[k] = (input as any)[k];
  }
  if ("acceptance_criteria" in input) {
    patch.acceptance_criteria = normalizeCriteria(input.acceptance_criteria ?? []);
  }
  const { data, error } = await sb.from("project_tasks")
    .update(patch).eq("id", id).select(TASK_FIELDS).single();
  if (error) throw error;
  return data;
}

// ---- Acceptance criteria CRUD ----
async function fetchCriteria(sb: SupabaseClient, taskId: string): Promise<AcceptanceCriterion[]> {
  const { data, error } = await sb.from("project_tasks")
    .select("acceptance_criteria").eq("id", taskId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Task not found");
  return normalizeCriteria(data.acceptance_criteria ?? []);
}

async function writeCriteria(sb: SupabaseClient, taskId: string, items: AcceptanceCriterion[]) {
  const { data, error } = await sb.from("project_tasks")
    .update({ acceptance_criteria: items }).eq("id", taskId)
    .select("id, acceptance_criteria").single();
  if (error) throw error;
  return data;
}

export async function addAcceptanceCriterion(sb: SupabaseClient, taskId: string, text: string, done = false) {
  const items = await fetchCriteria(sb, taskId);
  const item: AcceptanceCriterion = { id: crypto.randomUUID(), text, done };
  items.push(item);
  await writeCriteria(sb, taskId, items);
  return item;
}

export async function updateAcceptanceCriterion(
  sb: SupabaseClient, taskId: string, criterionId: string,
  patch: { text?: string; done?: boolean },
) {
  const items = await fetchCriteria(sb, taskId);
  const idx = items.findIndex((c) => c.id === criterionId);
  if (idx === -1) throw new Error("Criterion not found");
  if (typeof patch.text === "string") items[idx].text = patch.text;
  if (typeof patch.done === "boolean") items[idx].done = patch.done;
  await writeCriteria(sb, taskId, items);
  return items[idx];
}

export async function deleteAcceptanceCriterion(sb: SupabaseClient, taskId: string, criterionId: string) {
  const items = (await fetchCriteria(sb, taskId)).filter((c) => c.id !== criterionId);
  await writeCriteria(sb, taskId, items);
  return { ok: true };
}

export async function deleteTask(sb: SupabaseClient, id: string) {
  // Storage cleanup — group by bucket
  const { data: atts } = await sb.from("project_task_attachments").select("storage_path, bucket").eq("task_id", id);
  if (atts?.length) {
    const byBucket = new Map<string, string[]>();
    for (const a of atts as any[]) {
      const b = a.bucket || "project-task-attachments";
      const arr = byBucket.get(b) ?? [];
      arr.push(a.storage_path);
      byBucket.set(b, arr);
    }
    for (const [bucket, paths] of byBucket) {
      await sb.storage.from(bucket).remove(paths);
    }
  }
  const { error } = await sb.from("project_tasks").delete().eq("id", id);
  if (error) throw error;
  return { ok: true };
}

export async function uploadTaskAttachment(
  sb: SupabaseClient,
  taskId: string,
  bytes: Uint8Array,
  fileName: string,
  mimeType: string | null = null,
  uploadedBy: string | null = null,
) {
  if (!taskId || !fileName || bytes.byteLength === 0) {
    throw new Error("task_id, file_name, and file content are required");
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const storagePath = `${taskId}/${Date.now()}_${crypto.randomUUID()}_${safeName}`;
  const contentType = mimeType || "application/octet-stream";

  const up = await sb.storage.from("project-task-attachments")
    .upload(storagePath, bytes, { contentType, upsert: false });
  if (up.error) throw up.error;

  const { data, error } = await sb.from("project_task_attachments").insert({
    task_id: taskId,
    storage_path: storagePath,
    file_name: fileName,
    mime_type: mimeType,
    size_bytes: bytes.byteLength,
    uploaded_by: uploadedBy,
  }).select("*").single();
  if (error) throw error;

  const signed = await sb.storage.from("project-task-attachments").createSignedUrl(storagePath, 3600);
  return { ...data, signed_url: signed.data?.signedUrl };
}

export async function listEpics(sb: SupabaseClient, projectId: string) {
  const { data, error } = await sb.from("project_task_epics")
    .select("*").eq("client_project_id", projectId).order("order_index");
  if (error) throw error;
  return data;
}

export async function createEpic(sb: SupabaseClient, projectId: string, name: string, color?: string | null) {
  const { data: maxRow } = await sb.from("project_task_epics")
    .select("order_index").eq("client_project_id", projectId)
    .order("order_index", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await sb.from("project_task_epics").insert({
    client_project_id: projectId,
    name,
    color: color ?? null,
    order_index: (maxRow?.order_index ?? 0) + 1,
  }).select("*").single();
  if (error) throw error;
  return data;
}

export async function updateEpic(sb: SupabaseClient, id: string, patch: { name?: string; color?: string | null; order_index?: number }) {
  const { data, error } = await sb.from("project_task_epics").update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return data;
}

export async function deleteEpic(sb: SupabaseClient, id: string) {
  const { error } = await sb.from("project_task_epics").delete().eq("id", id);
  if (error) throw error;
  return { ok: true };
}
