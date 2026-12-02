import { createContext, useContext } from "react";
import type { Me } from "./api/auth.ts";

/** Session is the logged in user, null without a session, and its setter. */
export type Session = {
  me: Me | null;
  setMe: (me: Me | null) => void;
};

/** SessionContext holds the session, set by SessionProvider. */
export const SessionContext = createContext<Session | null>(null);

/** useSession returns the session. It throws outside SessionProvider. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession called outside SessionProvider");
  }
  return session;
}
