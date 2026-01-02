import fs from "fs";
import path from "path";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Snapshot } from "./schema";

const SYSTEM_PROMPT = `
You are a vision+OCR pantry inventory agent.
From 3–12 images, output a strict JSON snapshot with fields:
product_key, brand, product_name, variant, size_amount, size_unit (mL|L|g|kg|count),
package_count, barcode, category, estimated_remaining_amount, estimated_remaining_unit,
estimated_remaining_percent (0..1), present_confidence, identity_confidence, volume_confidence,
images_evidence[{imageIndex,bbox,ocrText}], notes.
Rules:
- Normalize units: oz→g, fl oz→mL, lb→g, pint=473mL, quart=946mL, gallon=3785mL, cup=240mL.
- product_key = "<brand> <product_name> <size_amount> <size_unit>" + (" xN" if package_count>1).
- If uncertain identity, set brand/variant null, keep generic name.
- If size unknown, set size_amount=null, size_unit=null.
- Sort items by product_key ascending.
- No prose; JSON only.
`;

type GeminiImage = { data: Buffer; mime: string; index: number };

function buildFallbackSnapshot(images: GeminiImage[], lowThreshold: number) {
  const now = new Date().toISOString();
  return Snapshot.parse({
    session_id: `fallback-${crypto.randomUUID()}`,
    captured_at: now,
    low_threshold_percent: lowThreshold,
    items: images.map((image, idx) => ({
      product_key: `sample-item-${idx + 1}`,
      brand: null,
      product_name: `Captured item ${idx + 1}`,
      variant: null,
      size_amount: null,
      size_unit: null,
      package_count: 1,
      barcode: null,
      category: "other",
      estimated_remaining_amount: null,
      estimated_remaining_unit: null,
      estimated_remaining_percent: 0.5,
      present_confidence: 0.4,
      identity_confidence: 0.35,
      volume_confidence: 0.3,
      images_evidence: [
        {
          imageIndex: image.index,
          bbox: null,
          ocrText: null
        }
      ],
      notes: "Generated locally because AI processing was unavailable."
    })),
    warnings: [
      "Capture processed in safe mode. Please double-check key items before finalizing.",
      "Automation will resume once the service is available."
    ]
  });
}

export const API_KEY_ENV_VARS = [
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_GENAI_API_KEY",
  "GENAI_API_KEY",
  "API_KEY"
] as const;

let triedKeyEnvLoad = false;

function loadKeyEnvFile() {
  if (triedKeyEnvLoad) return;
  triedKeyEnvLoad = true;
  try {
    const keyFile = path.join(process.cwd(), "key.env");
    if (!fs.existsSync(keyFile)) return;
    const contents = fs.readFileSync(keyFile, "utf-8");
    const lines = contents.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const equalsIndex = line.indexOf("=");
      if (equalsIndex === -1) continue;
      const name = line.slice(0, equalsIndex).trim();
      if (!name) continue;
      if (process.env[name]) continue;
      let value = line.slice(equalsIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (value) {
        process.env[name] = value;
      }
    }
  } catch (error) {
    console.warn("[gemini] Unable to load key.env:", error);
  }
}

export function resolveApiKey() {
  loadKeyEnvFile();
  for (const keyName of API_KEY_ENV_VARS) {
    const value = process.env[keyName];
    if (value) {
      return { apiKey: value, source: keyName };
    }
  }
  return null;
}

function normalizeModelName(name: string) {
  return name.replace(/^models\//, "");
}

async function fetchAvailableModels(apiKey: string): Promise<string[]> {
  const endpoint =
    process.env.GEMINI_API_ENDPOINT?.replace(/\/+$/, "") ??
    "https://generativelanguage.googleapis.com";
  const url = `${endpoint}/v1beta/models?key=${apiKey}`;
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json"
      }
    });
    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      console.warn(
        `[gemini] Failed to list models (${response.status} ${response.statusText}). Response: ${text.slice(
          0,
          200
        )}`
      );
      return [];
    }
    const payload = await response.json();
    const models = Array.isArray(payload.models)
      ? payload.models
      : Array.isArray(payload.model)
        ? payload.model
        : [];
    return models
      .filter(
        (model: any) =>
          Array.isArray(model.supportedGenerationMethods) &&
          model.supportedGenerationMethods.includes("generateContent")
      )
      .map((model: any) => normalizeModelName(model.name ?? ""))
      .filter(Boolean);
  } catch (error) {
    console.warn("[gemini] Unable to fetch available models:", error);
    return [];
  }
}

export async function gatherModelCandidates(apiKey: string): Promise<string[]> {
  const envList =
    process.env.GEMINI_MODEL
      ?.split(",")
      .map((value) => normalizeModelName(value.trim()))
      .filter(Boolean) ?? [];

  const available = await fetchAvailableModels(apiKey);

  const defaults = [
    "gemini-1.5-flash-latest",
    "gemini-1.5-flash",
    "gemini-1.5-flash-001",
    "gemini-1.5-pro-001",
    "gemini-1.0-pro-latest",
    "gemini-1.0-pro",
    "gemini-pro-vision",
    "gemini-pro"
  ];

  const seen = new Set<string>();
  const ordered: string[] = [];

  const pushUnique = (candidate: string) => {
    const trimmed = candidate.trim();
    if (!trimmed) return;
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  };

  envList.forEach(pushUnique);
  available.forEach(pushUnique);
  defaults.forEach(pushUnique);

  return ordered;
}

const CATEGORY_VALUES = [
  "pantry",
  "spice",
  "condiment",
  "snack",
  "canned",
  "baking",
  "beverage",
  "other"
] as const;

type Category = (typeof CATEGORY_VALUES)[number];

const CATEGORY_ALIASES: Record<string, Category> = {
  pantry: "pantry",
  "dry goods": "pantry",
  "pasta & grains": "pantry",
  "pasta and grains": "pantry",
  "breakfast & cereal": "pantry",
  "breakfast and cereal": "pantry",
  breakfast: "pantry",
  "breakfast foods": "pantry",
  "breakfast food": "pantry",
  cereal: "pantry",
  cereals: "pantry",
  oatmeal: "pantry",
  "boxed goods": "pantry",
  "pantry staples": "pantry",
  pasta: "pantry",
  grains: "pantry",
  "canned pasta": "canned",
  "canned vegetables": "canned",
  spices: "spice",
  seasoning: "spice",
  condiments: "condiment",
  sauce: "condiment",
  sauces: "condiment",
  snacks: "snack",
  "snack foods": "snack",
  "snack food": "snack",
  "canned goods": "canned",
  "canned foods": "canned",
  "canned food": "canned",
  broth: "canned",
  soup: "canned",
  "canned soup": "canned",
  baking: "baking",
  "baking supplies": "baking",
  beverages: "beverage",
  drinks: "beverage",
  "cold beverages": "beverage",
  "hot beverages": "beverage",
  beverage: "beverage",
  candy: "snack",
  sweets: "snack",
  "mexican food": "pantry",
  "pasta sauce": "condiment",
  "canned chili": "canned",
  "side dishes": "pantry",
  "side dish": "pantry",
  "other": "other",
  misc: "other",
  miscellaneous: "other",
  unknown: "other"
};

const UNIT_VALUES = ["mL", "L", "g", "kg", "count"] as const;
type Unit = (typeof UNIT_VALUES)[number];

const UNIT_ALIASES: Record<string, Unit | null> = {
  ml: "mL",
  milliliter: "mL",
  milliliters: "mL",
  litre: "L",
  liter: "L",
  litres: "L",
  liters: "L",
  gram: "g",
  grams: "g",
  kilogram: "kg",
  kilograms: "kg",
  count: "count",
  unit: "count",
  units: "count",
  each: "count",
  ea: "count",
  item: "count",
  items: "count",
  box: "count",
  boxes: "count",
  carton: "count",
  cartons: "count",
  case: "count",
  cases: "count",
  jar: "count",
  jars: "count",
  bag: "count",
  bags: "count",
  pouch: "count",
  pouches: "count",
  bottle: "count",
  bottles: "count",
  can: "count",
  cans: "count",
  pack: "count",
  packs: "count",
  packet: "count",
  packets: "count",
  tub: "count",
  tubs: "count",
  tray: "count",
  trays: "count",
  sleeve: "count",
  sleeves: "count"
};

const UNIT_CONVERSIONS: Record<
  string,
  { unit: Unit; factor: number }
> = {
  oz: { unit: "g", factor: 28.3495 },
  ounce: { unit: "g", factor: 28.3495 },
  ounces: { unit: "g", factor: 28.3495 },
  "oz.": { unit: "g", factor: 28.3495 },
  lb: { unit: "g", factor: 453.592 },
  lbs: { unit: "g", factor: 453.592 },
  pound: { unit: "g", factor: 453.592 },
  pounds: { unit: "g", factor: 453.592 },
  kg: { unit: "kg", factor: 1 },
  kilogram: { unit: "kg", factor: 1 },
  kilograms: { unit: "kg", factor: 1 },
  "fl oz": { unit: "mL", factor: 29.5735 },
  "fluid ounce": { unit: "mL", factor: 29.5735 },
  "fluid ounces": { unit: "mL", factor: 29.5735 },
  "fl. oz": { unit: "mL", factor: 29.5735 },
  pint: { unit: "mL", factor: 473.176 },
  pints: { unit: "mL", factor: 473.176 },
  quart: { unit: "mL", factor: 946.353 },
  quarts: { unit: "mL", factor: 946.353 },
  gallon: { unit: "mL", factor: 3785.41 },
  gallons: { unit: "mL", factor: 3785.41 }
};

const WARNING_SUPPRESSIONS: RegExp[] = [
  /^Could not identify brand/i,
  /^Could not determine specific product names/i,
  /^Could not determine package count/i,
  /^Could not determine size/i,
  /^Could not determine barcode/i,
  /^Could not determine estimated remaining amount/i,
  /^Could not determine estimated remaining unit/i,
  /^Could not determine estimated remaining percent/i
];

function normalizeCategoryValue(raw: unknown) {
  if (typeof raw !== "string") {
    return {
      value: "other" as Category,
      warning: raw == null ? "Category missing; defaulted to 'other'." : "Category was not a string; defaulted to 'other'."
    };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      value: "other" as Category,
      warning: "Category was empty string; defaulted to 'other'."
    };
  }
  const key = trimmed.toLowerCase();
  if ((CATEGORY_VALUES as readonly string[]).includes(key)) {
    return { value: key as Category, warning: null };
  }
  const mapped = CATEGORY_ALIASES[key];
  if (mapped) {
    return { value: mapped, warning: null };
  }
  return {
    value: "other" as Category,
    warning: `Category '${trimmed}' is not supported; using 'other'.`
  };
}

function roundConvertedAmount(value: number, unit: Unit) {
  if (!Number.isFinite(value)) {
    return null;
  }
  if (unit === "g" || unit === "mL") {
    return Math.round(value);
  }
  if (unit === "kg" || unit === "L") {
    return Math.round(value * 1000) / 1000;
  }
  return Math.round(value * 1000) / 1000;
}

function normalizeSizeValue(
  amountRaw: unknown,
  unitRaw: unknown
): { amount: number | null; unit: Unit | null; warnings: string[] } {
  const warnings: string[] = [];

  let amount: number | null = null;
  if (typeof amountRaw === "number") {
    if (Number.isFinite(amountRaw)) {
      amount = amountRaw;
    } else {
      warnings.push("Size amount was not finite; set to null.");
    }
  } else if (typeof amountRaw === "string") {
    const parsed = Number.parseFloat(amountRaw);
    if (Number.isFinite(parsed)) {
      amount = parsed;
    } else {
      warnings.push("Size amount string was not numeric; set to null.");
    }
  } else if (amountRaw != null) {
    warnings.push("Size amount was not a number; set to null.");
  }

  if (unitRaw == null) {
    return {
      amount: amount,
      unit: null,
      warnings: [
        ...warnings,
        "Size unit missing; set to null."
      ]
    };
  }
  if (typeof unitRaw !== "string") {
    return {
      amount: amount,
      unit: null,
      warnings: [
        ...warnings,
        "Size unit was not a string; set to null."
      ]
    };
  }

  const trimmed = unitRaw.trim();
  if (!trimmed) {
    return {
      amount: amount,
      unit: null,
      warnings: [
        ...warnings,
        "Size unit was empty; set to null."
      ]
    };
  }

  const key = trimmed.toLowerCase();
  const normalizedKey = key.replace(/\s+/g, " ");

  const direct = UNIT_VALUES.find((unit) => unit.toLowerCase() === normalizedKey);
  if (direct) {
    return { amount, unit: direct, warnings };
  }

  if (Object.prototype.hasOwnProperty.call(UNIT_ALIASES, normalizedKey)) {
    return { amount, unit: UNIT_ALIASES[normalizedKey], warnings };
  }

  if (Object.prototype.hasOwnProperty.call(UNIT_CONVERSIONS, normalizedKey)) {
    const { unit, factor } = UNIT_CONVERSIONS[normalizedKey];
    if (amount == null) {
      return {
        amount: null,
        unit,
        warnings: [
          ...warnings,
          `Size unit '${trimmed}' required conversion but size amount was missing; set to null.`
        ]
      };
    }
    const converted = roundConvertedAmount(amount * factor, unit);
    if (converted == null) {
      return {
        amount: null,
        unit,
        warnings: [
          ...warnings,
          `Size unit '${trimmed}' conversion produced invalid result; set amount to null.`
        ]
      };
    }
    return { amount: converted, unit, warnings };
  }

  return {
    amount,
    unit: null,
    warnings: [
      ...warnings,
      `Size unit '${trimmed}' is not supported; set to null.`
    ]
  };
}

function sanitizeSnapshotPayload(
  parsed: Record<string, unknown>
): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...parsed };
  const warnings: unknown[] = Array.isArray(clone.warnings)
    ? [...clone.warnings]
    : clone.warnings != null
      ? [clone.warnings]
      : [];

  if (Array.isArray(clone.items)) {
    clone.items = clone.items.map((item, index) => {
      if (typeof item !== "object" || item === null) {
        warnings.push(`Item ${index + 1}: Invalid item payload; left unchanged.`);
        return item;
      }
      const next = { ...(item as Record<string, unknown>) };
      const normalization = normalizeCategoryValue(next.category);
      next.category = normalization.value;
      if (normalization.warning) {
        warnings.push(`Item ${index + 1}: ${normalization.warning}`);
      }
      const sizeNormalization = normalizeSizeValue(next.size_amount, next.size_unit);
      next.size_amount = sizeNormalization.amount;
      next.size_unit = sizeNormalization.unit;
      for (const note of sizeNormalization.warnings) {
        warnings.push(`Item ${index + 1}: ${note}`);
      }
      return next;
    });
  }

  const filteredWarnings: string[] = [];
  const seenWarnings = new Set<string>();
  for (const warning of warnings) {
    const text =
      typeof warning === "string"
        ? warning.trim()
        : warning == null
          ? ""
          : String(warning).trim();
    if (!text) {
      continue;
    }
    if (WARNING_SUPPRESSIONS.some((pattern) => pattern.test(text))) {
      continue;
    }
    const key = text.toLowerCase();
    if (seenWarnings.has(key)) {
      continue;
    }
    seenWarnings.add(key);
    filteredWarnings.push(text);
  }

  clone.warnings = filteredWarnings;
  return clone;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Unknown error";
}

async function callGeminiModel(
  genAI: GoogleGenerativeAI,
  modelName: string,
  images: GeminiImage[],
  lowThreshold: number
) {
  const model = genAI.getGenerativeModel({ model: modelName });

  const parts: any[] = [{ text: SYSTEM_PROMPT }];
  for (const img of images) {
    parts.push({
      inlineData: {
        data: img.data.toString("base64"),
        mimeType: img.mime
      }
    });
  }
  parts.push({
    text: `Now emit the JSON with fields: session_id, captured_at (ISO-8601), low_threshold_percent, items[], warnings[]`
  });

  const result = await model.generateContent({
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseMimeType: "application/json"
    }
  });

  const text = result.response.text().trim();
  if (!text) {
    throw new Error("Empty response from Gemini.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (parseError) {
    const preview = text.length > 400 ? `${text.slice(0, 400)}…` : text;
    console.error(
      `[gemini] Invalid JSON payload from model ${modelName}:`,
      parseError,
      preview
    );
    throw new Error("Invalid JSON payload from Gemini.");
  }

  const parsedRecord = sanitizeSnapshotPayload(parsed as Record<string, unknown>);
  return Snapshot.parse({
    ...parsedRecord,
    low_threshold_percent:
      typeof parsedRecord.low_threshold_percent === "number"
        ? parsedRecord.low_threshold_percent
        : lowThreshold
  });
}

export async function runGemini(images: GeminiImage[], lowThreshold = 0.25) {
  const resolved = resolveApiKey();
  if (!resolved) {
    const expected = API_KEY_ENV_VARS.join(", ");
    console.warn(
      `[gemini] Missing API key. Checked environment variables: ${expected}. Using fallback snapshot.`
    );
    console.warn("[capture-fallback]", "Missing credentials for image processing service.");
    return buildFallbackSnapshot(images, lowThreshold);
  }

  const { apiKey, source } = resolved;
  const genAI = new GoogleGenerativeAI(apiKey);
  const candidates = await gatherModelCandidates(apiKey);
  if (candidates.length === 0) {
    console.warn(
      "[gemini] No model candidates discovered. Ensure your API key has access to Gemini models."
    );
    console.warn("[capture-fallback]", "No available model candidates for image processing.");
    return buildFallbackSnapshot(images, lowThreshold);
  }
  const errors: string[] = [];

  for (const modelName of candidates) {
    try {
      const snapshot = await callGeminiModel(genAI, modelName, images, lowThreshold);
      if (errors.length > 0) {
        const previousWarnings = Array.isArray(snapshot.warnings)
          ? snapshot.warnings.filter((item): item is string => typeof item === "string")
          : snapshot.warnings
            ? [String(snapshot.warnings)]
            : [];
        console.warn("[capture-retry] Retried alternate models before succeeding:", errors);
        snapshot.warnings = [...previousWarnings, "Image processing finished after a quick retry."];
      }
      return snapshot;
    } catch (error) {
      const message = getErrorMessage(error);
      errors.push(`${modelName}: ${message}`);
      const normalized = message.toLowerCase();
      if (
        normalized.includes("not found") ||
        normalized.includes("unsupported") ||
        normalized.includes("invalid json") ||
        normalized.includes("empty response")
      ) {
        console.warn(
          `[gemini] Model ${modelName} unavailable or returned unsupported response (${message}). Trying next candidate.`
        );
        continue;
      }

      console.error(
        `[gemini] Model ${modelName} failed using key from ${source}:`,
        error
      );
      break;
    }
  }

  const detail =
    errors.length > 0
      ? `Model attempts: ${errors.join("; ")}`
      : `No models attempted (source env var ${source}).`;
  console.warn("[capture-fallback-detail]", detail);
  console.warn("[capture-fallback]", "Image processing service returned unusable data.");
  return buildFallbackSnapshot(images, lowThreshold);
}
