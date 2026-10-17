import { Transformer } from "@parcel/plugin";
import { marked } from "marked";

export default new Transformer({
  async transform({ asset }) {
    // Only repository-authored Markdown is supported; Marked does not sanitize HTML.
    const content = await marked.parse(await asset.getCode(), { gfm: true });

    asset.type = "html";
    asset.setCode(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="A Markdown baseline for Chic CSS: plain HTML styled without component or utility classes.">
    <title>Chic CSS | Markdown Baseline</title>
    <link rel="stylesheet" href="./styles.css">
  </head>
  <body>
    <header>
      <a href="./index.html">Chic CSS</a>
      <nav aria-label="Main navigation">
        <a href="./index.html">Playground</a> / <a href="./markdown.md" aria-current="page">Markdown</a>
        / <a href="./variants.html">Variants</a>
      </nav>
    </header>
    <main>${content}</main>
    <footer><small>Chic CSS / Markdown content. Native HTML. No page-specific styles.</small></footer>
  </body>
</html>`);

    return [asset];
  },
});
