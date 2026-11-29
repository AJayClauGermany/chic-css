// Compare each preprocessor package's output with the native CSS core. This parses CSS
// for comparison only; it is not a PostCSS transformation or build pipeline.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";
import valueParser from "postcss-value-parser";
import { compile as less } from "../packages/less/build.mjs";
import { compile as scss } from "../packages/scss/build.mjs";
import { compile as stylus } from "../packages/stylus/build.mjs";

export const packagesRoot = resolve(import.meta.dirname, "../packages");
export const variants = {
  scss: { compile: scss, config: "src/_config.scss" },
  less: { compile: less, config: "src/config.less" },
  stylus: { compile: stylus, config: "src/config.styl" },
};

// `root` holds the css/ and <variant>/ package directories (a copy of packages/ in tests).
export function compileVariant(name, root = packagesRoot) {
  return variants[name].compile(resolve(root, name));
}

function normalizeValue(value) {
  const parsed = valueParser(value);
  parsed.walk((node) => {
    if (node.type === "space") node.value = " ";
    if (node.type === "string") node.quote = '"';
    if (node.type === "div" || node.type === "function") {
      node.before = "";
      node.after = "";
    }
    // Sass removes redundant calc() wrappers directly inside CSS math functions.
    if (node.type === "function" && ["min", "max", "clamp"].includes(node.value)) {
      const significant = node.nodes.filter((child) => child.type !== "space");
      node.nodes = node.nodes.flatMap((child) => {
        const index = significant.indexOf(child);
        const before = significant[index - 1];
        const after = significant[index + 1];
        const isBoundary = (adjacent) =>
          !adjacent || (adjacent.type === "div" && adjacent.value === ",");
        return child.type === "function" &&
          child.value === "calc" &&
          isBoundary(before) &&
          isBoundary(after)
          ? child.nodes
          : [child];
      });
    }
  });
  return parsed.toString().trim();
}

function normalizeSelector(selector) {
  return selectorParser((root) => {
    root.walkAttributes((node) => {
      if (node.value !== undefined) node.setValue(node.value, { quoteMark: '"' });
    });
  }).processSync(selector, { lossless: false });
}

function structure(nodes) {
  return nodes
    .filter((node) => node.type !== "comment")
    .map((node) => {
      switch (node.type) {
        case "rule":
          return ["rule", normalizeSelector(node.selector), structure(node.nodes)];
        case "atrule":
          return [
            "atrule",
            node.name,
            normalizeValue(node.params),
            node.nodes && structure(node.nodes),
          ];
        case "decl":
          return ["decl", node.prop, normalizeValue(node.value), Boolean(node.important)];
        default:
          throw new Error(`Unexpected CSS node: ${node.type}`);
      }
    });
}

export function compareVariant(baseline, compiled) {
  const expected = postcss.parse(baseline);
  const actual = postcss.parse(compiled);
  const overrides = actual.nodes.filter((node) => node.type !== "comment").at(-1);
  assert.equal(overrides?.type, "rule", "The configuration must emit a final rule");
  assert.equal(overrides.selector, ":root", "The configuration must target :root");
  overrides.remove();
  assert.deepEqual(structure(actual.nodes), structure(expected.nodes), "Shared CSS rules changed");
  assert.equal(actual.first.text, expected.first.text, "The upstream license notice must survive");

  // The settings are the --chic-* declarations of the first :root rule (inside
  // @layer chic.tokens); derived tokens live in later rules and are shared CSS.
  let settings;
  expected.walkRules(":root", (rule) => {
    settings ??= rule;
  });
  assert.ok(settings, "The core must declare its settings on :root");
  const defaults = new Map(
    settings.nodes
      .filter((node) => node.type === "decl" && node.prop.startsWith("--chic-"))
      .map((node) => [node.prop, normalizeValue(node.value)]),
  );
  const configured = new Map();
  for (const node of overrides.nodes) {
    if (node.type === "comment") continue;
    assert.equal(node.type, "decl", "Configuration may emit declarations only");
    assert.ok(!node.important, "Configuration should not prevent runtime theme overrides");
    assert.ok(!configured.has(node.prop), `Duplicate configuration token: ${node.prop}`);
    configured.set(node.prop, normalizeValue(node.value));
  }
  // Optional settings have no default declaration; the core reads them with a fallback,
  // as in var(--chic-primary-dark, ...). A configuration may set them too.
  const optional = new Set(
    [...baseline.matchAll(/var\((--chic-[\w-]+),/g)].map(([, name]) => name),
  );
  const required = [...configured.keys()].filter(
    (name) => !optional.has(name) || defaults.has(name),
  );
  assert.deepEqual(
    required.sort(),
    [...defaults.keys()].sort(),
    "Configuration tokens differ from the baseline",
  );
  return [...new Set([...defaults.keys(), ...configured.keys()])].flatMap((property) => {
    const before = defaults.get(property) ?? "(derived)";
    const after = configured.get(property) ?? "(derived)";
    return before === after ? [] : [{ property, baseline: before, configured: after }];
  });
}

async function main() {
  const flags = process.argv.slice(2);
  if (flags.some((flag) => flag !== "--strict")) {
    throw new Error("Usage: node scripts/styles.mjs [--strict]");
  }
  const baseline = await readFile(resolve(packagesRoot, "css/styles.css"), "utf8");
  let changed = false;
  for (const name of Object.keys(variants)) {
    const differences = compareVariant(baseline, await compileVariant(name));
    console.log(
      `${name}: shared rules and license intact; ${differences.length} configuration differences`,
    );
    if (differences.length) console.table(differences);
    changed ||= differences.length > 0;
  }
  if (flags.includes("--strict") && changed) process.exitCode = 1;
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
