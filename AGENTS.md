# AGENTS.md

Chinese-first A4 PDF themes for `md-to-pdf` (CommonJS, Node >= 22.12, npm). No bundler or linter. `docs/architecture.md` has the design rationale; read it before changing pagination, fonts, KaTeX, or Mermaid.

## Commands

- CI unit job (no Chromium needed): `npm run check:contrast && npm run test:unit`, plus `node --check` on `md-to-pdf*.js scripts/*.js scripts/*.mjs test/*.js`. The render job runs `node --test test/render.test.js`.
- `npm test` runs everything, including `test/render.test.js`, which renders fixtures with real Chromium and needs static Noto Serif/Sans SC TTFs, Sarasa Mono SC, and poppler (`pdfinfo`, `pdffonts`, `pdftotext`, `pdftoppm`, `pdfimages`). Use `npm run test:unit` if those are missing.
- Single test file: `node --test test/markdown.test.js`.
- Render with outputs elsewhere: `npm run render:all -- --theme night --outdir dist file.md`. All `npm run render*` commands use `scripts/render.js` and apply per-document settings, including a sibling `<doc>.css` and the frontmatter `header_label`. For native `md-to-pdf` options use `npx md-to-pdf --config-file md-to-pdf.config.js`.
- Rebuild the committed examples with `npm run build:all`, then `npm run verify:examples`. `example.pdf`, `example-night.pdf`, and `example-mono.pdf` are tracked; other `*.pdf` and `example.html` are gitignored.
- `build:night` and `build:mono` do string replacement on `example.md`. If you edit the strings they match (the colour sentence in the opening quote, the figure path, the figure caption), update the scripts too.

## Architecture

- `md-to-pdf.config.js` defines the marked extensions, inlined KaTeX CSS, page scripts, `pdf_options`, and header and footer templates. `scripts/render-pdf.js` applies them in Chromium. Theme is chosen by the `MD_THEME` env var at load time (`light`, `night`, `mono`). The `md-to-pdf.{night,mono}.config.js` files only set it and re-export. `render.js` must set `MD_THEME` before requiring the config.
- Theme = shared layout in `academic-markdown.css` + color-only overlay CSS. Do not put layout in the night/mono files.
- Colors live in three places with no single source: CSS `:root` variables, `PAGE_COLORS` (header/footer), and `MERMAID_VARIABLES` in the config. Change them together and run `npm run check:contrast`.
- `PAGE` in the config defines the default page geometry. Rendering uses the effective `pdf_options`, and `verify.js` uses the configured margins unless given `--margin`.
- New markdown syntax goes in `marked_extensions`. If it needs page-break control, also add it to the `may-break` `querySelectorAll` in `pageRuntime`.
- Table layout is split between CSS and `pageRuntime`: CSS picks the type size by column count (`--table-size`), the runtime tags short columns `.nowrap` and shrinks `--table-size` when a table is still wider than the text block. Read decision 16 in `docs/architecture.md` before touching either side.
- Adding a theme touches several files. Follow "新增主题" in `docs/architecture.md`.

## Gotchas

- Fonts must be static TTF. Variable fonts and `fonts-noto-cjk` (CFF/OTC) make Chrome emit Type 3 fonts, and `verify.js` fails on those.
- Version pins are deliberate. KaTeX stays at 0.18.10 because of the `marked-katex-extension` peer range. `overrides` forces marked 18 under `md-to-pdf`. Mermaid is pinned at `look: "classic"` with `wrappingWidth: 400`. Do not bump any of these without reading `docs/architecture.md`.
- The renderer serves assets from `basedir` on loopback. Keep inputs and their relative images inside it.
- A failed Mermaid diagram or KaTeX formula does not fail the conversion; the PDF prints "Mermaid 渲染失败" or "KaTeX 渲染失败" and only `verify.js` reports it. KaTeX's `errorColor` is `#cc0001` on purpose; the runtime detects it.
- `verify.js` flags literal `**`. Use `--allow-asterisks` for documents that legitimately show it and `--margin` for PDFs with custom margins. Layout rules are guarded by fixtures with `pdftotext -bbox` assertions in `test/render.test.js` because clipped text is absent from the PDF.
- `package.json` `allowScripts` pins `puppeteer@<version>` so new npm still runs its browser download. Update it with every Puppeteer bump.
- Code comments and CLI messages are English. README, `docs/architecture.md`, and `example.md` are Chinese (`README.en.md` is the English README).
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `build(deps):`, `test:`, `ci:`).
