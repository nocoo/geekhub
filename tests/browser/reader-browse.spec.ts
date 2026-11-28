import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Category, Feed } from "../../src/shared/contracts";
import { chooseSidebar, settledFeed } from "./helpers";

test.describe
	.serial("reader read-only, sidebar and scoring", () => {
		test("list header shows scoped totals, unread filters and subscription settings", async ({
			page,
		}) => {
			const feeds = (await (await page.request.get("/api/feeds")).json()) as Feed[];
			const feed = feeds.find((item) => item.total_count > 0 && item.category_id);
			if (!feed) throw new Error("Missing populated feed fixture");
			await page.goto(`/feeds/${feed.id}`);
			const header = page.locator(".list-heading");
			await expect(header.getByRole("heading", { name: feed.title, exact: true })).toBeVisible();
			await expect(header.getByRole("button", { name: "查看范围内全部文章" })).toContainText(
				feed.total_count.toLocaleString("zh-CN"),
			);
			await expect(header.getByRole("button", { name: "只看范围内未读文章" })).toContainText(
				feed.unread_count.toLocaleString("zh-CN"),
			);
			await expect(header.locator(".list-stat").last()).toContainText(
				`${Math.round(((feed.total_count - feed.unread_count) / feed.total_count) * 100)}%`,
			);
			await header.getByRole("button", { name: "订阅设置", exact: true }).click();
			await expect(page.getByLabel("订阅名称")).toHaveValue(feed.title);
			await page.getByRole("button", { name: "取消", exact: true }).click();
			await header.getByRole("button", { name: "只看范围内未读文章" }).click();
			await expect(page).toHaveURL(new RegExp(`/feeds/${feed.id}\\?view=unread$`));
			await expect(header.getByRole("button", { name: "只看范围内未读文章" })).toHaveAttribute(
				"aria-pressed",
				"true",
			);
			await header.getByRole("button", { name: "查看范围内全部文章" }).click();
			await page.getByRole("button", { name: "在当前范围搜索" }).click();
			await expect(page.getByRole("textbox", { name: "搜索文章", exact: true })).toBeFocused();
			await page
				.getByRole("textbox", { name: "搜索文章", exact: true })
				.fill("no-such-header-result");
			await page.getByRole("textbox", { name: "搜索文章", exact: true }).press("Enter");
			await expect(header.locator(".list-count")).toHaveText("0 篇");
			await expect(header.getByRole("button", { name: "查看范围内全部文章" })).toContainText(
				feed.total_count.toLocaleString("zh-CN"),
			);
			await page.getByRole("button", { name: "清除搜索" }).click();
			await expect(header.locator(".list-meta")).toHaveCount(0);
			await page.goto(`/categories/${feed.category_id}`);
			const categoryTotal = feeds
				.filter((item) => item.category_id === feed.category_id)
				.reduce((sum, item) => sum + item.total_count, 0);
			await expect(header.getByRole("button", { name: "查看范围内全部文章" })).toContainText(
				categoryTotal.toLocaleString("zh-CN"),
			);
			await page.goto("/");
			await expect(header.getByRole("button", { name: "查看范围内全部文章" })).toContainText(/\d+/);
			await header.getByRole("button", { name: "阅读器设置", exact: true }).click();
			await expect(page.getByRole("dialog", { name: "设置", exact: true })).toBeVisible();
		});

		test("accessible reader, responsive layout and discovery", async ({ page }) => {
			await page.goto("/");
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			await page.getByTestId("article-item").first().click();
			await expect(page.locator(".prose")).toBeVisible();
			const results = await new AxeBuilder({ page })
				.withTags(["wcag2a", "wcag2aa", "wcag21aa"])
				.analyze();
			expect(results.violations).toEqual([]);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
			).toBe(true);
			await page.getByRole("button", { name: "发现好内容", exact: true }).first().click();
			await expect(page.getByRole("dialog")).toContainText("Cloudflare Blog");
			await page.getByRole("textbox", { name: "搜索发现内容" }).fill("不存在的搜索内容");
			await expect(page.getByRole("dialog")).toContainText("没有找到匹配的订阅源");
		});

		test("diagnostic scoring recommends a verified replacement for an unavailable feed", async ({
			page,
		}) => {
			const suffix = crypto.randomUUID().slice(0, 8);
			const created = await page.request.post("/api/feeds", {
				data: {
					title: `Retired ${suffix}`,
					url: `https://demo.geekhub.example/rss/retired?score=${suffix}`,
				},
			});
			expect(created.status()).toBe(201);
			const feed = (await created.json()) as Feed;
			try {
				const updated = await page.request.patch(`/api/feeds/${feed.id}`, {
					data: { site_url: "https://demo.geekhub.example/site/simon" },
				});
				expect(updated.ok()).toBe(true);
				await page.goto("/");
				await expect(page.getByTestId("article-item").first()).toBeVisible();
				await chooseSidebar(page, feed.title);
				await page.getByRole("button", { name: `诊断 ${feed.title}`, exact: true }).click();
				const dialog = page.getByRole("dialog", { name: "订阅源诊断", exact: true });
				await expect(dialog.getByTestId("diagnostic-total")).toHaveText("25/ 100", {
					timeout: 15000,
				});
				await expect(dialog.locator(".diagnostic-score")).toHaveAttribute(
					"data-recommendation",
					"replace",
				);
				await expect(dialog.locator(".score-total")).toContainText("暂定评分");
				await expect(
					dialog.locator(".score-dimensions").getByText("未知", { exact: true }),
				).toHaveCount(3);
				await expect(dialog.locator(".score-radar-point")).toHaveCount(2);
				await expect(dialog.locator(".score-radar-area")).toHaveCount(0);
				await expect(dialog.locator(".diagnostic-score")).toContainText("总分上限为 39 分");
				await dialog.getByRole("button", { name: "查看推荐地址", exact: true }).click();
				const replacement = dialog.locator(`#recommended-${feed.id}`);
				await expect(replacement).toBeFocused();
				await expect(replacement).toBeInViewport();
				await expect(replacement).toContainText("推荐核对后替换");
				await expect(replacement).toContainText("discovered=1");
				await replacement.getByRole("button", { name: "使用此地址", exact: true }).click();
				await expect(dialog).toHaveCount(0);
				const feeds = (await (await page.request.get("/api/feeds")).json()) as Feed[];
				expect(feeds.find((item) => item.id === feed.id)?.url).toContain("discovered=1");
				await settledFeed(page, feed.id);
			} finally {
				await page.request.delete(`/api/feeds/${feed.id}`);
			}
		});

		test("sidebar menu edits grouped and ungrouped feeds and confirms deletion", async ({
			page,
		}) => {
			const name = `Sidebar menu ${crypto.randomUUID().slice(0, 8)}`;
			const response = await page.request.post("/api/feeds", {
				data: {
					url: `https://demo.geekhub.example/rss/simon?menu=${crypto.randomUUID()}`,
					title: name,
				},
			});
			expect(response.ok()).toBe(true);
			const feed = (await response.json()) as Feed;
			await page.goto("/");
			const sidebar = page.locator(".reader-sidebar");
			let firstMenu = true;
			const openMenu = async (title: string) => {
				const trigger = sidebar.getByRole("button", { name: title, exact: true });
				await expect(trigger).toBeVisible();
				await trigger.scrollIntoViewIfNeeded();
				if (firstMenu) {
					await trigger.click({ button: "right" });
				} else {
					await trigger.focus();
					await trigger.press("Shift+F10");
				}
				firstMenu = false;
				await expect(page.getByRole("menu")).toBeVisible();
			};
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			const before = page.url();
			await openMenu(name);
			expect(page.url()).toBe(before);
			await page.getByRole("menuitem", { name: "编辑订阅" }).click();
			await expect(page.getByRole("dialog", { name: "编辑订阅", exact: true })).toBeVisible();
			const renamed = `${name} updated`;
			await page.getByLabel("订阅名称").fill(renamed);
			const categories = (await (await page.request.get("/api/categories")).json()) as Category[];
			const category = categories[0];
			if (!category) throw new Error("Missing local category fixture");
			await page.getByRole("combobox", { name: "分类", exact: true }).click();
			await page.getByRole("option", { name: category.name, exact: true }).click();
			await page.getByRole("button", { name: "保存订阅", exact: true }).click();
			await expect(page.getByRole("dialog", { name: "编辑订阅", exact: true })).toHaveCount(0);
			await page.reload();
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			await openMenu(renamed);
			await page.getByRole("menuitem", { name: "删除订阅" }).click();
			const confirm = page.getByRole("alertdialog");
			await expect(confirm).toContainText(renamed);
			await expect(confirm).toContainText("文章、收藏和稍后阅读记录将一并删除");
			await confirm.getByRole("button", { name: "保留", exact: true }).click();
			await expect(confirm).toHaveCount(0);
			const remaining = (await (await page.request.get("/api/feeds")).json()) as Feed[];
			expect(
				remaining.some((item) => item.id === feed.id && item.category_id === category.id),
			).toBe(true);
			await sidebar.getByRole("button", { name: renamed, exact: true }).click();
			await expect(page).toHaveURL(new RegExp(`/feeds/${feed.id}$`));
			await openMenu(renamed);
			await page.getByRole("menuitem", { name: "删除订阅" }).click();
			await confirm.getByRole("button", { name: "确认删除", exact: true }).click();
			await expect(confirm).toHaveCount(0);
			await expect(sidebar.getByRole("button", { name: renamed, exact: true })).toHaveCount(0);
			const after = (await (await page.request.get("/api/feeds")).json()) as Feed[];
			expect(after.some((item) => item.id === feed.id)).toBe(false);
		});
	});
