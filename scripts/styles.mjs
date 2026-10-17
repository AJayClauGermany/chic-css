import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import less from "less";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";
import valueParser from "postcss-value-parser";
import * as sass from "sass";
import stylus from "stylus";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
export const variants = {
  scss: { entry: "scss/styles.scss", config: "scss/_config.scss" },
  less: { entry: "less/styles.less", config: "less/config.less" },
  stylus: { entry: "stylus/styles.styl", config: "stylus/config.styl" },
};

export async function compileVariant(name, sourceRoot = resolve(projectRoot, "src")) {
  const filename = resolve(sourceRoot, "variants", variants[name].entry);
  const source = await readFile(filename, "utf8");
  switch (name) {
    case "scss":
      return sass.compileAsync(filename, { style: "expanded", charset: false }).then((r) => r.css);
    case "less":
      return less.render(source, { filename, math: "parens-division" }).then((r) => r.css);
    case "stylus":
      return stylus(source).set("filename", filename).set("include css", true).render();
  }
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

// Parse for comparison only, not as a PostCSS transformation/build pipeline.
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

  const defaults = new Map(
    expected.nodes
      .find((node) => node.selector === ":root")
      .nodes.filter(
        (node) =>
          node.type === "decl" && (node.prop.startsWith("--chic-") || node.prop === "color-scheme"),
      )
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
  assert.deepEqual(
    [...configured.keys()].sort(),
    [...defaults.keys()].sort(),
    "Configuration tokens differ from the baseline",
  );
  return [...defaults].flatMap(([property, before]) => {
    const after = configured.get(property);
    return before === after ? [] : [{ property, baseline: before, configured: after }];
  });
}

async function main() {
  const [command, ...flags] = process.argv.slice(2);
  if (
    !["build", "compare"].includes(command) ||
    flags.some((flag) => flag !== "--strict") ||
    (command === "build" && flags.length)
  ) {
    throw new Error("Usage: node scripts/styles.mjs build|compare [--strict]");
  }
  const baseline = await readFile(resolve(projectRoot, "src/styles.css"), "utf8");
  const output = resolve(projectRoot, "dist/styles");
  if (command === "build") {
    await mkdir(output, { recursive: true });
    await writeFile(resolve(output, "chic.css"), baseline);
  }
  let changed = false;
  for (const name of Object.keys(variants)) {
    const css = await compileVariant(name);
    const differences = compareVariant(baseline, css);
    if (command === "build") {
      await writeFile(resolve(output, `chic.${name}.css`), css);
      console.log(`dist/styles/chic.${name}.css (${Buffer.byteLength(css)} bytes)`);
    } else {
      console.log(
        `${name}: shared rules and license intact; ${differences.length} configuration differences`,
      );
      if (differences.length) console.table(differences);
    }
    changed ||= differences.length > 0;
  }
  if (flags.includes("--strict") && changed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
