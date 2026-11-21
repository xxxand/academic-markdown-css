// Footnote problems that do not fail a conversion: marked-footnote prints an
// undefined reference as literal text and drops an unused definition, so the
// PDF looks fine unless someone reads it. render.js prints these as warnings.

const { Marked } = require("marked");
const markedFootnote = require("marked-footnote");
const { parseDocument } = require("./parse-document.js");

const SUP_NUMBER = /(^[ \t]*|[。！？；.!?])<sup>(?=\s*\d+\s*<\/sup>)/g;
const SOURCE_LOCATION = "\uE000";

function findFootnoteProblems(document) {
  const { markdown, lineOffset } = typeof document === "string" ? parseDocument(document) : document;
  const definitions = new Map();
  const references = new Map();
  const problems = [];

  // Carry line numbers through Marked's lexer, which handles escapes, nested
  // blocks and code spans before the footnote checks see them.
  const located = markdown
    .split(/\r?\n/)
    .map((text, index) => {
      const line = lineOffset + index + 1;
      return text.replace(/\[\^([^\]]+)\]/g, `[^$1${SOURCE_LOCATION}${line}]`)
        .replace(SUP_NUMBER, `$1<sup data-footnote-audit="${line}">`);
    })
    .join("\n");

  const [definition] = markedFootnote().extensions;
  const lexer = new Marked().use({
    extensions: [
      definition,
      {
        name: "footnoteAudit",
        level: "inline",
        start: (text) => text.search(/\[\^|<sup data-footnote-audit=/),
        tokenizer(text) {
          const reference = /^\[\^([^\]\n]+)\]/.exec(text);
          if (reference) return { type: "footnoteAudit", raw: reference[0], label: reference[1] };
          const sup = /^<sup data-footnote-audit="(\d+)">\s*\d+\s*<\/sup>/.exec(text);
          if (sup) return { type: "footnoteAudit", raw: sup[0], line: Number(sup[1]) };
        },
      },
    ],
  });
  lexer.walkTokens(lexer.lexer(located), (token) => {
    if (token.type !== "footnote" && token.type !== "footnoteAudit") return;
    if (!token.label) {
      problems.push({ line: token.line, message: "<sup>number</sup> is plain text, not a footnote; write [^label] and a [^label]: definition" });
      return;
    }

    const marker = token.label.lastIndexOf(SOURCE_LOCATION);
    if (marker < 0) return;
    const label = token.label.slice(0, marker);
    const line = Number(token.label.slice(marker + 1));
    if (token.type === "footnote") {
      if (definitions.has(label)) problems.push({ line, message: `footnote [^${label}] is defined more than once (first on line ${definitions.get(label)})` });
      else definitions.set(label, line);
    } else if (!references.has(label)) {
      references.set(label, line);
    }
  });

  for (const [label, line] of references) {
    if (!definitions.has(label)) problems.push({ line, message: `footnote [^${label}] is referenced but never defined` });
  }
  for (const [label, line] of definitions) {
    if (!references.has(label)) problems.push({ line, message: `footnote [^${label}] is defined but never referenced` });
  }

  return problems.sort((a, b) => a.line - b.line);
}

module.exports = { findFootnoteProblems };
