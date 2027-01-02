// Connecting one business's Instagram account. The app itself is set up once
// and shared by all of them; only the access token is per business.
import { useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import SecretRow from "@/components/admin/cv/SecretRow";
import { connectInstagram, webhookUrl, type IgBusiness } from "@/lib/autoReplies";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

export default function ConnectTab({ business, onChanged }: { business: IgBusiness; onChanged: () => void }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const connected = !!business.ig_user_id;

  const run = async (action: "connect" | "check" | "disconnect") => {
    setBusy(true);
    const out = await connectInstagram(action, business.id, token);
    setBusy(false);
    onChanged();
    if (out.error) { toast.error(out.error); return; }
    setToken("");
    toast.success(action === "disconnect" ? "Disconnected"
      : action === "check" ? "The connection works" : `Connected @${out.username}`);
  };

  return (
    <>
      <section className="cv-card cv-card-pad" style={{ marginBottom: 14 }}>
        <h2 className="cv-mt__h2">{business.name}</h2>
        {connected ? (
          <>
            <p className="cv-mt__p">Connected as @{business.username}.</p>
            <p className="cv-mt__hint">
              {business.token_expires_at ? `Good until ${day(business.token_expires_at)}. It renews itself while the account is in use. ` : ""}
              {business.last_event_at
                ? `Instagram last sent something on ${day(business.last_event_at)}.`
                : "Instagram hasn't sent anything yet. Comment from another account to test it."}
            </p>
            {business.last_error && <p className="cv-mt__err">{business.last_error}</p>}
            <div className="cv-ar__foot">
              <button type="button" className="cv-btn cv-btn--o" disabled={busy} onClick={() => void run("check")}>Check connection</button>
              <button type="button" className="cv-btn cv-btn--o" disabled={busy}
                onClick={() => { if (confirm(`Disconnect ${business.name}? Replies stop right away.`)) void run("disconnect"); }}>
                Disconnect
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="cv-mt__hint">
              In the Meta app, open Instagram, then API setup with Instagram login. Add this
              business's account, press Generate token, and paste the token here.
            </p>
            <form className="cv-ar__say" onSubmit={(e) => { e.preventDefault(); void run("connect"); }}>
              <input className="cv-input" type="password" autoComplete="off" value={token}
                aria-label="Instagram access token" placeholder="Access token"
                onChange={(e) => setToken(e.target.value)} />
              <button type="submit" className="cv-btn cv-btn--w" disabled={busy || !token.trim()}>Connect</button>
            </form>
          </>
        )}
      </section>

      <section className="cv-card cv-card-pad">
        <h2 className="cv-mt__h2">Meta app, set up once for every business</h2>
        <p className="cv-mt__hint">
          In the same place in the Meta app, paste this address and the verify token, then
          subscribe to <b>comments</b> and <b>messages</b>.
        </p>
        <div className="cv-ar__say" style={{ marginBottom: 12 }}>
          <code className="cv-code" style={{ flex: 1 }}>{webhookUrl()}</code>
          <button type="button" className="cv-mini" aria-label="Copy the address"
            onClick={() => navigator.clipboard.writeText(webhookUrl()).then(
              () => toast.success("Copied"), () => toast.error("Copy failed"))}>
            <Copy size={14} />
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SecretRow label="Verify token" secretKey="instagram_verify_token" generated
            hint="Generate it here, then paste it into the Meta app." />
          <SecretRow label="Instagram app secret" secretKey="instagram_app_secret" generated={false}
            hint="From the Meta app. Nothing is accepted from Instagram until this is set." />
        </div>
      </section>
    </>
  );
}
