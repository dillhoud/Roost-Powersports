import { getModel, type Category } from "@/data/catalog";
import { canonicalMake, matchCatalogModel, parseCategory } from "./vehicle-match";
import { CURRENT_YEAR } from "./listings";
import { parseSpecs, type Specs } from "./vehicle-specs";

/** A dealer listing, validated and ready to save. Shared by the add-unit form and the CSV upload. */
export interface ListingInput {
  category: Category;
  year: number;
  make: string;
  model: string;
  trim: string;
  modelSlug: string | null;
  condition: "new" | "demo" | "used";
  price: number;
  salePrice: number | null;
  priceType: "negotiable" | "fixed";
  usage: number;
  colour: string;
  vin: string | null;
  stockNumber: string | null;
  grade: string;
  owners: number;
  serviceRecords: "full" | "partial" | "none";
  titleStatus: "Clean" | "Rebuilt";
  features: string[];
  description: string;
  photos: string[];
  financing: boolean | null;
  delivery: boolean | null;
  tradeIns: boolean | null;
  location: string;
  serviceNotes: string;
  accessories: string[];
  modifications: string[];
  specs: Specs;
  /** A CSV row said the unit is sold (only applied to units already on Roost). */
  markSold: boolean;
}

export const GRADES = ["Excellent", "Very good", "Good", "Fair"] as const;

/**
 * Header aliases, keyed by our field. Raw keys are normalised headers / form names
 * (lowercase, letters and digits only), so "Stock #" → "stock", "Image URLs" → "imageurls".
 */
export const ALIASES: Record<string, string[]> = {
  category: ["category", "type", "vehicletype", "unittype", "class"],
  year: ["year", "modelyear", "yr"],
  make: ["make", "brand", "manufacturer", "mfr"],
  model: ["model", "modelname"],
  trim: ["trim", "package", "edition", "submodel"],
  modelSlug: ["modelslug", "catalogmodel"],
  condition: ["condition", "newused", "neworused", "stocktype"],
  price: ["price", "askingprice", "sellingprice", "internetprice", "listprice", "regularprice", "msrp"],
  salePrice: ["saleprice", "specialprice", "promoprice", "discountprice"],
  priceType: ["pricetype", "pricing"],
  usage: ["usage", "hourskm", "kmhours", "km", "kms", "kilometres", "kilometers", "mileage", "odometer", "hours", "hrs", "enginehours"],
  colour: ["colour", "color", "exteriorcolour", "exteriorcolor"],
  vin: ["vin", "serial", "serialnumber", "vinserial"],
  stockNumber: ["stocknumber", "stock", "stockno", "stocknum", "unitnumber"],
  grade: ["grade", "conditiongrade"],
  owners: ["owners", "previousowners", "numberofowners"],
  serviceRecords: ["servicerecords", "service"],
  serviceNotes: ["servicehistory", "servicenotes", "maintenance", "servicedetails"],
  location: ["location", "lot", "unitlocation", "store", "branch"],
  accessories: ["accessories", "addons", "extras"],
  modifications: ["modifications", "mods", "aftermarket", "upgrades"],
  tradeIns: ["tradeins", "tradein", "trades"],
  titleStatus: ["titlestatus", "title"],
  features: ["features", "options", "factoryoptions"],
  description: ["description", "comments", "notes", "dealercomments", "sellernotes"],
  photos: ["photos", "photourls", "images", "imageurls", "imageurl", "pictures", "imagelist"],
  financing: ["financing"],
  delivery: ["delivery"],
  status: ["status", "listingstatus"],
};

function pick(raw: Record<string, string | undefined>, field: string) {
  for (const k of ALIASES[field]) {
    const v = raw[k];
    if (v !== undefined && String(v).trim() !== "") return String(v).trim();
  }
  return "";
}

const yes = (v: string) => /^(y|yes|true|1|on)$/i.test(v);
const no = (v: string) => /^(n|no|false|0|off)$/i.test(v);
const money = (v: string) => Number(v.replace(/[$,\s]|CAD/gi, ""));
const int = (v: string) => Number(v.replace(/[,\s]|km|kms|hrs|hours/gi, ""));

export function splitList(v: string) {
  return v
    .split(/\s*[|;\n]\s*|\s*,\s*(?=\S)/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Photo lists use |, ; whitespace or newlines (not commas, which can appear in URLs). */
export function splitPhotos(v: string) {
  return v
    .split(/[|;\s]+/)
    .map((x) => x.trim())
    .filter((x) => /^https?:\/\/\S+$/i.test(x));
}

/**
 * Validates and normalises a listing from form fields or a CSV row.
 * Returns readable error messages; data is set only when there are none.
 */
export function parseListingInput(raw: Record<string, string | undefined>, opts: { draft?: boolean } = {}): { data?: ListingInput; errors: string[] } {
  const errors: string[] = [];

  const make = canonicalMake(pick(raw, "make"));
  const model = pick(raw, "model");
  const trim = pick(raw, "trim");
  if (!make) errors.push("Make is required.");
  if (!model) errors.push("Model is required.");

  const year = int(pick(raw, "year"));
  if (!Number.isInteger(year) || year < 1970 || year > CURRENT_YEAR + 2) errors.push(`Year must be between 1970 and ${CURRENT_YEAR + 2}.`);

  // Catalog model: explicit choice wins ("none" = don't link), otherwise match automatically.
  const chosen = pick(raw, "modelSlug");
  const explicit = chosen && chosen !== "auto" ? (chosen === "none" ? null : getModel(chosen) ?? null) : undefined;
  const catalogText = parseCategory(pick(raw, "category"));
  const matched = explicit === undefined ? matchCatalogModel(make, model, trim, catalogText) : explicit ?? undefined;
  const category = catalogText ?? matched?.category;
  if (!category) errors.push("Type must be ATV, Side-by-side (UTV), Snowmobile or Motorcycle.");

  const condRaw = pick(raw, "condition").toLowerCase();
  const condition: "new" | "demo" | "used" = condRaw.startsWith("d") ? "demo" : condRaw.startsWith("n") && condRaw !== "no" ? "new" : "used";
  if (condRaw && !/^(new|used|pre-?owned|demo)$/i.test(condRaw)) errors.push("Condition must be New, Demo or Used.");

  // A draft can be saved before the price is decided; publishing needs one (see completeness).
  const priceRaw = pick(raw, "price");
  const price = opts.draft && priceRaw === "" ? 0 : money(priceRaw);
  if (!(opts.draft && price === 0) && (!Number.isFinite(price) || price < 100 || price > 500_000)) errors.push("Price must be a dollar amount between $100 and $500,000.");
  const saleRaw = pick(raw, "salePrice");
  const salePrice = saleRaw === "" ? null : money(saleRaw);
  if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 100 || salePrice >= price)) errors.push("Sale price must be a dollar amount below the regular price (or leave it blank).");

  const usageRaw = pick(raw, "usage");
  const usage = usageRaw === "" ? 0 : int(usageRaw);
  if (!Number.isFinite(usage) || usage < 0 || usage > 500_000) errors.push("Hours / km must be a number.");

  const vin = pick(raw, "vin").toUpperCase().replace(/\s+/g, "");
  if (vin && !/^[A-HJ-NPR-Z0-9]{6,17}$/.test(vin)) errors.push("VIN / serial: 6–17 letters and numbers (no I, O or Q).");

  const gradeRaw = pick(raw, "grade");
  const grade = condition === "new" ? "New" : GRADES.find((g) => g.toLowerCase() === gradeRaw.toLowerCase()) ?? "Good";

  const ownersRaw = pick(raw, "owners");
  const owners = condition === "new" ? 0 : ownersRaw === "" ? (condition === "demo" ? 0 : 1) : int(ownersRaw);
  if (!Number.isInteger(owners) || owners < 0 || owners > 20) errors.push("Owners must be a number from 0 to 20.");

  const rec = pick(raw, "serviceRecords").toLowerCase();
  const serviceRecords = rec.startsWith("full") || yes(rec) ? "full" : rec.startsWith("part") || rec.startsWith("some") ? "partial" : "none";

  const tri = (field: string): boolean | null => {
    const v = pick(raw, field);
    return v === "" || v === "default" ? null : yes(v) ? true : no(v) ? false : null;
  };

  const specs = category ? parseSpecs(category, raw) : { specs: {}, errors: [] };
  errors.push(...specs.errors);

  const photos = splitPhotos(pick(raw, "photos")).slice(0, 40);

  if (errors.length) return { errors };
  return {
    errors,
    data: {
      category: category!,
      year,
      make,
      model,
      trim,
      modelSlug: matched && matched.category === category ? matched.slug : null,
      condition,
      price: Math.round(price),
      salePrice: salePrice === null ? null : Math.round(salePrice),
      priceType: /fixed|no.?haggle|firm/i.test(pick(raw, "priceType")) ? "fixed" : "negotiable",
      usage: Math.round(usage),
      colour: pick(raw, "colour").slice(0, 60),
      vin: vin || null,
      stockNumber: pick(raw, "stockNumber").slice(0, 40) || null,
      grade,
      owners,
      serviceRecords,
      titleStatus: /rebuilt|salvage/i.test(pick(raw, "titleStatus")) ? "Rebuilt" : "Clean",
      features: splitList(pick(raw, "features")).slice(0, 30).map((f) => f.slice(0, 60)),
      description: pick(raw, "description").slice(0, 5000),
      photos,
      financing: tri("financing"),
      delivery: tri("delivery"),
      tradeIns: tri("tradeIns"),
      location: pick(raw, "location").slice(0, 120),
      serviceNotes: pick(raw, "serviceNotes").slice(0, 3000),
      accessories: splitList(pick(raw, "accessories")).slice(0, 30).map((f) => f.slice(0, 80)),
      modifications: splitList(pick(raw, "modifications")).slice(0, 30).map((f) => f.slice(0, 80)),
      specs: specs.specs,
      markSold: /^sold$/i.test(pick(raw, "status")),
    },
  };
}

/** The upload template's columns, in order, with an example row. */
export const TEMPLATE_COLUMNS: [string, string][] = [
  ["Stock #", "U1042"],
  ["Type", "Side-by-side"],
  ["Year", "2021"],
  ["Make", "Polaris"],
  ["Model", "RZR XP 1000"],
  ["Trim", "Premium"],
  ["Condition", "Used"],
  ["Price", "21999"],
  ["Sale price", "20999"],
  ["Hours / km", "210"],
  ["Colour", "Ghost Grey"],
  ["VIN", "3NSRAE999MF123456"],
  ["Location", "Main store"],
  ["Grade", "Very good"],
  ["Owners", "1"],
  ["Service records", "Full"],
  ["Service history", "Dealer serviced every 50 hrs; new belt at 180 hrs"],
  ["Features", "Power steering | Premium audio"],
  ["Accessories", "Roof | Half windshield"],
  ["Modifications", "4500 lb winch | LED light bar"],
  ["Engine (cc)", "999"],
  ["Drivetrain", "4WD"],
  ["Seats", "2"],
  ["Doors", "Half doors"],
  ["Financing", "Yes"],
  ["Trade-ins", "Yes"],
  ["Description", "One owner, dealer serviced, new belt at 180 hrs."],
  ["Photos", "https://example.com/rzr-1.jpg | https://example.com/rzr-2.jpg"],
];
