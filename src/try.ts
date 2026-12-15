import { isVisible, parentOrHost, queryAllDeep, sleep, textOf } from "./dom.js";
import {
  findApplyButton,
  findCouponInput,
  findCouponToggle,
  type ReadTotalOptions,
  readTotal,
} from "./find.js";
import { savings } from "./price.js";

/** Types into a field so React, Vue and Angular checkouts notice the change. */
export function setInputValue(input: HTMLInputElement, value: string): void {
  const view = input.ownerDocument.defaultView;
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (setter) setter.call(input, value);
  else input.value = value;
  const EventCtor = view?.Event ?? Event;
  input.dispatchEvent(new EventCtor("input", { bubbles: true }));
  input.dispatchEvent(new EventCtor("change", { bubbles: true }));
}

export interface TryResult {
  code: string;
  /** True when the total went below the starting total with this code applied. */
  worked: boolean;
  /** Starting total minus the total with this code, never negative. */
  savings: number;
  /**
   * The text of a visible message near the coupon field after this attempt
   * ("This code has expired", "Minimum spend not reached"), at most 200
   * characters, or null when there is none. It is whatever the page shows, so
   * it can also be a confirmation.
   */
  message?: string | null;
}

export interface TryCodesOptions extends ReadTotalOptions {
  /**
   * Required acknowledgement. Pass `true` only from a code path that starts
   * with the shopper explicitly asking to try codes on this page (a click on
   * your button). Never on page load, on a timer, or in the background.
   */
  userInitiated: true;
  /** Called after each code so your UI can show progress. */
  onProgress?: (done: number, total: number, last: TryResult) => void;
  /** How long to wait for the total to change after applying a code, in ms. Default 4000. */
  waitMs?: number;
  /** Pause between codes, in ms, so the store is not hammered. Default 500. */
  delayMs?: number;
  /** Upper limit on `codes.length`. Default 10. Raising it is a deliberate choice. */
  maxCodes?: number;
  /** Stops the run. The promise rejects with the signal's reason. */
  signal?: AbortSignal;
}

export interface TryCodesOutcome {
  results: TryResult[];
  /** The code that saved the most, left applied on the page. Null when no code lowered the total. */
  best: TryResult | null;
  /** The total before any code was tried. */
  startTotal: number | null;
  /** The total when the run finished. */
  finalTotal: number | null;
}

/** Thrown when the page has no coupon field the finders recognise. */
export class NoCouponFieldError extends Error {
  override readonly name = "NoCouponFieldError";
  constructor() {
    super("No coupon field on this page");
  }
}

/** Waits until the total changes from `before` (or stops changing), up to `timeoutMs`. */
async function waitForTotal(
  doc: Document,
  before: number | null,
  timeoutMs: number,
  options: TryCodesOptions,
): Promise<number | null> {
  const start = Date.now();
  let last = readTotal(doc, options);
  while (Date.now() - start < timeoutMs) {
    await sleep(Math.min(150, timeoutMs), options.signal);
    const now = readTotal(doc, options);
    if (now !== null && now !== before) {
      // Let follow-up recalculations (tax, shipping) land.
      await sleep(Math.min(300, timeoutMs), options.signal);
      return readTotal(doc, options) ?? now;
    }
    last = now;
  }
  return last;
}

const MESSAGE_SELECTOR = "[role=alert], [aria-live], [class], [id]";
const MESSAGE_NAME = /error|invalid|message/i;
const MAX_MESSAGE_LENGTH = 200;

/**
 * The text of a visible message near the coupon field: an element with
 * `role="alert"` or `aria-live`, or whose class or id contains "error",
 * "invalid" or "message", within the five ancestors `findApplyButton` searches.
 * Read-only.
 */
function readMessage(input: HTMLInputElement): string | null {
  let scope: Element | null = parentOrHost(input);
  for (let depth = 0; scope && depth < 5; depth++, scope = parentOrHost(scope)) {
    for (const el of queryAllDeep(scope, MESSAGE_SELECTOR)) {
      const named =
        el.getAttribute("role") === "alert" ||
        el.hasAttribute("aria-live") ||
        MESSAGE_NAME.test(`${el.getAttribute("class") ?? ""} ${el.id}`);
      // A wrapper around the whole coupon box is not a message.
      if (!named || el.contains(input)) continue;
      const text = textOf(el);
      if (text && isVisible(el)) return text.slice(0, MAX_MESSAGE_LENGTH);
    }
  }
  return null;
}

function apply(doc: Document, fallback: HTMLInputElement, code: string): HTMLInputElement {
  // Some carts re-render the field after every attempt.
  const input = findCouponInput(doc) ?? fallback;
  setInputValue(input, code);
  const button = findApplyButton(input);
  if (button) {
    button.click();
  } else {
    const KeyboardEventCtor = doc.defaultView?.KeyboardEvent ?? KeyboardEvent;
    input.dispatchEvent(
      new KeyboardEventCtor("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true }),
    );
  }
  return input;
}

/**
 * Tries each code in the page's own coupon field, one at a time, reads the
 * order total after each, and leaves the best one applied.
 *
 * It only types into the coupon field and clicks its Apply button (or sends an
 * Enter key event to the field). It never clicks a button that places an order
 * or pays. Call it only in response to an explicit action by the shopper.
 */
export async function tryCodes(
  doc: Document,
  codes: readonly string[],
  options: TryCodesOptions,
): Promise<TryCodesOutcome> {
  if (options?.userInitiated !== true) {
    throw new TypeError(
      "tryCodes requires { userInitiated: true }: only run it when the shopper has explicitly asked to try codes on this page",
    );
  }
  const waitMs = options.waitMs ?? 4000;
  const delayMs = options.delayMs ?? 500;
  const maxCodes = options.maxCodes ?? 10;
  if (!Number.isFinite(waitMs) || waitMs < 0) throw new RangeError("waitMs must be a non-negative number");
  if (!Number.isFinite(delayMs) || delayMs < 0) throw new RangeError("delayMs must be a non-negative number");
  if (!Number.isInteger(maxCodes) || maxCodes < 1)
    throw new RangeError("maxCodes must be a positive integer");
  const list = [...new Set(codes.map((c) => c.trim()).filter(Boolean))];
  if (list.length > maxCodes) {
    throw new RangeError(
      `Too many codes (${list.length}); the limit is ${maxCodes}. Raise maxCodes deliberately if you need more.`,
    );
  }
  options.signal?.throwIfAborted();

  let input = findCouponInput(doc);
  if (!input) {
    findCouponToggle(doc)?.click();
    await sleep(Math.min(400, Math.max(waitMs, 50)), options.signal);
    input = findCouponInput(doc);
  }
  if (!input) throw new NoCouponFieldError();

  const startTotal = readTotal(doc, options);
  const results: TryResult[] = [];

  for (const [index, code] of list.entries()) {
    if (index > 0 && delayMs > 0) await sleep(delayMs, options.signal);
    const before = readTotal(doc, options) ?? startTotal;
    input = apply(doc, input, code);
    const after = await waitForTotal(doc, before, waitMs, options);
    const saved =
      startTotal !== null && after !== null && Number.isFinite(startTotal) && Number.isFinite(after)
        ? savings(startTotal, after)
        : 0;
    const result: TryResult = {
      code,
      worked: saved > 0,
      savings: saved,
      message: readMessage(findCouponInput(doc) ?? input),
    };
    results.push(result);
    options.onProgress?.(results.length, list.length, result);
  }

  const best = results.filter((r) => r.worked).sort((a, b) => b.savings - a.savings)[0] ?? null;
  const lastTried = results.at(-1);
  if (best && lastTried && lastTried.code !== best.code) {
    if (delayMs > 0) await sleep(delayMs, options.signal);
    apply(doc, input, best.code);
    await waitForTotal(doc, readTotal(doc, options), waitMs, options);
  } else if (!best && lastTried) {
    // Nothing worked: do not leave a dead code sitting in the field.
    setInputValue(findCouponInput(doc) ?? input, "");
  }
  return { results, best, startTotal, finalTotal: readTotal(doc, options) };
}
