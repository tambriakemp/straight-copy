// Auto-replies: somebody comments or DMs a keyword, and this answers.
//
// One business at a time, chosen at the top. Everything below it belongs to
// that business only, which is how the tables are cut too.
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Copy, Plus } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import StatusChip from "@/components/admin/cv/StatusChip";
import FlowEditor from "@/components/admin/auto-replies/FlowEditor";
import ConnectTab from "@/components/admin/auto-replies/ConnectTab";
import {
  finishSignIn, newFlow, OUTCOMES, replyTable, useReplyBusinesses, useReplyRows,
  type ReplyAccount, type ReplyBusiness, type ReplyEvent, type ReplyPerson,
} from "@/lib/autoReplies";
import { PLATFORMS, type Flow } from "../../../supabase/functions/_shared/replies/flow";

type Tab = "flows" | "people" | "activity" | "connect";
const TABS: Array<[Tab, string]> = [
  ["flows", "Replies"], ["people", "People"], ["activity", "Activity"], ["connect", "Accounts"],
];
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** "YouTube", for the account a row belongs to. */
const placeOf = (accounts: ReplyAccount[], id: string) => {
  const a = accounts.find((x) => x.id === id);
  return a ? PLATFORMS[a.platform].label : "";
};

export default function AutoReplies() {
  const { rows, state, reload } = useReplyBusinesses();
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(params.has("state") ? "connect" : "flows");
  const business = rows.find((b) => b.id === chosen) ?? rows[0];
  const on = business?.accounts.filter((a) => a.enabled && a.external_id).length ?? 0;

  // Back from signing in to YouTube or TikTok. The code is a credential, so
  // it leaves the address bar before anything else happens.
  const returned = useRef(false);
  useEffect(() => {
    if (returned.current || !params.has("state")) return;
    returned.current = true;
    setParams({}, { replace: true });
    void finishSignIn(params).then((out) => {
      if (!out) return;
      if (out.error) toast.error(out.error); else toast.success(`Connected ${out.username ?? "the account"}`);
      void reload();
    });
  }, [params, setParams, reload]);

  return (
    <AdminLayout>
      <div className="cv-mt cv-ar">
        <header className="cv-mt__head">
          <div style={{ minWidth: 0 }}>
            <h1 className="cv-mt__title">Auto-replies</h1>
            <p className="cv-mt__meta">Answer comments and DMs by keyword</p>
          </div>
          {business && (
            <div className="cv-mt__acts">
              <StatusChip tone={on ? "green" : "gray"}
                label={on ? `On in ${on} ${on === 1 ? "place" : "places"}` : "Not running"} />
            </div>
          )}
        </header>

        {state === "loading" && <p className="cv-mt__empty">Loading…</p>}
        {state === "error" && <p className="cv-mt__err">Could not load the businesses. Reload to try again.</p>}
        {state === "notMigrated" && (
          <section className="cv-card cv-card-pad">
            <p className="cv-mt__empty">The database tables for this page haven't been added yet.</p>
          </section>
        )}

        {business && (
          <>
            <div className="cv-seg2 cv-ar__biz">
              {rows.map((b) => (
                <button key={b.id} type="button" className={b.id === business.id ? "on" : undefined}
                  onClick={() => setChosen(b.id)}>{b.name}</button>
              ))}
            </div>
            <div className="cv-tabs">
              {TABS.map(([key, label]) => (
                <button key={key} type="button" className={tab === key ? "on" : undefined}
                  onClick={() => setTab(key)}>{label}</button>
              ))}
            </div>
            {/* Keyed by business so a half-written flow never lands on another one. */}
            <div key={business.id}>
              {tab === "flows" && <Flows businessId={business.id} />}
              {tab === "people" && <People business={business} />}
              {tab === "activity" && <Activity business={business} />}
              {tab === "connect" && <ConnectTab business={business} onChanged={reload} />}
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}

function Empty({ rows, error, children }: { rows: unknown[] | null; error: string | null; children: string }) {
  return (
    <section className="cv-card cv-card-pad">
      <p className={error ? "cv-mt__err" : "cv-mt__empty"}>{error ?? (rows ? children : "Loading…")}</p>
    </section>
  );
}

function Flows({ businessId }: { businessId: string }) {
  const { rows, error, reload } = useReplyRows<Flow>("ar_flows", businessId);
  const [editing, setEditing] = useState<Flow | null>(null);

  if (editing) {
    return <FlowEditor businessId={businessId} flow={editing}
      onDone={(saved) => { setEditing(null); if (saved) void reload(); }} />;
  }
  const toggle = async (f: Flow) => {
    const { error: e } = await replyTable("ar_flows").update({ enabled: !f.enabled }).eq("id", f.id);
    if (e) toast.error(e.message); else void reload();
  };
  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <button type="button" className="cv-btn cv-btn--w" onClick={() => setEditing(newFlow())}>
          <Plus size={15} /> New reply
        </button>
      </div>
      {!rows?.length ? (
        <Empty rows={rows} error={error}>No replies yet. Make one for the keyword you use most.</Empty>
      ) : (
        <section className="cv-card">
          {rows.map((f) => (
            <div key={f.id} className="cv-m">
              <div className="cv-m__b">
                <div className="cv-m__t">{f.name}</div>
                <div className="cv-m__s">
                  {[...f.keywords, ...(f.any_comment && f.on_comment ? ["every comment"] : [])].join(", ")}
                  {" · "}{f.platforms.map((p) => PLATFORMS[p].label).join(", ")}
                </div>
              </div>
              <div className="cv-m__r">
                <StatusChip tone={f.enabled ? "green" : "gray"} label={f.enabled ? "On" : "Off"} />
                <button type="button" className="cv-btn cv-btn--o cv-btn--sm" onClick={() => void toggle(f)}>
                  {f.enabled ? "Turn off" : "Turn on"}
                </button>
                <button type="button" className="cv-btn cv-btn--o cv-btn--sm" onClick={() => setEditing(f)}>Edit</button>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function People({ business }: { business: ReplyBusiness }) {
  const { rows, error, reload } = useReplyRows<ReplyPerson>("ar_people", business.id);
  const emails = (rows ?? []).flatMap((p) => (p.email && !p.opted_out ? [p.email] : []));
  if (!rows?.length) {
    return <Empty rows={rows} error={error}>Nobody yet. People show up here once a reply reaches them.</Empty>;
  }
  const remove = async (p: ReplyPerson) => {
    if (!confirm(`Remove ${p.username ? `@${p.username}` : "this person"} and their email?`)) return;
    const { error: e } = await replyTable("ar_people").delete().eq("id", p.id);
    if (e) toast.error(e.message); else void reload();
  };
  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <button type="button" className="cv-btn cv-btn--o" disabled={!emails.length}
          onClick={() => navigator.clipboard.writeText(emails.join("\n")).then(
            () => toast.success(`${emails.length} copied`), () => toast.error("Copy failed"))}>
          <Copy size={14} /> Copy emails ({emails.length})
        </button>
      </div>
      <section className="cv-card">
        {rows.map((p) => (
          <div key={p.id} className="cv-m">
            <div className="cv-m__b">
              <div className="cv-m__t">{p.username ? `@${p.username}` : "Found through DMs"}</div>
              <div className="cv-m__s">{placeOf(business.accounts, p.account_id)} · {p.email ?? "No email"}</div>
            </div>
            <div className="cv-m__r">
              {p.opted_out && <StatusChip tone="amber" label="Said stop" />}
              <span className="cv-sec__r">{when(p.updated_at)}</span>
              <button type="button" className="cv-btn cv-btn--o cv-btn--sm" onClick={() => void remove(p)}>Remove</button>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}

function Activity({ business }: { business: ReplyBusiness }) {
  const { rows, error } = useReplyRows<ReplyEvent>("ar_events", business.id);
  if (!rows?.length) {
    return <Empty rows={rows} error={error}>Nothing yet. Every comment and DM that comes in shows up here.</Empty>;
  }
  return (
    <section className="cv-card">
      {rows.map((e) => {
        const o = OUTCOMES[e.outcome ?? ""] ?? { label: e.outcome ?? "Working", tone: "gray" as const };
        return (
          <div key={e.id} className="cv-m">
            <div className="cv-m__b">
              <div className="cv-m__t">
                {e.username ? `@${e.username}` : "Someone"} {e.kind === "comment" ? "commented" : "sent a DM"}
                {e.text ? `: ${e.text}` : ""}
              </div>
              <div className="cv-m__s" title={e.detail ?? undefined}>
                {placeOf(business.accounts, e.account_id)} · {e.detail ?? when(e.created_at)}
              </div>
            </div>
            <div className="cv-m__r"><StatusChip tone={o.tone} label={o.label} /></div>
          </div>
        );
      })}
    </section>
  );
}
