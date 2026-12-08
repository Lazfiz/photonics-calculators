// The related calculators a page links to: its hand-picked `related` links first, then the pages in its category whose
// title, description and keywords share the most words with its own, up to RELATED_COUNT. Most entries have no
// hand-picked links, and without these a calculator's only internal link was its breadcrumb (Search Console,
// 2026-12-08: 140 pages "Discovered – currently not indexed", never crawled). Server-only, like the registry.
import { calculatorsIn, findCalculator } from "./index";
import type { Calculator } from "./types";

export const RELATED_COUNT = 4;

export interface RelatedCalculator {
  calculator: Calculator;
  /** The hand-picked link's note; similar pages have none. */
  note?: string;
}

// Words every page shares or that say nothing about the topic.
const STOP_WORDS = new Set(
  ("a an and are as at by for from in into is it its of on or the to vs with without " +
    "calculator calculate calculates analyze analyse compute computes shows estimate model page " +
    "between each per over under when where which while than then this that these those its their " +
    "one two three all any both more most less only also not no").split(" "),
);

function words(calculator: Calculator): Set<string> {
  const text = [calculator.title, calculator.heading ?? "", calculator.description, ...(calculator.keywords ?? [])]
    .join(" ")
    .toLowerCase();
  return new Set((text.match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length > 2 && !STOP_WORDS.has(word)));
}

const wordCache = new Map<string, Set<string>>();
function cachedWords(calculator: Calculator): Set<string> {
  let set = wordCache.get(calculator.href);
  if (!set) wordCache.set(calculator.href, (set = words(calculator)));
  return set;
}

/** Shared words over the geometric mean of the two word counts (0 when either page has no words). */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  return shared / Math.sqrt(a.size * b.size);
}

export function relatedCalculators(calculator: Calculator): RelatedCalculator[] {
  const picked: RelatedCalculator[] = [];
  const seen = new Set([calculator.href]);
  for (const link of calculator.related ?? []) {
    const target = findCalculator(link.href);
    if (!target || seen.has(target.href) || picked.length === RELATED_COUNT) continue;
    picked.push({ calculator: target, note: link.note });
    seen.add(target.href);
  }
  if (picked.length === RELATED_COUNT) return picked;
  const own = cachedWords(calculator);
  // Registry order breaks ties (Array.prototype.sort is stable), so the links don't change between builds.
  const similar = calculatorsIn(calculator.category)
    .filter((other) => !seen.has(other.href))
    .map((other) => ({ other, score: similarity(own, cachedWords(other)) }))
    .sort((a, b) => b.score - a.score);
  for (const { other } of similar.slice(0, RELATED_COUNT - picked.length)) picked.push({ calculator: other });
  return picked;
}
