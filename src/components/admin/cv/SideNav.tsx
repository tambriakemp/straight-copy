import { Link, useLocation } from "react-router-dom";
import { CV_ADMIN_NAV, isCvNavActive } from "@/lib/adminNav";

export default function SideNav() {
  const loc = useLocation();

  const isActive = (to: string) => isCvNavActive(loc.pathname, to, loc.search);

  const section = (title: string, items: typeof CV_ADMIN_NAV[number]["items"]) => (
    <div className="cv-sidenav__section" key={title}>
      <div className="cv-sidenav__section-title">{title}</div>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`cv-sidenav__item ${active ? "cv-sidenav__item--active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={17} strokeWidth={1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <nav className="cv-sidenav" aria-label="Primary">
      <Link to="/admin/today" className="cv-sidenav__brand">
        <span className="cv-sidenav__brand-mark">C</span>
        <span>
          <div className="cv-sidenav__brand-name">Cre8 Visions</div>
          <div className="cv-sidenav__brand-sub">Admin</div>
        </span>
      </Link>

      {CV_ADMIN_NAV.map((s) => section(s.title, s.items))}

      {/* No Account section, and no footer either. Profile, settings,
          theme and sign-out are all reached from the avatar, which now
          sits in the app bar — a person looks for their own account at
          the top-right corner of a page, not at the foot of a nav rail. */}
    </nav>
  );
}
