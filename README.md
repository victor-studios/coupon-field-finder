# coupon-field-finder

[![CI](https://github.com/victor-studios/coupon-field-finder/actions/workflows/ci.yml/badge.svg)](https://github.com/victor-studios/coupon-field-finder/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/victor-studios/coupon-field-finder/badge)](https://scorecard.dev/viewer/?uri=github.com/victor-studios/coupon-field-finder)

Find the coupon box, the Apply button and the order total on a checkout page **without per-store selectors**, in thirteen languages. Optionally try a short list of codes the shopper asked you to try, and leave the best one applied.

> **Status: private preview.** This repository is not published to npm and `package.json` is marked `"private": true`. Read [Rules of use](#rules-of-use) before building on it.

- `findCouponInput` skips email, postcode, card, CVV, phone, search, name and address fields, and anything hidden, disabled or read-only.
- `findCouponToggle` finds the collapsed "Have a promo code?" control.
- `findApplyButton` finds the button next to the field and **never** returns "Place order", "Pay now", "Add to cart" or similar.
- `readTotal` reads the grand total ("Total", "Order total", "Gesamtsumme", "Totale", "Razem", ...) and ignores "Subtotal" and "Total savings".
- `tryCodes` types each code into the page's own field, reads the total, and keeps the best.
- TypeScript, ESM, zero runtime dependencies, standard DOM APIs only.

Languages with keyword coverage: English, German, French, Spanish, Portuguese, Italian, Dutch, Swedish, Danish, Norwegian, Finnish, Polish, Turkish.

## Rules of use

These are conditions of using this library, not suggestions.

### 1. User-initiated only

Run `tryCodes` **only** when the shopper has explicitly asked for it on the page they are looking at, for example by clicking a "Try codes" button in your extension's panel.

- Never on page load, on navigation, on a timer, in a background tab, or "silently" to collect data about which codes work.
- Never from a server, a crawler or a headless browser pointed at other people's shops.
- Tell the shopper what is happening while it runs (`onProgress` exists for this) and let them stop it (`signal`).

The API enforces the acknowledgement: `tryCodes` throws unless you pass `{ userInitiated: true }`, and it refuses more than `maxCodes` codes (default 10) with a pause between attempts (default 500 ms). Those limits are there so one click cannot turn into a burst of requests against a shop.

The read-only finders (`findCouponInput`, `findCouponToggle`, `findApplyButton`, `readTotal`, `inspectCheckout`) change nothing on the page and can run whenever you like.

### 2. Shops' terms may forbid automated code testing

Some stores' terms of service prohibit automated interaction with their checkout, or prohibit testing codes the shopper was not personally given. Some affiliate networks and merchant programmes also restrict what a coupon extension may do at checkout. **Whether you may use this on a given shop is your responsibility to check.** Keep a way to turn the feature off per shop, and honour requests from merchants who ask you to.

### 3. Only try codes you are allowed to offer

Do not try codes that are single-use, tied to one customer, staff-only, or obtained from somewhere they were not meant to be shared. Never generate or guess codes.

### 4. It never completes a purchase

The library only types into the coupon field and clicks that field's Apply button, or sends an Enter key event to the field. It does not click order, payment, navigation or removal buttons, and you must not extend it to do so.

## Install

Not on npm. From a checkout of this repository:

```sh
npm install
npm run build
npm pack   # produces a tarball you can install into your extension project
```

## Quick start: look, don't touch

```ts
import { inspectCheckout } from "@victor-studios/coupon-field-finder";

const { input, toggle, applyButton, total } = inspectCheckout(document);

if (input || toggle) {
  // This page has a coupon box. Show your panel; do nothing else yet.
  console.log("coupon field found, order total:", total);
}
```

## A real example: a "Try codes" button in a content script

```ts
import { NoCouponFieldError, tryCodes } from "@victor-studios/coupon-field-finder";

// `codes` are codes your product is allowed to offer for this shop.
// They are shown to the shopper first; nothing runs until the click.
function wireTryButton(button: HTMLButtonElement, codes: string[], status: HTMLElement) {
  let controller: AbortController | null = null;

  button.addEventListener("click", async () => {
    if (controller) {
      controller.abort(); // second click stops the run
      return;
    }
    controller = new AbortController();
    button.textContent = "Stop";
    try {
      const { best, startTotal, finalTotal } = await tryCodes(document, codes, {
        userInitiated: true, // true because we are inside the shopper's click handler
        signal: controller.signal,
        onProgress: (done, total, last) => {
          status.textContent = `Tried ${done} of ${total}: ${last.code} ${last.worked ? "works" : "did not work"}`;
        },
      });
      status.textContent = best
        ? `${best.code} applied. Total went from ${startTotal} to ${finalTotal}.`
        : "None of the codes lowered the total.";
    } catch (error) {
      if (error instanceof NoCouponFieldError) status.textContent = "No coupon box on this page.";
      else if ((error as Error).name === "AbortError") status.textContent = "Stopped.";
      else throw error;
    } finally {
      controller = null;
      button.textContent = "Try codes";
    }
  });
}

wireTryButton(panelButton, ["EXAMPLE10", "EXAMPLE25"], panelStatus);
```

`EXAMPLE10` and `EXAMPLE25` are placeholders, not real codes.

## API

### Finders (read-only)

| Export | Returns |
| --- | --- |
| `findCouponInput(doc)` | The coupon `<input>`, or `null`. |
| `findCouponToggle(doc)` | The control that reveals a collapsed coupon box, or `null`. Call it when `findCouponInput` returned `null`; "Apply coupon" can be a toggle on one page and the apply button on another. |
| `findApplyButton(input)` | The apply button for that input, or `null`. Never a dangerous button. |
| `readTotal(doc, { parsePrice? })` | The order total as a number, or `null`. |
| `inspectCheckout(doc)` | `{ input, toggle, applyButton, total }` in one call. |
| `isDangerousButton(el)` | `true` for buttons that order, pay, navigate or remove. |
| `isVisible(el)`, `describeField(el)` | The helpers the finders use. |
| `LANGUAGES` | The language codes with keyword coverage. |

### `tryCodes(doc, codes, options) → Promise<{ results, best, startTotal, finalTotal }>`

| Option | Default | Meaning |
| --- | --- | --- |
| `userInitiated` | **required**, must be `true` | Your acknowledgement of rule 1. |
| `maxCodes` | `10` | More codes than this throws a `RangeError`. |
| `delayMs` | `500` | Pause between attempts. |
| `waitMs` | `4000` | How long to wait for the total to change after each attempt. |
| `onProgress(done, total, last)` | none | Called after each code. |
| `signal` | none | Aborting it stops the run; the promise rejects with the abort reason. |
| `parsePrice` | built-in | Your own price parser. |

Behaviour worth knowing:

- Duplicate and blank codes are dropped before the limit is checked.
- A code "worked" only if the total ended **below** the starting total.
- If the best code was not the last one tried, it is applied once more at the end. If no code worked, the field is cleared.
- It throws `NoCouponFieldError` when no coupon field is found, even after clicking the toggle.
- Each result has a `message`: the text of a visible message near the coupon field after that attempt ("This code has expired", "Minimum spend not reached"), trimmed and capped at 200 characters, or `null`. It looks within the same five ancestors as the apply-button search for an element with `role="alert"` or `aria-live`, or whose class or id contains `error`, `invalid` or `message`. It only reads the page. The text is whatever the shop shows, so it can be a confirmation as well as a reason for failure.

### Other

`setInputValue(input, value)` sets a value through the prototype setter and fires `input` and `change`, which is what React, Vue and Angular forms listen for. `parsePrice(text)` and `savings(before, after)` are the small price helpers used internally. `savings` throws a `TypeError` unless both arguments are finite numbers. A hyphen or en dash with a space on each side after a word (`Total - $25`) is read as a separator, while `-$5`, `–$5` and `5.00-` are negative.

## How it works

No store list, no selectors, no network requests. Each finder is a keyword heuristic over standard DOM:

1. **Field**: every text input is described by its `name`, `id`, placeholder, ARIA label, `title`, `data-testid` and label text. It is a coupon field if that description (or its class) contains a coupon word in one of the supported languages, and the rest of the description does not say it is something else.
2. **Apply button**: the nearest button, walking up at most five ancestors, whose text starts with an "apply" word. Buttons matching the danger list are removed first. In a small form that holds only the coupon field, the one remaining button is accepted.
3. **Total**: elements whose own text starts with a "total" label, or whose id/class/test id says `order-total`, are candidates. The last one on the page wins, and the last price in its row is the total.

The keyword tables are in [`src/keywords.ts`](src/keywords.ts).

## The fixture suite

[`fixtures/`](fixtures) holds 26 **synthetic** checkout pages, each written by hand for this project. None is copied from, or meant to imitate, a real shop; shop names in them are made up. Every fixture declares what should be found in `<meta name="expect-...">` tags, and `test/fixtures.test.ts` checks each one. Do not add saved or scraped pages from real shops: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Limits

- **Heuristics miss things.** Unusual wording, image-only buttons without labels, and languages not listed above will not be found. `null` is a normal answer.
- **No iframes and no closed shadow roots.** Fields inside a cross-origin payment iframe cannot be reached from the page, by design of the browser. The coupon field, the toggle and the apply button are also found inside **open** shadow roots (searched after the rest of the page, recursively), but closed shadow roots cannot be reached and are skipped. `readTotal` does not search shadow roots.
- **Visibility is approximate.** It checks `hidden`, `display`, `visibility` and closed `<details>`, not layout. An off-screen honeypot field with a coupon-like name could be picked.
- **Totals are read from text.** A total drawn in an image or canvas, or split across oddly nested elements, will not be read. The built-in price parser treats a single separator followed by three digits as a thousands separator.
- **One document.** Multi-step checkouts where the coupon box is on a different step need you to call the finders again on that step.
- **No affiliate logic.** This library does not set, read or change any affiliate click. If your extension earns commission, deciding when it must stand down is a separate job.

## How it compares

We could not find another open-source library that does this. Shopping extensions such as Honey, Karma, Capital One Shopping and Rakuten include coupon-field detection, but their implementations are closed, so we cannot compare accuracy or say how they work. They are maintained by dedicated teams and tested on far more shops than this library has been; assume they find the field in more places.

## Related

[parse-price](https://github.com/victor-studios/parse-price) (parse prices in any locale); [affiliate-stand-down](https://github.com/victor-studios/affiliate-stand-down) (detect affiliate referrals in a browser extension).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE) © Victor Studios

Built by [Victor Studios](https://github.com/victor-studios). Documentation: [victor-studios.github.io/open-source](https://victor-studios.github.io/open-source/packages/coupon-field-finder).
