process.env.MD_THEME = "night";

const fs = require("fs");
const path = require("path");
const { parseDocument } = require("./parse-document.js");
const { renderPdf } = require("./render-pdf.js");
const config = require("../md-to-pdf.config.js");
const { replaceExact } = require("./replace-exact.js");

const root = path.resolve(__dirname, "..");
const source = path.join(root, "example.md");
const output = path.join(root, "example-night.pdf");

const markdown = replaceExact(fs.readFileSync(source, "utf8"), [
  ["assets/example-figure.svg", "assets/example-figure-night.svg"],
  [
    "配色取自 University of Cambridge 官方色板。",
    "配色采用夜间模式：深蓝黑底、浅蓝强调与高对比度文字，保持 Cambridge 色系的冷静气质。",
  ],
  ["示意图使用 Cambridge 色板。", "示意图使用夜间模式配色。"],
]);

(async () => {
  await renderPdf({ file: source, ...parseDocument(markdown) }, { config, basedir: root, dest: output });
  console.log(`wrote ${path.relative(root, output)}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
