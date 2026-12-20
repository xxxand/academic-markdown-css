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
    "浅色版使用 lgzip「风控白」：暖白纸面、深色正文与靛蓝强调。",
    "夜间版使用 lgzip「封号灰」：炭灰纸面、浅色正文与淡靛蓝强调。",
  ],
]);

(async () => {
  await renderPdf({ file: source, ...parseDocument(markdown) }, { config, basedir: root, dest: output });
  console.log(`wrote ${path.relative(root, output)}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
