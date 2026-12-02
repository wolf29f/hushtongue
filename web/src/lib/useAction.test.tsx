// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ApiError } from "../api/client.ts";
import { existingWordID } from "../api/words.ts";
import { sessionWrapper } from "../testSession.tsx";
import { useAction } from "./useAction.ts";

afterEach(cleanup);

test("a write succeeds with its result", async () => {
  const { Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result } = renderHook(() => useAction((name: string) => Promise.resolve({ name })), {
    wrapper: Wrapper,
  });

  let succeeded = false;
  await act(async () => {
    succeeded = await result.current.run("Ana");
  });

  expect(succeeded).toBe(true);
  expect(result.current).toMatchObject({ pending: false, result: { name: "Ana" } });
});

test("a refused write keeps the API error, its details included", async () => {
  const { Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result } = renderHook(
    () =>
      useAction(() =>
        Promise.reject(
          new ApiError(409, "already_exists", "Le mot existe déjà.", { existing_id: 4 }),
        ),
      ),
    { wrapper: Wrapper },
  );

  let succeeded = true;
  await act(async () => {
    succeeded = await result.current.run();
  });

  expect(succeeded).toBe(false);
  expect(result.current.error?.message).toBe("Le mot existe déjà.");
  expect(existingWordID(result.current.error)).toBe(4);
});

test("a missing session logs the user out", async () => {
  const { setMe, Wrapper } = sessionWrapper({ name: "mj", role: "gm" });
  const { result } = renderHook(
    () =>
      useAction(() => Promise.reject(new ApiError(401, "unauthenticated", "Connexion requise."))),
    { wrapper: Wrapper },
  );

  await act(async () => {
    await result.current.run();
  });

  expect(setMe).toHaveBeenCalledWith(null);
  expect(result.current.error).toBeUndefined();
});
