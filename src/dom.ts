/** DOM helpers shared by the finders. They use only standard DOM APIs, so they run in any browser and in happy-dom or jsdom. */

const MAX_ANCESTORS = 40;

/**
 * The parent element, or the host element when `el` sits at the top of a
 * shadow root. Null at the top of the document.
 */
export function parentOrHost(el: Element): Element | null {
  if (el.parentElement) return el.parentElement;
  const root = el.parentNode;
  return root && "host" in root ? (root as ShadowRoot).host : null;
}

/**
 * Every element matching `selector` under `root`, then every match inside the
 * open shadow roots below it, recursively. Closed shadow roots cannot be
 * reached from the page and are skipped. When `root` is an element with an
 * open shadow root of its own, that root is searched too. Lazy: the shadow
 * roots are only walked if the caller keeps asking for more.
 */
export function* queryAllDeep<E extends Element = Element>(
  root: Document | ShadowRoot | Element,
  selector: string,
): Generator<E> {
  yield* root.querySelectorAll<E>(selector);
  if ("shadowRoot" in root && root.shadowRoot) yield* queryAllDeep<E>(root.shadowRoot, selector);
  for (const el of root.querySelectorAll("*")) {
    if (el.shadowRoot) yield* queryAllDeep<E>(el.shadowRoot, selector);
  }
}

/** The document or shadow root that `el` belongs to, for id and `label[for]` lookups. */
function scopeOf(el: Element): Document | ShadowRoot {
  const root = el.getRootNode();
  return "getElementById" in root ? (root as Document | ShadowRoot) : el.ownerDocument;
}

/**
 * Best-effort visibility: false for `hidden`, `display: none`, `visibility: hidden`,
 * `type=hidden` and content inside a closed `<details>`. It does not measure
 * layout, so an element moved off-screen or covered by another still counts as visible.
 */
export function isVisible(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view || !(el instanceof view.HTMLElement)) return false;
  if (view.getComputedStyle(el).visibility === "hidden") return false;

  let node: Element | null = el;
  for (let depth = 0; node && depth < MAX_ANCESTORS; depth++, node = parentOrHost(node)) {
    if (node.hasAttribute("hidden")) return false;
    if (view.getComputedStyle(node).display === "none") return false;
    const parent: Element | null = node.parentElement;
    // Inside a closed <details>, only the <summary> is rendered.
    if (parent?.tagName === "DETAILS" && !parent.hasAttribute("open") && node.tagName !== "SUMMARY")
      return false;
  }
  return true;
}

/** Whitespace-collapsed text of an element. */
export function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** The text a button shows: its content, its `value` (for `<input type=submit>`), or its accessible label. */
export function buttonText(el: Element): string {
  return (
    textOf(el) ||
    (el.getAttribute("value") ?? "").trim() ||
    (el.getAttribute("aria-label") ?? "").trim() ||
    (el.getAttribute("title") ?? "").trim()
  );
}

/**
 * Everything that names a form field, in one string: `name`, `id`, placeholder,
 * ARIA label, `title`, `data-testid`, `autocomplete`, and the text of its
 * `<label for>`, wrapping `<label>` and `aria-labelledby` targets. Labels are
 * looked up in the field's own document or shadow root.
 */
export function describeField(el: Element): string {
  const attr = (name: string): string => el.getAttribute(name) ?? "";
  const scope = scopeOf(el);
  const labels: string[] = [];
  if (el.id) {
    for (const label of scope.querySelectorAll("label")) {
      if (label.getAttribute("for") === el.id) labels.push(textOf(label));
    }
  }
  const wrapping = el.closest("label");
  if (wrapping) labels.push(textOf(wrapping));
  for (const id of attr("aria-labelledby").split(/\s+/).filter(Boolean)) {
    labels.push(textOf(scope.getElementById(id)));
  }
  return [
    attr("name"),
    el.id,
    attr("placeholder"),
    attr("aria-label"),
    attr("title"),
    attr("autocomplete"),
    attr("data-testid"),
    ...labels,
  ].join(" ");
}

/** Resolves after `ms`, or rejects with the signal's reason if it aborts first. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
