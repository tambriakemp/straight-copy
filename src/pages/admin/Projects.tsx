// Projects — the directory, and the path to work.
//
// New in the admin: until now a project was only reachable by going to a
// client first and picking one of theirs, which is three clicks to a task
// board and no way at all to see every live project side by side.
//
// The rollups, the filtering and the grouping all live in
// @/lib/projectDirectory, pure and tested. This file is the page.

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import PageHeader from "@/components/admin/cv/PageHeader";
import EmptyState from "@/components/admin/cv/EmptyState";
import NewProjectPanel from "@/components/admin/cv/NewProjectPanel";
import { projectTypeStyle } from "@/lib/projectType";
import {
  EMPTY_FILTERS,
  filterProjectRows,
  formatOwed,
  groupByClient,
  typesPresent,
  useProjectDirectory,
  type ProjectDirectoryRow,
  type ProjectFilters,
  type ProjectStatusFilter,
} from "@/lib/projectDirectory";

export default function Projects() {
  const { rows, clients, loading } = useProjectDirectory();
  const [filters, setFilters] = useState<ProjectFilters>(EMPTY_FILTERS);
  const [grouped, setGrouped] = useState(true);
  const [newOpen, setNewOpen] = useState(false);

  const set = <K extends keyof ProjectFilters>(key: K, value: ProjectFilters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const visible = useMemo(() => filterProjectRows(rows, filters), [rows, filters]);
  const groups = useMemo(() => groupByClient(visible), [visible]);
  // From every row, not the filtered ones: a type filter that only lists
  // the types already showing can never be used to widen a search.
  const types = useMemo(() => typesPresent(rows), [rows]);

  const activeCount = rows.filter((r) => !r.archived).length;
  const archivedCount = rows.length - activeCount;
  const clientCount = new Set(rows.filter((r) => !r.archived).map((r) => r.clientId)).size;

  return (
    <AdminLayout>
      <div className="cv-admin cv-page">
        <PageHeader
          title="Projects"
          subtitle={loading
            ? "Loading…"
            : `${activeCount} active across ${clientCount} ${clientCount === 1 ? "client" : "clients"}` +
              (archivedCount > 0 ? ` · ${archivedCount} archived` : "")}
          // The directory listed every project and offered no way to make
          // one. The only route was through a client's page, if you
          // remembered it was there.
          right={
            <button type="button" className="cv-dash__range cv-dash__range--p"
              onClick={() => setNewOpen(true)}>
              <Plus size={15} /> New project
            </button>
          }
        />

        <div className="cv-searchbar">
          <label className="cv-search">
            <Search size={15} />
            <input
              value={filters.query}
              onChange={(e) => set("query", e.target.value)}
              placeholder="Search projects and clients…"
              aria-label="Search projects"
            />
          </label>

          <select
            className="cv-select cv-select--inline"
            value={filters.clientId}
            onChange={(e) => set("clientId", e.target.value)}
            aria-label="Filter by client"
          >
            <option value="all">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.contact_name || c.business_name || "Untitled client"}
              </option>
            ))}
          </select>

          <select
            className="cv-select cv-select--inline"
            value={filters.type}
            onChange={(e) => set("type", e.target.value)}
            aria-label="Filter by type"
          >
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>{projectTypeStyle(t).label}</option>
            ))}
          </select>

          <select
            className="cv-select cv-select--inline"
            value={filters.status}
            onChange={(e) => set("status", e.target.value as ProjectStatusFilter)}
            aria-label="Filter by status"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">Everything</option>
          </select>

          <div className="cv-seg" role="group" aria-label="Grouping">
            <button
              type="button"
              className={`cv-seg__btn ${grouped ? "cv-seg__btn--on" : ""}`}
              aria-pressed={grouped}
              onClick={() => setGrouped(true)}
            >
              By client
            </button>
            <button
              type="button"
              className={`cv-seg__btn ${grouped ? "" : "cv-seg__btn--on"}`}
              aria-pressed={!grouped}
              onClick={() => setGrouped(false)}
            >
              Flat
            </button>
          </div>
        </div>

        <section className="cv-card cv-card-pad">
          {loading ? (
            <p className="cv-page-sub">Loading projects…</p>
          ) : visible.length === 0 ? (
            <EmptyState
              title={rows.length === 0 ? "No projects yet" : "Nothing matches those filters"}
              subtitle={rows.length === 0
                ? "A project belongs to a client, so it is created from that client's page."
                : "Try a wider status, or clear the search."}
            />
          ) : (
            <table className="cv-table">
              <thead>
                <tr>
                  <th style={{ width: "30%" }}>Project</th>
                  <th style={{ width: "16%" }}>Type</th>
                  <th style={{ width: "10%" }}>Tasks</th>
                  <th style={{ width: "14%" }}>Done</th>
                  <th style={{ width: "8%" }}>Open</th>
                  <th style={{ width: "10%" }}>Owed</th>
                  <th style={{ width: "12%" }}>State</th>
                </tr>
              </thead>
              <tbody>
                {grouped
                  ? groups.flatMap((g) => [
                      <tr key={`g-${g.clientId}`} className="cv-dir__group">
                        <td colSpan={7}>
                          <Link to={`/admin/clients/${g.clientId}`}>{g.clientName}</Link>
                          <span>{g.rows.length}</span>
                        </td>
                      </tr>,
                      ...g.rows.map((row) => <Row key={row.id} row={row} showClient={false} />),
                    ])
                  : visible.map((row) => <Row key={row.id} row={row} showClient />)}
              </tbody>
            </table>
          )}
        </section>
        <NewProjectPanel
          open={newOpen}
          onClose={() => setNewOpen(false)}
          clients={clients}
        />
      </div>
    </AdminLayout>
  );
}

function Row({ row, showClient }: { row: ProjectDirectoryRow; showClient: boolean }) {
  const navigate = useNavigate();
  const type = projectTypeStyle(row.type);
  const to = `/admin/clients/${row.clientId}/projects/${row.id}`;

  return (
    <tr
      onClick={() => navigate(to)}
      // The row is the target, so it has to be reachable without a mouse.
      // The project name below is a real link, which is what a screen
      // reader and a middle-click both follow.
      style={row.archived ? { opacity: 0.55 } : undefined}
    >
      <td>
        <div className="cv-table__name">
          <Link to={to} onClick={(e) => e.stopPropagation()}>{row.name}</Link>
        </div>
        {showClient && <div className="cv-table__sub">{row.clientName}</div>}
      </td>
      <td>
        <span className={`cv-chip cv-chip--${type.tone}`}>{type.label}</span>
      </td>
      <td className="cv-table__num">{row.counts.done} / {row.counts.total}</td>
      <td>
        <span className="cv-bar" aria-label={`${row.counts.pct}% done`}>
          <i style={{ width: `${row.counts.pct}%` }} />
        </span>
      </td>
      <td className="cv-table__num">{row.counts.open}</td>
      <td className="cv-table__num">{formatOwed(row.owedCents)}</td>
      <td>
        <span className={`cv-chip cv-chip--${row.signal.tone}`}>{row.signal.label}</span>
      </td>
    </tr>
  );
}
