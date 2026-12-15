import { buttonText, describeField, isVisible, parentOrHost, queryAllDeep } from "./dom.js";
import {
  APPLY_TEXT,
  COUPON_HINT,
  COUPON_HINT_ALL,
  DANGER_TEXT,
  NOT_TOTAL_LABEL,
  OTHER_FIELD,
  TOGGLE_TEXT,
  TOTAL_ATTRIBUTE,
  TOTAL_LABEL,
} from "./keywords.js";
import { lastPrice, parsePrice } from "./price.js";

const TEXT_INPUT_TYPES = new Set(["text", "search", ""]);
const BUTTON_SELECTOR = "button, input[type=submit], input[type=button], [role=button]";
const TOGGLE_SELECTOR = "button, a, summary, [role=button], label";

/**
 * The coupon / promo-code text field, or null. Email, postcode, card, phone,
 * search, name and address fields are skipped even when a coupon word is nearby,
 * as are hidden, disabled and read-only fields. Open shadow roots are searched
 * after the rest of the document.
 */
export function findCouponInput(doc: Document): HTMLInputElement | null {
  for (const input of queryAllDeep<HTMLInputElement>(doc, "input")) {
    const type = (input.getAttribute("type") ?? "").toLowerCase();
    if (!TEXT_INPUT_TYPES.has(type) || input.disabled || input.readOnly) continue;
    const description = describeField(input);
    // The class often says "coupon" when nothing else does, but it is too noisy to rule a field out.
    if (!COUPON_HINT.test(`${description} ${input.getAttribute("class") ?? ""}`)) continue;
    if (OTHER_FIELD.test(description.replace(COUPON_HINT_ALL, ""))) continue;
    if (!isVisible(input)) continue;
    return input;
  }
  return null;
}

/** The "Have a promo code?" link or button that reveals the coupon box when it is collapsed, or null. */
export function findCouponToggle(doc: Document): HTMLElement | null {
  for (const el of queryAllDeep<HTMLElement>(doc, TOGGLE_SELECTOR)) {
    const text = buttonText(el);
    // A toggle is a short phrase; a paragraph that mentions promo codes is not one.
    if (text.length === 0 || text.length > 80 || !TOGGLE_TEXT.test(text)) continue;
    if (DANGER_TEXT.test(text)) continue;
    // A link that goes to another page is navigation, not a toggle.
    const href = el.tagName === "A" ? (el.getAttribute("href") ?? "") : "";
    if (href && !href.startsWith("#") && !href.toLowerCase().startsWith("javascript:")) continue;
    // A <label> that only names a visible field is not a toggle either.
    if (el.tagName === "LABEL") {
      const forId = el.getAttribute("for");
      const root = el.getRootNode() as Document | ShadowRoot;
      const target = forId ? (root.getElementById?.(forId) ?? null) : el.querySelector("input");
      if (isShown(target)) continue;
    }
    if (isVisible(el)) return el;
  }
  return null;
}

function isShown(el: Element | null): boolean {
  return el !== null && isVisible(el);
}

/**
 * True for a button this library must never click: one that places the order,
 * pays, navigates away or removes something.
 */
export function isDangerousButton(el: Element): boolean {
  return DANGER_TEXT.test(buttonText(el));
}

/**
 * The button that applies the code typed into `input`, or null. Looks at the
 * nearest buttons first and never returns a "Place order" / "Pay" button, even
 * when the coupon field sits inside the main checkout form. The walk up crosses
 * from a shadow root to its host, and buttons inside open shadow roots count.
 */
export function findApplyButton(input: HTMLInputElement): HTMLElement | null {
  let scope: Element | null = parentOrHost(input);
  for (let depth = 0; scope && depth < 5; depth++, scope = parentOrHost(scope)) {
    const buttons = [...queryAllDeep<HTMLElement>(scope, BUTTON_SELECTOR)].filter(
      (b) => !isDangerousButton(b) && !(b as HTMLButtonElement).disabled && isVisible(b),
    );
    const byText = buttons.find((b) => APPLY_TEXT.test(buttonText(b)));
    if (byText) return byText;
    // A small form holding only the coupon field: its one remaining button is the apply button.
    if (
      scope.tagName === "FORM" &&
      buttons.length === 1 &&
      scope.querySelectorAll("input:not([type=hidden])").length <= 2
    ) {
      return buttons[0] ?? null;
    }
    if (scope.tagName === "FORM") break;
  }
  return null;
}

export interface ReadTotalOptions {
  /** Replace the built-in price reader, e.g. with `@victor-studios/parse-price`. */
  parsePrice?: (text: string) => number | null;
}

/**
 * The order total shown on the page, or null if none is found. Rows labelled
 * "Total", "Order total", "Gesamtsumme", "Totale", ... are candidates, as are
 * elements whose id, class or data-testid says "order-total"; "Subtotal" is
 * not. The last candidate on the page wins, which is usually the grand total.
 */
export function readTotal(doc: Document, options: ReadTotalOptions = {}): number | null {
  const parse = options.parsePrice ?? parsePrice;
  const candidates: Element[] = [];
  for (const el of doc.querySelectorAll("body *")) {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.tagName === "NOSCRIPT") continue;
    let own = "";
    for (const node of el.childNodes) if (node.nodeType === 3) own += ` ${node.textContent ?? ""}`;
    const attrs = `${el.id} ${el.getAttribute("class") ?? ""} ${el.getAttribute("data-testid") ?? ""}`;
    const labelled = TOTAL_LABEL.test(own) && !NOT_TOTAL_LABEL.test(own);
    if ((labelled || TOTAL_ATTRIBUTE.test(attrs)) && isVisible(el)) candidates.push(el);
  }
  for (let i = candidates.length - 1; i >= 0; i--) {
    let row: Element | null = candidates[i] ?? null;
    for (let depth = 0; row && depth < 3 && row.tagName !== "BODY"; depth++, row = row.parentElement) {
      const value = lastPrice(row.textContent ?? "", parse);
      if (value !== null) return value;
    }
  }
  return null;
}

export interface CheckoutParts {
  /** The coupon field, if it is visible now. */
  input: HTMLInputElement | null;
  /** The control that reveals a collapsed coupon box, when `input` is null. */
  toggle: HTMLElement | null;
  /** The apply button for `input`. */
  applyButton: HTMLElement | null;
  /** The order total. */
  total: number | null;
}

/** Everything the finders can see on the page right now. Read-only: nothing is clicked or typed. */
export function inspectCheckout(doc: Document, options: ReadTotalOptions = {}): CheckoutParts {
  const input = findCouponInput(doc);
  return {
    input,
    toggle: input ? null : findCouponToggle(doc),
    applyButton: input ? findApplyButton(input) : null,
    total: readTotal(doc, options),
  };
}
