import { APP_VERSION } from "../src/shared/version";
import { resolveWorkerConfig } from "./verify-test-bindings";

const config = resolveWorkerConfig("production");
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== "--secrets-file" || !args[1]))
	throw new Error("Usage: bun run deploy [--secrets-file <production secrets JSON or .env>]");
if (
	process.env.CLOUDFLARE_ENV ||
	process.env.CLOUDFLARE_MODE ||
	process.env.GEEKHUB_TEST_STATE ||
	process.env.RESOURCE_ENV === "test"
)
	throw new Error(
		"Deploy requires the production environment; local and test Workers must never be deployed",
	);
const dbId = config.env?.DB?.id;
if (
	config.name !== "geekhub" ||
	config.env?.ENVIRONMENT?.value !== "production" ||
	!config.env?.CF_ACCESS_AUD?.value ||
	!dbId
)
	throw new Error("Complete the production Worker, Access and D1 configuration before deployment");

// Apply schema first so the new Worker never sees a missing table or column.
for (const command of [
	["bun", "x", "cf", "d1", "migrations", "apply", dbId],
	["bun", "run", "build"],
	["bun", "x", "cf", "deploy", "--prebuilt", "--tag", `v${APP_VERSION}`, ...args],
]) {
	const child = Bun.spawn(command, { stdin: "inherit", stdout: "inherit", stderr: "inherit" });
	if (await child.exited) throw new Error(`Deployment stopped: ${command.join(" ")}`);
}
