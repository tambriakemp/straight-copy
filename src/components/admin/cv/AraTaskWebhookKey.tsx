// The Ara task webhook token — a key you can set and never see again.
//
// Every other row on this page is a SecretRow, which keeps its value in
// app_secrets and can reveal and copy it. This one deliberately cannot.
// The token goes into Vault through set_ara_webhook_token, and the only
// thing that comes back is a boolean: there is no function that returns
// the value, so there is nothing here to reveal, copy or leak.
//
// It is also NOT the "Ara webhook URL / key" pair just above it. Those
// belong to the older agent-stuck webhook and live in app_secrets; this
// is the webhook that wakes Ara when a task is assigned to her.
//
// Always open, unlike a SecretRow: the field has a stable id and name so
// a secure browser filler can find it, and it cannot fill a field that
// is not in the page.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

// These three functions are newer than the generated Database type. The
// cast is narrowed to exactly the calls this file makes, so a typo in a
// name is still a compile error.
type BoolRpc = Promise<{ data: boolean | null; error: { message: string } | null }>;
const rpc = supabase.rpc.bind(supabase) as unknown as {
  (fn: "ara_webhook_token_is_set" | "ara_webhook_url_is_set"): BoolRpc;
  (fn: "set_ara_webhook_token", args: { p_value: string }): BoolRpc;
};

function StatusChip({ set }: { set: boolean | null }) {
  if (set === null) return <span className="cv-chip cv-chip--gray">…</span>;
  return set
    ? <span className="cv-chip cv-chip--green">Set</span>
    : <span className="cv-chip cv-chip--amber">Not set</span>;
}

export default function AraTaskWebhookKey() {
  const [tokenSet, setTokenSet] = useState<boolean | null>(null);
  const [urlSet, setUrlSet] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [token, url] = await Promise.all([
      rpc("ara_webhook_token_is_set"),
      rpc("ara_webhook_url_is_set"),
    ]);
    if (token.error || url.error) {
      toast.error((token.error ?? url.error)?.message ?? "Could not read the Ara webhook status.");
      return;
    }
    setTokenSet(token.data === true);
    setUrlSet(url.data === true);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = draft.trim();
    if (!value) return;
    setBusy(true);
    const { error } = await rpc("set_ara_webhook_token", { p_value: value });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    // The value leaves this component the moment it is stored.
    setDraft("");
    setTokenSet(true);
    toast.success("Ara task webhook token saved");
  };

  return (
    <div className="cv-key">
      <div className="cv-key__head" style={{ cursor: "default" }}>
        <span className="cv-ic" style={{ background: "var(--cv-tone-teal-bg)", color: "var(--cv-tone-teal-fg)" }}>
          <KeyRound size={20} />
        </span>
        <span className="cv-key__what">
          <b>Ara task webhook token</b>
          <small>
            Wakes Ara when a task is assigned to her and is Ready or In progress.
            Write-only: it is stored in the vault and can't be shown again.
          </small>
        </span>
        <StatusChip set={tokenSet} />
      </div>

      <div className="cv-key__body">
        <form onSubmit={save} style={{ display: "flex", flexWrap: "wrap", gap: 8 }} autoComplete="off">
          <label htmlFor="ara-webhook-token" className="sr-only">Ara task webhook token</label>
          <input
            id="ara-webhook-token" name="ara_webhook_token" type="password"
            className="cv-input" style={{ flex: "1 1 220px" }}
            autoComplete="new-password" spellCheck={false}
            placeholder={tokenSet ? "Paste a new token to replace the saved one" : "Paste the bearer token"}
            value={draft} onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="cv-open cv-open--dark" style={{ padding: "0 18px" }}
            disabled={busy || !draft.trim()}>
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--cv-muted)" }}>
          <span>Ara task webhook URL</span>
          <StatusChip set={urlSet} />
          <span>Kept in the vault and set by the database, not here.</span>
        </div>
      </div>
    </div>
  );
}
