import { ReactNode } from "react";
import SideNav from "./SideNav";
import TopBar from "./TopBar";
import MobileTopBar from "./MobileTopBar";
import MobileBottomBar from "./MobileBottomBar";
import { useAdminTheme } from "@/lib/adminTheme";

// The admin shell (CRE-332) — the only admin layout since Phase 7. Pages
// that haven't migrated to .cv-admin of their own accord still render
// unchanged inside .crm-shell--embedded — see the comment on that class in
// index.css.
//
// There is no `topBar` prop any more. It existed because the bar used to
// carry a search box, notifications and a New button, and stacking that
// above Today's brief put a search field between Bree and the first thing
// she came to read — so thirteen of the fifteen call sites turned it off.
// The bar is now 58px of transparent chrome carrying search and the
// avatar, the avatar is the only route to settings, theme and sign-out,
// and a page that hid the bar would strand all three. So it is always on.
export default function AdminShell({
  isMobile, children, dark = false,
}: { isMobile: boolean; children: ReactNode; dark?: boolean }) {
  const theme = useAdminTheme();
  const inner = `crm-shell crm-shell--embedded${dark ? " crm-shell--dark" : ""}`;

  if (isMobile) {
    return (
      <div className="cv-admin" data-theme={theme}>
        <div className="cv-shell" style={{ flexDirection: "column" }}>
          <MobileTopBar />
          <div className="cv-content">
            <div className={inner}>
              <div className="crm-page">{children}</div>
            </div>
          </div>
          <MobileBottomBar />
        </div>
      </div>
    );
  }

  return (
    <div className="cv-admin" data-theme={theme}>
      <div className="cv-shell">
        <SideNav />
        <div className="cv-main">
          <TopBar />
          <div className="cv-content">
            <div className={inner}>
              <div className="crm-page">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
