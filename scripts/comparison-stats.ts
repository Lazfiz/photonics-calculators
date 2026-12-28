// Reads the totals in docs/published-comparisons.md and writes src/lib/comparison-stats.json, which the About page and
// llms.txt quote. Usage: npx tsx scripts/comparison-stats.ts
// (tests/published-comparisons.test.ts fails until the JSON matches the list)
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export interface ComparisonStats {
  /** Calculators with a result compared with a measured value. */
  measured: number;
  /** The same with a published calculation, table, data sheet or standard. */
  calculated: number;
  notCompared: number;
  /** Definitions and unit conversions, left out of the comparison. */
  definitions: number;
}

export const COMPARISONS_FILE = "docs/published-comparisons.md";
export const COMPARISON_STATS_FILE = "src/lib/comparison-stats.json";

export function countComparisons(text = readFileSync(COMPARISONS_FILE, "utf8")): ComparisonStats {
  const count = (status: string) => text.match(new RegExp(`^\\| \`/[^\`]+\` \\| ${status} \\|`, "gm"))?.length ?? 0;
  return {
    measured: count("measurement"),
    calculated: count("published calculation"),
    notCompared: count("not compared yet"),
    definitions: count("definition"),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stats = countComparisons();
  writeFileSync(COMPARISON_STATS_FILE, `${JSON.stringify(stats, null, 2)}\n`);
  console.log(`${COMPARISON_STATS_FILE}: ${JSON.stringify(stats)}`);
}
