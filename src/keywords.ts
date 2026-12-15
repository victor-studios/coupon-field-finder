/**
 * The words the heuristics look for, by language. To add a language, add a
 * line to each table and a fixture under `fixtures/`; see CONTRIBUTING.md.
 *
 * Notes for editors:
 * - Everything is matched case-insensitively.
 * - JavaScript's `\b` only understands ASCII letters, so the patterns below
 *   never rely on a word boundary next to an accented letter.
 */

function union(table: Record<string, readonly string[]>): string {
  return Object.values(table)
    .flat()
    .sort((a, b) => b.length - a.length)
    .join("|");
}

/** Words that mark a field as a coupon field (in its name, id, placeholder, label, ...). */
const COUPON_WORDS: Record<string, readonly string[]> = {
  en: ["coupon", "promo", "discount", "voucher", "gift.?code", "offer.?code", "redeem", "reduction"],
  de: ["gutschein", "rabatt", "aktionscode"],
  fr: ["code.?promo", "réduction", "bon d'achat", "code avantage"],
  es: ["cupón", "cupon", "descuento", "código promocional"],
  pt: ["cupom", "cupão", "desconto"],
  it: ["sconto", "buono"],
  nl: ["korting", "actiecode"],
  sv: ["rabattkod", "kampanjkod"],
  da: ["rabatkode"],
  no: ["rabattkode"],
  fi: ["alennuskoodi", "kampanjakoodi", "lahjakortti"],
  pl: ["rabat", "kupon"],
  tr: ["indirim", "kupon"],
};

/** Words that mean the field is something else, even if a coupon word also appears nearby. */
const OTHER_FIELD_WORDS: Record<string, readonly string[]> = {
  en: [
    "e-?mail",
    "zip",
    "postal",
    "post.?code",
    "card.?number",
    "cvv",
    "cvc",
    "phone",
    "search",
    "name",
    "address",
    "city",
    "\\bpin\\b",
    "password",
    "gift.?message",
  ],
  de: ["\\bplz\\b", "postleitzahl", "telefon", "suche", "adresse", "stadt", "passwort"],
  fr: ["code postal", "téléphone", "recherche", "\\bnom\\b", "ville", "mot de passe"],
  es: ["código postal", "teléfono", "buscar", "nombre", "dirección", "ciudad", "contraseña"],
  pt: ["\\bcep\\b", "telefone", "pesquisa", "\\bnome\\b", "endereço", "cidade", "senha"],
  it: ["\\bcap\\b", "telefono", "\\bcerca\\b", "indirizzo", "città"],
  nl: ["telefoon", "zoeken", "\\bnaam\\b", "\\badres\\b", "\\bstad\\b", "wachtwoord"],
  fi: [
    "postinumero",
    "postitoimipaikka",
    "paikkakunta",
    "kaupunki",
    "sähköposti",
    "puhelin",
    "osoite",
    "etunimi",
    "sukunimi",
    "salasana",
    "\\bhae\\b",
  ],
};

/** Text of the link or button that reveals a collapsed coupon box. */
const TOGGLE_PHRASES: Record<string, readonly string[]> = {
  en: [
    "(promo|coupon|discount|voucher|gift)\\s*code",
    "have a (promo|coupon|discount)?\\s*code",
    "add (a )?(promo|discount|coupon)? ?code",
    "gift card or (promo|discount) code",
    "(add|apply|enter|use) (a )?(coupon|voucher)",
  ],
  de: ["gutschein(code)?", "rabattcode", "aktionscode"],
  fr: ["code promo", "code de réduction", "bon de réduction"],
  es: ["cupón", "código (promocional|de descuento)"],
  pt: ["cupom", "cupão", "código (promocional|de desconto)"],
  it: ["codice (sconto|promozionale)", "buono sconto"],
  nl: ["kortingscode", "actiecode"],
  sv: ["rabattkod", "kampanjkod"],
  da: ["rabatkode"],
  no: ["rabattkode"],
  fi: ["alennuskoodi", "kampanjakoodi", "kuponkikoodi", "lahjakortti"],
  pl: ["kod rabatowy", "kupon"],
  tr: ["indirim kodu", "kupon kodu"],
};

/** How an Apply button's text starts. */
const APPLY_WORDS: Record<string, readonly string[]> = {
  en: ["apply", "redeem", "use", "add", "submit", "ok", "go"],
  de: ["einlösen", "anwenden", "hinzufügen", "übernehmen"],
  fr: ["appliquer", "valider", "ajouter", "utiliser"],
  es: ["aplicar", "canjear", "añadir", "usar"],
  pt: ["aplicar", "adicionar", "resgatar"],
  it: ["applicare", "applica", "usa", "aggiungi", "riscatta"],
  nl: ["toepassen", "toevoegen", "gebruiken", "verzilveren"],
  sv: ["använd", "lägg till", "lös in"],
  da: ["anvend", "tilføj", "indløs"],
  no: ["bruk", "legg til", "løs inn"],
  fi: ["käytä", "ota käyttöön", "lunasta", "lisää"],
  pl: ["zastosuj", "użyj", "dodaj", "aktywuj"],
  tr: ["uygula", "kullan", "ekle"],
};

/**
 * Buttons that must never be clicked: they place the order, pay, or leave the
 * page. Checked before anything else, so "Add to cart" is not mistaken for "Add".
 */
const DANGER_PHRASES: Record<string, readonly string[]> = {
  en: [
    "place (your |my )?order",
    "submit (your |my )?order",
    "complete (your |my )?(order|purchase)",
    "confirm (your |my )?(order|purchase|payment|and pay)",
    "pay\\b",
    "buy\\b",
    "purchase",
    "check\\s?out",
    "continue",
    "proceed",
    "add to (cart|bag|basket)",
    "go to",
    "sign (in|up)",
    "log ?in",
    "subscribe",
    "remove",
    "delete",
    "cancel",
  ],
  de: [
    "kaufen",
    "bestell",
    "bezahlen",
    "zahlungspflichtig",
    "zur kasse",
    "weiter",
    "in den warenkorb",
    "entfernen",
  ],
  fr: ["commander", "payer", "acheter", "passer la commande", "continuer", "ajouter au panier", "supprimer"],
  es: [
    "comprar",
    "pagar",
    "realizar (el )?pedido",
    "finalizar",
    "continuar",
    "añadir (al|a la) (carrito|cesta)",
    "eliminar",
  ],
  pt: ["comprar", "pagar", "finalizar", "concluir", "continuar", "adicionar ao carrinho", "remover"],
  it: ["acquista", "paga", "ordina", "conferma", "continua", "aggiungi al carrello", "rimuovi"],
  nl: ["bestel", "betalen", "afrekenen", "kopen", "doorgaan", "verder", "in winkelwagen", "verwijder"],
  sv: ["köp", "betala", "slutför", "fortsätt", "lägg i varukorg", "ta bort"],
  da: ["køb", "betal", "gennemfør", "fortsæt", "læg i kurv", "fjern"],
  no: ["kjøp", "betal", "fullfør", "fortsett", "legg i handlekurv", "fjern"],
  fi: ["tilaus", "maksa", "\\bosta", "kassa", "jatka", "lisää ostoskoriin", "poista"],
  pl: ["kupuj", "kup\\b", "zamawiam", "zamów", "zapłać", "dalej", "dodaj do koszyka", "usuń"],
  tr: ["satın al", "öde", "siparişi", "devam", "sepete ekle", "kaldır"],
};

/** How the label of the order-total row starts. "Subtotal" and friends deliberately do not match. */
const TOTAL_LABELS: Record<string, readonly string[]> = {
  en: ["(order\\s+|grand\\s+|estimated\\s+|your\\s+)?total\\b", "amount\\s+due", "to\\s+pay\\b"],
  de: ["gesamtsumme", "gesamtbetrag", "gesamtpreis", "gesamt\\b", "summe\\b", "endsumme", "zu zahlen"],
  fr: ["montant total", "total à payer", "total ttc"],
  es: ["importe total", "total a pagar"],
  pt: ["valor total", "total a pagar"],
  it: ["totale\\b", "importo totale"],
  nl: ["totaal\\b", "totaalbedrag", "te betalen"],
  sv: ["totalt\\b", "summa\\b", "att betala"],
  da: ["i alt\\b", "samlet pris"],
  no: ["totalt\\b", "sum\\b", "å betale"],
  fi: ["yhteensä", "(arvioitu\\s+)?kokonaishinta"],
  pl: ["razem\\b", "suma\\b", "łącznie", "do zapłaty"],
  tr: ["genel toplam", "toplam\\b"],
};

export const COUPON_HINT = new RegExp(union(COUPON_WORDS), "i");
export const COUPON_HINT_ALL = new RegExp(union(COUPON_WORDS), "gi");
export const OTHER_FIELD = new RegExp(union(OTHER_FIELD_WORDS), "i");
export const TOGGLE_TEXT = new RegExp(union(TOGGLE_PHRASES), "i");
export const APPLY_TEXT = new RegExp(`^(?:${union(APPLY_WORDS)})(?![a-z])`, "i");
export const DANGER_TEXT = new RegExp(union(DANGER_PHRASES), "i");
export const TOTAL_LABEL = new RegExp(`^\\s*(?:${union(TOTAL_LABELS)})`, "i");
/** Rows that start with "Total" but are not the amount to pay. */
export const NOT_TOTAL_LABEL =
  /^\s*total\s+(savings?|saved|discounts?|items?|tax|vat|weight|quantity|qty|points)\b/i;
/** `id`, `class` and `data-testid` values that mark the order-total element. */
export const TOTAL_ATTRIBUTE = /grand.?total|order.?total|total.?price|cart.?total|total.?amount/i;

/** Languages with keyword coverage, for documentation and tests. */
export const LANGUAGES: readonly string[] = Object.keys(APPLY_WORDS);
