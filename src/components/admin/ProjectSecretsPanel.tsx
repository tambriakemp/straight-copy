import { useCallback, useEffect, useState } from "react";
import { Globe, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SidePanel from "@/components/admin/SidePanel";
import { toast } from "sonner";

interface SecretRow {
  key: string;
  hint: string | null;
  updated_at: string;
}

type SecretKey = "surecontact_api_key" | "surecontact_mcp_url";

const FIELDS: Array<{
  key: SecretKey;
  label: string;
  description: string;
  placeholder: string;
  isSecret: boolean;
}> = [
  {
    key: "surecontact_api_key",
    label: "SureContact API Key",
    description:
      "Used for the REST API and MCP authentication. Pulled from the client's SureContact account → API Keys.",
    placeholder: "sk_live_…",
    isSecret: true,
  },
  {
    key: "surecontact_mcp_url",
    label: "SureContact MCP URL",
    description:
      "Per-client MCP endpoint, e.g. https://mcp.surecontact.com/start/menovia-2442qxnu",
    placeholder: "https://mcp.surecontact.com/start/…",
    isSecret: false,
  },
];

export default function ProjectSecretsPanel({
  clientProjectId, projectName,
}: {
  clientProjectId: string;
  projectName?: string;
}) {
  const [secrets, setSecrets] = useState<Record<string, SecretRow>>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [focusKey, setFocusKey] = useState<SecretKey>(FIELDS[0].key);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("project_secrets")
      .select("key, hint, updated_at")
      .eq("client_project_id", clientProjectId);
    if (error) {
      toast.error(`Failed to load secrets: ${error.message}`);
    } else {
      const map: Record<string, SecretRow> = {};
      (data ?? []).forEach((r) => { map[r.key] = r as SecretRow; });
      setSecrets(map);
    }
    setLoading(false);
  }, [clientProjectId]);

  useEffect(() => { void load(); }, [load]);

  const openPanel = (key: SecretKey = FIELDS[0].key) => {
    setFocusKey(key);
    setValues({});
    setEditing(true);
  };

  const save = async () => {
    const pending = FIELDS.filter((f) => (values[f.key] ?? "").trim());
    if (!pending.length) { toast.error("Enter a value to update"); return; }

    setSaving(true);
    const saved: SecretKey[] = [];
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error("Not signed in");

      // Blank fields keep their stored value. Saving only the fields that
      // were filled also means editing the MCP URL never wipes the API key.
      for (const field of pending) {
        const value = values[field.key].trim();
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/add-project-secret`;
        const res = await fetch(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ client_project_id: clientProjectId, key: field.key, value }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(`${field.label}: ${body?.error ?? res.statusText}`);
        saved.push(field.key);
        setValues((current) => ({ ...current, [field.key]: "" }));
      }

      toast.success(saved.length === 1 ? `${pending[0].label} saved` : "SureContact credentials saved");
      setEditing(false);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
      if (saved.length) await load();
    } finally {
      setSaving(false);
    }
  };

  const hasCredentials = FIELDS.some((f) => secrets[f.key]);

  return (
    <>
      <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <div style={{ flex: "1 1 240px" }}>
            <h2 className="cv-card-title">SureContact credentials</h2>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--cv-muted)" }}>
              Connection details for this project's SureContact account. Values stay hidden and encrypted.
            </p>
          </div>
          <button
            type="button" className="cv-open cv-open--dark" style={{ padding: "0 20px" }}
            onClick={() => openPanel()}
          >
            {hasCredentials ? "Edit credentials" : "+ Add credentials"}
          </button>
        </div>

        {FIELDS.map((f) => {
          const existing = secrets[f.key];
          const Icon = f.isSecret ? KeyRound : Globe;
          return (
            <div key={f.key} className="cv-lg">
              <span
                className="cv-ic"
                style={f.isSecret
                  ? { background: "#F3E8FF", color: "#6B2FB8" }
                  : { background: "#E7EEFF", color: "#2447C0" }}
              >
                <Icon size={22} />
              </span>
              <span className="cv-lg__who">
                <b>{f.label}</b>
                <small>{f.description}</small>
              </span>
              <span className={`cv-chip ${existing ? "cv-chip--green" : "cv-chip--gray"}`}>
                {loading ? "…" : existing
                  ? `Saved · ${new Date(existing.updated_at).toLocaleDateString()}`
                  : "Not set"}
              </span>
              <span className="cv-lg__bt">
                <button type="button" className="cv-mini" onClick={() => openPanel(f.key)}>
                  Edit
                </button>
              </span>
            </div>
          );
        })}
      </section>

      <SidePanel
        open={editing}
        onClose={() => { if (!saving) setEditing(false); }}
        title="SureContact credentials"
        subtitle={projectName}
        width={480}
      >
        <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <p style={{ margin: 0, fontSize: 13, color: "var(--cv-muted)", lineHeight: 1.5 }}>
            Enter only the values you want to replace. Leave a field blank to keep its current value.
          </p>
          {FIELDS.map((f) => (
            <label className="cv-field" key={f.key}>
              {f.label}
              <input
                className="cv-input"
                type={f.isSecret ? "password" : "text"}
                value={values[f.key] ?? ""}
                autoFocus={focusKey === f.key}
                onChange={(e) => setValues((current) => ({ ...current, [f.key]: e.target.value }))}
                placeholder={secrets[f.key] ? "Leave blank to keep the current value" : f.placeholder}
                autoComplete="off"
              />
              <span style={{ fontSize: 12, lineHeight: 1.5 }}>{f.description}</span>
            </label>
          ))}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button" className="cv-open cv-open--dark" style={{ padding: "0 22px" }}
              onClick={() => void save()} disabled={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button" className="cv-open" style={{ padding: "0 22px" }}
              onClick={() => setEditing(false)} disabled={saving}
            >
              Cancel
            </button>
          </div>
        </div>
      </SidePanel>
    </>
  );
}
