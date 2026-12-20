process.env.MD_THEME = "mono";

const fs = require("fs");
const path = require("path");
const { parseDocument } = require("./parse-document.js");
const { renderPdf } = require("./render-pdf.js");
const config = require("../md-to-pdf.config.js");
const { replaceExact } = require("./replace-exact.js");

const root = path.resolve(__dirname, "..");
const source = path.join(root, "example.md");
const output = path.join(root, "example-mono.pdf");

const markdown = replaceExact(fs.readFileSync(source, "utf8"), [
  ["assets/example-figure.svg", "assets/example-figure-mono.svg"],
  [
    "浅色版使用 lgzip「风控白」：暖白纸面、深色正文与靛蓝强调。",
    "黑白版沿用「风控白」的明度层级，配合纯白纸面与中性灰。",
  ],
]);

(async () => {
  await renderPdf({ file: source, ...parseDocument(markdown) }, { config, basedir: root, dest: output });
  console.log(`wrote ${path.relative(root, output)}`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
