import { Navigate, Outlet } from "react-router";
import { useSession } from "../session.ts";

/** RequireSession shows its pages to a logged in user, and sends anyone else to the login page. */
export function RequireSession() {
  return useSession().me ? <Outlet /> : <Navigate to="/login" replace />;
}
