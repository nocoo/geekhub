import { expect, type Page } from "@playwright/test";
import type { Feed } from "../../src/shared/contracts";

export async function chooseSidebar(page: Page, name: string) {
	await page.locator(".reader-sidebar").getByRole("button", { name }).click();
}

export async function settledFeed(page: Page, id: string) {
	await expect
		.poll(
			async () => {
				const feeds = (await (await page.request.get("/api/feeds")).json()) as Feed[];
				return feeds.find((feed) => feed.id === id)?.status;
			},
			{ timeout: 15000 },
		)
		.toBe("success");
}
