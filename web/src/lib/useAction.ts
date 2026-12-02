import { useState } from "react";
import { isUnauthenticated } from "../api/auth.ts";
import { useSession } from "../session.ts";

/** Action is a write to the API: pending while sent, then its error or its result. */
export type Action<A extends unknown[], R> = {
  /** run sends the write and tells whether it succeeded. */
  run: (...args: A) => Promise<boolean>;
  pending: boolean;
  /** error is an ApiError, whose details some pages read. */
  error?: Error;
  result?: R;
  reset: () => void;
};

/** useAction sends writes with send. A missing session logs the user out. */
export function useAction<A extends unknown[], R>(send: (...args: A) => Promise<R>): Action<A, R> {
  const { setMe } = useSession();
  const [state, setState] = useState<{ pending: boolean; error?: Error; result?: R }>({
    pending: false,
  });

  async function run(...args: A): Promise<boolean> {
    setState({ pending: true });
    try {
      const result = await send(...args);
      setState({ pending: false, result });
      return true;
    } catch (err) {
      if (isUnauthenticated(err)) {
        setMe(null);
        return false;
      }
      setState({ pending: false, error: err as Error });
      return false;
    }
  }

  return { ...state, run, reset: () => setState({ pending: false }) };
}
