import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, api } from "./api-client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("api client", () => {
  it("unwraps the success envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ ok: true, data: { id: "t1" } })),
    );
    await expect(api.get<{ id: string }>("/teams/t1")).resolves.toEqual({ id: "t1" });
  });

  it("throws ApiClientError with the server's code and message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { ok: false, error: { code: "NOT_FOUND", message: "Team 'x' not found" } },
          404,
        ),
      ),
    );
    const promise = api.get("/teams/x");
    await expect(promise).rejects.toBeInstanceOf(ApiClientError);
    await expect(promise).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Team 'x' not found",
    });
  });

  it("serializes request bodies and sets the method", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ok: true, data: null }));
    vi.stubGlobal("fetch", fetchMock);

    await api.post("/teams", { name: "Alpha" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/teams",
      expect.objectContaining({ method: "POST", body: '{"name":"Alpha"}' }),
    );
  });
});
