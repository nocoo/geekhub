import { realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import cloudflareConfig from "../cloudflare.config.ts";

type ConfigFn = (ctx: { mode?: string; command?: string }) => {
	worker: {
		name?: string;
		workersDev?: boolean;
		domains?: string[];
		env?: Record<string, { value?: string; id?: string; remote?: boolean }>;
	};
};

export function resolveWorkerConfig(mode?: string) {
	const fn = cloudflareConfig as unknown as ConfigFn;
	return fn({ mode, command: mode === "production" ? "deploy" : "dev" }).worker;
}

export function verifyLocalBindings(statePath: string): void {
	const prod = resolveWorkerConfig("production");
	const test = resolveWorkerConfig("test");
	const root = realpathSync(new URL("..", import.meta.url));
	const state = realpathSync(statePath);
	if (test.env?.ENVIRONMENT?.value !== "local" || test.env?.RESOURCE_ENV?.value !== "test") {
		throw new Error("Tests require local/test mode configuration");
	}
	if (!state.startsWith(resolve(root, ".cloudflare/tests") + sep)) {
		throw new Error("Tests require a dedicated .cloudflare/tests/<run> directory");
	}
	if (test.domains?.length || test.workersDev || JSON.stringify(test).includes('"remote":true')) {
		throw new Error("Local tests cannot bind to remote resources or routes");
	}
	if (!test.env?.DB?.id || !prod.env?.DB?.id || test.env.DB.id === prod.env.DB.id) {
		throw new Error("Local database IDs must differ from production");
	}
}
