import { describe, expect, it } from "vitest";
import {
  findApplyButton,
  findCouponInput,
  findCouponToggle,
  inspectCheckout,
  isDangerousButton,
  LANGUAGES,
  readTotal,
} from "../src/index.js";
import { listFixtures, loadFixture } from "./helpers.js";

const fixtures = listFixtures();
const idOf = (el: Element | null): string => (el ? `#${el.id}` : "none");

describe("fixture suite", () => {
  it("has a fixture for every supported language", () => {
    const covered = new Set(fixtures.map((f) => f.lang.slice(0, 2)).map((l) => (l === "nb" ? "no" : l)));
    expect([...LANGUAGES].filter((l) => !covered.has(l))).toEqual([]);
    expect(fixtures.length).toBeGreaterThanOrEqual(25);
  });

  it("marks every fixture as synthetic and keeps scripts out", () => {
    for (const f of fixtures) {
      expect(f.html, f.name).toContain("Synthetic fixture, written by hand");
      expect(f.html.toLowerCase(), f.name).not.toContain("<script");
    }
  });

  describe.each(fixtures)("$name", (fixture) => {
    it("finds the coupon field", () => {
      const expected = loadFixture(fixture);
      expect(idOf(findCouponInput(document))).toBe(expected.input);
    });

    it("finds the apply button", () => {
      const expected = loadFixture(fixture);
      const input = findCouponInput(document);
      expect(idOf(input ? findApplyButton(input) : null)).toBe(expected.apply);
    });

    it("finds the toggle only when the field is not showing", () => {
      const expected = loadFixture(fixture);
      expect(idOf(inspectCheckout(document).toggle)).toBe(expected.toggle);
    });

    it("reads the order total", () => {
      const expected = loadFixture(fixture);
      expect(readTotal(document)).toBe(expected.total === "none" ? null : Number(expected.total));
    });

    it("never offers an order, payment or navigation button", () => {
      loadFixture(fixture);
      const input = findCouponInput(document);
      const apply = input ? findApplyButton(input) : null;
      if (apply) expect(isDangerousButton(apply)).toBe(false);
      const toggle = findCouponToggle(document);
      if (toggle) expect(isDangerousButton(toggle)).toBe(false);
    });

    it("does not change the page", () => {
      loadFixture(fixture);
      const before = document.documentElement.outerHTML;
      inspectCheckout(document);
      expect(document.documentElement.outerHTML).toBe(before);
    });
  });
});
