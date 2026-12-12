import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError, request, toApiError, UNAVAILABLE } from "./client.ts";

describe("toApiError", () => {
  test("reads the error of the API, its message given by its code in the language shown", async () => {
    const response = Response.json(
      { error: "already_exists", message: "This item already exists." },
      { status: 409 },
    );

    expect(await toApiError(response)).toEqual(
      new ApiError(409, "already_exists", "Cet élément existe déjà."),
    );
  });

  test("reads the details of the error", async () => {
    const response = Response.json(
      {
        error: "already_exists",
        message: "This word already exists.",
        details: { existing_id: 4 },
      },
      { status: 409 },
    );

    expect((await toApiError(response)).details).toEqual({ existing_id: 4 });
  });

  test("makes an error for a page that isn't the API's", async () => {
    const response = new Response("<html>Bad Gateway</html>", { status: 502 });

    const error = await toApiError(response);

    expect(error.status).toBe(502);
    expect(error.code).toBe(UNAVAILABLE);
  });

  test("makes an error for JSON that isn't the API's", async () => {
    const error = await toApiError(Response.json({ detail: "nope" }, { status: 500 }));

    expect(error.code).toBe(UNAVAILABLE);
  });
});

describe("request", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("sends the body as JSON and returns the response", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ id: 1 }));
    vi.stubGlobal("fetch", fetch);

    expect(await request("POST", "/players", { name: "Ana" })).toEqual({ id: 1 });
    expect(fetch).toHaveBeenCalledWith("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"name":"Ana"}',
    });
  });

  test("sends a modifying request without a body as JSON", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);

    expect(await request("POST", "/logout")).toBeUndefined();
    expect(fetch).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: undefined,
    });
  });

  test("sends a GET without a Content-Type", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetch);

    await request("GET", "/settings");
    expect(fetch).toHaveBeenCalledWith("/api/settings", {
      method: "GET",
      headers: undefined,
      body: undefined,
    });
  });

  test("throws the error of the API", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "forbidden", message: "For the GM only." }, { status: 403 }),
        ),
    );

    await expect(request("GET", "/players")).rejects.toEqual(
      new ApiError(403, "forbidden", "Réservé au MJ."),
    );
  });

  test("throws the abort of an aborted call, not an unreachable server", async () => {
    const abort = new DOMException("aborted", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));
    const controller = new AbortController();
    controller.abort();

    await expect(request("GET", "/words", undefined, controller.signal)).rejects.toBe(abort);
  });

  test("throws an error when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(request("GET", "/settings")).rejects.toMatchObject({
      status: 0,
      code: UNAVAILABLE,
    });
  });
});
