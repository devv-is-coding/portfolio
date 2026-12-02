import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Run through `npm test` (scripts/run-vitest.mjs), which fixes the drive-letter case on Windows.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // The real package throws outside React Server Components; unit tests run plain Node.
      "server-only": fileURLToPath(new URL("node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**"],
    environment: "node",
    // `npm run test:coverage` (CI): every source file counts, tested or not.
    coverage: {
      provider: "v8",
      include: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "hooks/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "lib/api/schema.ts", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary"],
      // A floor just under the measured level (2026-12-01: 21% lines, 27% branches): a run
      // that drops below it fails. Raise it as tests are added; never lower it to pass.
      thresholds: { lines: 20, statements: 20, branches: 25, functions: 16 },
    },
  },
});
