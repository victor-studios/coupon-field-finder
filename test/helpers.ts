import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Built from strings: under happy-dom the global URL class is not Node's.
const FIXTURE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");

export interface Fixture {
  name: string;
  lang: string;
  html: string;
}

export function listFixtures(): Fixture[] {
  return readdirSync(FIXTURE_DIR)
    .filter((file) => file.endsWith(".html"))
    .sort()
    .map((file) => {
      const html = readFileSync(join(FIXTURE_DIR, file), "utf8");
      return { name: file.replace(/\.html$/, ""), lang: /<html lang="([^"]+)"/.exec(html)?.[1] ?? "", html };
    });
}

/** Replace the test document with a fixture and return its expectations. */
export function loadFixture(fixture: Fixture): Record<"input" | "apply" | "toggle" | "total", string> {
  document.open();
  document.write(fixture.html);
  document.close();
  const expectation = (name: string): string => {
    const value = document.querySelector(`meta[name="expect-${name}"]`)?.getAttribute("content");
    if (!value) throw new Error(`${fixture.name}: missing <meta name="expect-${name}">`);
    return value;
  };
  return {
    input: expectation("input"),
    apply: expectation("apply"),
    toggle: expectation("toggle"),
    total: expectation("total"),
  };
}

export interface ShopOptions {
  /** Start with the coupon box hidden behind a "Have a promo code?" button. */
  collapsed?: boolean;
  /** Replace the coupon input with a fresh element after every attempt, like a re-rendering framework. */
  rerender?: boolean;
  /** Milliseconds the fake shop takes to update the total. */
  latencyMs?: number;
  /** Put the coupon field inside the order form, next to a "Place order" button. */
  insideOrderForm?: boolean;
  /** Leave out the Apply button; the shop listens for Enter instead. */
  enterOnly?: boolean;
  /** The message the shop shows under the field for an unknown code. */
  errorMessage?: string;
}

export interface Shop {
  /** Codes submitted to the fake shop, in order. */
  submitted: string[];
  /** Number of times the order was placed. Must stay 0. */
  ordersPlaced: number;
  input(): HTMLInputElement;
}

/**
 * A tiny fake shop. EXAMPLE10 takes 10% off, EXAMPLE25 takes 25 off,
 * PRICEY adds a 5 surcharge, anything else changes nothing and shows an error
 * message under the field. Total starts at $125.00.
 */
export function mountShop(options: ShopOptions = {}): Shop {
  const {
    collapsed = false,
    rerender = false,
    latencyMs = 30,
    insideOrderForm = false,
    enterOnly = false,
    errorMessage = "This code is not valid.",
  } = options;
  const applyButton = enterOnly ? "" : '<button id="apply" type="button">Apply</button>';
  const couponBox = [
    `<div id="promo"${collapsed ? " hidden" : ""}>`,
    '<label for="pc">Promo code</label>',
    '<input id="pc" name="promoCode" type="text">',
    applyButton,
    '<p id="promo-message" class="promo-message" aria-live="polite"></p>',
    "</div>",
  ].join("");
  document.body.innerHTML = [
    '<div class="cart">',
    '<div class="row"><span>Subtotal</span><span>$120.00</span></div>',
    '<div class="row"><span>Shipping</span><span>$5.00</span></div>',
    collapsed ? '<button id="toggle" type="button">Have a promo code?</button>' : "",
    '<form id="order">',
    insideOrderForm ? '<button id="place" type="submit">Place order</button>' : "",
    insideOrderForm ? couponBox : "",
    '<input name="email" placeholder="Email address">',
    '<button id="pay" type="submit">Pay now</button>',
    "</form>",
    insideOrderForm ? "" : couponBox,
    '<div class="row grand-total"><span>Total</span><span id="total">$125.00</span></div>',
    "</div>",
  ].join("\n");

  const shop: Shop = {
    submitted: [],
    ordersPlaced: 0,
    input: () => document.getElementById("pc") as HTMLInputElement,
  };
  const total = document.getElementById("total") as HTMLElement;
  const box = document.getElementById("promo") as HTMLElement;
  const message = document.getElementById("promo-message") as HTMLElement;

  const priceFor = (code: string): number | null => {
    if (code === "EXAMPLE10") return 112.5;
    if (code === "EXAMPLE25") return 100;
    if (code === "PRICEY") return 130;
    return null;
  };
  const wireEnter = (): void => {
    shop.input().addEventListener("keydown", (event) => {
      if ((event as KeyboardEvent).key === "Enter") submit();
    });
  };
  const submit = (): void => {
    const code = shop.input().value;
    shop.submitted.push(code);
    setTimeout(() => {
      const price = priceFor(code);
      total.textContent = `$${(price ?? 125).toFixed(2)}`;
      message.textContent = price === null ? errorMessage : "";
      if (rerender) {
        const fresh = shop.input().cloneNode(true) as HTMLInputElement;
        fresh.value = code;
        shop.input().replaceWith(fresh);
        if (enterOnly) wireEnter();
      }
    }, latencyMs);
  };

  document.getElementById("toggle")?.addEventListener("click", () => {
    box.hidden = false;
  });
  document.getElementById("apply")?.addEventListener("click", submit);
  if (enterOnly) wireEnter();
  document.getElementById("order")?.addEventListener("submit", (event) => {
    event.preventDefault();
    shop.ordersPlaced += 1;
  });
  return shop;
}
