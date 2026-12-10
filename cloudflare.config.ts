import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig((ctx) => {
	switch (ctx.mode) {
		case "local":
		case "test": {
			const isTest = ctx.mode === "test";
			return {
				worker: {
					name: "geekhub-local",
					compatibilityDate: "2026-09-11",
					compatibilityFlags: ["nodejs_compat"],
					entrypoint: "src/worker/index.ts",
					workersDev: false,
					previewUrls: false,
					observability: {
						enabled: true,
						headSamplingRate: 1,
					},
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: ["/api/*"],
					},
					triggers: [
						triggers.queue({
							maxBatchSize: 1,
							maxBatchTimeout: 1,
							maxRetries: 0,
							name: "geekhub-local-refresh",
						}),
					],
					env: {
						ENVIRONMENT: bindings.text("local" as string),
						RESOURCE_ENV: bindings.text((isTest ? "test" : "local") as string),
						LOCAL_USER_EMAIL: bindings.text("" as string),
						CF_ACCESS_TEAM_DOMAIN: bindings.text("" as string),
						CF_ACCESS_AUD: bindings.text("" as string),
						AI_ENCRYPTION_KEY: bindings.secret(),
						DB: bindings.d1({
							name: "geekhub-local",
							id: "00000000-0000-4000-8000-000000000001",
						}),
						FEED_QUEUE: bindings.queue({
							name: "geekhub-local-refresh",
						}),
						FEED_LOGS: bindings.durableObject({
							worker: "geekhub-local",
							exportName: "FeedLogCache",
						}),
						ASSETS: bindings.assets(),
					},
					exports: {
						FeedLogCache: exports.durableObject({
							storage: "sqlite",
						}),
					},
				},
			};
		}
		default: {
			return {
				worker: {
					name: "geekhub",
					compatibilityDate: "2026-09-11",
					compatibilityFlags: ["nodejs_compat"],
					entrypoint: "src/worker/index.ts",
					workersDev: false,
					previewUrls: false,
					observability: {
						enabled: true,
						headSamplingRate: 1,
					},
					assets: {
						notFoundHandling: "single-page-application",
						runWorkerFirst: ["/api/*"],
					},
					domains: ["geekhub.hexly.ai"],
					triggers: [
						triggers.queue({
							maxBatchSize: 2,
							maxBatchTimeout: 1,
							maxRetries: 2,
							name: "geekhub-feed-refresh",
						}),
					],
					env: {
						ENVIRONMENT: bindings.text("production" as string),
						RESOURCE_ENV: bindings.text("production" as string),
						CF_ACCESS_TEAM_DOMAIN: bindings.text("nocoo" as string),
						CF_ACCESS_AUD: bindings.text(
							"dea97ca87fa084ac45262eea06bc031fb6bfceccc761914d8bcd17c9dbc9501d" as string,
						),
						AI_ENCRYPTION_KEY: bindings.secret(),
						DB: bindings.d1({
							name: "geekhub-db",
							id: "c502f821-0242-46c5-8bdf-f73dc7ad1ee7",
						}),
						FEED_QUEUE: bindings.queue({
							name: "geekhub-feed-refresh",
						}),
						FEED_LOGS: bindings.durableObject({
							worker: "geekhub",
							exportName: "FeedLogCache",
						}),
						ASSETS: bindings.assets(),
					},
					exports: {
						FeedLogCache: exports.durableObject({
							storage: "sqlite",
						}),
					},
				},
			};
		}
	}
});
