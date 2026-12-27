import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Moon, Search, Settings2, Sun } from "lucide-react";
import { toast } from "sonner";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { toggleAdminTheme, useAdminTheme } from "@/lib/adminTheme";

// Two things live up here, and they are the two that are the same on
// every page: search, and you. Anything page-specific — a date range, a
// "New" button, a connect-a-calendar — belongs in the page's own header
// below this one, or it stops being a constant and starts being clutter.
// That is why the bell and the New button are gone: neither was wired to
// anything, and both were answering a question no page had asked.

function comingSoon() {
  toast("Search lands with the pages it searches.");
}

export default function TopBar() {
  const navigate = useNavigate();
  const { user, signOut } = useAdminAuth();
  const theme = useAdminTheme();
  const [meOpen, setMeOpen] = useState(false);
  const meRef = useRef<HTMLDivElement>(null);

  const initial = (user?.email?.[0] ?? "B").toUpperCase();
  const name = user?.email?.split("@")[0] ?? "Bree";

  // Click opens it, a click outside or Escape closes it. This menu was
  // hover-opened in the side nav; at the top-right corner hover is the
  // wrong gesture, because the pointer crosses this spot on the way to
  // everything else on the page.
  useEffect(() => {
    if (!meOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!meRef.current?.contains(e.target as Node)) setMeOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMeOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [meOpen]);

  return (
    <div className="cv-topbar">
      <div className="cv-topbar__spacer" />

      <button type="button" className="cv-topbar__icon" onClick={comingSoon} aria-label="Search">
        <Search size={18} strokeWidth={1.8} />
      </button>

      <div className="cv-topbar__me" ref={meRef}>
        <button
          type="button"
          className="cv-topbar__avatar"
          aria-haspopup="menu"
          aria-expanded={meOpen}
          aria-label="Profile and settings"
          onClick={() => setMeOpen((v) => !v)}
        >
          {initial}
        </button>

        {meOpen && (
          <div className="cv-topbar__memenu">
            <div className="cv-topbar__memenu-card" role="menu">
              <div className="cv-topbar__mehead">
                <div className="cv-topbar__mename">{name}</div>
                <div className="cv-topbar__memail">{user?.email ?? ""}</div>
              </div>
              <Link className="cv-topbar__meitem" role="menuitem" to="/admin/settings"
                onClick={() => setMeOpen(false)}>
                <Settings2 size={15} /> Profile &amp; settings
              </Link>
              {/* Also in Settings → Profile, which is where Bree asked for
                  it. It is repeated here because switching theme is a
                  thing you do while looking at a page, not a thing you
                  navigate to do. */}
              <button type="button" className="cv-topbar__meitem" role="menuitem"
                onClick={() => { toggleAdminTheme(); setMeOpen(false); }}>
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </button>
              <button type="button" className="cv-topbar__meitem" role="menuitem"
                onClick={() => { signOut(); navigate("/admin/login"); }}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
