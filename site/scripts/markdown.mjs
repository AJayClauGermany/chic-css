// Render src/markdown.md into the ignored src/markdown.html page, which Parcel then
// bundles like any other HTML entry. Neither Parcel 2 nor Parcel 3 can wrap Markdown
// in a document shell without a plugin, so this happens before Parcel runs.
// Only repository-authored Markdown is supported: Marked does not sanitize raw HTML.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { marked } from "marked";

export const source = resolve(import.meta.dirname, "../src/markdown.md");
export const output = resolve(import.meta.dirname, "../src/markdown.html");

export async function renderMarkdown() {
  const content = await marked.parse(await readFile(source, "utf8"), { gfm: true });
  await writeFile(
    output,
    `<!doctype html>
<!-- Generated from markdown.md by scripts/markdown.mjs. Do not edit. -->
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="A Markdown baseline for Chic CSS: plain HTML styled without component or utility classes.">
    <title>Chic CSS | Markdown Baseline</title>
    <link rel="stylesheet" href="npm:@chic-css/css/styles.css">
  </head>
  <body>
    <a href="#content">Skip to content</a>
    <header>
      <a href="./index.html">Chic CSS</a>
      <nav aria-label="Main">
        <ul>
          <li><a href="./index.html">Overview</a></li>
          <li><a href="./elements.html">Elements</a></li>
          <li><a href="./components.html">Components</a></li>
          <li><a href="./portfolio.html">Portfolio</a></li>
          <li><a href="./blog.html">Blog</a></li>
          <li><a href="./markdown.html" aria-current="page">Markdown</a></li>
          <li><a href="./variants.html">Variants</a></li>
          <li><a href="./customize.html">Customize</a></li>
        </ul>
      </nav>
    </header>
    <main id="content"><article>${content}</article></main>
    <footer><p>Chic CSS / Markdown content. Native HTML. No page-specific styles.</p></footer>
  </body>
</html>
`,
  );
}

if (import.meta.main) await renderMarkdown();
