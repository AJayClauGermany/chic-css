import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { compareVariant, compileVariant, packagesRoot, variants } from "./styles.mjs";

const baseline = await readFile(resolve(packagesRoot, "css/styles.css"), "utf8");

// A site's own entry file for each package: configure the build, then theme a subtree.
const sites = {
  scss: {
    entry: "src/site.scss",
    configure: `@use "styles" as chic with (
      $primary: #123456,
      $primary-dark: #abcdef,
      $space: 1.5rem,
      $width: 64rem,
      $gutter: var(--site-gutter, clamp(1rem, 5vw, 4rem))
    );\n`,
    theme: `[data-theme="brand"] { @include chic.theme((primary: red, radius: 1rem)); }\n`,
  },
  less: {
    entry: "src/site.less",
    configure: `@import "styles.less";
      @chic-primary: #123456;
      @chic-primary-dark: #abcdef;
      @chic-space: 1.5rem;
      @chic-width: 64rem;
      @chic-gutter: ~"var(--site-gutter, clamp(1rem, 5vw, 4rem))";\n`,
    theme: `[data-theme="brand"] { .chic-theme({ primary: red; radius: 1rem; }); }\n`,
  },
  stylus: {
    entry: "src/site.styl",
    configure: `chic-primary = #123456
chic-primary-dark = #abcdef
chic-space = 1.5rem
chic-width = 64rem
chic-gutter = unquote('var(--site-gutter, clamp(1rem, 5vw, 4rem))')
@require 'styles'\n`,
    theme: `[data-theme="brand"]\n  chic-theme({ primary: red, radius: 1rem })\n`,
  },
};

for (const name of Object.keys(variants)) {
  test(`${name}: shared rules, token coverage, native functions, and license survive compilation`, async () => {
    // Intentional theme edits are allowed; compare:styles --strict checks default-value parity.
    compareVariant(baseline, await compileVariant(name));
  });

  test(`${name}: settings are overridden the way the language expects`, async (t) => {
    const fixture = await mkdtemp(resolve(tmpdir(), "chic-styles-"));
    t.after(() => rm(fixture, { recursive: true, force: true }));
    // Copy only sources, keeping the packages/<name>/src -> packages/css layout.
    await cp(resolve(packagesRoot, "css/styles.css"), resolve(fixture, "css/styles.css"));
    await cp(resolve(packagesRoot, name, "src"), resolve(fixture, name, "src"), {
      recursive: true,
    });
    const site = sites[name];
    await writeFile(resolve(fixture, name, site.entry), site.configure);
    const differences = compareVariant(baseline, await compileVariant(name, fixture, site.entry));
    assert.deepEqual(
      Object.fromEntries(differences.map((change) => [change.property, change.configured])),
      {
        "--chic-primary": "#123456",
        "--chic-primary-dark": "#abcdef",
        "--chic-space": "1.5rem",
        "--chic-width": "64rem",
        "--chic-gutter": "var(--site-gutter,clamp(1rem,5vw,4rem))",
      },
    );

    // The helpers scope settings to a subtree and never touch the shared rules.
    await writeFile(resolve(fixture, name, site.entry), site.configure + site.theme);
    const themed = await compileVariant(name, fixture, site.entry);
    assert.match(
      themed.slice(themed.lastIndexOf("[data-theme")).replaceAll(/\s+/g, " "),
      /^\[data-theme="?brand"?\] \{ --chic-primary: (red|#f00); --chic-radius: 1rem; \}/,
    );
  });
}

test("comparison rejects selector, value, order, license, and token regressions", async () => {
  const css = await compileVariant("less");
  for (const broken of [
    css.replace(":focus-visible", ":focus"),
    css.replace("outline-offset: 2px", "outline-offset: 0"),
    css.replace(/--chic-radius: [^;]+;(?![\s\S]*--chic-radius)/, "$& --chic-radius: 1rem;"),
    css.replace("Copyright (c) 2017 Jenil Gogari", "Copyright removed"),
    css.replace(/--chic-radius: [^;]+;(?![\s\S]*--chic-radius)/, ""),
    css.replace(/--chic-radius: [^;]+;(?![\s\S]*--chic-radius)/, "--chic-radius: 1rem !important;"),
  ]) {
    assert.throws(() => compareVariant(baseline, broken));
  }
});

test("math normalization preserves grouping when calc is part of a larger expression", async () => {
  const original = "min(100% - 2 * var(--chic-gutter),";
  const grouped = "min(calc(100% - 2 * var(--chic-gutter)) * 2,";
  const ungrouped = "min(100% - 2 * var(--chic-gutter) * 2,";
  const css = await compileVariant("less");
  assert.throws(() =>
    compareVariant(baseline.replace(original, grouped), css.replace(original, ungrouped)),
  );
});

test("every token the core and its modules use is declared by the core's :root", async () => {
  // Per-element hooks are documented inputs with a fallback, not root settings.
  const hooks = new Set(["--chic-delay", "--chic-row-gap"]);
  // Optional settings are read with a fallback, e.g. var(--chic-primary-dark, ...).
  const declared = new Set([
    ...baseline.match(/--chic-[\w-]+(?=:)/g),
    ...[...baseline.matchAll(/var\((--chic-[\w-]+),/g)].map(([, name]) => name),
  ]);
  for (const file of [
    "styles.css",
    "motion.css",
    "print.css",
    "open-props.css",
    "chota-bridge.css",
  ]) {
    const css = await readFile(resolve(packagesRoot, "css", file), "utf8");
    for (const [, name] of css.matchAll(/var\((--chic-[\w-]+)/g)) {
      assert.ok(declared.has(name) || hooks.has(name), `${file} uses undeclared ${name}`);
    }
    // Modules may override derived tokens (print forces ink colors) but never invent settings.
    if (file !== "styles.css") {
      for (const [name] of css.matchAll(/--chic-[\w-]+(?=:)/g)) {
        assert.ok(declared.has(name) || hooks.has(name), `${file} declares unknown ${name}`);
      }
    }
  }
});
