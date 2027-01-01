// /llms.txt (https://llmstxt.org): a Markdown map of the site for language models and AI agents, generated from the
// registry. Server-side only.
import comparisons from "../lib/comparison-stats.json";
import { REPO_URL, SITE_URL } from "../lib/site";
import { schemas } from "../schemas";
import { apiPath } from "./api";
import { calculators, categories } from "./index";
import { TIERS, UNREVIEWED, tierInfo } from "./tiers";

export function buildLlmsTxt(): string {
  const listed = calculators.filter((calculator) => !calculator.hidden);
  const runnable = new Set(schemas.map((schema) => schema.href));
  const tiers = [...Object.values(TIERS), UNREVIEWED].map((tier) => `  - ${tier.label}: ${tier.definition}`);
  const compared = comparisons.measured + comparisons.calculated;
  const lines = [
    "# Photonics Calculators",
    "",
    `> ${listed.length} free, open-source interactive calculators for optics and photonics: ` +
      `${categories.map((category) => category.label).join(", ")}. Each page shows its formulas, its results ` +
      "at the default inputs, a model tier and the references its formulas come from.",
    "",
    "- The calculators run in the browser. The HTML a crawler fetches shows each page at its default inputs; a " +
      "shared link carries other inputs in the URL query, which only the browser applies.",
    `- Model tier: how far a page's model can be trusted, set by a physics audit (${SITE_URL}/about#model-tiers).`,
    ...tiers,
    `- How the calculators are checked (tests, comparisons, audits): ${SITE_URL}/about#verification`,
    `- In agreement with a published result so far: ${compared} of the ${compared + comparisons.notCompared} calculators where ` +
      `that is possible (${comparisons.measured} with a measurement, ${comparisons.calculated} with a published ` +
      `calculation or table): ${REPO_URL}/blob/main/docs/published-comparisons.md. Cited sources known to be unread: ` +
      `${REPO_URL}/blob/main/docs/unverified-sources.md. No laser safety officer has reviewed the laser safety pages.`,
    `- JSON API (${schemas.length} of ${listed.length} calculators): GET ${SITE_URL}${apiPath("/<category>/<slug>")} with the ` +
      `page's URL query, e.g. ${SITE_URL}${apiPath("/wave-optics/gaussian-beam")}?wavelength=1064&waist=500&z=100. ` +
      `Inputs, units, ranges and outputs: ${SITE_URL}/openapi.json. Each result carries the model tier and references. ` +
      "The pages it runs are marked [API] below.",
    `- MCP server (streamable HTTP, no key): ${SITE_URL}/mcp, with the tools find_calculator, run_calculator, ` +
      `get_checks and report_problem. Claude Code: \`claude mcp add --transport http photonics ${SITE_URL}/mcp\`.`,
    `- Reference cases with this deployment's results: ${SITE_URL}/checks.json. Please check results that matter ` +
      "against the cited source or your own calculation, and report a disagreement (report_problem, or the form).",
    `- Source code: ${REPO_URL}`,
    '- Mistakes: the "Report a problem" form at the bottom of each calculator page.',
    '- How to cite: "<calculator title>. Photonics Calculators. <page URL> (accessed <date>)." For the physics, ' +
      "cite the references the page lists.",
  ];
  for (const category of categories) {
    lines.push("", `## ${category.label}`, "", category.description, "");
    for (const calculator of listed.filter((c) => c.category === category.id)) {
      lines.push(
        `- [${calculator.title}](${SITE_URL}${calculator.href}): ${calculator.description} ` +
          `(${tierInfo(calculator.tier).label})${runnable.has(calculator.href) ? ` [API: ${SITE_URL}${apiPath(calculator.href)}]` : ""}`,
      );
    }
  }
  return lines.join("\n") + "\n";
}
