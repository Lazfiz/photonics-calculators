/**
 * What a screen reader is told after an edit: the results that changed, and the limit of a field that refused a value.
 *
 * It watches the calculator's own markup, so a page needs nothing for it. A result card (`data-result`) says its label;
 * for any other text that changed, the smallest piece around it that also holds a label is read (a table row, a line
 * "Bandwidth: 3 GHz", a small box). When only a chart was redrawn, that is said. Only changes shortly after an edit count, and only once they have come to rest.
 */

/** Quiet time after the last change before anything is said, ms: typing and dragging a slider stay silent. */
const REST = 1000;
/** Changes later than this after the last edit are not its result (a chart that loads, a hover), ms. */
const WINDOW = 3000;
/** Results read out in full; the rest are only counted. */
const MOST = 3;
/** Longer pieces are explanations, not results. */
const LONGEST = 160;

/** Not results, or spoken already: field names, buttons, charts, live regions, hidden parts. */
const SKIP = 'label, button, select, svg, canvas, [aria-live], [role="alert"], [role="status"], [role="application"], [role="img"], [aria-hidden="true"], details:not([open])';

/** Lines of a rendered piece as one phrase: the first is the label. */
export function phrase(text: string): string {
  const lines = text.split(/[\n\t]+/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (lines.length < 2) return lines[0] ?? "";
  const [label, ...rest] = lines;
  return `${label}${/[:=]$/.test(label) ? "" : ":"} ${rest.join(", ")}`;
}

/** Whether a piece of text names what its number is. */
export const hasLabel = (text: string) => /\p{L}{2}[^\n]*[:=]|\S\s*[\n\t]+\s*\S/u.test(text.trim());

/** "Max: 100" as the field shows it, for the ear. */
export const limitPhrase = (warning: string) => warning.replace(/^Max: /, "Maximum ").replace(/^Min: /, "Minimum ");

/** Without its own full stop, and cut at a word when it is a very long table row. */
const short = (text: string) => (text.length > LONGEST ? `${text.slice(0, LONGEST).replace(/\s\S*$/, "")} …` : text).replace(/\.$/, "");

/** The sentence for a set of changed results, the main one first. */
export function summary(results: readonly string[]): string {
  const more = results.length - MOST;
  return `${results.slice(0, MOST).map(short).join(". ")}${more > 0 ? `. ${more} more changed` : ""}.`;
}

/** The labelled piece around a changed node, or null when it is no result. */
function pieceAround(node: Node, root: HTMLElement): HTMLElement | null {
  let el = node instanceof HTMLElement ? node : node.parentElement;
  if (!el || !root.contains(el)) return null;
  const known = el.closest<HTMLElement>("[data-result], tr");
  if (known && root.contains(known)) return known.closest(SKIP) ? null : known;
  if (el.closest(SKIP)) return null;
  for (; el && el !== root; el = el.parentElement) {
    if (el.querySelector("input, select, textarea")) return null;
    const text = el.innerText;
    if (text.length > LONGEST) return null;
    if (hasLabel(text)) return el;
  }
  return null;
}

/** What a piece says. A card without a value ("—") says so, with the reason under it. */
function spoken(el: HTMLElement): string {
  const card = el.dataset.result !== undefined && el.getAttribute("aria-label");
  return card && !/: —$/.test(card) ? card : phrase(card ? el.innerText.replace("—", "no result") : el.innerText);
}

/** Watches `root` and writes to the live region `region`; returns the clean-up. */
export function announceResults(root: HTMLElement, region: HTMLElement): () => void {
  let edited = -Infinity;
  let timer = 0;
  let limit = "";
  const changed = new Set<Node>();

  const say = () => {
    const pieces = new Set<HTMLElement>();
    for (const node of changed) {
      const el = node.isConnected ? pieceAround(node, root) : null;
      if (el) pieces.add(el);
    }
    const chart = [...changed].some((node) => node.isConnected && (node instanceof Element ? node : node.parentElement)?.closest("svg"));
    changed.clear();
    const list = [...pieces]
      .filter((el) => ![...pieces].some((other) => other !== el && other.contains(el)))
      .sort((a, b) => Number(b.hasAttribute("data-main-readout")) - Number(a.hasAttribute("data-main-readout")) || (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map(spoken).filter(Boolean);
    const text = [limit, list.length ? summary(list) : chart ? "Chart updated." : ""].filter(Boolean).join(". ");
    limit = "";
    if (text) region.textContent = region.textContent === text ? `${text}\u00a0` : text; // The same words again need a change to be spoken.
  };
  const later = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(say, REST);
  };

  const refused = (field: EventTarget | null) => {
    if (!(field instanceof HTMLInputElement) || field.getAttribute("aria-invalid") !== "true") return "";
    const described = field.getAttribute("aria-describedby");
    const shown = described && document.getElementById(described)?.textContent;
    return shown ? limitPhrase(shown) : field.max && Number(field.value) > Number(field.max) ? `Maximum ${field.max}` : field.min && Number(field.value) < Number(field.min) ? `Minimum ${field.min}` : "Enter a valid number";
  };
  const onEdit = () => {
    edited = performance.now();
  };
  const onInput = (e: Event) => {
    onEdit();
    // React marks the field after this event.
    window.setTimeout(() => {
      limit = refused(e.target);
      if (limit) later();
    });
  };
  /** Leaving a field, or Enter, moves a refused value to the limit. */
  const onLeave = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== "Enter") return;
    const field = e.target;
    const why = refused(field);
    if (!why || !(field instanceof HTMLInputElement)) return;
    onEdit();
    const typed = field.value;
    window.setTimeout(() => {
      if (field.value === typed) return;
      limit = `${why}. Set to ${field.value}`;
      later();
    });
  };

  const observer = new MutationObserver((records) => {
    if (performance.now() - edited > WINDOW) return;
    for (const r of records) {
      if (r.type !== "childList") changed.add(r.target);
      else for (const n of r.addedNodes) changed.add(n);
    }
    if (changed.size) later();
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: ["d"] }); // d: a curve that moved
  root.addEventListener("input", onInput, true);
  root.addEventListener("click", onEdit, true);
  root.addEventListener("focusout", onLeave, true);
  root.addEventListener("keydown", onLeave, true);
  return () => {
    window.clearTimeout(timer);
    observer.disconnect();
    root.removeEventListener("input", onInput, true);
    root.removeEventListener("click", onEdit, true);
    root.removeEventListener("focusout", onLeave, true);
    root.removeEventListener("keydown", onLeave, true);
  };
}
