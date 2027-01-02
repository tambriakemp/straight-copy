// Admin navigation, as data (CRE-332) — one source for the desktop side
// nav, the mobile bottom bar and the mobile ☰ drawer, so the three can't
// drift.

import {
  Sun,
  Target,
  Users,
  FileText,
  CreditCard,
  Megaphone,
  MessageCircleReply,
  Grid2x2,
  KanbanSquare,
  FolderKanban,
  Video,
  Clapperboard,
  BookOpen,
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
const cvMeetings: CvNavItem = { to: "/admin/meetings", label: "Meetings", icon: Video };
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
const cvAutoReplies: CvNavItem = { to: "/admin/auto-replies", label: "Auto-replies", icon: MessageCircleReply };
const cvStudio: CvNavItem = { to: "/admin/studio", label: "Studio", icon: Clapperboard };
const cvKnowledge: CvNavItem = { to: "/admin/knowledge", label: "Knowledge", icon: BookOpen };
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

/**
 * Desktop side nav: Bree's three sections (Oct 7, 2026), cut down on
 * 27 Dec to the pages that are actually a destination.
 *
 * Three left, and each for its own reason:
 *
 *   Pipeline — deleted outright. Never used; deal stages live in
 *     SureContact. The page, pipelineBoard.ts and pipelineStrip.ts are
 *     gone with it. pipelineTone.ts stays: PipelineBriefCard, SectionCard
 *     and clientRows all import it, and the Today brief still renders a
 *     Pipeline SECTION when Ara posts one, which is brief data and not
 *     this page.
 *
 *   Tasks — the board is a project tab now, so a cross-client board above
 *     every project was a second answer to "where is my work". Still
 *     routed, still on More, which is where it lived before.
 *
 *   Money — the figures read on Today's hero card and on each project's
 *     Money tab. Still routed, and newly ON MORE: until this commit
 *     /admin/money was the only cross-client door to project_invoices,
 *     and dropping it from the nav without adding it there would have
 *     made every invoice unreachable from the admin.
 */
export const CV_ADMIN_NAV: CvNavSection[] = [
  { title: "Daily", items: [cvToday, cvMeetings, cvProspects] },
  { title: "Work", items: [cvProjects, cvClients, cvProposals, cvMarketing, cvAutoReplies, cvStudio] },
  { title: "Workspace", items: [cvKnowledge, cvMore] },
];

/** Mobile bottom bar: the five that fit. */
export const CV_MOBILE_BOTTOM_NAV: CvNavItem[] = [cvToday, cvProjects, cvProspects, cvClients, cvMore];

/** The rest, for the mobile ☰ drawer. Tasks and Money are here rather
 *  than in the bar for the same reason they left the desktop side nav —
 *  see the note on CV_ADMIN_NAV above. */
export const CV_MOBILE_DRAWER_NAV: CvNavItem[] = [
  cvMeetings, cvStudio, cvKnowledge, cvTasks, cvProposals, cvMoney, cvMarketing, cvAutoReplies, cvSettings,
];
