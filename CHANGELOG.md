# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `findCouponInput`, `findCouponToggle` and `findApplyButton` search open shadow roots. The apply-button search walks up from a shadow root to its host. Closed shadow roots are skipped.
- Finnish keyword coverage and a synthetic Finnish fixture.
- `tryCodes` results have a `message` field with the text of a visible error or status message near the coupon field, or `null`.

### Fixed

- `readTotal` and `parsePrice` no longer return a negative total for a row such as `Order total - $25.00` (a spaced hyphen is a separator, not a minus sign).
- `parsePrice` and `readTotal` read an en dash before an amount (`–$5`) and a minus that closes it (`5.00-`) as negative; ranges are not.

### Changed

- `savings()` throws a `TypeError` unless both arguments are finite numbers; it used to return `NaN` or `Infinity`.

## [0.1.0] - 2026-12-15

### Added

- `findCouponInput`, `findCouponToggle`, `findApplyButton`, `readTotal` and `inspectCheckout`: read-only finders with keyword coverage for twelve languages.
- `isDangerousButton`: order, payment, navigation and removal buttons are never returned as the apply button.
- `tryCodes`: tries a short list of codes in the page's own coupon field and leaves the best one applied. Requires `{ userInitiated: true }`, limits the number of codes (default 10) and pauses between attempts (default 500 ms); supports `onProgress` and `signal`.
- `setInputValue`, `parsePrice`, `savings`, `isVisible`, `describeField`.
- A suite of 25 hand-written synthetic checkout fixtures.
