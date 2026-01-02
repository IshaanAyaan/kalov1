export function normalizeUnits(size: string | null) {
  if (!size) return { amount: null, unit: null };
  const s = size.toLowerCase().replace(/\s+/g, "").replace(/®|™/g, "");
  const match = s.match(/([\d\.]+)(fl?oz|oz|lb|g|kg|ml|l|ct|x\d+)/g);
  if (!match) return { amount: null, unit: null };
  const str = match.join("");
  const num = parseFloat(str);
  if (Number.isNaN(num)) return { amount: null, unit: null };
  if (str.includes("floz") || str.includes("foz")) {
    return { amount: +(num * 29.5735).toFixed(0), unit: "mL" as const };
  }
  if (str.includes("oz")) {
    return { amount: +(num * 28.3495).toFixed(0), unit: "g" as const };
  }
  if (str.includes("lb")) {
    return { amount: +(num * 453.592).toFixed(0), unit: "g" as const };
  }
  if (str.includes("ml")) {
    return { amount: +num.toFixed(0), unit: "mL" as const };
  }
  if (str.includes("kg")) {
    return { amount: +num.toFixed(2), unit: "kg" as const };
  }
  if (str.endsWith("l")) {
    return { amount: +num.toFixed(2), unit: "L" as const };
  }
  if (str.includes("g")) {
    return { amount: +num.toFixed(0), unit: "g" as const };
  }
  if (str.includes("ct")) {
    return { amount: +num.toFixed(0), unit: "count" as const };
  }
  return { amount: null, unit: null };
}

export function productKey(
  brand: string | null,
  name: string,
  amount: number | null,
  unit: string | null,
  pack = 1
) {
  const b = (brand || "").trim();
  const u = unit || "";
  const size = amount != null && u ? `${amount} ${u}` : "";
  const base = [b, name, size]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return pack > 1 ? `${base} x${pack}` : base;
}
