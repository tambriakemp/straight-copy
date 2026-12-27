// Admin navigation, as data (CRE-332) — one source for the desktop side
// nav, the mobile bottom bar and the mobile ☰ drawer, so the three can't
// drift.

import {
  Sun,
  Workflow,
  Target,
  Users,
  FileText,
  CreditCard,
  Megaphone,
  Grid2x2,
  KanbanSquare,
  FolderKanban,
  UserCircle,
  type LucideIcon,
} from "lucide-react";

export interface CvNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export interface CvNavSection {
  title: string;
  items: CvNavItem[];
}

const cvToday: CvNavItem = { to: "/admin/today", label: "Today", icon: Sun };
const cvPipeline: CvNavItem = { to: "/admin/pipeline", label: "Pipeline", icon: Workflow };
const cvProspects: CvNavItem = { to: "/admin/prospects", label: "Prospects", icon: Target };
// The directory, and the path to work. Project-first: a project is where
// the tasks, the files, the money and the client all hang off, so this is
// the first thing under Work and Clients is what sits beside it.
const cvProjects: CvNavItem = { to: "/admin/projects", label: "Projects", icon: FolderKanban };
const cvClients: CvNavItem = { to: "/admin/clients", label: "Clients", icon: Users };
// The board. It was buried under More while an external board was the
// place work actually lived; it is the place work lives now, so it sits
// with Clients rather than two clicks away.
const cvTasks: CvNavItem = { to: "/admin/tasks", label: "Tasks", icon: KanbanSquare };
const cvProposals: CvNavItem = { to: "/admin/proposals", label: "Proposals", icon: FileText };
const cvMoney: CvNavItem = { to: "/admin/money", label: "Money", icon: CreditCard };
const cvMarketing: CvNavItem = { to: "/admin/marketing", label: "Marketing", icon: Megaphone };
const cvMore: CvNavItem = { to: "/admin/more", label: "More", icon: Grid2x2 };

// One page, one entry. The desktop side nav does not carry it at all —
// it is reached from the avatar, which is where a person looks for
// their own account. The mobile drawer does, because there is no hover
// on a phone and it would otherwise be unreachable.
const cvSettings: CvNavItem = { to: "/admin/settings", label: "Profile & settings", icon: UserCircle };

/**
 * Whether a nav item should show active for the current path.
 *
 * /admin/approvals is the old name for Prospects and redirects to it, so
 * the exception below is only for the instant before that redirect
 * resolves — without it, following an old link flashes a nav with nothing
 * highlighted.
 */
export function isCvNavActive(pathname: string, to: string, search = ""): boolean {
  if (to === "/admin/prospects" && pathname.startsWith("/admin/approvals")) return true;
  if (to === "/admin/clients") return pathname === to;
  // The Account three are one page told apart by ?tab=. Without the
  // query string all three light up at once, which is three answers to
  // "where am I".
  const [toPath, toQuery] = to.split("?");
  if (toPath === "/admin/settings") {
    if (pathname !== toPath) return false;
    const current = new URLSearchParams(search).get("tab") ?? "";
    const wanted = new URLSearchParams(toQuery ?? "").get("tab") ?? "";
    return current === wanted;
  }
  return pathname === to || pathname.startsWith(to + "/");
}

/** Desktop side nav: Bree's three sections (Oct 7, 2026 decision). */
export const CV_ADMIN_NAV: CvNavSection[] = [
  { title: "Daily", items: [cvToday, cvPipeline, cvProspects] },
  { title: "Work", items: [cvProjects, cvClients, cvTasks, cvProposals, cvMoney, cvMarketing] },
  { title: "Workspace", items: [cvMore] },
];

/** Mobile bottom bar. Projects takes Pipeline's slot: five is the most
 *  that fits, and Pipeline is on its way out while Projects is the page
 *  the whole admin is being reorganised around. */
export const CV_MOBILE_BOTTOM_NAV: CvNavItem[] = [cvToday, cvProjects, cvProspects, cvClients, cvMore];

/** The rest, for the mobile ☰ drawer. */
export const CV_MOBILE_DRAWER_NAV: CvNavItem[] = [cvPipeline, cvTasks, cvProposals, cvMoney, cvMarketing, cvSettings];
