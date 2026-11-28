import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type {
	ArticleDetail,
	ArticlePage,
	Category,
	Feed,
	FeedDiagnostic,
} from "../../src/shared/contracts";
import { chooseSidebar, settledFeed } from "./helpers";

test.describe
	.serial("reader feed mutations, pagination and diagnostics", () => {
		test("search, navigation and feed/category CRUD", async ({ page }) => {
			await page.goto("/");
			await expect(page.getByTestId("article-item").first()).toBeVisible();
			await page.getByTestId("article-item").first().click();
			await expect(page.locator(".prose")).toBeVisible();
			await page
				.locator(".reader-sidebar")
				.getByRole("button", { name: "搜索文章", exact: true })
				.click();
			await expect(page.getByRole("textbox", { name: "搜索文章", exact: true })).toBeFocused();
			await page.getByRole("textbox", { name: "搜索文章", exact: true }).fill("quiet craft");
			await page.getByRole("textbox", { name: "搜索文章", exact: true }).press("Enter");
			await expect(page.getByRole("dialog", { name: "搜索文章", exact: true })).toHaveCount(0);
			await expect(page.getByTestId("article-item")).toHaveCount(1);
			await expect(page.getByTestId("article-item")).toBeVisible();
			await page.getByRole("button", { name: "清除搜索" }).click();
			await expect(page.locator(".list-meta")).toHaveCount(0);
			await expect(page.getByRole("button", { name: "查看当前同步状态" })).toBeVisible();
			await page.getByRole("button", { name: "切换订阅导航" }).click();
			await page.getByRole("button", { name: "搜索文章", exact: true }).click();
			await expect(page.getByRole("textbox", { name: "搜索文章", exact: true })).toBeFocused();
			await page.keyboard.press("Escape");
			await expect(page.locator(".search-dialog")).toHaveCount(0);
			await page.getByRole("button", { name: "切换订阅导航" }).click();
			await page.keyboard.press("/");
			await expect(page.getByRole("textbox", { name: "搜索文章", exact: true })).toBeFocused();
			await page.keyboard.press("Escape");
			await expect(page.locator(".search-dialog")).toHaveCount(0);
			await page.getByRole("button", { name: "设置", exact: true }).click();
			await page.getByRole("tab", { name: /^分类/ }).click();
			const suffix = crypto.randomUUID().slice(0, 8);
			const name = `浏览器分类 ${suffix}`;
			await page.getByRole("textbox", { name: "新分类名称" }).fill(name);
			await page.getByRole("button", { name: "添加分类", exact: true }).click();
			await expect(page.getByRole("textbox", { name: `分类 ${name}`, exact: true })).toBeVisible();
			await page.getByRole("tab", { name: /^订阅源/ }).click();
			await page.getByRole("dialog").getByRole("button", { name: "添加订阅", exact: true }).click();
			await page
				.getByLabel("订阅地址")
				.fill(`https://demo.geekhub.example/rss/simon?browser=${suffix}`);
			await page.getByLabel("名称 可选").fill(`Browser feed ${suffix}`);
			await page.getByRole("combobox", { name: "分类", exact: true }).click();
			await page.getByRole("option", { name, exact: true }).click();
			await page.getByRole("dialog").getByRole("button", { name: "添加订阅", exact: true }).click();
			await expect(page.getByRole("textbox", { name: "筛选订阅源" })).toBeVisible();
			const feed = page.locator(".manage-feed").filter({ hasText: `Browser feed ${suffix}` });
			await expect(feed).toContainText("6 篇文章", { timeout: 20000 });
			await feed.getByRole("button", { name: /^编辑 / }).click();
			await feed.getByLabel("订阅名称").fill(`Updated feed ${suffix}`);
			await feed
				.getByLabel("RSS 地址", { exact: true })
				.fill(`https://demo.geekhub.example/rss/simon?edited=${suffix}`);
			await feed.getByLabel("主站地址").fill("https://demo.geekhub.example/site/simon");
			await feed.getByRole("button", { name: "保存订阅" }).click();
			const updated = page.locator(".manage-feed").filter({ hasText: `Updated feed ${suffix}` });
			await expect(updated).toContainText(`edited=${suffix}`);
			await expect(updated).toContainText("6 篇文章");
			await updated.getByRole("button", { name: /^删除 / }).click();
			await page.getByRole("alertdialog").getByRole("button", { name: "确认删除" }).click();
			await expect(updated).toHaveCount(0);
			await page.getByRole("tab", { name: /^分类/ }).click();
			await page.getByRole("button", { name: `删除分类 ${name}` }).click();
			await page.getByRole("alertdialog").getByRole("button", { name: "确认删除" }).click();
			await expect(page.getByRole("textbox", { name: `分类 ${name}` })).toHaveCount(0);
		});

		test("reload and history restore a later article page and both scroll containers", async ({
			page,
		}) => {
			const category = (await (
				await page.request.post("/api/categories", {
					data: { name: `History ${crypto.randomUUID().slice(0, 8)}`, color: "blue" },
				})
			).json()) as Category;
			const added: Feed[] = [];
			try {
				for (const [index, source] of [
					"simon",
					"design",
					"cloudflare",
					"fieldnotes",
					"simon",
					"design",
				].entries()) {
					const response = await page.request.post("/api/feeds", {
						data: {
							title: `History ${source} ${index}`,
							url: `https://demo.geekhub.example/rss/${source}?history=${category.id}-${index}`,
							category_id: category.id,
						},
					});
					expect(response.status()).toBe(201);
					const feed = (await response.json()) as Feed;
					added.push(feed);
					await settledFeed(page, feed.id);
				}
				await page.goto(`/categories/${category.id}`);
				const rows = page.getByTestId("article-item");
				await expect(rows).toHaveCount(30);
				await page.getByRole("button", { name: "加载更多文章", exact: true }).click();
				await expect.poll(() => rows.count()).toBeGreaterThan(30);
				const count = await rows.count();
				const last = rows.last();
				await last.scrollIntoViewIfNeeded();
				const id = await last.getAttribute("data-article-id");
				const top = await page.locator(".article-scroll").evaluate((element) => element.scrollTop);
				expect(top).toBeGreaterThan(1000);
				await last.click();
				await expect(page.locator(".prose")).toBeVisible();
				await page.locator(".reader-scroll").evaluate((element) => {
					element.scrollTop = 240;
				});
				await page.reload();
				await expect(rows).toHaveCount(count);
				await expect(page.locator(`[data-article-id="${id}"]`)).toHaveAttribute(
					"aria-current",
					"true",
				);
				await expect
					.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
					.toBe(240);
				await page.goBack();
				await expect(page).toHaveURL(new RegExp(`/categories/${category.id}$`));
				await expect
					.poll(() => page.locator(".article-scroll").evaluate((element) => element.scrollTop))
					.toBe(top);
				await page.goForward();
				await expect(page).toHaveURL(new RegExp(`/categories/${category.id}/articles/${id}$`));
				await expect
					.poll(() => page.locator(".reader-scroll").evaluate((element) => element.scrollTop))
					.toBe(240);
			} finally {
				await page.goto("about:blank");
				for (const feed of added) await page.request.delete(`/api/feeds/${feed.id}`);
				await page.request.delete(`/api/categories/${category.id}`);
			}
		});

		test("background updates load automatically while preserving list anchors, prose and selection", async ({
			page,
		}) => {
			const suffix = crypto.randomUUID().slice(0, 8);
			const category = (await (
				await page.request.post("/api/categories", {
					data: { name: `Background ${suffix}`, color: "green" },
				})
			).json()) as Category;
			const initial = (await (
				await page.request.post("/api/feeds", {
					data: {
						title: `Bg Initial ${suffix}`,
						url: `https://demo.geekhub.example/rss/simon?bg-init=${suffix}`,
						category_id: category.id,
					},
				})
			).json()) as Feed;
			const second = (await (
				await page.request.post("/api/feeds", {
					data: {
						title: `Bg Second ${suffix}`,
						url: `https://demo.geekhub.example/rss/cloudflare?bg-second=${suffix}`,
						category_id: category.id,
					},
				})
			).json()) as Feed;
			let added: Feed | undefined;
			try {
				await settledFeed(page, initial.id);
				await settledFeed(page, second.id);
				await page.goto(`/categories/${category.id}?view=unread`);
				const rows = page.getByTestId("article-item");
				await expect(rows.nth(3)).toBeVisible();
				const originalIds = await rows.evaluateAll((elements) =>
					elements.map((element) => element.getAttribute("data-article-id")),
				);
				const visiblePositions = () =>
					page.locator(".article-scroll").evaluate((element) => {
						const bounds = element.getBoundingClientRect();
						return Array.from(element.querySelectorAll<HTMLElement>("[data-article-id]"))
							.filter((row) => {
								const rect = row.getBoundingClientRect();
								return rect.bottom > bounds.top && rect.top < bounds.bottom;
							})
							.map((row) => ({
								id: row.dataset.articleId,
								offset: row.getBoundingClientRect().top - bounds.top,
							}));
					});
				await rows.nth(3).scrollIntoViewIfNeeded();
				await rows.nth(3).click();
				await expect(page.locator(".prose")).toBeVisible();
				await expect(page.getByRole("button", { name: "标为未读", exact: true })).toBeEnabled();
				const selectedUrl = page.url();
				await page
					.locator(".prose p")
					.first()
					.evaluate((element) => {
						element.setAttribute("data-reading-probe", "retained");
						const range = document.createRange();
						range.selectNodeContents(element);
						window.getSelection()?.removeAllRanges();
						window.getSelection()?.addRange(range);
					});
				await page.locator(".reader-scroll").evaluate((element) => {
					element.scrollTop = 240;
				});
				const proseScroll = await page
					.locator(".reader-scroll")
					.evaluate((element) => element.scrollTop);
				await page.locator(".article-scroll").evaluate((element) => {
					element.scrollTop = 430;
				});
				const positions = await visiblePositions();
				const anchor = positions.find((row) => row.id !== originalIds[3]);
				if (!anchor) throw new Error("No surviving visible article to anchor");
				added = (await (
					await page.request.post("/api/feeds", {
						data: {
							title: `Background ${suffix}`,
							url: `https://demo.geekhub.example/rss/design?background=${suffix}`,
							category_id: category.id,
						},
					})
				).json()) as Feed;
				await page.keyboard.press("r");
				await settledFeed(page, added.id);
				await expect.poll(() => rows.count()).toBeGreaterThan(originalIds.length);
				await expect(page.getByText(/已自动载入 \d+ 篇新文章/).first()).toBeVisible();
				await expect(
					page.getByRole("button", { name: "有内容更新，点击载入", exact: true }),
				).toHaveCount(0);
				expect(page.url()).toBe(selectedUrl);
				await expect(page.locator('[data-reading-probe="retained"]')).toHaveCount(1);
				expect(await page.evaluate(() => window.getSelection()?.toString())).toContain(
					"Every good tool",
				);
				expect(await page.locator(".reader-scroll").evaluate((element) => element.scrollTop)).toBe(
					proseScroll,
				);
				const offsetOf = (id: string) =>
					page
						.locator(`[data-article-id="${id}"]`)
						.evaluate(
							(element) =>
								element.getBoundingClientRect().top -
								(element.parentElement?.getBoundingClientRect().top ?? 0),
						);
				await expect
					.poll(async () => Math.abs((await offsetOf(anchor.id ?? "")) - anchor.offset))
					.toBeLessThan(2);
				// A later refresh removing the first visible unread row keeps the next row anchored.
				await page.locator(".article-scroll").evaluate((element) => {
					element.scrollTop = Math.max(element.scrollTop, 240);
				});
				const [removed, remaining] = await visiblePositions();
				if (!removed || !remaining) throw new Error("Two visible articles are needed");
				await page.request.patch(`/api/articles/${removed.id}`, { data: { is_read: true } });
				await page.request.patch(`/api/feeds/${added.id}`, {
					data: { url: `${added.url}&after-read=1` },
				});
				await page.keyboard.press("r");
				await settledFeed(page, added.id);
				await expect(page.locator(`[data-article-id="${removed.id}"]`)).toHaveCount(0);
				await expect
					.poll(async () => Math.abs((await offsetOf(remaining.id ?? "")) - remaining.offset))
					.toBeLessThan(2);
				await page.screenshot({
					path: `test-results/l3/stable-reader-${test.info().project.name}.png`,
				});
			} finally {
				await page.goto("about:blank");
				if (added) await page.request.delete(`/api/feeds/${added.id}`);
				await page.request.delete(`/api/feeds/${initial.id}`);
				await page.request.delete(`/api/feeds/${second.id}`);
				await page.request.delete(`/api/categories/${category.id}`);
			}
		});

		test("subscription and category ordering persists, including moving between groups", async ({
			page,
		}) => {
			const suffix = crypto.randomUUID().slice(0, 8);
			const category = (await (
				await page.request.post("/api/categories", {
					data: { name: `排序分类 ${suffix}`, color: "violet" },
				})
			).json()) as Category;
			const first = (await (
				await page.request.post("/api/feeds", {
					data: {
						title: `Order A ${suffix}`,
						url: `https://demo.geekhub.example/rss/simon?order-a=${suffix}`,
						category_id: category.id,
					},
				})
			).json()) as Feed;
			const second = (await (
				await page.request.post("/api/feeds", {
					data: {
						title: `Order B ${suffix}`,
						url: `https://demo.geekhub.example/rss/design?order-b=${suffix}`,
						category_id: category.id,
					},
				})
			).json()) as Feed;
			try {
				await page.goto("/");
				await expect(page.getByTestId("article-item").first()).toBeVisible();
				await page.getByRole("button", { name: "设置", exact: true }).click();
				// Wait for both the dialog scale and tab entrance before capturing drag coordinates.
				await page.getByRole("dialog").evaluate(async (element) => {
					await Promise.allSettled(
						element.getAnimations({ subtree: true }).map((animation) => animation.finished),
					);
				});
				await expect(page.getByRole("tabpanel")).toHaveCSS("opacity", "1");
				const group = page.locator(`[data-category-id="${category.id}"]`);
				const orderedIds = () =>
					group
						.locator("[data-feed-id]")
						.evaluateAll((elements) =>
							elements.map((element) => element.getAttribute("data-feed-id")),
						);
				await expect(group).toBeVisible();
				await group.scrollIntoViewIfNeeded();
				await group
					.getByRole("button", { name: `拖动排序 ${second.title}`, exact: true })
					.dragTo(group.locator(`[data-feed-id="${first.id}"]`), {
						targetPosition: { x: 20, y: 4 },
					});
				await expect.poll(orderedIds).toEqual([second.id, first.id]);
				await page.reload();
				await page.getByRole("button", { name: "设置", exact: true }).click();
				await page.getByRole("dialog").evaluate(async (element) => {
					await Promise.allSettled(
						element.getAnimations({ subtree: true }).map((animation) => animation.finished),
					);
				});
				await expect(page.getByRole("tabpanel")).toHaveCSS("opacity", "1");
				await expect.poll(orderedIds).toEqual([second.id, first.id]);
				const uncategorized = page.locator('[data-category-id=""]');
				await uncategorized.scrollIntoViewIfNeeded();
				await group
					.getByRole("button", { name: `拖动排序 ${second.title}`, exact: true })
					.dragTo(uncategorized);
				await expect(
					page.locator(`[data-category-id=""] [data-feed-id="${second.id}"]`),
				).toBeVisible();
				await page.getByRole("tab", { name: /^分类/ }).click();
				const orderBefore = await page
					.locator("[data-category-order-id]")
					.evaluateAll((elements) =>
						elements.map((element) => element.getAttribute("data-category-order-id")),
					);
				await page.getByRole("button", { name: `上移 分类 ${category.name}`, exact: true }).click();
				await expect
					.poll(async () =>
						(
							await page
								.locator("[data-category-order-id]")
								.evaluateAll((elements) =>
									elements.map((element) => element.getAttribute("data-category-order-id")),
								)
						).indexOf(category.id),
					)
					.toBe(orderBefore.indexOf(category.id) - 1);
				await page.getByRole("tab", { name: /^订阅源/ }).click();
				await page
					.locator('.settings-tabs [role="tabpanel"][data-state="active"]')
					.evaluate(async (element) => {
						await Promise.all(element.getAnimations().map((animation) => animation.finished));
					});
				const axe = await new AxeBuilder({ page })
					.withTags(["wcag2a", "wcag2aa", "wcag21aa"])
					.analyze();
				expect(axe.violations).toEqual([]);
				expect(
					await page
						.locator(".app-dialog")
						.evaluate((element) => element.scrollWidth <= element.clientWidth),
				).toBe(true);
				await page.screenshot({ path: "test-results/l3/settings-desktop.png" });
			} finally {
				await page.request.delete(`/api/feeds/${first.id}`);
				await page.request.delete(`/api/feeds/${second.id}`);
				await page.request.delete(`/api/categories/${category.id}`);
			}
		});

		test("the feed-title diagnostic verifies a replacement and supports pausing without losing articles", async ({
			page,
		}) => {
			const suffix = crypto.randomUUID().slice(0, 8);
			const feed = (await (
				await page.request.post("/api/feeds", {
					data: {
						title: `Diagnostic ${suffix}`,
						url: `https://demo.geekhub.example/rss/simon?diagnostic=${suffix}`,
					},
				})
			).json()) as Feed;
			try {
				await settledFeed(page, feed.id);
				const diagnosticPath = `/api/feeds/${feed.id}/diagnostics`;
				const starts: string[] = [];
				page.on("request", (request) => {
					if (new URL(request.url()).pathname === diagnosticPath && request.method() === "POST")
						starts.push(request.url());
				});
				await page.request.patch(`/api/feeds/${feed.id}`, {
					data: { site_url: "https://demo.geekhub.example/site/simon" },
				});
				const articles = (await (
					await page.request.get(`/api/articles?feedId=${feed.id}`)
				).json()) as ArticlePage;
				const retained = articles.articles[0];
				if (!retained) throw new Error("Diagnostic fixture articles are missing");
				await page.request.patch(`/api/articles/${retained.id}`, {
					data: { is_starred: true, is_later: true },
				});
				await page.goto("/");
				await expect(page.getByTestId("article-item").first()).toBeVisible();
				await chooseSidebar(page, feed.title);
				await page.getByRole("button", { name: `诊断 ${feed.title}`, exact: true }).click();
				const dialog = page.getByRole("dialog", { name: "订阅源诊断", exact: true });
				await expect(dialog.getByText("当前 RSS", { exact: true })).toBeVisible({ timeout: 15000 });
				await expect(dialog.getByTestId("diagnostic-total")).toHaveText(/\d+\/ 100/);
				await expect(dialog.locator(".score-dimensions dt")).toHaveCount(5);
				await expect(dialog.getByRole("img", { name: /^诊断维度雷达图/ })).toBeVisible();
				await dialog.getByText("评分规则与依据", { exact: true }).click();
				await expect(dialog.locator(".score-rules")).toContainText("本次已知项覆盖 100% 权重");
				await dialog.getByText("评分规则与依据", { exact: true }).click();
				await expect(dialog.locator(".diagnostic-metrics").first()).toContainText("6 条");
				await expect(dialog.locator(".site-checks")).toContainText("HTTPS");
				await expect(dialog.locator(".site-checks")).toContainText("HTTP 200");
				const candidate = dialog.locator(".candidate-card").first();
				await expect(candidate).toContainText("主站声明");
				await expect(candidate).toContainText("discovered=1");
				const axe = await new AxeBuilder({ page })
					.withTags(["wcag2a", "wcag2aa", "wcag21aa"])
					.analyze();
				expect(axe.violations).toEqual([]);
				expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
					true,
				);
				await page.screenshot({ path: "test-results/l3/diagnostic-desktop.png" });
				const completed = (await (await page.request.get(diagnosticPath)).json()) as FeedDiagnostic;
				await dialog.getByRole("button", { name: "关闭窗口", exact: true }).click();
				await expect(dialog).toHaveCount(0);
				const reread = page.waitForResponse(
					(response) =>
						new URL(response.url()).pathname === diagnosticPath &&
						response.request().method() === "GET",
				);
				await page.getByRole("button", { name: `诊断 ${feed.title}`, exact: true }).click();
				await reread;
				await expect(dialog.getByText("当前 RSS", { exact: true })).toBeVisible();
				const reused = (await (await page.request.get(diagnosticPath)).json()) as FeedDiagnostic;
				expect(reused.run_id).toBe(completed.run_id);
				expect(starts).toHaveLength(1);
				await candidate.getByRole("button", { name: "使用此地址", exact: true }).click();
				await expect(dialog).toHaveCount(0);
				let current = ((await (await page.request.get("/api/feeds")).json()) as Feed[]).find(
					(item) => item.id === feed.id,
				);
				expect(current?.url).toContain("discovered=1");
				const preserved = (await (
					await page.request.get(`/api/articles/${retained.id}`)
				).json()) as ArticleDetail;
				expect([preserved.is_starred, preserved.is_later]).toEqual([1, 1]);
				await page.request.patch(`/api/feeds/${feed.id}`, {
					data: { site_url: "https://demo.geekhub.example/site/simon" },
				});
				await page.reload();
				await expect(page.getByTestId("article-item").first()).toBeVisible();
				await chooseSidebar(page, feed.title);
				await page.getByRole("button", { name: `诊断 ${feed.title}`, exact: true }).click();
				await dialog.getByRole("button", { name: "暂停订阅，保留文章", exact: true }).click();
				await expect(dialog).toHaveCount(0);
				current = ((await (await page.request.get("/api/feeds")).json()) as Feed[]).find(
					(item) => item.id === feed.id,
				);
				expect(current?.is_active).toBe(0);
				expect(current?.total_count).toBe(6);
			} finally {
				await page.request.delete(`/api/feeds/${feed.id}`);
			}
		});
	});
