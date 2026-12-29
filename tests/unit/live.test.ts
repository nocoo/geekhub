import { afterEach, describe, expect, test, vi } from "bun:test";
import { APP_VERSION } from "../../src/shared/version";
import { app, handleLive } from "../../src/worker/index";

function makeDb(first: () => Promise<unknown>): D1Database {
	return {
		prepare: vi.fn(() => ({ first })),
	} as unknown as D1Database;
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("GET /api/live (system1-live B2)", () => {
	test("returns 200 with strict headers, SELECT 1 AS ok, and no success logs", async () => {
		const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
		const db = makeDb(async () => ({ ok: 1 }));

		const res = await app.request("http://127.0.0.1/api/live", {}, { DB: db } as never);

		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		expect(await res.json()).toEqual({
			status: "ok",
			version: APP_VERSION,
			storage: "d1",
			checks: { db: "ok" },
		});
		expect(db.prepare).toHaveBeenCalledWith("SELECT 1 AS ok");
		expect(logSpy).not.toHaveBeenCalled();
		expect(infoSpy).not.toHaveBeenCalled();
	});

	test("returns 503 down when DB binding is missing", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const res = await handleLive({});

		expect(res.status).toBe(503);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		expect(await res.json()).toEqual({
			status: "down",
			version: APP_VERSION,
			storage: "d1",
			checks: { db: "error" },
		});
		expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "DB");
	});

	test("returns 503 down without leaking raw DB error details", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const db = makeDb(() => Promise.reject(new Error("internal-d1-secret")));
		const res = await handleLive({ DB: db });

		expect(res.status).toBe(503);
		const text = await res.text();
		expect(text).not.toContain("internal-d1-secret");
		expect(JSON.parse(text)).toEqual({
			status: "down",
			version: APP_VERSION,
			storage: "d1",
			checks: { db: "error" },
		});
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "internal-d1-secret");
	});

	test("returns 503 down when probe returns unexpected result", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const db = makeDb(async () => ({ ok: 0 }));
		const res = await handleLive({ DB: db });

		expect(res.status).toBe(503);
		expect(await res.json()).toMatchObject({ status: "down", checks: { db: "error" } });
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "unexpected_result");
	});

	test("returns 503 down when probe exceeds deadline", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const db = makeDb(() => new Promise(() => {}));
		const res = await handleLive({ DB: db }, 15);

		expect(res.status).toBe(503);
		expect(await res.json()).toMatchObject({ status: "down", checks: { db: "error" } });
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
	});

	test("returns 503 down when deadline is non-positive", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const db = makeDb(async () => ({ ok: 1 }));
		const res = await handleLive({ DB: db }, 0);

		expect(res.status).toBe(503);
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
	});
});
