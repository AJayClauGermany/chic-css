# Markdown, without the classes

This page starts as a Markdown file, not an Elm view or a collection of styled components. The build turns it into ordinary HTML, and the same Chic CSS stylesheet used by the [playground](./index.html) does the rest.

There are no component classes, utility classes, or page-specific style overrides here. This is a baseline for judging the framework's defaults, including the places that still need work.

## Prose and inline elements

Good defaults should make a document readable before its author thinks about presentation. Paragraphs need room to breathe, links need to look like links, and emphasis should remain useful inside a longer passage of text. Resize this page to compare the reading experience on a wide screen and a narrow one.

Use **strong emphasis** for importance, _emphasis_ for a change of voice, and _**both together**_ when the text calls for it. Inline code such as `display: grid` should sit comfortably alongside prose. GitHub-flavored Markdown also gives us ~~deleted text~~ without a custom class.

A [descriptive link to the Markdown guide](https://commonmark.org/help/) should be recognizable without relying on its color alone. Keyboard users should also be able to see which link has focus.

## Heading hierarchy

The page title above is a level-one heading. This section begins at level two; the following headings show the remaining levels in order.

### Level three: a section within a section

Headings should establish a clear hierarchy without needing size utilities.

#### Level four: a more specific subject

A shorter section still uses the same paragraph rhythm.

##### Level five: a finer detail

Smaller headings should remain distinct from the surrounding body text.

###### Level six: the deepest heading

All six heading levels are native elements generated from Markdown.

## Lists

- Start with meaningful content.
- Let native HTML carry its structure.
- Add a class only when the presentation really needs one.

1. Write a Markdown document.
2. Convert it to HTML during the build.
3. Inspect the result using the shared stylesheet.

## Quotations

> The best baseline is the one that has nowhere to hide.
>
> A quotation can contain several paragraphs, **emphasis**, and a [link back to the playground](./index.html). Its spacing should work without an extra wrapper class.

The paragraph after a quotation returns to the normal document flow.

## Code

Inline code like `--chic-accent` uses the same font family as a fenced code block. The block below has no language annotation, syntax highlighter, or generated styling classes.

```
<article>
  <h2>Content comes first</h2>
  <p>The stylesheet should not need a class to recognize a paragraph.</p>
</article>
```

The HTML above is displayed as text, not interpreted as page markup. Code preserves whitespace; a long line should scroll inside the code block rather than widen the whole page.

```
const baseline = "A deliberately long line makes it easier to check whether preformatted content stays inside the viewport when this page is viewed on a narrow screen.";
```

## Tables

Tables and strikethrough are GitHub-flavored Markdown extensions. This simple table uses ordinary header and data cells, without a card or table utility class.

| Element     | Markdown source       | HTML result  |
| ----------- | --------------------- | ------------ |
| Heading     | `## A heading`        | `h2`         |
| Emphasis    | `*a phrase*`          | `em`         |
| Quotation   | `> a quotation`       | `blockquote` |
| Inline code | Backticks around text | `code`       |

## Images

![An abstract landscape with green hills beneath a pale sky and a rust-colored sun.](./markdown-landscape.svg)

This local illustration has an intrinsic width of 1200 pixels. The shared image defaults should keep it inside the page on smaller screens. Its description comes directly from Markdown's alternative-text syntax.

---

## What this baseline does not do

Markdown describes document content, not every interaction an application might need. Forms, dialogs, and disclosure controls still belong in semantic HTML with their required behavior. This page deliberately avoids raw HTML additions and a special prose class so that the framework's unassisted defaults remain visible.

[Return to the interactive playground](./index.html).
