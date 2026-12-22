// Browser checks for state that HTML and CSS handle without JavaScript. Every page
// here runs with JavaScript disabled in Chromium (the browser Playwright installs).
// If Chromium is missing, the tests are skipped with the command that installs it.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { predictLuminance } from "./prove/color.mjs";
import { inScheme, parseValue, readStylesheet, resolveValue } from "./prove/css.mjs";
import { compileVariant, packagesRoot } from "./styles.mjs";

const css = (file) => pathToFileURL(resolve(packagesRoot, "css", file)).href;
let browser;
let dir;
let skip = false;

before(async () => {
  dir = await mkdtemp(resolve(tmpdir(), "chic-browser-"));
  browser = await chromium.launch().catch((error) => {
    skip = `Chromium is not available (${error.message.split("\n")[0]}). Install it with: yarn playwright install chromium`;
  });
});

after(async () => {
  await browser?.close();
  await rm(dir, { recursive: true, force: true });
});

async function open(t, body, { sheets = [css("styles.css")], ...options } = {}) {
  if (skip) return t.skip(skip);
  const file = resolve(dir, `${Math.random().toString(36).slice(2)}.html`);
  const links = sheets.map((href) => `<link rel="stylesheet" href="${href}">`).join("");
  await writeFile(
    file,
    `<!doctype html><html lang="en"><head>${links}</head><body>${body}</body></html>`,
  );
  const context = await browser.newContext({ javaScriptEnabled: false, ...options });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(pathToFileURL(file).href);
  return page;
}

const scheme = (page) =>
  page.locator("html").evaluate((html) => {
    const style = getComputedStyle(html);
    return { scheme: style.colorScheme, background: style.backgroundColor };
  });
const dark = "rgb(24, 25, 28)";
const light = "rgb(255, 255, 255)";

const pickers = `
  <select id="select" data-theme-picker aria-label="Theme">
    <option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option>
  </select>
  <fieldset data-theme-picker><legend>Theme</legend>
    <label><input type="radio" name="t" value="auto" checked> Auto</label>
    <label><input type="radio" name="t" value="light"> Light</label>
    <label><input type="radio" name="t" value="dark"> Dark</label>
  </fieldset>`;

for (const build of ["css", "scss", "less", "stylus"]) {
  test(`${build}: theme picker select and radios switch the scheme without JavaScript`, async (t) => {
    let sheets = [css("styles.css")];
    if (build !== "css") {
      const file = resolve(dir, `${build}.css`);
      await writeFile(file, await compileVariant(build));
      sheets = [pathToFileURL(file).href];
    }
    for (const system of ["light", "dark"]) {
      const page = await open(t, pickers, { sheets, colorScheme: system });
      if (!page) return;
      assert.equal((await scheme(page)).background, system === "dark" ? dark : light);
      await page.selectOption("#select", "dark");
      assert.deepEqual(await scheme(page), { scheme: "dark", background: dark });
      await page.selectOption("#select", "light");
      assert.deepEqual(await scheme(page), { scheme: "light", background: light });
      await page.selectOption("#select", "auto");
      await page.check("input[value=dark]");
      assert.deepEqual(await scheme(page), { scheme: "dark", background: dark });
    }
  });
}

test("a theme toggle checkbox flips the system scheme", async (t) => {
  for (const [system, flipped] of [
    ["light", dark],
    ["dark", light],
  ]) {
    const page = await open(
      t,
      `<label><input id="toggle" type="checkbox" data-theme-picker value="toggle"> Switch theme</label>`,
      { colorScheme: system },
    );
    if (!page) return;
    await page.check("#toggle");
    assert.equal((await scheme(page)).background, flipped);
    await page.uncheck("#toggle");
    assert.equal((await scheme(page)).background, system === "dark" ? dark : light);
  }
});

test("data-theme switches one subtree", async (t) => {
  const page = await open(t, `<section id="s" data-theme="dark"><p>Dark</p></section>`, {
    colorScheme: "light",
  });
  if (!page) return;
  assert.equal((await scheme(page)).background, light);
  assert.equal(await page.locator("#s").evaluate((e) => getComputedStyle(e).backgroundColor), dark);
});

test("dialogs and popovers open from HTML attributes", async (t) => {
  const page = await open(
    t,
    `<main>
      <button id="open" type="button" commandfor="d" command="show-modal">Open</button>
      <dialog id="d"><p>Dialog</p></dialog>
      <button id="menu" type="button" popovertarget="p">Menu</button>
      <div id="p" popover><p>Popover</p></div>
    </main>`,
  );
  if (!page) return;
  await page.click("#open");
  assert.ok(await page.locator("#d").isVisible());
  await page.keyboard.press("Escape");
  await page.locator("#d").waitFor({ state: "hidden" });
  await page.click("#menu");
  assert.ok(await page.locator("#p").isVisible());
  const button = await page.locator("#menu").boundingBox();
  const popover = await page.locator("#p").boundingBox();
  assert.ok(popover.y >= button.y + button.height, "The popover opens below its button");
});

test("a popover header nav is inline on wide screens and a menu on small ones", async (t) => {
  const body = `<header><a href="#">Brand</a>
    <button id="menu" type="button" popovertarget="nav">Menu</button>
    <nav id="nav" popover aria-label="Main"><ul><li><a href="#a">A</a></li></ul></nav></header>`;
  const wide = await open(t, body, { viewport: { width: 1200, height: 800 } });
  if (!wide) return;
  assert.ok(await wide.locator("#nav").isVisible());
  assert.ok(!(await wide.locator("#menu").isVisible()));
  const narrow = await open(t, body, { viewport: { width: 390, height: 800 } });
  assert.ok(!(await narrow.locator("#nav").isVisible()));
  await narrow.click("#menu");
  assert.ok(await narrow.locator("#nav").isVisible());
});

test("in-page navigation marks the section in view", async (t) => {
  const page = await open(
    t,
    `<main><nav aria-label="On this page"><a id="la" href="#a">A</a> <a id="lb" href="#b">B</a></nav>
      <section id="a" style="block-size: 150vh"><h2>A</h2></section>
      <section id="b" style="block-size: 150vh"><h2>B</h2></section></main>`,
  );
  if (!page) return;
  await page.locator("#b").scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  assert.ok(await page.locator("#lb").evaluate((a) => a.matches(":target-current")));
  assert.ok(!(await page.locator("#la").evaluate((a) => a.matches(":target-current"))));
});

test("header menus scroll-spy only when every link is in the page", async (t) => {
  const page = await open(
    t,
    `<header><a href="#">Brand</a>
      <nav id="mixed" aria-label="Main"><a href="/blog/">Blog</a> <a href="#about">About</a></nav>
      <nav id="local" aria-label="Sections"><a href="#top">Top</a> <a href="#about">About</a></nav>
    </header><main id="about"><p>About</p></main>`,
  );
  if (!page) return;
  const group = (id) =>
    page
      .locator(id)
      .evaluate((nav) => getComputedStyle(nav).getPropertyValue("scroll-target-group"));
  assert.equal(await group("#mixed"), "none");
  assert.equal(await group("#local"), "auto");
});

test("carousel buttons scroll without JavaScript", async (t) => {
  const page = await open(
    t,
    `<main><ul id="c" class="carousel" aria-label="Slides">
      <li style="block-size: 200px">One</li><li style="block-size: 200px">Two</li>
    </ul></main>`,
  );
  if (!page) return;
  const box = await page.locator("#c").boundingBox();
  // The generated "next" button sits inside the carousel's inline-end edge, centered.
  await page.mouse.click(box.x + box.width - 28, box.y + box.height / 2);
  await page.waitForFunction(() => document.getElementById("c").scrollLeft > 0, null, {
    timeout: 2000,
  });
});

test("the skip link stays hidden until it has focus", async (t) => {
  const page = await open(t, `<a id="skip" href="#main">Skip</a><main id="main"><p>Hi</p></main>`);
  if (!page) return;
  assert.ok((await page.locator("#skip").boundingBox()).width <= 1);
  await page.keyboard.press("Tab");
  assert.ok((await page.locator("#skip").boundingBox()).width > 1);
});

test("an invalid field colors its hint after the visitor leaves it", async (t) => {
  const page = await open(
    t,
    `<form><label for="e">Email</label><input id="e" type="email">
      <small id="h">Hint</small><button>Send</button></form>`,
  );
  if (!page) return;
  const hint = () => page.locator("#h").evaluate((e) => getComputedStyle(e).color);
  const before = await hint();
  await page.fill("#e", "not an email");
  await page.locator("#e").blur();
  assert.notEqual(await hint(), before);
});

test("structure and its classes give the same components", async (t) => {
  const page = await open(
    t,
    `<main>
      <section id="cards"><h2>Work</h2><article id="a">One</article><article>Two</article></section>
      <section id="single"><article id="lone">Only</article></section>
      <div class="card" id="card">Card</div>
      <ol id="times"><li><time>2026</time> Now</li><li><time>2025</time> Then</li></ol>
      <ol id="plain"><li>One</li></ol>
      <ul id="steps" class="timeline"><li>One</li></ul>
      <p><a id="rel" rel="tag" href="#">Topic</a> <span id="tag" class="tag">Topic</span></p>
    </main>`,
  );
  if (!page) return;
  const style = (id, property) =>
    page.locator(id).evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), property);
  assert.equal(await style("#cards", "display"), "grid");
  assert.equal(await style("#single", "display"), "block");
  // Two articles pair up beside each other; the heading spans both columns.
  const [one, two] = await Promise.all(
    ["#a", "#a + article"].map((selector) => page.locator(selector).boundingBox()),
  );
  assert.equal(one.y, two.y);
  for (const property of ["padding-top", "box-shadow", "border-radius"]) {
    assert.equal(await style("#a", property), await style("#card", property));
    assert.notEqual(await style("#lone", property), await style("#card", property));
  }
  assert.equal(await style("#times", "list-style-type"), "none");
  assert.equal(await style("#steps", "list-style-type"), "none");
  assert.equal(await style("#plain", "list-style-type"), "decimal");
  assert.equal(await style("#rel", "text-transform"), await style("#tag", "text-transform"));
  assert.equal(await style("#rel", "border-top-width"), "1px");
});

test("root settings restyle the page, and one element can differ", async (t) => {
  const page = await open(
    t,
    `<style>:root { --chic-heading-size: 3em; --chic-border-width: 3px; --chic-control-height: 4rem;
        --chic-card-padding: 40px; }</style>
      <main><h1 id="h1">Title</h1><h3 id="h3">Sub</h3><input id="i">
      <div class="card" id="card">Card</div>
      <div class="card" id="own" style="--chic-card-padding: 8px">Card</div></main>`,
  );
  if (!page) return;
  const px = (id, property) =>
    page.locator(id).evaluate((e, p) => parseFloat(getComputedStyle(e)[p]), property);
  assert.equal(await px("#h1", "fontSize"), 48);
  // h3 sits halfway between the body size and the h1.
  assert.equal(await px("#h3", "fontSize"), 32);
  assert.equal(await px("#i", "borderTopWidth"), 3);
  assert.equal(await px("#i", "minHeight"), 64);
  assert.equal(await px("#card", "paddingTop"), 40);
  assert.equal(await px("#own", "paddingTop"), 8);
});

// `yarn prove` reasons about colors with its own model; this ties that model to what
// Chromium paints, including the jump in --chic-on-accent and out-of-gamut colors.
test("the prover's color model agrees with Chromium", async (t) => {
  const steps = ["00", "55", "aa", "ff"];
  const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
  colors.push("#6a5afc", "#127c4a", "#179409", "#a901ff");
  const tokens = [
    "accent",
    "accent-hover",
    "accent-fill-hover",
    "on-accent",
    "muted",
    "danger",
    "bg",
  ];
  const cases = ["light", "dark"].flatMap((theme) =>
    colors.flatMap((color) => tokens.map((token) => ({ theme, color, token }))),
  );
  const page = await open(
    t,
    cases
      .map(
        ({ theme, color, token }) =>
          `<i data-theme="${theme}" style="--chic-primary: ${color}; --chic-error: ${color}; background: var(--chic-${token})"></i>`,
      )
      .join(""),
  );
  if (!page) return;
  const painted = await page.locator("i").evaluateAll((elements) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    return elements.map((element) => {
      context.fillStyle = getComputedStyle(element).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    });
  });
  const sheet = readStylesheet(await readFile(resolve(packagesRoot, "css/styles.css"), "utf8"));
  const luminance = ([r, g, b], nudge) =>
    [r, g, b]
      .map((v) => Math.min(255, Math.max(0, v + nudge)) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [i, { theme, color, token }] of cases.entries()) {
    const lookup = (name) => {
      if (name === "--chic-primary" || name === "--chic-error") return { color };
      const value = sheet.winner(":root", name);
      return value && parseValue(value);
    };
    const node = resolveValue(parseValue(`var(--chic-${token})`), sheet, lookup);
    const [low, high] = predictLuminance(inScheme(node, theme));
    // One 8-bit step either way per channel covers the browser's rounding.
    assert.ok(
      low <= luminance(painted[i], 1) && high >= luminance(painted[i], -1),
      `${theme} --chic-${token} of ${color}: painted ${painted[i]}, predicted ${low}`,
    );
  }
});
