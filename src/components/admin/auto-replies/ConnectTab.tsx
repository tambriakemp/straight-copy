// One business's accounts, one row per platform, and below them the app setup
// that every business shares.
import { useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import SecretRow from "@/components/admin/cv/SecretRow";
import StatusChip from "@/components/admin/cv/StatusChip";
import {
  connectAccount, replyTable, returnUrl, startSignIn, webhookUrl,
  type ReplyAccount, type ReplyBusiness,
} from "@/lib/autoReplies";
import { PLATFORMS, type Platform } from "../../../../supabase/functions/_shared/replies/flow";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** How to get each one connected. */
const HOW: Record<Platform, string> = {
  instagram: "In the Meta app, open the Instagram use case, then API setup with Unified login. Under Generate access tokens, add this account, press Generate token and paste the token here. It has to be a business or creator account.",
  facebook: "In the Meta app, open Tools, then Graph API Explorer. Choose this app, get a user token with the Pages permissions and paste it here. You then pick the Page.",
  threads: "In the Meta app, open the Threads use case, then Settings. Add this account as a tester, generate its token and paste it here.",
  youtube: "Sign in with the Google account that owns the channel, then choose the channel.",
  tiktok: "TikTok has to approve your company and the app before anything can connect. After that, sign in here.",
};

export default function ConnectTab({ business, onChanged }: { business: ReplyBusiness; onChanged: () => Promise<void> }) {
  return (
    <>
      <section className="cv-card" style={{ marginBottom: 14 }}>
        {business.accounts.map((a) => <AccountRow key={a.id} account={a} business={business.name} onChanged={onChanged} />)}
      </section>
      <AppSetup />
    </>
  );
}

function AccountRow({ account: a, business, onChanged }: {
  account: ReplyAccount; business: string; onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [choices, setChoices] = useState<Array<{ id: string; name: string }>>([]);
  const [busy, setBusy] = useState(false);
  const { label, dm } = PLATFORMS[a.platform];
  const connected = !!a.external_id;
  const signsIn = a.platform === "youtube" || a.platform === "tiktok";

  const run = async (action: "connect" | "check" | "disconnect", choice?: string) => {
    setBusy(true);
    const out = await connectAccount(action, a.id, action === "connect" ? { token, choice } : {});
    setBusy(false);
    if (out.choices) { setChoices(out.choices); return; }
    if (out.error) toast.error(out.error);
    else {
      setToken(""); setChoices([]); setOpen(false);
      toast.success(action === "disconnect" ? `${label} disconnected`
        : action === "check" ? "The connection works" : `Connected ${out.username ?? label}`);
    }
    void onChanged();
  };
  const signIn = async () => {
    setBusy(true);
    const problem = await startSignIn(a.id);
    if (problem) { toast.error(problem); setBusy(false); }
  };
  const toggle = async () => {
    const { error } = await replyTable("ar_accounts").update(
      // Comments from before this moment are left alone.
      a.enabled ? { enabled: false } : { enabled: true, poll_from: new Date().toISOString() },
    ).eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    toast.success(a.enabled ? `${label} replies are off` : `${label} replies are on`);
    void onChanged();
  };

  return (
    <div>
      <div className="cv-m">
        <div className="cv-m__b">
          <div className="cv-m__t">{label}{connected && a.username ? ` · ${a.username}` : ""}</div>
          <div className="cv-m__s">
            {connected
              ? [
                "Comments checked every 5 minutes",
                a.last_polled_at ? `last checked ${when(a.last_polled_at)}` : "not checked yet",
                dm ? (a.last_event_at ? `last DM or notice ${when(a.last_event_at)}` : "no DMs yet") : "",
                a.token_expires_at ? `good until ${day(a.token_expires_at)}` : "",
              ].filter(Boolean).join(" · ")
              : dm ? "Comments and DMs" : "Public replies to comments only"}
          </div>
        </div>
        <div className="cv-m__r">
          <StatusChip tone={!connected ? "gray" : a.enabled ? "green" : "amber"}
            label={!connected ? "Not connected" : a.enabled ? "On" : "Off"} />
          {connected ? (
            <>
              <button type="button" className="cv-btn cv-btn--o cv-btn--sm" onClick={() => void toggle()}>
                {a.enabled ? "Turn off" : "Turn on"}
              </button>
              <button type="button" className="cv-btn cv-btn--o cv-btn--sm" disabled={busy} onClick={() => void run("check")}>Check</button>
              <button type="button" className="cv-btn cv-btn--o cv-btn--sm" disabled={busy}
                onClick={() => { if (confirm(`Disconnect ${label} from ${business}? Replies stop right away.`)) void run("disconnect"); }}>
                Disconnect
              </button>
            </>
          ) : (
            <button type="button" className="cv-btn cv-btn--o cv-btn--sm" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? "Close" : "Connect"}
            </button>
          )}
        </div>
      </div>
      {a.last_error && <p className="cv-mt__err cv-ar__under">{a.last_error}</p>}
      {open && !connected && (
        <div className="cv-ar__under">
          <p className="cv-mt__hint">{HOW[a.platform]}</p>
          {signsIn ? (
            <button type="button" className="cv-btn cv-btn--w" disabled={busy} onClick={() => void signIn()}>
              Sign in to {label}
            </button>
          ) : choices.length > 0 ? (
            <div className="cv-ar__foot">
              {choices.map((p) => (
                <button key={p.id} type="button" className="cv-btn cv-btn--o" disabled={busy}
                  onClick={() => void run("connect", p.id)}>{p.name}</button>
              ))}
            </div>
          ) : (
            <form className="cv-ar__say" onSubmit={(e) => { e.preventDefault(); void run("connect"); }}>
              <input className="cv-input" type="password" autoComplete="off" value={token}
                aria-label={`${label} access token`} placeholder="Access token"
                onChange={(e) => setToken(e.target.value)} />
              <button type="submit" className="cv-btn cv-btn--w" disabled={busy || !token.trim()}>Connect</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function Address({ value }: { value: string }) {
  return (
    <div className="cv-ar__say" style={{ marginBottom: 12 }}>
      <code className="cv-code" style={{ flex: 1 }}>{value}</code>
      <button type="button" className="cv-mini" aria-label="Copy the address"
        onClick={() => navigator.clipboard.writeText(value).then(
          () => toast.success("Copied"), () => toast.error("Copy failed"))}>
        <Copy size={14} />
      </button>
    </div>
  );
}

function AppSetup() {
  const keys = { display: "flex", flexDirection: "column", gap: 10 } as const;
  return (
    <section className="cv-card cv-card-pad cv-ar__form">
      <div>
        <h2 className="cv-mt__h2">App setup, once for every business</h2>
        <p className="cv-mt__hint">Each platform needs one app of yours. These are shared by all three businesses.</p>
      </div>
      <div>
        <h3 className="cv-mt__h2">Meta, for Instagram, Facebook and Threads</h3>
        <p className="cv-mt__hint">
          DMs come in through this address. In the Meta app, paste it and the verify token under
          Configure webhooks. Subscribe Instagram to <b>comments</b> and <b>messages</b>, and Page
          to <b>feed</b> and <b>messages</b>.
        </p>
        <Address value={webhookUrl()} />
        <div style={keys}>
          <SecretRow label="Verify token" secretKey="meta_verify_token" generated
            hint="Generate it here, then paste it into the Meta app." />
          <SecretRow label="Meta app ID" secretKey="meta_app_id" generated={false}
            hint="From App settings, Basic. Needed to connect a Facebook Page." />
          <SecretRow label="Meta app secret" secretKey="meta_app_secret" generated={false}
            hint="From App settings, Basic. Nothing is accepted from Meta until this is set." />
        </div>
      </div>
      <div>
        <h3 className="cv-mt__h2">YouTube and TikTok</h3>
        <p className="cv-mt__hint">
          Add this as the redirect address in both. For YouTube, make a Google Cloud project with
          YouTube Data API v3 turned on and a web client, and set the consent screen to In production,
          or the sign-in runs out every 7 days.
        </p>
        <Address value={returnUrl()} />
        <div style={keys}>
          <SecretRow label="Google client ID" secretKey="youtube_client_id" generated={false}
            hint="From the web client in Google Cloud." />
          <SecretRow label="Google client secret" secretKey="youtube_client_secret" generated={false}
            hint="From the same web client." />
          <SecretRow label="TikTok app ID" secretKey="tiktok_client_id" generated={false}
            hint="From TikTok API for Business, once TikTok approves the app." />
          <SecretRow label="TikTok app secret" secretKey="tiktok_client_secret" generated={false}
            hint="From the same TikTok app." />
        </div>
      </div>
    </section>
  );
}
