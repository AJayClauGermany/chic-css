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
      primary: "#123456",
      space: "1.5rem",
      width: "64rem",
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
  const hooks = new Set(["--chic-grid-min", "--chic-delay", "--chic-row-gap"]);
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

test("scroll-driven animations avoid the animation shorthand", async () => {
  // Parcel's CSS minifier folds animation-timeline into the animation shorthand, which
  // browsers reject, silently dropping the animation. Longhands survive untouched.
  const css = await readFile(resolve(packagesRoot, "css/motion.css"), "utf8");
  for (const [rule] of css.matchAll(/[^{}]*\{[^{}]*animation-timeline:[^{}]*\}/g)) {
    assert.doesNotMatch(rule, /\banimation:/, `Use animation longhands in:${rule}`);
  }
});
