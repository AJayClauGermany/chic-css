// Capture every demo page so design changes can be reviewed as images.
//
//   node scripts/screenshots.mjs                      Chic CSS, desktop and mobile
//   node scripts/screenshots.mjs --reference chota    the same pages styled by a reference
//   node scripts/screenshots.mjs --reference all --pages markdown,elements
//   node scripts/screenshots.mjs --scheme dark        dark color scheme (files end in -dark)
//   node scripts/screenshots.mjs --media print        print styles (files end in -print)
//   node scripts/screenshots.mjs --no-js              JavaScript disabled (files end in -nojs)
//
// Pages come from the running dev server (`yarn dev`, or --url for another server). Images
// go to screenshots/ (ignored by Git). A reference run strips the page's stylesheets and
// injects inspired-css-frameworks/<name>/*.css, so the same HTML can be compared with the
// frameworks Chic CSS borrows from; their class-based components will not apply.
// Playwright's browser is downloaded separately: `yarn playwright install chromium`.
import { mkdir, readdir, readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const referenceDir = resolve(root, "inspired-css-frameworks");
const viewports = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
};

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:1234" },
    out: { type: "string", default: "screenshots" },
    pages: { type: "string" },
    viewports: { type: "string", default: Object.keys(viewports).join(",") },
    reference: { type: "string" },
    scheme: { type: "string", default: "light" },
    media: { type: "string", default: "screen" },
    "no-js": { type: "boolean", default: false },
    scale: { type: "string", default: "1" },
  },
});

// Every site/src/*.html page, plus the page rendered from markdown.md.
async function listPages() {
  const files = await readdir(resolve(root, "site/src"));
  const names = files.filter((f) => /\.(html|md)$/.test(f)).map((f) => f.replace(/\.\w+$/, ""));
  return [...new Set(names)].sort();
}

async function listReferences() {
  const names = [];
  for (const entry of await readdir(referenceDir, { withFileTypes: true })) {
    if (entry.isDirectory()) names.push(entry.name);
  }
  return names.sort();
}

async function referenceCss(name) {
  const dir = resolve(referenceDir, name);
  const sheets = (await readdir(dir)).filter((f) => f.endsWith(".css"));
  if (sheets.length !== 1) throw new Error(`Expected one stylesheet in ${dir}`);
  return readFile(resolve(dir, sheets[0]), "utf8");
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const split = (list) =>
  list
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
const pages = values.pages ? split(values.pages) : await listPages();
const sizes = split(values.viewports);
for (const size of sizes) if (!viewports[size]) fail(`Unknown viewport: ${size}`);
if (!["light", "dark"].includes(values.scheme)) fail(`Unknown scheme: ${values.scheme}`);
if (!["screen", "print"].includes(values.media)) fail(`Unknown media: ${values.media}`);
const variant = [
  values.scheme === "dark" && "-dark",
  values.media === "print" && "-print",
  values["no-js"] && "-nojs",
]
  .filter(Boolean)
  .join("");

// "chic" is the project's own stylesheet; "browser" removes all styles.
let themes = ["chic"];
if (values.reference) {
  const available = await listReferences();
  themes = values.reference === "all" ? available : split(values.reference);
  for (const theme of themes) {
    if (theme !== "chic" && theme !== "browser" && !available.includes(theme)) {
      fail(`Unknown reference: ${theme}. Available: chic, browser, ${available.join(", ")}`);
    }
  }
}

try {
  await fetch(values.url);
} catch {
  fail(`Nothing is answering at ${values.url}. Start mise exec -- yarn dev, or pass --url.`);
}

const out = resolve(root, values.out);
await mkdir(out, { recursive: true });
const browser = await chromium
  .launch()
  .catch((error) =>
    fail(
      `${error.message.split("\n")[0]}\nInstall the browser with: mise exec -- yarn playwright install chromium`,
    ),
  );
let problems = 0;

for (const theme of themes) {
  const css = theme === "chic" || theme === "browser" ? undefined : await referenceCss(theme);
  for (const size of sizes) {
    const context = await browser.newContext({
      viewport: viewports[size],
      deviceScaleFactor: Number(values.scale),
      colorScheme: values.scheme,
      javaScriptEnabled: !values["no-js"],
    });
    for (const name of pages) {
      const page = await context.newPage();
      await page.emulateMedia({ media: values.media });
      const errors = [];
      page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("requestfailed", (req) => errors.push(`failed: ${req.url()}`));
      const response = await page.goto(new URL(`${name}.html`, values.url).href, {
        waitUntil: "networkidle",
      });
      if (!response?.ok()) errors.push(`HTTP ${response?.status()}`);
      if (theme !== "chic") {
        await page.evaluate((text) => {
          for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) {
            node.remove();
          }
          if (text)
            document.head.append(
              Object.assign(document.createElement("style"), { textContent: text }),
            );
        }, css);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 0 && theme === "chic") errors.push(`horizontal overflow: ${overflow}px`);
      const suffix = theme === "chic" ? "" : `-${theme}`;
      const file = resolve(out, `${name}-${size}${suffix}${variant}.png`);
      await page.screenshot({ path: file, fullPage: true });
      problems += errors.length;
      console.log(
        `${errors.length ? "!" : "✓"} ${basename(file)}${errors.map((e) => `\n    ${e}`).join("")}`,
      );
      await page.close();
    }
    await context.close();
  }
}

await browser.close();
console.log(`Saved to ${values.out}/`);
if (problems) process.exitCode = 1;
