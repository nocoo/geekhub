import { afterEach, mock, vi } from "bun:test";
import { DurableObject } from "./cloudflare-runtime";

mock.module("cloudflare:workers", () => ({ DurableObject }));

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});
