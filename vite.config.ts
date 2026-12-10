import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { verifyLocalBindings } from "./scripts/verify-test-bindings.ts";

const testState = process.env.GEEKHUB_TEST_STATE;
if (testState) verifyLocalBindings(testState);

export default defineConfig({
	cacheDir: testState ? `${testState}/vite-cache` : "node_modules/.vite",
	plugins: [
		react(),
		tailwindcss(),
		cloudflare({
			viteEnvironment: { name: "worker" },
			persistState: { path: testState ?? ".cloudflare/state" },
			remoteBindings: false,
			inspectorPort: false,
		}),
	],
	server: {
		host: "127.0.0.1",
		port: 7005,
		strictPort: true,
		allowedHosts: ["geekhub.dev.hexly.ai"],
		watch: {
			ignored: [
				"**/.cloudflare/**",
				"**/.wrangler/**",
				"**/coverage/**",
				"**/test-results/**",
				"**/playwright-report/**",
				"**/docs/evidence/**",
			],
		},
	},
	build: { sourcemap: true },
});
