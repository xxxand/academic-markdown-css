const matter = require("gray-matter");

function disabledJs() {
  throw new Error("The JS front-matter engine is disabled.");
}

function parseDocument(source) {
  const { data, content: markdown } = matter(source, { engines: { javascript: disabledJs, js: disabledJs } });
  const prefix = source.slice(0, source.length - markdown.length);
  const lineOffset = (prefix.match(/\n/g) || []).length;
  return { data: data ?? {}, markdown, lineOffset };
}

module.exports = { parseDocument };
