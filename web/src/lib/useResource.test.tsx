// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ApiError } from "../api/client.ts";
import { sessionWrapper } from "../testSession.tsx";
import { useResource } from "./useResource.ts";

afterEach(cleanup);

// deferred returns a promise and the functions settling it
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("reads again when the key changes, cancelling the previous read and keeping its data", async () => {
  const reads = [deferred<string>(), deferred<string>(), deferred<string>()];
  const signals: AbortSignal[] = [];
  const load = (signal: AbortSignal) => {
    signals.push(signal);
    return reads[signals.length - 1]!.promise;
  };
  const { Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result, rerender } = renderHook(({ key }) => useResource(load, key), {
    wrapper: Wrapper,
    initialProps: { key: "a" },
  });

  await act(() => reads[0]!.resolve("A"));
  expect(result.current).toMatchObject({ data: "A", loading: false });

  rerender({ key: "b" });
  rerender({ key: "c" });
  expect(signals[1]!.aborted).toBe(true);
  expect(result.current).toMatchObject({ data: "A", loading: true });

  await act(() => reads[2]!.resolve("C"));
  expect(result.current).toMatchObject({ data: "C", loading: false });
});

test("reload reads again with the same key", async () => {
  let count = 0;
  const { Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result } = renderHook(() => useResource(() => Promise.resolve(++count), "a"), {
    wrapper: Wrapper,
  });
  await waitFor(() => expect(result.current.data).toBe(1));

  act(() => result.current.reload());

  await waitFor(() => expect(result.current.data).toBe(2));
});

test("a failed read keeps the data and tells why", async () => {
  let fail = false;
  const { Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result } = renderHook(
    () =>
      useResource(
        () => (fail ? Promise.reject(new Error("Le serveur ne répond pas.")) : Promise.resolve(1)),
        "a",
      ),
    { wrapper: Wrapper },
  );
  await waitFor(() => expect(result.current.data).toBe(1));

  fail = true;
  act(() => result.current.reload());

  await waitFor(() =>
    expect(result.current).toMatchObject({ data: 1, error: "Le serveur ne répond pas." }),
  );
});

test("a missing session logs the user out", async () => {
  const { setMe, Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  renderHook(
    () =>
      useResource(
        () => Promise.reject(new ApiError(401, "unauthenticated", "Connexion requise.")),
        "a",
      ),
    { wrapper: Wrapper },
  );

  await waitFor(() => expect(setMe).toHaveBeenCalledWith(null));
});
