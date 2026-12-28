// A task on its own page.
//
// The board opens a task in a modal, which is the right way to change a
// due date without leaving the lane you were reading. This page is the
// other half: a URL a comment can point at, a link that survives being
// pasted into an email, and somewhere a deep link lands when there is no
// board behind it to go back to.
//
// So the page is a thin wrapper. Everything in it is TaskDetailBody, the
// same component the modal renders — one task view, two doors.

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import TaskDetailBody from "@/components/admin/tasks/TaskDetailBody";
import { tasksApi, type ProjectLookup } from "@/components/admin/tasks/tasksApi";

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectLookup | null>(null);

  // Only for the crumb. The body loads the task itself; this is the one
  // thing it cannot tell us, because "which project is this task in, and
  // what is that project called" is a question about the page around it.
  useEffect(() => {
    if (!id) return;
    let live = true;
    void tasksApi.listAll()
      .then(({ tasks, projects }) => {
        if (!live) return;
        const task = tasks.find((t) => t.id === id);
        setProject(projects.find((p) => p.id === task?.client_project_id) ?? null);
      })
      .catch(() => { /* the crumb degrades to Projects, the page still works */ });
    return () => { live = false; };
  }, [id]);

  return (
    <AdminLayout>
      <div style={{ padding: "24px 24px 0" }}>
        <div className="cv-crumb">
          <Link to="/admin/projects">Projects</Link>
          {/* The project workspace lives under its CLIENT —
              /admin/clients/:id/projects/:projectId. The first version of
              this crumb guessed /admin/projects/:id, which is not a route
              at all, so the one link most likely to be clicked 404'd. */}
          {project ? (
            <>
              {" › "}
              <Link to={`/admin/clients/${project.client_id}/projects/${project.id}`}>
                {project.name}
              </Link>
            </>
          ) : null}
          {" › "}<span>Task</span>
        </div>
      </div>
      <TaskDetailBody taskId={id} />
    </AdminLayout>
  );
}
