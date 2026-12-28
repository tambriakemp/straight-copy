// A project's logins.
//
// These used to live on the client, one list for everything the agency
// held on their behalf. That is the wrong grain: the hosting panel, the
// CMS and the DNS account belong to the SITE, and when a client has three
// projects the one list tells you nothing about which credential opens
// which thing.
//
// It reads the client's logins rather than the project's, on purpose —
// LoginsTab splits them, and the client-level ones have to stay visible
// or every login in the database becomes unreachable the day the client
// tab goes away. See splitLoginsForProject.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";
import LoginsTab from "@/components/admin/client/LoginsTab";
import type { ClientLoginRow } from "@/lib/clientLogins";

const COLUMNS = "id, client_project_id, label, url, username, note, has_password, sort_order";

export default function ProjectLoginsSection({
  clientId, clientProjectId, projectName, clientName, clientEmail,
}: {
  clientId: string;
  clientProjectId: string;
  projectName: string;
  clientName: string;
  clientEmail: string | null;
}) {
  const [logins, setLogins] = useState<ClientLoginRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("client_logins_list")
      .select(COLUMNS)
      .eq("client_id", clientId)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    // A missing view is swallowed: it arrives with a migration Lovable
    // has not necessarily applied, and an error toast on every visit to
    // this tab is worse than an empty list.
    if (error && !isMissingRelation(error)) toast.error(error.message);
    setLogins((data ?? []) as ClientLoginRow[]);
    setLoading(false);
  }, [clientId]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <p className="cv-mt__hint" style={{ margin: 0 }}>Loading logins…</p>;

  return (
    <LoginsTab
      clientId={clientId}
      clientName={clientName}
      clientEmail={clientEmail}
      logins={logins}
      clientProjectId={clientProjectId}
      projects={[{ id: clientProjectId, name: projectName }]}
      onChanged={load}
    />
  );
}
