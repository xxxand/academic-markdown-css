const fs = require("fs");
const path = require("path");
const hljs = require("highlight.js");
const markedKatex = require("marked-katex-extension");
const markedCjkFriendly = require("marked-cjk-friendly").default;
const markedFootnote = require("marked-footnote");

const KATEX_DIR = path.dirname(require.resolve("katex"));
const KATEX_CSS_PATH = path.join(KATEX_DIR, "katex.min.css");

// KaTeX's stylesheet references its fonts relative to the CSS file. The PDF
// page is served from the configured basedir, which may not contain
// node_modules, so embed the woff2 files directly in the stylesheet.
const katexCss = fs.readFileSync(KATEX_CSS_PATH, "utf8").replace(/src:([^;}]+)(?=[;}])/g, (match, sources) => {
  const woff2 = sources.match(/url\((["']?)fonts\/([^)"']+\.woff2)\1\)/);
  if (!woff2) return match;

  const fontData = fs.readFileSync(path.join(KATEX_DIR, "fonts", woff2[2])).toString("base64");
  return `src:url(data:font/woff2;base64,${fontData}) format("woff2")`;
});

// KaTeX prints what it cannot parse in this colour instead of throwing. It is
// set apart from the default #cc0000 so that a deliberate \color{#cc0000} in
// a document is not mistaken for an error.
const KATEX_ERROR_COLOR = "#cc0001";

const PAGE = {
  width: 210,
  height: 297,
  margin: { top: 24, right: 20, bottom: 22, left: 20 },
};
const CONTENT_WIDTH_MM = PAGE.width - PAGE.margin.left - PAGE.margin.right;
const CONTENT_HEIGHT_PX = Math.round(((PAGE.height - PAGE.margin.top - PAGE.margin.bottom) / 25.4) * 96);
// Table columns are classified by their widest body cell (in em, CJK = 1): up to the first
// value the cells never wrap; up to the second they stay on one line while the table has room.
const CELL_NEVER_WRAPS_EM = 5;
const CELL_ONE_LINE_EM = 12;
const HEADER_LABEL = process.env.MD_HEADER_LABEL ?? "ACADEMIC NOTES";

const SERIF_FONT = '"Noto Serif SC", "Noto Serif CJK SC", "Noto Sans", serif';
const SANS_FONT = '"Noto Sans SC", "Noto Sans CJK SC", "Noto Sans", sans-serif';
const DIAGRAM_FONT =
  '"Noto Sans SC", "Noto Sans CJK SC", "Noto Sans", "Noto Serif SC", "Noto Serif CJK SC", sans-serif';

const MERMAID_BUNDLE = require.resolve("mermaid/dist/mermaid.min.js");

const THEMES = ["light", "night", "mono"];
const THEME = process.env.MD_THEME || "light";
if (!THEMES.includes(THEME)) {
  throw new Error(`Unknown MD_THEME "${THEME}"; use ${THEMES.join(", ")}.`);
}
const NIGHT = THEME === "night";
const MONO = THEME === "mono";
const PAGE_COLORS = NIGHT
  ? {
      headerText: "#a8c0cc",
      headerBg: "#0b1b23",
      headerAccent: "#8ecae6",
      footerText: "#a8c0cc",
      footerBg: "#0b1b23",
      footerSlash: "#4f6b78",
    }
  : MONO
    ? {
        headerText: "#333333",
        headerBg: "transparent",
        headerAccent: "#000000",
        footerText: "#333333",
        footerBg: "transparent",
        footerSlash: "#666666",
      }
    : {
        headerText: "#546072",
        headerBg: "transparent",
        headerAccent: "#546072",
        footerText: "#546072",
        footerBg: "transparent",
        footerSlash: "#8a949e",
      };
const MERMAID_VARIABLES = NIGHT
  ? {
      fontFamily: DIAGRAM_FONT,
      primaryColor: "#132a34",
      primaryTextColor: "#e8f0f4",
      primaryBorderColor: "#8ecae6",
      mainBkg: "#132a34",
      nodeBorder: "#8ecae6",
      nodeTextColor: "#e8f0f4",
      textColor: "#e8f0f4",
      lineColor: "#8ecae6",
      secondaryColor: "#0f222b",
      tertiaryColor: "#0b1b23",
      clusterBkg: "#102631",
      clusterBorder: "#6f8b98",
      edgeLabelBackground: "#0b1b23",
      actorBkg: "#132a34",
      actorBorder: "#8ecae6",
      actorTextColor: "#e8f0f4",
      signalColor: "#8ecae6",
      signalTextColor: "#e8f0f4",
      labelBoxBkgColor: "#102631",
      labelBoxBorderColor: "#6f8b98",
      labelTextColor: "#e8f0f4",
    }
  : MONO
    ? {
        fontFamily: DIAGRAM_FONT,
        primaryColor: "#f2f2f2",
        primaryTextColor: "#111111",
        primaryBorderColor: "#000000",
        mainBkg: "#f2f2f2",
        nodeBorder: "#000000",
        nodeTextColor: "#111111",
        textColor: "#111111",
        lineColor: "#333333",
        secondaryColor: "#e8e8e8",
        tertiaryColor: "#ffffff",
        clusterBkg: "#f7f7f7",
        clusterBorder: "#888888",
        edgeLabelBackground: "#ffffff",
        actorBkg: "#f2f2f2",
        actorBorder: "#000000",
        actorTextColor: "#111111",
        signalColor: "#333333",
        signalTextColor: "#111111",
        labelBoxBkgColor: "#f2f2f2",
        labelBoxBorderColor: "#888888",
        labelTextColor: "#111111",
      }
    : {
        fontFamily: DIAGRAM_FONT,
        primaryColor: "#eceef1",
        primaryTextColor: "#232830",
        primaryBorderColor: "#546072",
        lineColor: "#546072",
        secondaryColor: "#f7f8f9",
        tertiaryColor: "#ffffff",
        clusterBkg: "#f7f8f9",
        clusterBorder: "#b5bdc8",
        edgeLabelBackground: "#ffffff",
      };
const ALERT_LABELS = {
  NOTE: "说明 NOTE",
  TIP: "提示 TIP",
  IMPORTANT: "重要 IMPORTANT",
  WARNING: "警告 WARNING",
  CAUTION: "小心 CAUTION",
};
const ALERT_PATTERN = /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i;

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Render code blocks ourselves so marked 5+ no longer relies on the removed
// highlight/langPrefix options. Mermaid fences become containers that the
// browser-side runtime can replace with SVG.
const codeExtension = {
  renderer: {
    code({ text, lang }) {
      const word = (lang || "").trim().split(/\s+/)[0].toLowerCase();
      const language = /^[\w+#.-]+$/.test(word) ? word : "";

      if (language === "mermaid") {
        return `<pre class="mermaid">${escapeHtml(text)}</pre>\n`;
      }

      const highlighted = hljs.getLanguage(language)
        ? hljs.highlight(text, { language }).value
        : hljs.highlight(text, { language: "plaintext" }).value;
      const className = language ? `hljs language-${language}` : "hljs";

      return `<pre><code class="${className}">${highlighted}</code></pre>\n`;
    },
  },
};

// GitHub-flavored alerts: a blockquote whose first line is [!NOTE], [!TIP],
// [!IMPORTANT], [!WARNING], or [!CAUTION].
const alertsExtension = {
  walkTokens(token) {
    if (token.type !== "blockquote") return;

    const paragraph = token.tokens && token.tokens[0];
    if (!paragraph || paragraph.type !== "paragraph") return;

    const match = paragraph.text.match(ALERT_PATTERN);
    if (!match) return;

    const type = match[1].toUpperCase();
    const inline = paragraph.tokens && paragraph.tokens[0];

    if (inline) {
      if (typeof inline.raw === "string") {
        inline.raw = inline.raw.replace(ALERT_PATTERN, "");
      }
      if (typeof inline.text === "string") {
        inline.text = inline.text.replace(ALERT_PATTERN, "");
      }

      if (
        (!inline.text || !inline.text.trim()) &&
        paragraph.tokens[1] &&
        paragraph.tokens[1].type === "br"
      ) {
        paragraph.tokens.splice(1, 1);
      }
    }

    paragraph.raw = paragraph.raw.replace(ALERT_PATTERN, "");
    paragraph.text = paragraph.text.replace(ALERT_PATTERN, "");
    if (!paragraph.text.trim()) token.tokens.shift();

    token.type = "alert";
    token.alertType = type;
  },

  extensions: [
    {
      name: "alert",
      level: "block",
      renderer(token) {
        const type = token.alertType;
        return `<div class="alert alert-${type.toLowerCase()}">
<p class="alert-title">${ALERT_LABELS[type]}</p>
${this.parser.parse(token.tokens)}
</div>
`;
      },
    },
  ],
};

// A module script with top-level await is injected through a data URL. This
// makes Puppeteer's addScriptTag wait for Mermaid (and KaTeX fonts) before the
// PDF is printed. It also marks blocks that are tall enough to break across
// pages, measured at the final print content width.
//
// Mermaid 12 defaults to the neo look, whose drop shadows are rasterised into
// the PDF, so the classic look is kept. Its default wrappingWidth (200) also
// breaks short CJK labels such as "Markdown 源文件" into a lone last character.
function buildPageRuntimeScript({ contentWidth, contentHeight } = {
  contentWidth: `${CONTENT_WIDTH_MM}mm`,
  contentHeight: CONTENT_HEIGHT_PX,
}) {
  const width = typeof contentWidth === "number" ? `${contentWidth}px` : contentWidth;
  const pageRuntime = `
  await document.fonts.ready;

  function failBlock(block, error) {
    block.classList.add("mermaid-error");
    block.textContent = "Mermaid 渲染失败：" + (error && error.message ? error.message : String(error));
  }

  var blocks = Array.from(document.querySelectorAll("pre.mermaid"));
  if (blocks.length && !window.mermaid) {
    blocks.forEach(function (block) {
      failBlock(block, new Error("Mermaid 脚本未加载"));
    });
  } else if (blocks.length) {
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "neutral",
      look: "classic",
      fontFamily: ${JSON.stringify(DIAGRAM_FONT)},
      themeVariables: ${JSON.stringify(MERMAID_VARIABLES, null, 2)},
      flowchart: {
        htmlLabels: false,
        wrappingWidth: 400,
        useMaxWidth: true
      },
      sequence: {
        useMaxWidth: true
      }
    });

    for (var index = 0; index < blocks.length; index++) {
      try {
        await window.mermaid.run({ nodes: [blocks[index]] });
      } catch (error) {
        failBlock(blocks[index], error);
      }
    }
    await document.fonts.ready;
  }

  var brokenFormulas = new Set(document.querySelectorAll(".katex-error"));
  document.querySelectorAll('.katex-html [style*="${KATEX_ERROR_COLOR}"]').forEach(function (element) {
    brokenFormulas.add(element.closest(".katex"));
  });
  brokenFormulas.forEach(function (formula) {
    formula.insertAdjacentText("beforebegin", "KaTeX 渲染失败：");
  });

  var root = document.documentElement;
  var previousWidth = root.style.width;
  root.style.width = ${JSON.stringify(width)};
  var pageHeight = ${contentHeight};

  document.querySelectorAll(".katex-display").forEach(function (display) {
    var formula = display.firstElementChild;
    if (formula && display.scrollWidth > display.clientWidth) {
      formula.style.zoom = String(Math.floor((display.clientWidth / display.scrollWidth) * 1000) / 1000);
    }
  });

  function cellWidthInEm(cell) {
    if (cell.querySelector(".katex, img")) return 0;

    return Math.max.apply(null, cell.innerText.split("\\n").map(function (line) {
      var width = 0;
      for (var index = 0; index < line.length; index++) width += line.charCodeAt(index) < 0x2e80 ? 0.55 : 1;
      return width;
    }));
  }

  function contentWidth(element) {
    var style = getComputedStyle(element);
    return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  }

  document.querySelectorAll("table").forEach(function (table) {
    var medium = [];

    if (!table.querySelector("[colspan], [rowspan]")) {
      var columns = [];
      table.querySelectorAll("td").forEach(function (cell) {
        (columns[cell.cellIndex] = columns[cell.cellIndex] || []).push(cell);
      });

      columns.forEach(function (cells) {
        var width = Math.max.apply(null, cells.map(cellWidthInEm));
        if (width > ${CELL_ONE_LINE_EM}) return;

        cells.forEach(function (cell) { cell.classList.add("nowrap"); });
        if (width > ${CELL_NEVER_WRAPS_EM}) medium.push(cells);
      });
    }

    var available = contentWidth(table.parentElement);
    function overflows() {
      return table.getBoundingClientRect().width > available + 0.5;
    }
    function keepOnOneLine(on) {
      medium.forEach(function (cells) {
        cells.forEach(function (cell) { cell.classList.toggle("nowrap", on); });
      });
    }

    // Medium columns give way first; if that does not help, only smaller type can.
    if (overflows()) {
      keepOnOneLine(false);
      if (overflows()) keepOnOneLine(true);
    }

    for (var attempt = 0; attempt < 3 && overflows(); attempt++) {
      var size = parseFloat(getComputedStyle(table).fontSize);
      var ratio = available / table.getBoundingClientRect().width;
      table.style.setProperty("--table-size", Math.floor(size * ratio * 100) / 100 + "px");
    }
  });

  document.querySelectorAll("pre:not(.mermaid), blockquote, table, details, figure, .alert").forEach(function (element) {
    if (element.closest(".keep-together")) return;
    if (element.closest(".allow-break") || element.getBoundingClientRect().height > pageHeight * 0.4) {
      element.classList.add("may-break");
    }
  });

  root.style.width = previousWidth;
`;
  return { type: "module", url: "data:text/javascript;base64," + Buffer.from(pageRuntime, "utf8").toString("base64") };
}

// The running header: the document title on the left and a short label on the right.
function buildHeaderTemplate(label) {
  return `
      <style>
        * { box-sizing: border-box; }
        .page-header {
          width: 100%;
          padding: 0 ${PAGE.margin.right}mm 0 ${PAGE.margin.left}mm;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 10mm;
          font-family: ${SERIF_FONT};
          font-size: 7.8pt;
          line-height: 1.4;
          letter-spacing: 0.03em;
          color: ${PAGE_COLORS.headerText};
          background: ${PAGE_COLORS.headerBg};
          -webkit-print-color-adjust: exact;
        }
        .page-header .title {
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .page-header .rhs {
          flex: 0 0 auto;
          font-family: ${SANS_FONT};
          font-size: 7.4pt;
          letter-spacing: 0.12em;
          color: ${PAGE_COLORS.headerAccent};
        }
      </style>
      <div class="page-header">
        <span class="title"></span>
        <span class="rhs">${escapeHtml(label)}</span>
      </div>
  `;
}

function createMarkedExtensions() {
  return [
    markedKatex({
      throwOnError: false,
      errorColor: KATEX_ERROR_COLOR,
      strict: "ignore",
      nonStandard: true,
    }),
    alertsExtension,
    codeExtension,
    markedCjkFriendly(),
    markedFootnote({ description: "脚注", headingClass: "footnotes-title", backRefLabel: "返回引用处 {0}" }),
  ];
}

function buildPageScripts(size) {
  return [
    {
      content: `
        document.documentElement.lang = "zh-CN";

        var heading = document.querySelector("h1");
        if (!document.title) {
          document.title = heading
            ? heading.textContent.replace(/\\s+/g, " ").trim()
            : "Academic Notes";
        }

        document.querySelectorAll("details").forEach(function (details) {
          details.open = true;
          var summary = details.querySelector("summary");
          if (!summary) return;

          var walker = document.createTreeWalker(summary, NodeFilter.SHOW_TEXT);
          var nodes = [];
          while (walker.nextNode()) nodes.push(walker.currentNode);

          nodes.forEach(function (node) {
            var parts = node.nodeValue.split(/(\`[^\`]+\`)/g);
            if (parts.length === 1) return;

            var fragment = document.createDocumentFragment();
            parts.forEach(function (part) {
              if (part.length > 1 && part[0] === "\`" && part[part.length - 1] === "\`") {
                var code = document.createElement("code");
                code.textContent = part.slice(1, -1);
                fragment.appendChild(code);
              } else if (part) {
                fragment.appendChild(document.createTextNode(part));
              }
            });
            node.parentNode.replaceChild(fragment, node);
          });
        });

        var closingPunctuation = "）】，。、；：？！》」』”’";
        var textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode: function (node) {
            var parent = node.parentElement;
            if (!parent) return NodeFilter.FILTER_REJECT;
            if (parent.closest("pre, code, svg, script, style, textarea")) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        var textNodes = [];
        while (textWalker.nextNode()) textNodes.push(textWalker.currentNode);

        var punctuationPattern = new RegExp("[ \\t]*([" + closingPunctuation + "])", "g");
        var inlineElements = /^(A|CODE|EM|STRONG|SPAN|MARK|KBD|SUB|SUP|DEL|S|INS)$/;

        textNodes.forEach(function (node) {
          var previous = node.previousSibling;
          var afterInline = previous && previous.nodeType === Node.ELEMENT_NODE
            && inlineElements.test(previous.tagName);

          node.nodeValue = node.nodeValue.replace(punctuationPattern, function (match, closer, offset) {
            var hasSpace = match.length > closer.length;
            if (!hasSpace && !(offset === 0 && afterInline)) return match;
            return "\u2060" + closer;
          });
        });

        // A full-width closing mark leaves half an em empty on its right; pull the footnote mark into it.
        document.querySelectorAll("sup > a[data-footnote-ref]").forEach(function (reference) {
          var before = reference.parentElement.previousSibling;
          var last = before && before.nodeType === Node.TEXT_NODE ? before.nodeValue.slice(-1) : "";
          if (last && closingPunctuation.indexOf(last) !== -1) reference.parentElement.classList.add("after-closing-mark");
        });
      `,
    },
    { path: MERMAID_BUNDLE },
    buildPageRuntimeScript(size),
  ];
}

// Generic configuration: works with any Markdown file in this project.
module.exports = {
  stylesheet: [
    path.resolve(__dirname, "academic-markdown.css"),
    ...(NIGHT
      ? [path.resolve(__dirname, "academic-markdown-night.css")]
      : MONO
        ? [path.resolve(__dirname, "academic-markdown-mono.css")]
        : []),
  ],
  css: katexCss,
  page_media_type: "print",
  marked_extensions: createMarkedExtensions(),
  script: buildPageScripts(),
  pdf_options: {
    format: "A4",
    printBackground: true,
    outline: true,
    displayHeaderFooter: true,
    margin: {
      top: `${PAGE.margin.top}mm`,
      right: `${PAGE.margin.right}mm`,
      bottom: `${PAGE.margin.bottom}mm`,
      left: `${PAGE.margin.left}mm`,
    },
    headerTemplate: buildHeaderTemplate(HEADER_LABEL),
    footerTemplate: `
      <style>
        * { box-sizing: border-box; }
        .page-footer {
          width: 100%;
          padding: 0 ${PAGE.margin.right}mm 0 ${PAGE.margin.left}mm;
          font-family: ${SERIF_FONT};
          font-size: 7.8pt;
          line-height: 1.4;
          letter-spacing: 0.05em;
          color: ${PAGE_COLORS.footerText};
          background: ${PAGE_COLORS.footerBg};
          text-align: center;
          -webkit-print-color-adjust: exact;
        }
        .page-footer .slash { color: ${PAGE_COLORS.footerSlash}; }
      </style>
      <div class="page-footer">
        第 <span class="pageNumber"></span> 页
        <span class="slash">/</span>
        共 <span class="totalPages"></span> 页
      </div>
    `,
  },
};

module.exports.buildHeaderTemplate = buildHeaderTemplate;
module.exports.buildPageScripts = buildPageScripts;
module.exports.createMarkedExtensions = createMarkedExtensions;
module.exports.escapeHtml = escapeHtml;
