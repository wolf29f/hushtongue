import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigationType } from "react-router";
import { logout } from "../api/auth.ts";
import { useAction } from "../lib/useAction.ts";
import { useMessages } from "../locale.ts";
import { menuFor } from "../menu.ts";
import { useSession } from "../session.ts";
import { LocalePicker } from "./LocalePicker.tsx";
import { ThemePicker } from "./ThemePicker.tsx";

/** Layout shows the menu above the page. */
export function Layout() {
  const { me, setMe } = useSession();
  const loggingOut = useAction(logout);
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();
  const messages = useMessages();

  // A new page opens at the top; a replaced URL, like a filter, keeps the scroll
  useEffect(() => {
    if (navigationType === "PUSH") {
      window.scrollTo(0, 0);
    }
  }, [pathname, search, navigationType]);

  async function logOut() {
    if (await loggingOut.run()) {
      setMe(null);
    }
  }

  return (
    // The app-* classes are hooks for the themes' CSS
    <div className="app-shell min-h-screen">
      <header className="app-header border-b border-line">
        <div className="app-bar mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="app-brand font-semibold">hushtongue</span>
          <nav className="app-nav flex flex-wrap gap-x-4 gap-y-1">
            {menuFor(me!.role).map((entry) => (
              <NavLink
                key={entry.path}
                to={entry.path}
                // Else "/" would match every page
                end={entry.path === "/"}
                className={({ isActive }) =>
                  isActive ? "font-medium text-link" : "text-ink-soft hover:text-link"
                }
              >
                <span className="theme-icon" data-icon={entry.page} aria-hidden="true" />
                {messages.menu[entry.page]}
              </NavLink>
            ))}
          </nav>
          <div className="app-account ml-auto flex items-center gap-3 text-sm">
            <LocalePicker />
            <ThemePicker />
            <span className="text-muted">{me!.name}</span>
            <button
              type="button"
              onClick={logOut}
              disabled={loggingOut.pending}
              className="rounded border border-edge px-2 py-2 hover:bg-surface-hover disabled:opacity-50"
            >
              {messages.menu.logOut}
            </button>
          </div>
        </div>
        {loggingOut.error && (
          <p className="mx-auto max-w-3xl px-4 pb-2 text-danger">{loggingOut.error.message}</p>
        )}
      </header>
      <main className="app-main mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
