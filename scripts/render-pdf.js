const fs = require("node:fs/promises");
const http = require("node:http");
const { once } = require("node:events");
const path = require("node:path");
const { Marked } = require("marked");
const puppeteer = require("puppeteer");
const serveHandler = require("serve-handler");
const { lengthInPixels, pageMargins } = require("./page-margins.js");

const highlightCss = path.resolve(path.dirname(require.resolve("highlight.js")), "../styles/github.css");

async function serveAssets(basedir) {
  const server = http.createServer((request, response) => {
    if (request.url === "/") {
      response.end();
      return;
    }
    serveHandler(request, response, { public: basedir, directoryListing: false, cleanUrls: false }).catch(() => {
      response.destroy();
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
}

function printableSize({ format, width, height, landscape, margin }) {
  const paper = format ? puppeteer.paperFormats[format.toLowerCase()]?.in : undefined;
  if (format && !paper) throw new Error(`Unknown paper format "${format}".`);

  let pageWidth = paper ? paper.width * 96 : lengthInPixels(width ?? "8.5in");
  let pageHeight = paper ? paper.height * 96 : lengthInPixels(height ?? "11in");
  if (landscape) [pageWidth, pageHeight] = [pageHeight, pageWidth];

  const contentWidth = pageWidth - margin.left - margin.right;
  const contentHeight = pageHeight - margin.top - margin.bottom;
  if (contentWidth <= 0 || contentHeight <= 0) throw new Error("PDF margins leave no printable area.");
  return { contentWidth, contentHeight };
}

async function renderPdf({ file, markdown, data }, { basedir, dest, config }) {
  const pdfOptions = { ...config.pdf_options, ...data.pdf_options };
  pdfOptions.margin = pageMargins(pdfOptions.margin, config.pdf_options.margin);
  delete pdfOptions.path;
  const size = printableSize(pdfOptions);
  if (typeof data.header_label === "string" || typeof data.header_label === "number") {
    pdfOptions.headerTemplate = config.buildHeaderTemplate(String(data.header_label));
  }

  const title = config.escapeHtml(String(data.document_title ?? ""));
  const bodyClass = [data.body_class ?? []].flat().map((value) => config.escapeHtml(String(value))).join(" ");
  const marked = new Marked().use(...config.createMarkedExtensions());
  const html = await marked.parse(markdown);

  const stylesheet = path.join(path.dirname(file), `${path.basename(file, path.extname(file))}.css`);
  const stylesheets = [...config.stylesheet];
  if (await fs.stat(stylesheet).then((stat) => stat.isFile()).catch((error) => {
    if (error.code === "ENOENT") return false;
    throw error;
  })) {
    stylesheets.push(stylesheet);
  }
  stylesheets.push(highlightCss);

  const server = await serveAssets(basedir);
  try {
    const browser = await puppeteer.launch();
    try {
      const page = await browser.newPage();
      const origin = `http://127.0.0.1:${server.address().port}`;
      const folder = path.relative(basedir, path.dirname(file)).split(path.sep).map(encodeURIComponent).join("/");
      const base = `${origin}/${folder ? `${folder}/` : ""}`;
      await page.goto(origin);
      await page.emulateMediaType(config.page_media_type);
      // Change only the URL so relative assets and fragment links resolve in the
      // document directory without navigating to a file from the asset server.
      await page.evaluate((url) => history.replaceState(null, "", url), base);
      await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head><body class="${bodyClass}">${html}</body></html>`);

      for (const stylesheet of stylesheets) await page.addStyleTag({ path: stylesheet });
      await page.addStyleTag({ content: config.css });
      for (const script of config.buildPageScripts(size)) await page.addScriptTag(script);
      await page.waitForNetworkIdle();

      const pdf = await page.pdf(pdfOptions);
      await fs.writeFile(dest, pdf);
    } finally {
      await browser.close();
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

module.exports = { renderPdf };
