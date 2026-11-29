// Preview an existing site with Chic CSS in place of its own stylesheets, without
// changing its HTML: a quick check of how far a site is from a drop-in migration.
//
//   node scripts/restyle.mjs https://example.com/ https://example.com/about/
//   node scripts/restyle.mjs https://example.com/ --keep project.css --scheme dark
//   node scripts/restyle.mjs https://example.com/ --modules styles,motion,print,chota-bridge
//
// For each URL it saves <name>-<viewport>-original.png and <name>-<viewport>-chic.png in
// restyle/ (ignored by Git). All <link rel="stylesheet"> and <style> elements are removed
// except those whose href contains a --keep substring; then the local packages/css
// modules named by --modules (default styles,motion,print) are injected. Add
// chota-bridge to preview a Chota site before its templates change.
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const viewports = { desktop: { width: 1280, height: 900 }, mobile: { width: 390, height: 844 } };
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    keep: { type: "string", default: "" },
    modules: { type: "string", default: "styles,motion,print" },
    out: { type: "string", default: "restyle" },
    scheme: { type: "string", default: "light" },
    media: { type: "string", default: "screen" },
    viewports: { type: "string", default: "desktop,mobile" },
  },
});
if (!positionals.length) {
  console.error("Usage: node scripts/restyle.mjs <url>... [--keep a.css,b.css] [--scheme dark]");
  process.exit(1);
}

const keep = values.keep.split(",").filter(Boolean);
const css = (
  await Promise.all(
    values.modules
      .split(",")
      .filter(Boolean)
      .map((name) => readFile(resolve(root, "packages/css", `${name}.css`), "utf8")),
  )
).join("\n");
const out = resolve(root, values.out);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();

for (const url of positionals) {
  const name = new URL(url).pathname.replace(/^\/|\/$/g, "").replaceAll("/", "-") || "index";
  for (const size of values.viewports.split(",")) {
    const context = await browser.newContext({
      viewport: viewports[size],
      colorScheme: values.scheme,
    });
    const page = await context.newPage();
    await page.emulateMedia({ media: values.media });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.screenshot({ path: resolve(out, `${name}-${size}-original.png`), fullPage: true });
    await page.evaluate(
      ({ text, keep }) => {
        for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) {
          const href = node.getAttribute("href") ?? "";
          if (!keep.some((part) => href.includes(part))) node.remove();
        }
        const style = Object.assign(document.createElement("style"), { textContent: text });
        document.head.prepend(style);
      },
      { text: css, keep },
    );
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    await page.screenshot({ path: resolve(out, `${name}-${size}-chic.png`), fullPage: true });
    console.log(`✓ ${name}-${size}${overflow > 0 ? ` (horizontal overflow: ${overflow}px)` : ""}`);
    await context.close();
  }
}

await browser.close();
console.log(`Saved to ${values.out}/`);
