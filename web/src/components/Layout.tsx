import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigationType } from "react-router";
import { logout } from "../api/auth.ts";
import { useAction } from "../lib/useAction.ts";
import { menuFor } from "../menu.ts";
import { useSession } from "../session.ts";
import { ThemePicker } from "./ThemePicker.tsx";

/** Layout shows the menu above the page. */
export function Layout() {
  const { me, setMe } = useSession();
  const loggingOut = useAction(logout);
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();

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
    <div className="min-h-screen">
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">hushtongue</span>
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            {menuFor(me!.role).map((entry) => (
              <NavLink
                key={entry.path}
                to={entry.path}
                // Else "/" would match every page
                end={entry.path === "/"}
                className={({ isActive }) =>
                  isActive ? "font-medium text-blue-700" : "text-gray-700 hover:text-blue-700"
                }
              >
                {entry.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <ThemePicker />
            <span className="text-gray-600">{me!.name}</span>
            <button
              type="button"
              onClick={logOut}
              disabled={loggingOut.pending}
              className="rounded border border-gray-300 px-2 py-2 hover:bg-gray-100 disabled:opacity-50"
            >
              Déconnexion
            </button>
          </div>
        </div>
        {loggingOut.error && (
          <p className="mx-auto max-w-3xl px-4 pb-2 text-red-700">{loggingOut.error.message}</p>
        )}
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
