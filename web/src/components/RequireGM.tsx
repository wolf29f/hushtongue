import { Navigate, Outlet } from "react-router";
import { useSession } from "../session.ts";

/** RequireGM shows its pages to the GM, and sends a player home before they call the API. */
export function RequireGM() {
  return useSession().me?.role === "gm" ? <Outlet /> : <Navigate to="/" replace />;
}
