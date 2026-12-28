// Starting a project.
//
// There was no way to do it from the Projects page at all — the directory
// listed every project and offered no door to a new one, so the only
// route was through a client's page, if you remembered it was there.
//
// Three fields, because three is what the row needs: whose it is, what it
// is called, and what kind. Everything else on client_projects has a
// default or is set later from the project's own settings panel, and
// asking for a repository URL before the project exists is asking a
// question nobody can answer yet.

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import SidePanel from "@/components/admin/SidePanel";
import { PROJECT_TYPE_KEYS, projectTypeStyle } from "@/lib/projectType";

export default function NewProjectPanel({
  open, onClose, clients, defaultClientId,
}: {
  open: boolean;
  onClose: () => void;
  clients: { id: string; business_name: string | null }[];
  /** Pre-chosen when the panel is opened from a client's own page. */
  defaultClientId?: string;
}) {
  const navigate = useNavigate();
  const [clientId, setClientId] = useState(defaultClientId ?? "");
  const [name, setName] = useState("");
  const [type, setType] = useState("web_development");
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(
    () => clients.slice().sort((a, b) =>
      (a.business_name ?? "").localeCompare(b.business_name ?? "")),
    [clients]);

  const ready = clientId !== "" && name.trim().length > 0;

  const create = async () => {
    if (!ready) return;
    setSaving(true);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        insert: (v: Record<string, unknown>) => {
          select: (c: string) => {
            single: () => Promise<{
              data: { id: string; client_id: string } | null;
              error: { message: string } | null;
            }>;
          };
        };
      };
    }).from("client_projects").insert({
      client_id: clientId,
      name: name.trim(),
      type,
      status: "active",
    }).select("id, client_id").single();

    setSaving(false);
    if (error || !data) {
      toast.error(error?.message ?? "Could not create the project.");
      return;
    }
    toast.success("Project created");
    onClose();
    // Straight into it. A new project with nothing in it is the one time
    // you definitely want to be looking at its board.
    navigate(`/admin/clients/${data.client_id}/projects/${data.id}`);
  };

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      title="New project"
      subtitle="It opens as soon as it is made"
      width={480}
      footer={
        <>
          <button type="button" className="cv-dash__range" onClick={onClose}>Cancel</button>
          <button
            type="button" className="cv-dash__range cv-dash__range--p"
            disabled={!ready || saving} onClick={() => void create()}
          >
            {saving ? "Creating…" : "Create project"}
          </button>
        </>
      }
    >
      <label className="cv-field">
        <span className="cv-field__lab">Client</span>
        <select className="cv-select" value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Choose a client…</option>
          {sorted.map((c) => (
            <option key={c.id} value={c.id}>{c.business_name ?? "Unnamed client"}</option>
          ))}
        </select>
      </label>

      <label className="cv-field">
        <span className="cv-field__lab">Project name</span>
        <input
          className="cv-input"
          value={name}
          placeholder="Menovia.ai"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && ready) void create(); }}
        />
      </label>

      <label className="cv-field">
        <span className="cv-field__lab">Type</span>
        <select className="cv-select" value={type} onChange={(e) => setType(e.target.value)}>
          {PROJECT_TYPE_KEYS.map((k) => (
            <option key={k} value={k}>{projectTypeStyle(k).label}</option>
          ))}
        </select>
        <span className="cv-field__hint">
          Decides the icon and the colour it carries everywhere, and which
          starter tasks a web build can be seeded with.
        </span>
      </label>
    </SidePanel>
  );
}
