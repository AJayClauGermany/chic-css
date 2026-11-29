import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { test } from "node:test";
import { compareVariant, compileVariant, packagesRoot, variants } from "./styles.mjs";

const baseline = await readFile(resolve(packagesRoot, "css/styles.css"), "utf8");

for (const [name, variant] of Object.entries(variants)) {
  test(`${name}: shared rules, token coverage, native functions, and license survive compilation`, async () => {
    // Intentional theme edits are allowed; compare:styles --strict checks default-value parity.
    compareVariant(baseline, await compileVariant(name));
  });

  test(`${name}: one configuration file controls colors, dimensions, and native CSS values`, async (t) => {
    const fixture = await mkdtemp(resolve(tmpdir(), "chic-styles-"));
    t.after(() => rm(fixture, { recursive: true, force: true }));
    // Copy only sources, keeping the packages/<name>/src -> packages/css layout.
    await cp(resolve(packagesRoot, "css/styles.css"), resolve(fixture, "css/styles.css"));
    await cp(resolve(packagesRoot, name, "src"), resolve(fixture, name, "src"), {
      recursive: true,
    });
    const file = resolve(fixture, name, variant.config);
    let config = await readFile(file, "utf8");
    const replacements = {
      accent: "#123456",
      "space-3": "1.5rem",
      "content-width": "64rem",
      gutter:
        name === "scss"
          ? "var(--site-gutter, clamp(1rem, 5vw, 4rem))"
          : name === "less"
            ? '~"var(--site-gutter, clamp(1rem, 5vw, 4rem))"'
            : "unquote('var(--site-gutter, clamp(1rem, 5vw, 4rem))')",
    };
    for (const [key, value] of Object.entries(replacements)) {
      const pattern = new RegExp(`^(\\s*["']?${key}["']?: )[^\\n]+`, "m");
      assert.match(config, pattern, `Missing editable ${key} setting`);
      config = config.replace(pattern, `$1${value}${name === "less" ? ";" : ","}`);
    }
    await writeFile(file, config);
    const differences = compareVariant(baseline, await compileVariant(name, fixture));
    for (const key of Object.keys(replacements)) {
      const expected =
        key === "gutter" ? "var(--site-gutter,clamp(1rem,5vw,4rem))" : replacements[key];
      assert.equal(
        differences.find((change) => change.property === `--chic-${key}`)?.configured,
        expected,
      );
    }
  });
}

test("comparison rejects selector, value, order, license, and token regressions", async () => {
  const css = await compileVariant("less");
  for (const broken of [
    css.replace(":focus-visible", ":focus"),
    css.replace("outline-offset: 4px", "outline-offset: 0"),
    css.replace("color-scheme: light;", "--chic-background: #f5f3e9; color-scheme: light;"),
    css.replace("Copyright (c) 2017 Jenil Gogari", "Copyright removed"),
    css.replace(/--chic-radius: [^;]+;(?![\s\S]*--chic-radius)/, ""),
    css.replace(/--chic-radius: [^;]+;(?![\s\S]*--chic-radius)/, "--chic-radius: 1rem !important;"),
  ]) {
    assert.throws(() => compareVariant(baseline, broken));
  }
});

test("math normalization preserves grouping when calc is part of a larger expression", async () => {
  const original = "min(calc(100% - 2 * var(--chic-gutter)),";
  const grouped = "min(calc(100% - 2 * var(--chic-gutter)) * 2,";
  const ungrouped = "min(100% - 2 * var(--chic-gutter) * 2,";
  const css = await compileVariant("less");
  assert.throws(() =>
    compareVariant(baseline.replace(original, grouped), css.replace(original, ungrouped)),
  );
});
