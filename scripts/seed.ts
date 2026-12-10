import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { demoArticleContent, demoHost, demoSources, demoTitles } from "../src/worker/local";
import { resolveWorkerConfig, verifyLocalBindings } from "./verify-test-bindings";

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

interface RawD1Statement {
	success?: boolean;
	results?: {
		columns?: string[];
		rows?: unknown[][];
	};
}

export interface LocalSqlResult {
	results: Record<string, unknown>[];
}

export async function seedSql(): Promise<string> {
	const statements = [
		"INSERT OR IGNORE INTO categories(id,name,color) VALUES ('engineering','技术与工程','green'),('design','设计与体验','blue'),('inspiration','独立与创造','amber');",
	];
	for (const [index, source] of demoSources.entries()) {
		statements.push(`INSERT OR IGNORE INTO feeds(id,category_id,title,url,site_url,description,status,last_fetched_at)
      VALUES (${quote(source.id)},${quote(source.category)},${quote(source.title)},${quote(`https://${demoHost}/rss/${source.id}`)},${quote(source.site)},${quote(source.description)},'success',${quote(new Date().toISOString())});`);
		for (const [i, title] of (demoTitles[index] ?? []).entries()) {
			const sourceId = `${source.id}-${i}`;
			const hash = await crypto.subtle.digest(
				"SHA-256",
				new TextEncoder().encode(`${source.id}\0${sourceId}`),
			);
			const id = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
			const content = demoArticleContent(title);
			statements.push(`INSERT OR IGNORE INTO articles(id,feed_id,source_id,title,url,author,published_at,content,description,is_read,is_starred,is_later)
        VALUES (${[id, source.id, sourceId, title, `https://${demoHost}/articles/${sourceId}`, source.title, new Date(Date.now() - (index * 25 + i * 240) * 60_000).toISOString(), content, index === 3 ? "在订阅、收藏与打开的标签之间，总有一个值得停下来思考的想法。给阅读留一点空间，给好奇心留一扇窗。" : "Somewhere between the feeds, the bookmarks, and the open tabs, there is an idea worth sitting with. A small invitation to slow down and follow that idea."].map(quote).join(",")},${i > 3 ? 1 : 0},${i === 2 ? 1 : 0},${i === 1 ? 1 : 0});`);
		}
	}
	return statements.join("\n");
}

export async function executeLocalSql(state: string, sql: string): Promise<LocalSqlResult[]> {
	const localDbId = resolveWorkerConfig("local").env?.DB?.id;
	if (!localDbId) throw new Error("Missing local D1 database ID in cloudflare.config.ts");
	const child = Bun.spawn(
		[
			"bun",
			"x",
			"cf",
			"d1",
			"raw",
			localDbId,
			"--local",
			"--mode",
			"local",
			"--persist-to",
			state,
			"--sql",
			sql,
			"-q",
		],
		{
			env: { ...process.env, CI: "1" },
			stdout: "pipe",
			stderr: "pipe",
		},
	);
	const [stdout, stderr, code] = await Promise.all([
		new Response(child.stdout).text(),
		new Response(child.stderr).text(),
		child.exited,
	]);
	if (code) throw new Error(`Local SQLite command failed: ${stderr || stdout}`);
	const parsed = JSON.parse(stdout) as RawD1Statement[];
	return parsed.map((statement) => {
		const columns = statement.results?.columns ?? [];
		const rows = statement.results?.rows ?? [];
		return {
			results: rows.map((row) =>
				Object.fromEntries(columns.map((column, index) => [column, row[index]])),
			),
		};
	});
}

export async function assertMarker(state: string) {
	verifyLocalBindings(state);
	const result = await executeLocalSql(state, "SELECT value FROM _test_marker WHERE key = 'env';");
	if (!Array.isArray(result) || result[0]?.results?.[0]?.value !== "test")
		throw new Error("Refusing to seed/reset a database without _test_marker= test");
}

if (import.meta.main) {
	const state = ".cloudflare/state";
	mkdirSync(state, { recursive: true });
	if (!existsSync(".dev.vars.local"))
		writeFileSync(
			".dev.vars.local",
			`AI_ENCRYPTION_KEY=${crypto.randomUUID()}${crypto.randomUUID()}\n`,
			{ mode: 0o600 },
		);
	const rows = await executeLocalSql(state, "SELECT COUNT(*) AS count FROM feeds;");
	if (Array.isArray(rows) && rows[0]?.results?.[0]?.count === 0) {
		await executeLocalSql(state, await seedSql());
		console.log("Local SQLite seeded. Start the reader with bun dev.");
	} else {
		console.log("Existing subscriptions retained. Start the reader with bun dev.");
	}
}
