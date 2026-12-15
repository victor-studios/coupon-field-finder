# Contributing

Thanks for helping. The most useful contributions are **new synthetic fixtures** for layouts the finders miss, keyword additions for more languages, and bug reports with a minimal HTML snippet.

Please read the [Rules of use](README.md#rules-of-use) first. Changes that weaken them (removing the `userInitiated` check, raising the default limits, clicking order or payment buttons, running in the background) will not be merged.

## Setup

```sh
git clone https://github.com/victor-studios/coupon-field-finder.git
cd coupon-field-finder
npm install
npm test
```

Before you open a pull request, run what CI runs:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run format` fixes formatting. Tests run in [happy-dom](https://github.com/capricorn86/happy-dom); no browser is needed.

## Fixtures: synthetic only

Every file in `fixtures/` is written by hand. **Do not save, scrape, copy or lightly edit HTML from a real shop**, and do not reproduce a real shop's class names, IDs, copy text or branding. Real pages are other people's copyrighted work, often contain personal data, and would turn this repository into a catalogue of specific shops' checkouts, which it must not be.

If a real page is not handled, describe the *pattern* and write a fresh fixture that shows it. For example: "the coupon field is inside the order form, and the apply control is a `div[role=button]` with only an icon and an `aria-label`".

To add a fixture:

1. Copy an existing file in `fixtures/` to a new numbered name, e.g. `26-en-icon-button.html`. Keep the first-line comment that marks it as synthetic.
2. Use made-up shop names ("Example Outfitters"), `example.com` style URLs, and invented prices. Codes in tests are placeholders such as `EXAMPLE10`.
3. Give the elements you expect to be found an `id`, and declare the expectations in the `<head>`:

   ```html
   <meta name="expect-input" content="#coupon">
   <meta name="expect-apply" content="#coupon-apply">
   <meta name="expect-toggle" content="none">
   <meta name="expect-total" content="125.5">
   ```

   Use `none` when nothing should be found. `expect-toggle` is what `inspectCheckout` reports, so it is `none` whenever the field itself is visible.
4. Run `npm test`. `test/fixtures.test.ts` picks the file up automatically and also checks that nothing dangerous is offered and that the page is not modified.

Fixtures must not contain `<script>` tags. Behaviour (a total that changes when a code is applied) belongs in `mountShop()` in `test/helpers.ts`.

## Adding a language or a keyword

The tables are in [`src/keywords.ts`](src/keywords.ts): coupon words, other-field words, toggle phrases, apply words, danger phrases and total labels.

1. Add the words to each table that applies. A new language needs at least coupon words, apply words, **danger phrases** and total labels. The danger list matters most: check how "place order", "pay", "buy", "continue", "add to cart" and "remove" are written.
2. `\b` in JavaScript regular expressions only understands ASCII letters. Do not put `\b` next to an accented letter; look at how existing entries handle it.
3. Add a fixture in that language (see above) and rows to the tables in `test/find.test.ts`.
4. Say in the pull request how you know the wording: you are a native speaker, or you link public pages (documentation, a style guide) that use it. Do not paste real shop HTML.

Keep words specific. A short or common word in the coupon table makes ordinary fields look like coupon fields; a short word in the apply table makes ordinary buttons look like apply buttons.

## Code changes

- TypeScript strict, no runtime dependencies, standard DOM APIs only (the code must run in content scripts on any site).
- No store lists, per-store selectors, network requests, analytics or affiliate logic. This library looks at one document and nothing else.
- Every behaviour change needs a test. Changes to `findApplyButton` need a test showing a dangerous button is still refused.
- Add a line under "Unreleased" in `CHANGELOG.md`.

By contributing you agree that your contribution is licensed under the MIT licence of this project. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Response times

This project is maintained by a small team. We read every issue and pull request, but replies are best effort and can take a few days. Small, focused pull requests with a test are the quickest to review and merge. For a security problem, follow [SECURITY.md](SECURITY.md) instead of opening an issue.
