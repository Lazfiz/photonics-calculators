import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Downgraded to warnings in Phase 0 while site-wide violations were fixed; back to error since Phase 2.
  {
    rules: {
      "react-hooks/preserve-manual-memoization": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Review probe scripts (docs/audit), run with npx tsx.
    "docs/audit/**",
    // Prebuilt third-party output (the MCP bundles of Lattice and Continuum, built in their own repositories).
    "vendor/**",
  ]),
]);

export default eslintConfig;
