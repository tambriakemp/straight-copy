// The project page, laid out to the Admin Journeys canvas.
//
// It was six tabs, then one long scroll of panels, and now it is a page
// with a shape: four figures that say where the project is, then one tab
// per thing you might have come to do. The scroll was better than the tabs
// — you could see two panels at once — but it also meant the preview, the
// proposal, the payment schedule and the social queue all loaded whether
// you wanted them or not, and the answer to "where is this up to" was
// somewhere in the middle of it.
//
// The board IS here now, and it is the tab this page opens on. That
// reverses what this comment used to say, so here is why rather than a
// silent contradiction: the old argument was that a per-project board
// would be "a second place for the same task to look different". It is
// not a second place — it is the same ProjectTasksPanel, with a project
// id passed in, reading the same rows. And the reason it moved is that
// the admin is project-first now (Bree, 27 Dec): the route to work is
// Projects -> a project -> its board, so a cross-client board sitting
// above all of them was a second answer to "where is my work".
//
// /admin/tasks keeps working and keeps its More entry. It is the right
// view for "what is on my plate across everything"; this tab is the
// right view for "what is left on this one".
//
// Intake moved here from the client page, along with Proposals, Payments
// and Files. All four describe a project; a client only has them in the
// sense that one of their projects does.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ExternalLink, Settings } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import SidePanel from "@/components/admin/SidePanel";
import EmptyState from "@/components/admin/cv/EmptyState";
import ProjectInvoicesCard from "@/components/admin/ProjectInvoicesCard";
import ProjectProposals from "@/components/admin/proposal/ProjectProposals";
import ContractAuditPanel from "@/components/admin/ContractAuditPanel";
import SocialTab from "@/components/admin/social/SocialTab";
import ProgressReportSettingsCard from "@/components/admin/ProgressReportSettingsCard";
import DeliveryTargetsCard from "@/components/admin/DeliveryTargetsCard";
import ProjectSecretsPanel from "@/components/admin/ProjectSecretsPanel";
import ArchiveProjectCard from "@/components/admin/project/ArchiveProjectCard";
import ProjectFilesPanel from "@/components/admin/project/ProjectFilesPanel";
import ProjectNotesTab from "@/components/admin/project/ProjectNotesTab";
import ProjectTasksPanel from "@/components/admin/tasks/ProjectTasksPanel";
import ProjectLoginsSection from "@/components/admin/project/ProjectLoginsSection";
import IntakeTab from "@/components/admin/client/IntakeTab";
import { useProjectRecord, type ProjectTask } from "@/components/admin/project/useProjectRecord";
import { projectTypeStyle } from "@/lib/projectType";
import { headingFor } from "@/lib/clientRows";
import { PROJECT_PHASES, phaseStateAt } from "@/lib/projectPhases";

type Tab = "tasks" | "overview" | "intake" | "proposals" | "money" | "files" | "client" | "credentials" | "notes" | "social";

function TaskList({ tasks, dot, limit = 4 }: { tasks: ProjectTask[]; dot: string; limit?: number }) {
  return (
    <>
      {tasks.slice(0, limit).map((t) => (
        <div key={t.id} className="cv-task"><i style={{ background: dot }} />{t.name}</div>
      ))}
    </>
  );
}

export default function AppDevelopmentView({
  clientId: clientIdProp, projectId: projectIdProp, embedded = false, onBack,
}: {
  clientId?: string;
  projectId?: string;
  embedded?: boolean;
  onBack?: () => void;
} = {}) {
  const params = useParams<{ id: string; projectId: string }>();
  const projectId = projectIdProp ?? params.projectId;
  const navigate = useNavigate();
  // Tasks, not Overview. Project-first means you land on the work.
  const [tab, setTab] = useState<Tab>("tasks");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    project, client, counts, needsReview, blocked, links, notes, loading, notFound, reload,
  } = useProjectRecord(projectId);

  const clientId = clientIdProp ?? project?.client_id;
  // The three boardLink() URLs that used to live here are gone with the
  // "Open board" button and the two "See all" links. All three pointed at
  // /admin/tasks filtered to this project, which is now simply this
  // page's first tab.

  const Shell = ({ children }: { children: React.ReactNode }) =>
    embedded ? <>{children}</> : <AdminLayout>{children}</AdminLayout>;

  if (loading) {
    return <Shell><div className="cv-admin cv-page"><p className="cv-page-sub">Loading project…</p></div></Shell>;
  }
  if (notFound || !project || !clientId) {
    return (
      <Shell>
        <div className="cv-admin cv-page">
          <EmptyState title="Project not found" subtitle="It may have been deleted." />
        </div>
      </Shell>
    );
  }

  const type = projectTypeStyle(project.type);
  // The person, then the business — the same order headingFor uses on
  // the clients list. The breadcrumb was leading with business_name, so
  // a crumb reading "Menovia" above a project called "Menovia.ai" said
  // the same word twice and named nobody.
  const clientName = headingFor({
    contact_name: client?.contact_name ?? null,
    business_name: client?.business_name ?? null,
  });
  const isMarketing = project.type === "marketing";
  const portalUrl = `${window.location.origin}/portal/${clientId}`;

  // Bree's six are Tasks, Files, Money, Proposals, Client, Credentials.
  // Overview, Notes and Intake are here as well, and deliberately: each is
  // the ONLY door to its data, and dropping a tab whose rows nothing else
  // can reach is how the Money page nearly got cut out from under
  // project_invoices. Worth a decision later about folding them together;
  // not worth stranding them now.
  const TABS: Array<{ key: Tab; label: string }> = [
    { key: "tasks", label: "Tasks" },
    { key: "files", label: "Files" },
    { key: "money", label: "Money" },
    { key: "proposals", label: "Proposals" },
    { key: "client", label: "Client" },
    { key: "credentials", label: "Credentials" },
    { key: "overview", label: "Overview" },
    { key: "notes", label: "Notes" },
    { key: "intake", label: "Intake" },
    ...(isMarketing ? [{ key: "social" as const, label: "Social" }] : []),
  ];

  // The phase strip is the canvas's own placeholder, pill and all: there is
  // no phase schema yet, and the five below are the same five it draws.
  // Labelled "Sample phases" on the card, because an unlabelled guess about
  // where a project has got to is worse than no guess.
  const phaseIndex = PROJECT_PHASES.length > 0 ? phaseStateAt(counts.pct) : 0;

  return (
    <Shell>
      <div className="cv-admin cv-page" style={embedded ? undefined : { flex: 1, minHeight: 0, overflow: "auto" }}>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 14 }}>
          <div style={{ flex: "1 1 320px", minWidth: 0 }}>
            <div className="cv-crumbs">
              {/* Projects, not All clients: that is the directory this
                  page is reached from now. */}
              <a href="/admin/projects">Projects</a>
              {" / "}
              <a
                href={`/admin/clients/${clientId}`}
                onClick={(e) => {
                  // Embedded, going back is a step inside the panel —
                  // navigating takes the whole window where it cannot follow.
                  if (embedded && onBack) { e.preventDefault(); onBack(); }
                }}
              >
                {clientName}
              </a>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <h1 className="cv-page-title">{project.name}</h1>
              <span className={`cv-chip cv-chip--${type.tone}`}>{type.label}</span>
              <span className={`cv-chip cv-chip--${project.status === "archived" ? "gray" : "green"}`}>
                {project.status === "archived" ? "Archived" : "Active"}
              </span>
            </div>
          </div>
          {/* No "Open board" any more — the board is the first tab, and
              two buttons for one destination is the thing this page keeps
              being cleaned up to remove. */}
          <button
            type="button"
            className="cv-open"
            style={{ padding: "0 18px" }}
            onClick={() => navigate(`/admin/clients/${clientId}/projects/${project.id}/feedback`)}
          >
            Feedback board <ExternalLink size={15} style={{ marginLeft: 7 }} />
          </button>
          <button type="button" className="cv-open" style={{ padding: "0 18px" }} onClick={() => setSettingsOpen(true)}>
            <Settings size={15} style={{ marginRight: 7 }} /> Settings
          </button>
        </div>

        <div className="cv-tabrow">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`cv-tabpill ${tab === t.key ? "cv-tabpill--on" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
          {/* The feedback board is a route of its own, so it is a button
              in the header rather than a pill pretending to be a tab. */}
        </div>

        {tab === "overview" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                <h2 className="cv-card-title">Phase</h2>
                <span className="cv-chip cv-chip--gray">Sample phases</span>
                <span style={{ marginLeft: "auto", fontSize: 13, color: "var(--cv-muted)" }}>
                  {counts.total === 0
                    ? "No tasks on the board yet"
                    : `${counts.done} of ${counts.total} tasks · ${counts.pct}%`}
                </span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {PROJECT_PHASES.map((phase, i) => (
                  <div
                    key={phase}
                    className={`cv-ph ${i < phaseIndex ? "cv-ph--done" : i === phaseIndex ? "cv-ph--now" : ""}`}
                  >
                    <small>{i < phaseIndex ? "Done" : i === phaseIndex ? "Now" : i === phaseIndex + 1 ? "Next" : "Later"}</small>
                    {phase}
                  </div>
                ))}
              </div>
              <span className="cv-bar"><i style={{ width: `${counts.pct}%` }} /></span>
              <p style={{ margin: 0, fontSize: 14, color: "var(--cv-muted)" }}>
                These are placeholder phases until projects carry real ones —
                they read off the task percentage, not off a plan.
              </p>
            </section>

            <div className="cv-pair">
              <section className="cv-card cv-card-pad">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <h2 className="cv-card-title">Needs your review</h2>
                  <span className="cv-chip cv-chip--blue">{counts.needsReview}</span>
                </div>
                {!needsReview.length
                  ? <p style={{ margin: 0, fontSize: 14, color: "var(--cv-muted)" }}>Nothing waiting on you.</p>
                  : <>
                      <TaskList tasks={needsReview} dot="#2F5BEA" />
                      {needsReview.length > 4 && (
                        <button type="button" onClick={() => setTab("tasks")}
                          style={{ background: "none", border: 0, padding: "12px 0 0", cursor: "pointer",
                                   font: "inherit", fontSize: 14, color: "var(--cv-accent)", textAlign: "left" }}>
                          See all {needsReview.length} on the board
                        </button>
                      )}
                    </>}
              </section>

              <section className="cv-card cv-card-pad">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <h2 className="cv-card-title">Blocked</h2>
                  <span className="cv-chip cv-chip--amber">{counts.blocked}</span>
                </div>
                {!blocked.length
                  ? <p style={{ margin: 0, fontSize: 14, color: "var(--cv-muted)" }}>Nothing blocked.</p>
                  : <>
                      <TaskList tasks={blocked} dot="#E8590C" />
                      {blocked.length > 4 && (
                        <button type="button" onClick={() => setTab("tasks")}
                          style={{ background: "none", border: 0, padding: "12px 0 0", cursor: "pointer",
                                   font: "inherit", fontSize: 14, color: "var(--cv-accent)", textAlign: "left" }}>
                          See all {blocked.length} on the board
                        </button>
                      )}
                    </>}
              </section>
            </div>

            <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <h2 className="cv-card-title">Project details</h2>
              <dl className="cv-deflist">
                <div>
                  <dt>Client</dt>
                  <dd>{[client?.contact_name, client?.business_name].filter(Boolean).join(" · ") || "—"}</dd>
                </div>
                <div><dt>Type</dt><dd>{type.label}</dd></div>
                <div>
                  <dt>Repo</dt>
                  <dd>{project.repo_url
                    ? <a href={project.repo_url} target="_blank" rel="noreferrer">{project.repo_url}</a>
                    : "Not set"}</dd>
                </div>
                <div><dt>Agent autonomy</dt><dd>{project.agent_autonomy || "Inherited from the agent"}</dd></div>
                <div><dt>Queue</dt><dd>{project.queue_enabled ? "On" : "Off"}</dd></div>
              </dl>
            </section>
          </div>
        )}

        {/* The board, scoped to this project. Full width: four lanes of
            cards is the one thing on this page that can always use more
            room, and there is no rail here to give up. */}
        {tab === "tasks" && (
          // No crm-shell--dark, and no rounded padded box. That wrapper
          // painted an opaque panel over the page, which is what stopped
          // the app bar's glow reaching the board and gave the tab a
          // background of its own that matched nothing. The embedded
          // shell on its own is transparent; it is kept only for the
          // scrollbar styling the legacy list view still relies on.
          <div className="crm-shell crm-shell--embedded">
            <ProjectTasksPanel clientProjectId={project.id} />
          </div>
        )}

        {tab === "client" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="cv-card-head">
                <h2 className="cv-card-title">{clientName}</h2>
                <Link className="cv-open" style={{ padding: "0 16px", marginLeft: "auto" }}
                  to={`/admin/clients/${clientId}`}>
                  Open the client
                </Link>
              </div>
              {/* The one place the one-to-many needs explaining: these
                  details belong to the client, not to this project, and
                  editing them here would change them for every project
                  they have. So this tab reads, and sends you there to
                  write. */}
              <p style={{ margin: 0, fontSize: 13, color: "var(--cv-muted)" }}>
                These details belong to the client and are shared by every project of theirs.
                Change them on the client page.
              </p>
              <dl className="cv-kv">
                <div><dt>Contact</dt><dd>{client?.contact_name || "—"}</dd></div>
                <div><dt>Business</dt><dd>{client?.business_name || "—"}</dd></div>
                <div>
                  <dt>Email</dt>
                  <dd>
                    {client?.contact_email
                      ? <a href={`mailto:${client.contact_email}`}>{client.contact_email}</a>
                      : "—"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <h2 className="cv-card-title">Client portal</h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--cv-muted)" }}>
                The same work, as {client?.contact_name || "the client"} sees it. A door out, not another
                view of this page.
              </p>
              <a className="cv-proj" href={portalUrl} target="_blank" rel="noreferrer">
                <span style={{ flex: "1 1 200px", minWidth: 0 }}>
                  <span className="cv-proj__name">View the portal</span>
                  <span className="cv-proj__type">{portalUrl}</span>
                </span>
                <ExternalLink size={16} />
              </a>
            </section>
          </div>
        )}

        {/* Out of the settings drawer and onto a tab. A MISSING credential
            is a blocker on the work, which makes it something you look for
            while working rather than something you set up once. */}
        {/* Credentials holds BOTH now: the keys a run needs, and the
            accounts a person signs in with. They were on different pages
            — secrets here, logins on the client — and they are the same
            question asked twice: what does it take to get into this
            thing. Logins moved to the project because the hosting panel
            and the CMS belong to the SITE; one list per client tells you
            nothing about which credential opens which of three. */}
        {tab === "credentials" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <ProjectLoginsSection
              clientId={clientId}
              clientProjectId={project.id}
              projectName={project.name}
              clientName={client?.contact_name || client?.business_name || "there"}
              clientEmail={client?.contact_email ?? null}
            />
            <ProjectSecretsPanel clientProjectId={project.id} projectName={project.name} />
          </div>
        )}

        {tab === "intake" && <IntakeTab clientId={clientId} />}

        {tab === "proposals" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <ProjectProposals clientId={clientId} clientProjectId={project.id} projectName={project.name} />
            {project.type === "web_development" && (
              <ContractAuditPanel clientId={clientId} clientProjectId={project.id} />
            )}
          </div>
        )}

        {tab === "money" && <ProjectInvoicesCard clientId={clientId} clientProjectId={project.id} />}

        {tab === "files" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* The Preview panel used to render here. It is gone: it
                listed the same pages, counted the same approvals and
                collected the same comments as the feedback board, from
                the same tables, in the old dark design — and the four
                things it could do that the board could not (copy the
                portal link, send a review email, crawl a live site,
                create a preview) have moved onto the board. */}
            <ProjectFilesPanel clientId={clientId} clientProjectId={project.id} />
            <section className="cv-card cv-card-pad" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <h2 className="cv-card-title">Links</h2>
              {!links.length
                ? <p style={{ margin: 0, fontSize: 14, color: "var(--cv-muted)" }}>No links saved for this project.</p>
                : links.map((l) => (
                    <a key={l.id} className="cv-proj" href={l.url} target="_blank" rel="noreferrer">
                      <span style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <span className="cv-proj__name">{l.label}</span>
                        <span className="cv-proj__type">{l.url}</span>
                      </span>
                      <ExternalLink size={16} />
                    </a>
                  ))}
            </section>
          </div>
        )}

        {tab === "notes" && (
          <ProjectNotesTab
            clientProjectId={project.id}
            projectNotes={project.notes}
            notes={notes}
            onChanged={reload}
          />
        )}

        {tab === "social" && <SocialTab clientProjectId={project.id} />}

        {/* Settings were a tab you visited once per project and never again. */}
        <SidePanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title="Project settings"
          subtitle={project.name}
          width={520}
        >
          <DeliveryTargetsCard clientProjectId={project.id} />
          <ProgressReportSettingsCard clientId={clientId} clientProjectId={project.id} />
          {/* ProjectSecretsPanel used to be here as well. One home. */}
          <ArchiveProjectCard
            clientProjectId={project.id}
            projectName={project.name}
            status={project.status}
            onChanged={reload}
          />
        </SidePanel>
      </div>
    </Shell>
  );
}
