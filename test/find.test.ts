import { describe, expect, it } from "vitest";
import {
  describeField,
  findApplyButton,
  findCouponInput,
  findCouponToggle,
  inspectCheckout,
  isDangerousButton,
  isVisible,
  parsePrice,
  readTotal,
  savings,
} from "../src/index.js";

function mount(html: string): void {
  document.body.innerHTML = html;
}
const input = (html: string): HTMLInputElement | null => {
  mount(html);
  return findCouponInput(document);
};
const button = (text: string): HTMLElement => {
  const el = document.createElement("button");
  el.textContent = text;
  return el;
};

describe("findCouponInput", () => {
  it.each([
    ['<input name="promoCode">', "name"],
    ['<input id="discount-code">', "id"],
    ['<input placeholder="Voucher">', "placeholder"],
    ['<input aria-label="Coupon code">', "aria-label"],
    ['<input title="Enter offer code">', "title"],
    ['<input data-testid="redeem-input">', "data-testid"],
    ['<input class="coupon-field">', "class"],
    ['<label for="a">Gift code</label><input id="a">', "label for"],
    ["<label>Promo <input></label>", "wrapping label"],
    ['<span id="l">Discount code</span><input aria-labelledby="l">', "aria-labelledby"],
    ['<input type="search" name="coupon">', "type=search"],
    ['<input type="TEXT" name="coupon">', "uppercase type"],
  ])("recognises a field by its %s", (html) => {
    expect(input(html)).not.toBeNull();
  });

  it.each([
    ["Gutscheincode", "de"],
    ["Rabattcode", "de"],
    ["Code promo", "fr"],
    ["Code de réduction", "fr"],
    ["Cupón", "es"],
    ["Código de descuento", "es"],
    ["Cupom", "pt"],
    ["Codice sconto", "it"],
    ["Kortingscode", "nl"],
    ["Rabattkod", "sv"],
    ["Rabatkode", "da"],
    ["Rabattkode", "no"],
    ["Alennuskoodi", "fi"],
    ["Alennuskoodi tai lahjakortti", "fi"],
    ["Kampanjakoodi", "fi"],
    ["Lahjakortti", "fi"],
    ["Kupongin koodi", "fi"],
    ["Kod rabatowy", "pl"],
    ["indirim kodu", "tr"],
  ])("recognises the label %s (%s)", (label) => {
    expect(input(`<label for="x">${label}</label><input id="x">`)?.id).toBe("x");
  });

  it.each([
    '<input name="email" placeholder="Email for discount offers">',
    '<input name="zip" placeholder="ZIP for promo eligibility">',
    '<input name="coupon_holder_name">',
    '<input type="search" placeholder="Search vouchers">',
    '<input name="phone" aria-label="Phone for discount alerts">',
    '<input name="card_number" title="Card number (no coupon needed)">',
    '<input name="gift_message" placeholder="Gift message">',
    '<input name="plz" placeholder="PLZ für Gutschein">',
    '<input name="postinumero" class="coupon-area">',
    '<input name="email" aria-label="Sähköposti (alennuskoodit)">',
    '<input name="shipping_city" placeholder="City (discount zones)">',
    '<input name="password" placeholder="Password for your discount account">',
    '<input type="email" name="coupon">',
    '<input type="number" name="coupon">',
    '<input type="checkbox" name="coupon">',
    '<input type="hidden" name="coupon">',
    '<input type="password" name="coupon">',
    '<input name="coupon" disabled>',
    '<input name="coupon" readonly>',
    '<input name="coupon" hidden>',
    '<input name="coupon" style="display:none">',
    '<input name="coupon" style="visibility:hidden">',
    '<div style="display:none"><div><input name="coupon"></div></div>',
    '<details><summary>Offers</summary><input name="coupon"></details>',
    '<textarea name="coupon"></textarea>',
    '<input name="quantity">',
    "<input>",
  ])("skips %s", (html) => {
    expect(input(html)).toBeNull();
  });

  it("does not let the word PIN hide inside other words", () => {
    expect(input('<input name="coupon" data-testid="shipping-coupon">')).not.toBeNull();
    expect(input('<input name="coupon" placeholder="Coupon PIN">')).toBeNull();
  });

  it("returns the first matching field in document order", () => {
    expect(input('<input id="one" name="coupon"><input id="two" name="promo">')?.id).toBe("one");
  });

  it("finds a field inside an open details element", () => {
    expect(input('<details open><summary>Offers</summary><input name="coupon"></details>')).not.toBeNull();
  });
});

describe("findCouponToggle", () => {
  it.each([
    "<button>Have a promo code?</button>",
    "<button>Add a discount code</button>",
    '<a href="#">Add promo code</a>',
    '<a href="javascript:void(0)">Enter a voucher</a>',
    "<a>Gift card or discount code</a>",
    "<details><summary>Coupon code</summary><input name=coupon></details>",
    '<div role="button">Apply a coupon</div>',
    '<label for="hidden-field">Promo code</label><input id="hidden-field" name="promo" hidden>',
    "<button>Gutschein einlösen</button>",
    "<button>Vous avez un code promo ?</button>",
    "<button>¿Tienes un cupón?</button>",
    "<button>Hai un codice sconto?</button>",
    "<button>Kortingscode toevoegen</button>",
    "<button>Har du en rabattkod?</button>",
    "<button>Masz kod rabatowy?</button>",
    "<button>Onko sinulla kuponki?</button>",
    '<a href="#">Paina tästä ja kirjoita kuponkikoodi</a>',
    "<button>Alennuskoodi tai lahjakortti</button>",
  ])("finds %s", (html) => {
    mount(html);
    expect(findCouponToggle(document)).not.toBeNull();
  });

  it.each([
    '<a href="/promo-codes">Promo codes</a>',
    '<a href="https://shop.example/vouchers">Voucher codes</a>',
    "<button hidden>Have a promo code?</button>",
    '<button style="display:none">Have a promo code?</button>',
    "<p>Have a promo code? Enter it at checkout.</p>",
    "<button>Continue without a promo code</button>",
    "<button>Remove promo code</button>",
    "<button>Subscribe</button>",
    `<button>${"We sometimes send a promo code to subscribers. ".repeat(3)}</button>`,
    '<label for="shown">Promo code</label><input id="shown" name="promo">',
    "<label>Promo code <input></label>",
  ])("ignores %s", (html) => {
    mount(html);
    expect(findCouponToggle(document)).toBeNull();
  });
});

describe("findApplyButton", () => {
  const apply = (html: string): string | null => {
    mount(html);
    const field = document.querySelector<HTMLInputElement>("#c");
    if (!field) throw new Error("test markup needs #c");
    return findApplyButton(field)?.id ?? null;
  };

  it("finds a sibling button by its text", () => {
    expect(apply('<div><input id="c"><button id="b">Apply</button></div>')).toBe("b");
    expect(apply('<div><input id="c"><button id="b">  Redeem code </button></div>')).toBe("b");
    expect(apply('<div><input id="c"><input id="b" type="submit" value="Apply"></div>')).toBe("b");
    expect(apply('<div><input id="c"><input id="b" type="button" value="OK"></div>')).toBe("b");
    expect(apply('<div><input id="c"><span id="b" role="button">Use</span></div>')).toBe("b");
    expect(apply('<div><input id="c"><button id="b" aria-label="Apply code"><i></i></button></div>')).toBe(
      "b",
    );
  });

  it.each([
    "Einlösen",
    "Anwenden",
    "Appliquer",
    "Valider",
    "Aplicar",
    "Canjear",
    "Applica",
    "Applicare",
    "Toepassen",
    "Använd",
    "Anvend",
    "Bruk",
    "Zastosuj",
    "Uygula",
    "Käytä",
    "Käytä kuponki",
    "Ota käyttöön",
    "Lunasta",
  ])("recognises %s", (text) => {
    expect(apply(`<div><input id="c"><button id="b">${text}</button></div>`)).toBe("b");
  });

  it("looks further up when the nearest container has no button", () => {
    expect(
      apply(
        '<section><div><div><input id="c"></div></div><div><button id="b">Apply</button></div></section>',
      ),
    ).toBe("b");
  });

  it("prefers the nearest apply button", () => {
    expect(
      apply(
        '<div><button id="far">Apply</button><div><input id="c"><button id="near">Apply</button></div></div>',
      ),
    ).toBe("near");
  });

  it("gives up after five levels", () => {
    expect(
      apply(
        '<div><button id="b">Apply</button><div><div><div><div><div><input id="c"></div></div></div></div></div></div>',
      ),
    ).toBeNull();
  });

  it("uses the only button of a small coupon form even without a known word", () => {
    expect(apply('<form><input id="c"><button id="b">→</button></form>')).toBe("b");
    expect(
      apply('<form><input id="c"><input type="hidden" name="t"><button id="b">Send it</button></form>'),
    ).toBe("b");
  });

  it("does not guess in a larger form", () => {
    expect(
      apply(
        '<form><input id="c"><input name="email"><input name="zip"><button id="b">Send it</button></form>',
      ),
    ).toBeNull();
    expect(
      apply('<form><input id="c"><button id="a">One</button><button id="b">Two</button></form>'),
    ).toBeNull();
  });

  it.each([
    "Place order",
    "Place your order",
    "Submit order",
    "Complete purchase",
    "Confirm and pay",
    "Pay now",
    "Pay $58.00",
    "Buy now",
    "Checkout",
    "Check out",
    "Proceed to checkout",
    "Continue",
    "Add to cart",
    "Add to bag",
    "Add to basket",
    "Go to checkout",
    "Remove",
    "Cancel",
    "Sign in",
    "Subscribe",
    "Jetzt kaufen",
    "Zahlungspflichtig bestellen",
    "Zur Kasse",
    "Commander",
    "Payer",
    "Ajouter au panier",
    "Comprar",
    "Finalizar compra",
    "Añadir al carrito",
    "Acquista ora",
    "Aggiungi al carrello",
    "Afrekenen",
    "Bestelling plaatsen",
    "Slutför köp",
    "Gennemfør køb",
    "Fullfør kjøp",
    "Zamawiam i płacę",
    "Dodaj do koszyka",
    "Siparişi tamamla",
    "Sepete ekle",
    "Lähetä tilaus",
    "Tee tilaus",
    "Maksa",
    "Maksa tilaus",
    "Osta heti",
    "Kassa",
    "Siirry kassalle",
    "Jatka",
    "Jatka ostoksia",
    "Lisää ostoskoriin",
    "Poista",
  ])("never returns a button that says %s", (text) => {
    expect(isDangerousButton(button(text))).toBe(true);
    expect(apply(`<form><input id="c"><button id="b">${text}</button></form>`)).toBeNull();
    expect(apply(`<div><input id="c"><button id="b">${text}</button></div>`)).toBeNull();
  });

  it.each([
    "Apply",
    "Apply coupon",
    "Redeem",
    "Use code",
    "Add",
    "OK",
    "Einlösen",
    "Appliquer",
    "Zastosuj",
    "Käytä",
    "Lunasta",
  ])("does not treat %s as dangerous", (text) => {
    expect(isDangerousButton(button(text))).toBe(false);
  });

  it("skips disabled and hidden buttons", () => {
    expect(
      apply('<div><input id="c"><button id="x" disabled>Apply</button><button id="b">Apply</button></div>'),
    ).toBe("b");
    expect(
      apply('<div><input id="c"><button id="x" hidden>Apply</button><button id="b">Apply</button></div>'),
    ).toBe("b");
  });
});

describe("readTotal", () => {
  const total = (html: string): number | null => {
    mount(html);
    return readTotal(document);
  };

  it.each([
    ["<p>Total $125.00</p>", 125],
    ["<p>Total: $1,234.56</p>", 1234.56],
    ["<p>Order total <b>£99</b></p>", 99],
    ["<p>Grand Total</p><p>ignored</p>", null],
    ["<div><span>Grand total</span><span>€ 1.234,56</span></div>", 1234.56],
    ["<div><span>Estimated total</span><span>$10.00</span></div>", 10],
    ["<div><span>Your total</span><span>$10.00</span></div>", 10],
    ["<div><span>Amount due</span><span>CHF 1'234.50</span></div>", 1234.5],
    ["<div><span>To pay</span><span>₹1,23,456.00</span></div>", 123456],
    ["<div><span>Gesamtsumme</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Gesamtbetrag</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Summe</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Zu zahlen</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Montant total</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Importe total</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Valor total</span><span>R$ 19,99</span></div>", 19.99],
    ["<div><span>Totale</span><span>19,99 €</span></div>", 19.99],
    ["<div><span>Totaalbedrag</span><span>€ 19,99</span></div>", 19.99],
    ["<div><span>Te betalen</span><span>€ 19,99</span></div>", 19.99],
    ["<div><span>Att betala</span><span>199 kr</span></div>", 199],
    ["<div><span>Summa</span><span>199 kr</span></div>", 199],
    ["<div><span>I alt</span><span>199,00 kr.</span></div>", 199],
    ["<div><span>Do zapłaty</span><span>199,00 zł</span></div>", 199],
    ["<div><span>Łącznie</span><span>199,00 zł</span></div>", 199],
    ["<div><span>Genel toplam</span><span>199,00 TL</span></div>", 199],
    ["<div><span>Yhteensä</span><span>54,90 €</span></div>", 54.9],
    ["<div><span>Arvioitu kokonaishinta</span><span>54,90 €</span></div>", 54.9],
    ['<div><span>Sum</span><span id="order-total">$7.00</span></div>', 7],
    ['<div class="cart-total">$8.00</div>', 8],
    ['<div data-testid="grandTotal">$9.00</div>', 9],
  ] as const)("total row %#", (html, expected) => {
    expect(total(html), html).toBe(expected);
  });

  it.each([
    "<p>Subtotal $120.00</p>",
    "<p>Zwischensumme 120,00 €</p>",
    "<p>Sous-total 120,00 €</p>",
    "<p>Subtotaal € 120,00</p>",
    "<p>Välisumma 49,00 €</p>",
    "<p>Total savings $20.00</p>",
    "<p>Total discount -$20.00</p>",
    "<p>Total items: 3</p>",
    "<p>Total tax $4.00</p>",
    "<p>We sold a total of 400 jackets.</p>",
    "<p hidden>Total $5.00</p>",
    '<p style="display:none">Total $5.00</p>',
    "<p>Total</p>",
    "<script>var label = 'Total $5.00';</script>",
    "<p>No prices here</p>",
  ])("finds no total in %s", (html) => {
    expect(total(html)).toBeNull();
  });

  it("takes the last total row and the last price in it", () => {
    expect(total("<p>Total $40.00</p><p>Subtotal $130.00</p><p>Order total <s>$130.00</s> $125.00</p>")).toBe(
      125,
    );
  });

  it("climbs at most three levels to find the amount", () => {
    expect(total("<div><div><span>Total</span></div><b>$5.00</b></div>")).toBe(5);
    expect(total("<div><div><div><span>Total</span></div></div><b>$5.00</b></div>")).toBeNull();
  });

  it("does not read a spaced hyphen between a label and the amount as a minus", () => {
    mount('<div class="row">Order total - $25.00</div>');
    expect(readTotal(document)).toBe(25);
    expect(parsePrice("Total - 25,00 €")).toBe(25);
    expect(parsePrice("Discount: -$5.00")).toBe(-5);
    expect(parsePrice("-$5.00")).toBe(-5);
  });

  it("reads an en dash before, or a minus after, an amount as negative; ranges are not", () => {
    expect(parsePrice("\u2013$5.00")).toBe(-5);
    expect(parsePrice("5.00-")).toBe(-5);
    expect(parsePrice("12,50\u2212")).toBe(-12.5);
    expect(parsePrice("Total \u2013 $25.00")).toBe(25);
    expect(parsePrice("5.00-10.00")).toBe(5);
    mount('<div class="row">Order total 5.00-</div>');
    expect(readTotal(document)).toBe(-5);
  });

  it("savings throws a TypeError unless both arguments are finite numbers", () => {
    expect(() => savings(Number.NaN, 1)).toThrow(TypeError);
    expect(() => savings(1, Number.POSITIVE_INFINITY)).toThrow(TypeError);
    expect(() => savings(null as unknown as number, 1)).toThrow(TypeError);
  });

  it("uses a custom parser when given", () => {
    mount("<p>Total 12 credits</p>");
    expect(readTotal(document, { parsePrice: (text) => (text.includes("12") ? 1200 : null) })).toBe(1200);
  });
});

describe("inspectCheckout", () => {
  it("reports everything it can see", () => {
    mount('<label for="c">Coupon</label><input id="c"><button id="b">Apply</button><p>Total $20.00</p>');
    const parts = inspectCheckout(document);
    expect(parts.input?.id).toBe("c");
    expect(parts.applyButton?.id).toBe("b");
    expect(parts.toggle).toBeNull();
    expect(parts.total).toBe(20);
  });

  it("reports the toggle when the field is collapsed, and nothing on an unrelated page", () => {
    mount('<button id="t">Have a promo code?</button><div hidden><input name="coupon"></div>');
    expect(inspectCheckout(document)).toMatchObject({ input: null, applyButton: null, total: null });
    expect(inspectCheckout(document).toggle?.id).toBe("t");
    mount("<h1>About us</h1>");
    expect(inspectCheckout(document)).toEqual({ input: null, toggle: null, applyButton: null, total: null });
  });
});

describe("helpers", () => {
  it("describeField joins every naming source", () => {
    mount(
      '<span id="l1">Alpha</span><label for="f">Beta</label><label>Gamma <input id="f" name="n" placeholder="p" aria-label="a" title="t" autocomplete="off" data-testid="d" aria-labelledby="l1"></label>',
    );
    const text = describeField(document.getElementById("f") as HTMLElement);
    for (const part of ["n", "f", "p", "a", "t", "off", "d", "Alpha", "Beta", "Gamma"])
      expect(text).toContain(part);
  });

  it("isVisible handles hidden ancestors and closed details", () => {
    mount(
      '<div hidden><b id="a">x</b></div><div style="display:none"><b id="b">x</b></div><details><summary id="s">s</summary><b id="c">x</b></details><b id="d">x</b>',
    );
    const visible = (id: string): boolean => isVisible(document.getElementById(id) as HTMLElement);
    expect([visible("a"), visible("b"), visible("c"), visible("s"), visible("d")]).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
  });

  it("parsePrice and savings cover the formats the total reader needs", () => {
    expect(parsePrice("$1,234.56")).toBe(1234.56);
    expect(parsePrice("1.234,56 €")).toBe(1234.56);
    expect(parsePrice("CHF 1'234.50")).toBe(1234.5);
    expect(parsePrice("₹1,23,456.00")).toBe(123456);
    expect(parsePrice("¥12,800")).toBe(12800);
    expect(parsePrice("-$5.00")).toBe(-5);
    expect(parsePrice("Free")).toBeNull();
    expect(savings(100, 79.99)).toBe(20.01);
    expect(savings(50, 60)).toBe(0);
  });
});

describe("shadow DOM", () => {
  // Built in the test: a custom element that renders its markup into a shadow root.
  const define = (name: string, mode: ShadowRootMode, html: string): void => {
    if (customElements.get(name)) return;
    customElements.define(
      name,
      class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode }).innerHTML = html;
        }
      },
    );
  };
  define(
    "example-coupon-box",
    "open",
    '<label for="sc">Promo code</label><input id="sc"><button id="sb" type="button">Apply</button>',
  );
  define(
    "example-closed-box",
    "closed",
    '<label for="cc">Promo code</label><input id="cc"><button id="cb" type="button">Apply</button>',
  );
  define("example-input-only", "open", '<input id="lone" aria-label="Discount code">');
  define("example-outer", "open", "<div><example-coupon-box></example-coupon-box></div>");
  define("example-toggle", "open", '<button id="st" type="button">Have a promo code?</button>');
  define("example-order-button", "open", '<button id="so" type="submit">Place order</button>');
  define("example-hidden-box", "open", '<input id="hc" name="coupon">');

  const shadowOf = (selector: string): ShadowRoot => {
    const root = document.querySelector(selector)?.shadowRoot;
    if (!root) throw new Error(`no open shadow root on ${selector}`);
    return root;
  };

  it("finds the coupon field and its apply button inside an open shadow root", () => {
    mount('<p>Total $20.00</p><example-coupon-box id="box"></example-coupon-box>');
    const field = findCouponInput(document);
    expect(field).toBe(shadowOf("#box").getElementById("sc"));
    expect(field ? findApplyButton(field)?.id : null).toBe("sb");
    expect(inspectCheckout(document)).toMatchObject({ toggle: null, total: 20 });
  });

  it("reads labels from the field's own shadow root", () => {
    mount("<example-coupon-box></example-coupon-box>");
    const field = findCouponInput(document);
    expect(field ? describeField(field) : "").toContain("Promo code");
  });

  it("searches shadow roots nested inside shadow roots", () => {
    mount('<example-outer id="outer"></example-outer>');
    const inner = shadowOf("#outer").querySelector("example-coupon-box")?.shadowRoot;
    expect(findCouponInput(document)).toBe(inner?.getElementById("sc"));
  });

  it("walks up from a shadow root to its host to find the apply button", () => {
    mount('<div><example-input-only></example-input-only><button id="b">Apply</button></div>');
    const field = findCouponInput(document);
    expect(field?.id).toBe("lone");
    expect(field ? findApplyButton(field)?.id : null).toBe("b");
  });

  it("finds an apply button inside a shadow root next to a light-DOM field", () => {
    define("example-apply", "open", '<button id="sa" type="button">Apply</button>');
    mount('<div><input id="c" name="coupon"><example-apply></example-apply></div>');
    const field = document.getElementById("c") as HTMLInputElement;
    expect(findApplyButton(field)?.id).toBe("sa");
  });

  it("still refuses a dangerous button inside a shadow root", () => {
    mount('<form><input id="c" name="coupon"><example-order-button></example-order-button></form>');
    const field = document.getElementById("c") as HTMLInputElement;
    expect(findApplyButton(field)).toBeNull();
  });

  it("finds a toggle inside an open shadow root", () => {
    mount("<example-toggle></example-toggle>");
    expect(findCouponToggle(document)?.id).toBe("st");
  });

  it("prefers a light-DOM field over one in a shadow root", () => {
    mount('<example-coupon-box></example-coupon-box><input id="light" name="coupon">');
    expect(findCouponInput(document)?.id).toBe("light");
  });

  it("treats a field as hidden when its shadow host is hidden", () => {
    mount("<div hidden><example-hidden-box></example-hidden-box></div>");
    expect(findCouponInput(document)).toBeNull();
  });

  it("skips closed shadow roots without throwing", () => {
    mount("<example-closed-box></example-closed-box>");
    expect(() => inspectCheckout(document)).not.toThrow();
    expect(findCouponInput(document)).toBeNull();
    expect(findCouponToggle(document)).toBeNull();
  });
});
