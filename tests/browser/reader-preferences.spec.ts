import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { ArticlePage } from "../../src/shared/contracts";
import { APP_VERSION } from "../../src/shared/version";
import { chooseSidebar } from "./helpers";

test.describe
	.serial("reader preferences, states and keyboard", () => {
		test("reading, persistent states, AI summary, translation and original article", async ({
			page,
		}) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await page.goto("/");
			const row = page.getByTestId("article-item").first();
			await expect(row).toBeVisible();
			await row.click();
			await expect(page.locator(".prose")).toBeVisible();
			const star = page.getByRole("button", { name: /^(收藏文章|取消收藏)$/ });
			await expect(star).toBeEnabled();
			const wasStarred = await star.getAttribute("aria-pressed");
			await star.click();
			await expect(star).toHaveAttribute("aria-pressed", wasStarred === "true" ? "false" : "true");
			await page.reload();
			await expect(page.locator(".prose")).toBeVisible();
			await expect(page.getByRole("button", { name: /^(收藏文章|取消收藏)$/ })).toHaveAttribute(
				"aria-pressed",
				wasStarred === "true" ? "false" : "true",
			);
			const later = page
				.getByRole("region", { name: "阅读器", exact: true })
				.getByRole("button", { name: /^(稍后阅读|移出稍后阅读)$/ });
			await later.click();
			await expect(later).toBeEnabled();
			const summaryAction = page.getByRole("button", { name: /^(AI 摘要|查看摘要)$/ });
			if (await summaryAction.isVisible()) await summaryAction.click();
			await expect(page.getByRole("complementary", { name: "AI 摘要" })).toContainText(
				"本地模拟摘要",
			);
			const translationAction = page.getByRole("button", { name: /^(翻译全文|阅读译文)$/ });
			if (await translationAction.isVisible()) await translationAction.click();
			await expect(page.locator(".prose")).toContainText("本地模拟译文");
			await page.getByRole("button", { name: "阅读原文", exact: true }).click();
			await expect(page.locator(".prose")).toContainText("Every good tool");
			await expect(page.getByRole("link", { name: "打开原文", exact: true })).toHaveAttribute(
				"rel",
				"noopener noreferrer",
			);
			await page.screenshot({ path: `test-results/l3/reader-${test.info().project.name}.png` });
			await page.getByRole("button", { name: "返回文章列表" }).click();
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			expect(errors).toEqual([]);
		});

		test("reading preferences, public next-ai settings and logs", async ({ page }) => {
			await page.goto("/");
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			await expect(page.locator('[data-slot="sidebar-brand-version"]')).toHaveText(
				`v${APP_VERSION}`,
			);
			await expect(page.getByText("本地读者", { exact: true })).toBeVisible();
			await page.getByRole("button", { name: "设置", exact: true }).click();
			await page.getByRole("tab", { name: "阅读", exact: true }).click();
			await page.getByRole("combobox", { name: "文字大小" }).click();
			await page.getByRole("option", { name: "20 px", exact: true }).click();
			await page.getByRole("combobox", { name: "主题", exact: true }).click();
			await page.getByRole("option", { name: "浅色", exact: true }).click();
			await page.getByRole("button", { name: "保存阅读偏好" }).click();
			await expect(page.getByText("阅读偏好已保存", { exact: true })).toBeVisible();
			await expect(page.locator("html")).toHaveClass(/light/);
			await page.getByRole("tab", { name: "AI 助手" }).click();
			await expect(page.locator(".next-ai-panel")).toBeVisible();
			await page.getByRole("button", { name: /测试连接|Test Connection/i }).click();
			await expect(page.locator(".next-ai-panel")).toContainText(/连接成功|成功|Success/i);
			await page.getByRole("tab", { name: "数据管理" }).click();
			await expect(page.locator(".stats-grid")).toContainText("已保存文章");
			await page.keyboard.press("Escape");
			await expect(page.locator(".app-dialog")).toHaveCount(0);
			const activity = page.getByRole("button", { name: "查看后台活动详情", exact: true });
			const refresh = page.getByRole("button", { name: "刷新订阅", exact: true });
			const activityBox = await activity.boundingBox();
			const refreshBox = await refresh.boundingBox();
			if (!activityBox || !refreshBox) throw new Error("Header controls are missing");
			expect(activityBox.y).toBeLessThan(56);
			expect(activityBox.height).toBeLessThanOrEqual(44);
			expect(activityBox.x + activityBox.width).toBeLessThan(refreshBox.x);
			await activity.click();
			await expect(page.getByRole("log", { name: "后台活动日志" })).toBeVisible();
			await expect(page.getByRole("dialog")).toContainText("最近 500 条内存记录");
			await page.keyboard.press("Escape");
			await expect(page.locator(".app-dialog")).toHaveCount(0);
			await page.screenshot({ path: `test-results/l3/light-${test.info().project.name}.png` });
		});

		test("keyboard navigation, reading actions and editable/modal guards", async ({ page }) => {
			await page.goto("/");
			const rows = page.getByTestId("article-item");
			await expect(rows.first()).toBeVisible();
			const ids = await rows.evaluateAll((elements) =>
				elements.map((element) => element.getAttribute("data-article-id")),
			);
			await page.keyboard.press("j");
			await expect(page.locator(".prose")).toBeVisible();
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			await page.keyboard.press("j");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[1]}$`));
			await page.keyboard.press("k");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			const star = page.getByRole("button", { name: /^(收藏文章|取消收藏)$/ });
			await expect(star).toBeEnabled();
			const starred = await star.getAttribute("aria-pressed");
			await page.keyboard.press("s");
			await expect(star).toHaveAttribute("aria-pressed", starred === "true" ? "false" : "true");
			const later = page
				.getByRole("region", { name: "阅读器", exact: true })
				.getByRole("button", { name: /^(稍后阅读|移出稍后阅读)$/ });
			await expect(later).toBeEnabled();
			const saved = await later.getAttribute("aria-pressed");
			await page.keyboard.press("l");
			await expect(later).toHaveAttribute("aria-pressed", saved === "true" ? "false" : "true");
			await expect(page.getByRole("button", { name: "标为未读", exact: true })).toBeEnabled();
			await page.keyboard.press("m");
			await expect(page.getByRole("button", { name: "标为已读", exact: true })).toBeEnabled();
			// The saved translation is shorter; use the long original to exercise native scrolling.
			const original = page.getByRole("button", { name: "阅读原文", exact: true });
			if (await original.isVisible()) await original.click();
			await expect
				.poll(() =>
					page
						.locator(".reader-scroll")
						.evaluate((element) => element.scrollHeight > element.clientHeight),
				)
				.toBe(true);
			await page.locator(".reader-scroll").focus();
			await page.keyboard.press("ArrowDown");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			await expect
				.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
				.toBeGreaterThan(0);
			await page.keyboard.press("/");
			const search = page.getByRole("textbox", { name: "搜索文章", exact: true });
			await expect(search).toBeFocused();
			await search.pressSequentially("jkslmro");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			await expect(search).toHaveValue("jkslmro");
			await page.keyboard.press("Escape");
			await expect(page.getByRole("dialog")).toHaveCount(0);
			await page.getByRole("button", { name: "设置", exact: true }).click();
			await page.getByRole("tab", { name: /^订阅源/ }).focus();
			await page.keyboard.press("j");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			await page.getByRole("textbox", { name: "筛选订阅源" }).fill("jkslmro");
			await expect(page.getByText("没有匹配的订阅源。", { exact: true })).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(page.getByRole("dialog")).toHaveCount(0);
			await page.keyboard.press("Escape");
			await expect(page).toHaveURL(/\/$/);
			await rows.first().focus();
			await page.keyboard.press("ArrowDown");
			await expect(page).toHaveURL(new RegExp(`/articles/${ids[0]}$`));
			await page.keyboard.press("ArrowDown");
			await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
			await expect(rows.nth(1)).toBeFocused();
			await expect(
				page.locator('.article-item:focus-visible:not([aria-current="true"])'),
			).toHaveCount(0);
			await page.goBack();
			await expect(rows.first()).toHaveAttribute("aria-current", "true");
			await expect(rows.first()).toBeFocused();
			await expect(
				page.locator('.article-item:focus-visible:not([aria-current="true"])'),
			).toHaveCount(0);
			await page.goForward();
			await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
			await expect(rows.nth(1)).toBeFocused();
			await page.keyboard.press("ArrowUp");
			await expect(rows.first()).toHaveAttribute("aria-current", "true");
			await expect(rows.first()).toBeFocused();
			await expect(page.getByRole("link", { name: /GeekHub GitHub 项目/ })).toHaveAttribute(
				"href",
				"https://github.com/nocoo/geekhub",
			);
		});

		test("Markdown reading keeps images, typography and responsive reading space", async ({
			page,
		}) => {
			const errors: string[] = [];
			const remoteImages: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			page.on("request", (request) => {
				if (
					request.resourceType() === "image" &&
					new URL(request.url()).hostname === "demo.geekhub.example"
				)
					remoteImages.push(request.url());
			});
			// Only the image bytes are a browser fixture; articles are served by the isolated Worker / D1.
			await page.route("**/api/images?url=*reading.png", async (route) => {
				const response = await page.request.get("/logo-256.png");
				await route.fulfill({ response });
			});
			const result = (await (
				await page.request.get("/api/articles?feedId=design")
			).json()) as ArticlePage;
			const article = result.articles.find(
				(article) => article.title === "Less noise. More room to think.",
			);
			if (!article) throw new Error("Missing local Markdown reading fixture");
			await page.goto(`/feeds/design/articles/${article.id}`);
			const prose = page.locator(".prose");
			await expect(prose).toBeVisible();
			const fonts = await page.evaluate(async () => {
				const faces = await document.fonts.load('18px "TsangerJinKai02"', "中文阅读");
				return faces.map((face) => face.status);
			});
			expect(fonts.length).toBeGreaterThan(0);
			expect(fonts.every((status) => status === "loaded")).toBe(true);
			await expect(prose).toHaveCSS("font-family", /TsangerJinKai02/);
			await page.setViewportSize({ width: 1920, height: 1000 });
			const context = await page.locator(".article-context").boundingBox();
			const body = await page.locator(".article-body").boundingBox();
			if (!context || !body) throw new Error("Missing article layout");
			expect(body.x).toBeGreaterThan(context.x + context.width);
			expect(body.y).toBe(context.y);
			expect(body.width).toBeGreaterThanOrEqual(600);
			await expect(prose.getByRole("heading", { name: "让内容决定顺序" })).toBeVisible();
			await expect(prose.getByRole("table")).toHaveCount(1);
			await expect(prose.getByRole("cell", { name: "read | think | remember" })).toHaveText(
				"read | think | remember",
			);
			const picture = prose.getByRole("img", { name: "阅读示例插图" });
			await picture.scrollIntoViewIfNeeded();
			await expect
				.poll(() => picture.evaluate((image) => (image as HTMLImageElement).naturalWidth))
				.toBe(256);
			await expect(picture).toHaveAttribute("src", /^\/api\/images\?/);
			await expect(prose.getByRole("link", { name: "进一步阅读" })).toHaveAttribute(
				"href",
				"https://example.com/reading#notes",
			);
			await expect(prose.locator("[style], [class=original-layout], iframe, script")).toHaveCount(
				0,
			);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
			).toBe(true);
			const accessibility = await new AxeBuilder({ page })
				.withTags(["wcag2a", "wcag2aa", "wcag21aa"])
				.analyze();
			expect(accessibility.violations).toEqual([]);
			await page.screenshot({
				path: `test-results/l3/markdown-reader-${test.info().project.name}.png`,
			});
			expect(remoteImages).toEqual([]);
			expect(errors).toEqual([]);
		});

		test("feed/category paths, browser history, search and article positions survive reloads", async ({
			page,
		}) => {
			await page.goto("/");
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			await chooseSidebar(page, "Cloudflare Blog");
			await expect(page).toHaveURL(/\/feeds\/cloudflare$/);
			const row = page.getByTestId("article-item").last();
			await row.scrollIntoViewIfNeeded();
			const id = await row.getAttribute("data-article-id");
			const listTop = await page
				.locator(".article-scroll")
				.evaluate((element) => element.scrollTop);
			await row.click();
			await expect(page).toHaveURL(new RegExp(`/feeds/cloudflare/articles/${id}$`));
			await expect(page.locator(".prose")).toBeVisible();
			await page.locator(".reader-scroll").evaluate((element) => {
				element.scrollTop = 240;
			});
			await expect
				.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
				.toBe(240);
			await page.reload();
			await expect(page.locator(".reader-source-label")).toHaveText("Cloudflare Blog");
			await expect(page.locator(`[data-article-id="${id}"]`)).toHaveAttribute(
				"aria-current",
				"true",
			);
			await expect
				.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
				.toBe(240);
			await page.goBack();
			await expect(page).toHaveURL(/\/feeds\/cloudflare$/);
			await expect(page.locator(".article-scroll")).toBeVisible();
			await expect
				.poll(() => page.locator(".article-scroll").evaluate((element) => element.scrollTop))
				.toBe(listTop);
			await page.goForward();
			await expect(page).toHaveURL(new RegExp(`/feeds/cloudflare/articles/${id}$`));
			await expect
				.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
				.toBe(240);
			await chooseSidebar(page, "Simon Willison");
			await expect(page).toHaveURL(/\/feeds\/simon$/);
			await page.goBack();
			await expect(page).toHaveURL(new RegExp(`/feeds/cloudflare/articles/${id}$`));
			await expect(page.locator(".reader-source-label")).toHaveText("Cloudflare Blog");
			await chooseSidebar(page, "分类 技术与工程");
			await expect(page).toHaveURL(/\/categories\/engineering$/);
			await page.keyboard.press("/");
			await page.getByRole("textbox", { name: "搜索文章", exact: true }).fill("quiet craft");
			await page.getByRole("textbox", { name: "搜索文章", exact: true }).press("Enter");
			await expect(page).toHaveURL(/\/categories\/engineering\?q=quiet\+craft$/);
			await page.getByTestId("article-item").first().click();
			await expect(page.locator(".prose")).toBeVisible();
			const searched = page.url();
			await page.reload();
			await expect(page).toHaveURL(searched);
			await expect(page.locator(".article-context h1")).toContainText("quiet craft");
			await page.getByRole("button", { name: "返回文章列表" }).click();
			await expect(page).toHaveURL(/\/categories\/engineering\?q=quiet\+craft$/);
			await expect(page.getByTestId("article-item")).toHaveCount(1);
			await page.goto(`/?article=${id}`);
			await expect(page).toHaveURL(new RegExp(`/articles/${id}$`));
			await expect(page.locator(".prose")).toBeVisible();
			await page.goto("/feeds/cloudflare/articles/missing-article");
			await expect(page.getByRole("alert")).toContainText("文章不存在");
			await page.getByRole("button", { name: "返回", exact: true }).click();
			await expect(page).toHaveURL(/\/feeds\/cloudflare$/);
		});
	});
