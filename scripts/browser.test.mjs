// Browser checks for state that HTML and CSS handle without JavaScript. Every page
// here runs with JavaScript disabled in Chromium (the browser Playwright installs).
// If Chromium is missing, the tests are skipped with the command that installs it.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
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
const dark = "rgb(19, 21, 27)";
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

test("motion: carousel slides dim away from the center, unless motion is reduced", async (t) => {
  const body = `<ul class="carousel" aria-label="Slides"><li>One</li><li>Two</li><li>Three</li></ul>`;
  const sheets = [css("styles.css"), css("motion.css")];
  const opacities = (page) =>
    page
      .locator(".carousel > li")
      .evaluateAll((items) => items.map((e) => getComputedStyle(e).opacity));
  const page = await open(t, body, { sheets });
  if (!page) return;
  assert.deepEqual(await opacities(page), ["1", "0.35", "0.35"]);
  const reduced = await open(t, body, { sheets, reducedMotion: "reduce" });
  assert.deepEqual(await opacities(reduced), ["1", "1", "1"]);
});

test("motion: the reading progress bar follows the page scroll", async (t) => {
  const page = await open(t, `<main><p style="block-size: 300vh">Long</p></main>`, {
    sheets: [css("styles.css"), css("motion.css")],
  });
  if (!page) return;
  await page.locator("body").evaluate((body) => body.classList.add("reading-progress"));
  // Scroll timelines update with the next frame, so poll instead of reading once.
  const progress = async (expected) => {
    let value;
    for (let attempt = 0; attempt < 20 && value !== expected; attempt++) {
      await page.waitForTimeout(50);
      value = await page.evaluate(
        () => document.getAnimations()[0]?.effect.getComputedTiming().progress,
      );
    }
    return value;
  };
  assert.equal(await progress(0), 0);
  await page.evaluate(() =>
    scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }),
  );
  assert.equal(await progress(1), 1);
});

test("print: a reading page puts asides and link addresses in the margin", async (t) => {
  const page = await open(
    t,
    `<main><article><h1>Title</h1>
      <p id="text">Some text with <a id="link" href="https://example.com/">a link</a> in it.</p>
      <aside id="note"><p>A side note.</p></aside><p>More text.</p></article></main>`,
    { sheets: [css("styles.css"), css("print.css")] },
  );
  if (!page) return;
  await page.emulateMedia({ media: "print" });
  const text = await page.locator("#text").boundingBox();
  const note = await page.locator("#note").boundingBox();
  assert.ok(note.x >= text.x + text.width, "the aside sits beside the text column");
  const address = await page
    .locator("#link")
    .evaluate((link) => [
      getComputedStyle(link, "::before").content,
      getComputedStyle(link, "::before").float,
    ]);
  assert.match(address[0], /attr\(href\)|example\.com/);
  assert.equal(address[1], "inline-end");
});

test("print: other pages hang each section heading in a left column", async (t) => {
  const page = await open(
    t,
    `<main><section><h2 id="heading">About</h2><p id="text">Text.</p></section></main>`,
    { sheets: [css("styles.css"), css("print.css")] },
  );
  if (!page) return;
  await page.emulateMedia({ media: "print" });
  const heading = await page.locator("#heading").boundingBox();
  const text = await page.locator("#text").boundingBox();
  assert.ok(heading.x + heading.width <= text.x, "the heading is left of the content");
  assert.ok(Math.abs(heading.y - text.y) < 8, "and level with its first line");
});
