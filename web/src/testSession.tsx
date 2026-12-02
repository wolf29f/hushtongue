import type { ReactNode } from "react";
import { vi } from "vitest";
import type { Me } from "./api/auth.ts";
import { SessionContext } from "./session.ts";

/** sessionWrapper provides the session of me to the rendered hooks, with a setMe spy. */
export function sessionWrapper(me: Me | null) {
  const setMe = vi.fn<(me: Me | null) => void>();
  function Wrapper({ children }: { children: ReactNode }) {
    return <SessionContext value={{ me, setMe }}>{children}</SessionContext>;
  }
  return { setMe, Wrapper };
}
