import { describe, expect, it } from "vitest";
import { NoCouponFieldError, readTotal, setInputValue, tryCodes } from "../src/index.js";
import { mountShop } from "./helpers.js";

const fast = { userInitiated: true as const, waitMs: 300, delayMs: 0 };

describe("tryCodes", () => {
  it("tries every code, reports savings and leaves the best one applied", async () => {
    const shop = mountShop({ collapsed: true });
    const progress: string[] = [];
    const outcome = await tryCodes(document, ["NOPE", "EXAMPLE25", "EXAMPLE10"], {
      ...fast,
      onProgress: (done, total, last) => progress.push(`${done}/${total}:${last.code}`),
    });

    expect(outcome.startTotal).toBe(125);
    expect(outcome.results).toEqual([
      { code: "NOPE", worked: false, savings: 0, message: "This code is not valid." },
      { code: "EXAMPLE25", worked: true, savings: 25, message: null },
      { code: "EXAMPLE10", worked: true, savings: 12.5, message: null },
    ]);
    expect(outcome.best).toEqual({ code: "EXAMPLE25", worked: true, savings: 25, message: null });
    expect(outcome.finalTotal).toBe(100);
    expect(progress).toEqual(["1/3:NOPE", "2/3:EXAMPLE25", "3/3:EXAMPLE10"]);
    // The best code is applied again at the end because it was not the last one tried.
    expect(shop.submitted).toEqual(["NOPE", "EXAMPLE25", "EXAMPLE10", "EXAMPLE25"]);
    expect(shop.input().value).toBe("EXAMPLE25");
    expect(readTotal(document)).toBe(100);
  });

  it("does not re-apply when the best code was tried last", async () => {
    const shop = mountShop();
    const outcome = await tryCodes(document, ["EXAMPLE10", "EXAMPLE25"], fast);
    expect(outcome.best?.code).toBe("EXAMPLE25");
    expect(shop.submitted).toEqual(["EXAMPLE10", "EXAMPLE25"]);
  });

  it("clears the field when no code works", async () => {
    const shop = mountShop();
    const outcome = await tryCodes(document, ["NOPE", "ALSO-NOPE"], fast);
    expect(outcome.best).toBeNull();
    expect(outcome.results.every((r) => !r.worked && r.savings === 0)).toBe(true);
    expect(outcome.finalTotal).toBe(125);
    expect(shop.input().value).toBe("");
  });

  it("does not count a code that raises the total", async () => {
    mountShop();
    const outcome = await tryCodes(document, ["PRICEY"], fast);
    expect(outcome.results).toEqual([{ code: "PRICEY", worked: false, savings: 0, message: null }]);
    expect(outcome.best).toBeNull();
  });

  it("copes with a field that is re-rendered after every attempt", async () => {
    const shop = mountShop({ rerender: true });
    const outcome = await tryCodes(document, ["EXAMPLE10", "NOPE"], fast);
    expect(outcome.best?.code).toBe("EXAMPLE10");
    expect(shop.submitted).toEqual(["EXAMPLE10", "NOPE", "EXAMPLE10"]);
    expect(shop.input().value).toBe("EXAMPLE10");
  });

  it("presses Enter in the field when there is no apply button", async () => {
    const shop = mountShop({ enterOnly: true });
    const outcome = await tryCodes(document, ["EXAMPLE25"], fast);
    expect(shop.submitted).toEqual(["EXAMPLE25"]);
    expect(outcome.best?.savings).toBe(25);
  });

  it("never places the order, even when the coupon field is inside the order form", async () => {
    const shop = mountShop({ insideOrderForm: true });
    const outcome = await tryCodes(document, ["NOPE", "EXAMPLE10"], fast);
    expect(outcome.best?.code).toBe("EXAMPLE10");
    expect(shop.ordersPlaced).toBe(0);

    const enterOnly = mountShop({ insideOrderForm: true, enterOnly: true });
    await tryCodes(document, ["EXAMPLE10"], fast);
    expect(enterOnly.ordersPlaced).toBe(0);
  });

  it("removes duplicates and blank entries before trying", async () => {
    const shop = mountShop();
    const outcome = await tryCodes(document, ["EXAMPLE10", " EXAMPLE10 ", "", "  "], fast);
    expect(outcome.results).toHaveLength(1);
    expect(shop.submitted).toEqual(["EXAMPLE10"]);
  });

  it("returns empty results for an empty list without touching the field", async () => {
    const shop = mountShop();
    setInputValue(shop.input(), "typed by the shopper");
    const outcome = await tryCodes(document, [], fast);
    expect(outcome).toEqual({ results: [], best: null, startTotal: 125, finalTotal: 125 });
    expect(shop.input().value).toBe("typed by the shopper");
    expect(shop.submitted).toEqual([]);
  });

  it("reports zero savings when the page has no readable total", async () => {
    document.body.innerHTML =
      '<label for="c">Coupon</label><input id="c" name="coupon"><button type="button">Apply</button>';
    const outcome = await tryCodes(document, ["EXAMPLE10"], { ...fast, waitMs: 60 });
    expect(outcome).toEqual({
      results: [{ code: "EXAMPLE10", worked: false, savings: 0, message: null }],
      best: null,
      startTotal: null,
      finalTotal: null,
    });
  });

  it("accepts a custom price parser", async () => {
    mountShop();
    const seen: string[] = [];
    const outcome = await tryCodes(document, ["EXAMPLE25"], {
      ...fast,
      parsePrice: (text) => {
        seen.push(text.trim());
        return Number(text.replace(/[^\d.]/g, ""));
      },
    });
    expect(outcome.best?.savings).toBe(25);
    expect(seen).toContain("$125.00");
  });
});

describe("tryCodes messages", () => {
  it("captures the message the page shows for a code that failed", async () => {
    mountShop({ errorMessage: "  This code has expired.\n " });
    const outcome = await tryCodes(document, ["OLD-CODE"], fast);
    expect(outcome.results[0]).toMatchObject({ worked: false, message: "This code has expired." });
  });

  it("reports null for a code that worked", async () => {
    mountShop();
    const outcome = await tryCodes(document, ["NOPE", "EXAMPLE10"], fast);
    expect(outcome.results.map((r) => r.message)).toEqual(["This code is not valid.", null]);
  });

  it("caps the message at 200 characters", async () => {
    mountShop({ errorMessage: "x".repeat(500) });
    const outcome = await tryCodes(document, ["NOPE"], fast);
    expect(outcome.results[0]?.message).toBe("x".repeat(200));
  });

  it("reads the message after the field is re-rendered", async () => {
    mountShop({ rerender: true });
    const outcome = await tryCodes(document, ["NOPE"], fast);
    expect(outcome.results[0]?.message).toBe("This code is not valid.");
  });

  it.each([
    ['<div role="alert">Minimum spend not reached</div>', "role=alert"],
    ['<span class="coupon-error">Code expired</span>', "class"],
    ['<span id="voucher-invalid">Code expired</span>', "id"],
  ])("recognises a message marked by %s", async (markup) => {
    document.body.innerHTML = `<div><label for="c">Coupon</label><input id="c" name="coupon"><button type="button">Apply</button>${markup}</div>`;
    const outcome = await tryCodes(document, ["EXAMPLE10"], { ...fast, waitMs: 30 });
    expect(outcome.results[0]?.message).toBeTruthy();
  });

  it("ignores hidden, empty, unrelated and distant elements", async () => {
    document.body.innerHTML = [
      '<div class="error">Far away</div>',
      "<div><div><div><div><div><div>",
      '<label for="c">Coupon</label><input id="c" name="coupon"><button type="button">Apply</button>',
      '<p class="error" hidden>Hidden</p><p role="alert"></p><p class="note">Free returns</p>',
      "</div></div></div></div></div></div>",
    ].join("");
    const outcome = await tryCodes(document, ["EXAMPLE10"], { ...fast, waitMs: 30 });
    expect(outcome.results[0]?.message).toBeNull();
  });

  it("does not report a wrapper that holds the coupon field as the message", async () => {
    document.body.innerHTML =
      '<div class="messages-and-coupon"><label for="c">Coupon</label><input id="c" name="coupon"><button type="button">Apply</button></div>';
    const outcome = await tryCodes(document, ["EXAMPLE10"], { ...fast, waitMs: 30 });
    expect(outcome.results[0]?.message).toBeNull();
  });
});

describe("tryCodes safeguards", () => {
  it("refuses to run without the userInitiated acknowledgement", async () => {
    const shop = mountShop();
    // @ts-expect-error the option is required
    await expect(tryCodes(document, ["EXAMPLE10"])).rejects.toThrow(/userInitiated: true/);
    // @ts-expect-error and must be literally true
    await expect(tryCodes(document, ["EXAMPLE10"], { userInitiated: false })).rejects.toThrow(TypeError);
    expect(shop.submitted).toEqual([]);
  });

  it("refuses more codes than maxCodes", async () => {
    const shop = mountShop();
    const eleven = Array.from({ length: 11 }, (_, i) => `EXAMPLE-${i}`);
    await expect(tryCodes(document, eleven, fast)).rejects.toThrow(/Too many codes \(11\); the limit is 10/);
    await expect(tryCodes(document, ["A1", "B2", "C3"], { ...fast, maxCodes: 2 })).rejects.toThrow(
      RangeError,
    );
    expect(shop.submitted).toEqual([]);
  });

  it("waits delayMs between codes", async () => {
    const shop = mountShop({ latencyMs: 5 });
    const started = Date.now();
    await tryCodes(document, ["EXAMPLE10", "EXAMPLE25"], { userInitiated: true, waitMs: 300, delayMs: 250 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(250);
    expect(shop.submitted).toEqual(["EXAMPLE10", "EXAMPLE25"]);
  });

  it("stops when the signal aborts", async () => {
    const shop = mountShop({ latencyMs: 200 });
    const controller = new AbortController();
    const run = tryCodes(document, ["NOPE", "EXAMPLE10", "EXAMPLE25"], {
      ...fast,
      waitMs: 2000,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 60);
    await expect(run).rejects.toMatchObject({ name: "AbortError" });
    expect(shop.submitted).toEqual(["NOPE"]);

    const already = new AbortController();
    already.abort();
    await expect(
      tryCodes(document, ["EXAMPLE10"], { ...fast, signal: already.signal }),
    ).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("fails clearly when there is no coupon field", async () => {
    document.body.innerHTML = "<p>Total $10.00</p>";
    await expect(tryCodes(document, ["EXAMPLE10"], { ...fast, waitMs: 50 })).rejects.toBeInstanceOf(
      NoCouponFieldError,
    );
  });

  it("rejects bad options", async () => {
    mountShop();
    await expect(tryCodes(document, ["A1"], { ...fast, waitMs: -1 })).rejects.toThrow(RangeError);
    await expect(tryCodes(document, ["A1"], { ...fast, delayMs: Number.NaN })).rejects.toThrow(RangeError);
    await expect(tryCodes(document, ["A1"], { ...fast, maxCodes: 0 })).rejects.toThrow(RangeError);
  });
});

describe("setInputValue", () => {
  it("sets the value and fires bubbling input and change events", () => {
    document.body.innerHTML = '<div id="wrap"><input id="i"></div>';
    const input = document.getElementById("i") as HTMLInputElement;
    const events: string[] = [];
    const wrap = document.getElementById("wrap") as HTMLElement;
    wrap.addEventListener("input", () => events.push("input"));
    wrap.addEventListener("change", () => events.push("change"));
    setInputValue(input, "EXAMPLE10");
    expect(input.value).toBe("EXAMPLE10");
    expect(events).toEqual(["input", "change"]);
  });

  it("goes through the prototype setter so framework-patched inputs still update", () => {
    document.body.innerHTML = '<input id="i">';
    const input = document.getElementById("i") as HTMLInputElement;
    // Mimic a framework that shadows `value` on the element to track its own state.
    let tracked = "";
    const proto = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value");
    Object.defineProperty(input, "value", {
      configurable: true,
      get: () => proto?.get?.call(input) as string,
      set: (v: string) => {
        tracked = v;
      },
    });
    setInputValue(input, "EXAMPLE25");
    expect(tracked).toBe("");
    expect(input.value).toBe("EXAMPLE25");
  });
});
