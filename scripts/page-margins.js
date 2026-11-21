const SIDES = ["top", "right", "bottom", "left"];
const PX_PER_UNIT = { px: 1, mm: 3.78, cm: 37.8, in: 96 };

function lengthInPixels(value) {
  const match = /^(\d+(?:\.\d*)?|\.\d+)(px|mm|cm|in)?$/i.exec(String(value).trim());
  if (!match) throw new Error(`Invalid PDF length "${value}"; use px, mm, cm, or in.`);
  return Number(match[1]) * PX_PER_UNIT[match[2]?.toLowerCase() ?? "px"];
}

function pageMargins(value, defaults) {
  if (typeof value === "string") {
    const parts = value.trim().split(/\s+/);
    if (parts.length > 4) throw new Error("PDF margins need one to four values.");
    const [top, right = top, bottom = top, left = right] = parts;
    value = { top, right, bottom, left };
  }
  if (value != null && (typeof value !== "object" || Array.isArray(value))) {
    throw new Error("PDF margins need an object or a CSS shorthand.");
  }
  return Object.fromEntries(SIDES.map((side) => [side, lengthInPixels(value?.[side] ?? defaults[side])]));
}

module.exports = { lengthInPixels, pageMargins };
