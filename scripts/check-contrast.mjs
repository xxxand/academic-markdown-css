const pairs = [
  ["light body text", "#141413", "#faf9f5", 4.5],
  ["light muted text", "#5e5d59", "#faf9f5", 4.5],
  ["light links", "#4658a8", "#faf9f5", 4.5],
  ["light code comment", "#5e5d59", "#f5f4ed", 4.5],
  ["light code keyword", "#a51d2d", "#f5f4ed", 4.5],
  ["light code string", "#164d2d", "#f5f4ed", 4.5],
  ["light code number", "#005589", "#f5f4ed", 4.5],
  ["light code title", "#60418b", "#f5f4ed", 4.5],
  ["light note title", "#4658a8", "#ffffff", 4.5],
  ["light tip title", "#4c6539", "#ffffff", 4.5],
  ["light important title", "#60418b", "#ffffff", 4.5],
  ["light warning title", "#795418", "#ffffff", 4.5],
  ["light caution title", "#a13c38", "#ffffff", 4.5],
  ["light diff addition", "#164d2d", "#e3eddf", 4.5],
  ["light diff deletion", "#a51d2d", "#f5e8e4", 4.5],
  ["light link underline", "#757dad", "#faf9f5", 3],
  ["night body text", "#efefef", "#191919", 4.5],
  ["night muted text", "#9c9c9c", "#191919", 4.5],
  ["night links", "#8d9be3", "#191919", 4.5],
  ["night code comment", "#9c9c9c", "#1c1c1c", 4.5],
  ["night code keyword", "#8d9be3", "#1c1c1c", 4.5],
  ["night code string", "#a3b886", "#1c1c1c", 4.5],
  ["night code number", "#cbab71", "#1c1c1c", 4.5],
  ["night code title", "#c5b4ed", "#1c1c1c", 4.5],
  ["night note title", "#8d9be3", "#1f1f1f", 4.5],
  ["night note body", "#efefef", "#1f1f1f", 4.5],
  ["night tip title", "#a3b886", "#1f1f1f", 4.5],
  ["night important title", "#c5b4ed", "#1f1f1f", 4.5],
  ["night warning title", "#cbab71", "#1f1f1f", 4.5],
  ["night caution title", "#d19a97", "#1f1f1f", 4.5],
  ["night diff addition", "#a3b886", "#293024", 4.5],
  ["night diff deletion", "#d19a97", "#352626", 4.5],
  ["night table rules", "#777777", "#191919", 3],
  ["night link underline", "#777777", "#191919", 3],
  ["mono body text", "#141414", "#ffffff", 4.5],
  ["mono muted text", "#5d5d5d", "#ffffff", 4.5],
  ["mono links", "#000000", "#ffffff", 4.5],
  ["mono code comment", "#5d5d5d", "#f4f4f4", 4.5],
  ["mono code keyword", "#000000", "#f4f4f4", 4.5],
  ["mono code string", "#333333", "#f4f4f4", 4.5],
  ["mono code number", "#222222", "#f4f4f4", 4.5],
  ["mono note title", "#000000", "#f5f5f5", 4.5],
  ["mono note body", "#141414", "#f5f5f5", 4.5],
  ["mono tip title", "#222222", "#efefef", 4.5],
  ["mono important title", "#111111", "#e8e8e8", 4.5],
  ["mono warning title", "#000000", "#e0e0e0", 4.5],
  ["mono caution title", "#000000", "#d8d8d8", 4.5],
  ["mono diff addition", "#000000", "#e6e6e6", 4.5],
  ["mono diff deletion", "#000000", "#d0d0d0", 4.5],
  ["mono borders", "#888888", "#ffffff", 3],
  ["mono link underline", "#666666", "#ffffff", 3],
];

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((index) =>
    parseInt(value.slice(index, index + 2), 16) / 255,
  );

  const linear = channels.map((channel) =>
    channel <= 0.04045
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4),
  );

  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort(
    (x, y) => y - x,
  );
  return (lighter + 0.05) / (darker + 0.05);
}

let failed = false;

for (const [name, foreground, background, minimum] of pairs) {
  const ratio = contrast(foreground, background);
  const passed = ratio >= minimum;
  failed ||= !passed;
  console.log(
    `${passed ? "PASS" : "FAIL"}  ${name.padEnd(18)} ${ratio.toFixed(2)}:1 (min ${minimum}:1)`,
  );
}

if (failed) {
  process.exitCode = 1;
}
