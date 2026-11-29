import {
  Form,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLoaderData,
  useNavigation,
} from "react-router";
import { menuFor } from "../menu.ts";
import type { layoutLoader } from "./layout.ts";

/** Layout shows the menu above the page. */
export function Layout() {
  const me = useLoaderData<typeof layoutLoader>();
  const loading = useNavigation().state === "loading";

  return (
    <div className="min-h-screen">
      {loading && <div className="fixed inset-x-0 top-0 h-1 animate-pulse bg-blue-600" />}
      <header className="border-b border-gray-200">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-semibold">hushtongue</span>
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            {menuFor(me.role).map((entry) => (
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
          <Form method="post" action="/logout" className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-gray-600">{me.name}</span>
            <button
              type="submit"
              className="rounded border border-gray-300 px-2 py-2 hover:bg-gray-100"
            >
              Déconnexion
            </button>
          </Form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
        {/* A new page opens at the top, history comes back where it was */}
        <ScrollRestoration />
      </main>
    </div>
  );
}
