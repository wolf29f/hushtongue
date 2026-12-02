import { useEffect, useEffectEvent, useState } from "react";
import { isUnauthenticated } from "../api/auth.ts";
import { useSession } from "../session.ts";

/** Resource is a datum read from the API, kept while it is read again. */
export type Resource<T> = {
  /** data is undefined until the first read arrives. */
  data?: T;
  error?: string;
  reload: () => void;
};

/**
 * useResource reads a datum with load, again when key changes or on reload, cancelling the
 * previous read. A missing session logs the user out.
 */
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  key: string,
): Resource<T> {
  const { setMe } = useSession();
  const [version, setVersion] = useState(0);
  const [read, setRead] = useState<{ data?: T; error?: string }>({});
  const request = `${version}:${key}`;
  // load is a new function on each render: only key and reload start a read
  const loadLatest = useEffectEvent(load);

  useEffect(() => {
    const controller = new AbortController();
    loadLatest(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) {
          setRead({ data });
        }
      },
      (err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (isUnauthenticated(err)) {
          setMe(null);
          return;
        }
        setRead((previous) => ({ data: previous.data, error: (err as Error).message }));
      },
    );
    return () => controller.abort();
  }, [request, setMe]);

  return { ...read, reload: () => setVersion((previous) => previous + 1) };
}
