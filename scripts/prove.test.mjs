// The prover has to fail when the code is wrong. Each case breaks one thing a contract
// relies on, in a copy of the packages, and names the theorem that must notice.
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { after, test } from "node:test";
import { compileBuilds, provePage, proveScript, proveStyles } from "./prove.mjs";
import { entails, stop } from "./prove/smt.mjs";
import { packagesRoot } from "./styles.mjs";

after(stop);

const core = "css/styles.css";
const site = (file) => readFile(resolve(packagesRoot, "../site/src", file), "utf8");

function replace(source, from, to) {
  assert.ok(source.includes(from), `The source no longer contains: ${from}`);
  return source.replace(from, () => to);
}

async function buildsWith(t, file, from, to) {
  const root = await mkdtemp(resolve(tmpdir(), "chic-prove-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await cp(resolve(packagesRoot, core), resolve(root, core));
  for (const name of ["scss", "less", "stylus"]) {
    await cp(resolve(packagesRoot, name, "src"), resolve(root, name, "src"), { recursive: true });
  }
  const source = await readFile(resolve(root, file), "utf8");
  await writeFile(resolve(root, file), replace(source, from, to));
  return compileBuilds(root);
}

const every = ["css", "scss", "less", "stylus"];
const failing = (theorems) => theorems.filter(({ ok }) => !ok).map(({ language }) => language);
const details = (theorems) => theorems.flatMap((t) => t.failures.map((f) => f.detail)).join("\n");

for (const [theorem, problem, from, to, detail] of [
  [
    "on-accent",
    "a steep ramp instead of a switch leaves gray text on some colors",
    "round(up, clamp(0, 0.564 - l, 1), 1)",
    "clamp(0, (0.564 - l) * 1000, 1)",
    /counterexample --chic-primary: #[0-9a-f]{6}/,
  ],
  ["on-accent", "4.6:1 is too much to promise", ">= 4.5", ">= 4.6", /counterexample/],
  ["on-accent", "a switch at the wrong lightness", "0.564 - l", "0.58 - l", /counterexample/],
  ["on-accent", "a hover toward the text color", "calc(1 - l * 0.68)", "l", /counterexample/],
  ["dark-signals", "less lightening", "max(l, 0.72)", "max(l, 0.6)", /counterexample/],
  ["muted-text", "a lighter mix", "var(--chic-fg) 70%", "var(--chic-fg) 60%", /counterexample/],
  ["spacing-scale", "steps out of order", "* 0.5)", "* 0.2)", /counterexample/],
  ["heading-scale", "h4 below h5", "- 1em) * 0.25)", "- 1em) * 0.1)", /counterexample/],
  ["page-column", "a gutter on one side", "100% - 2 * var", "100% - 1 * var", /counterexample/],
  [
    "grid-fits",
    "no upper limit on the column",
    "minmax(min(100%, var(--chic-grid-min)), 1fr)",
    "minmax(var(--chic-grid-min), 1fr)",
    /counterexample/,
  ],
  [
    "card-columns",
    "too many gaps counted",
    "- (var(--chic-grid-columns) - 1)",
    "- (var(--chic-grid-columns) + 1)",
    /counterexample/,
  ],
  ["spacing-scale", "requirements that contradict", "0px < var", "1px < 0px < var", /satisfiable/],
  ["spacing-scale", "a function the prover does not know", "* 0.5)", "* sin(1))", /Unsupported/],
]) {
  test(`${theorem} fails in every build: ${problem}`, async (t) => {
    const theorems = await proveStyles(await buildsWith(t, core, from, to), [theorem]);
    assert.deepEqual(failing(theorems), every);
    assert.match(details(theorems), detail);
  });
}

test("one package can break a theorem on its own", async (t) => {
  for (const [name, file, from, to] of [
    // A default outside what the contract allows, then a compiler step that alters settings.
    ["scss", "scss/src/_config.scss", "$space: 1rem", "$space: 0rem"],
    ["less", "less/src/styles.less", "--chic-@{value}: @@setting", "--chic-@{value}: -1px"],
    ["stylus", "stylus/src/styles.styl", "null ? value : override", "null ? value : 0px"],
  ]) {
    const theorems = await proveStyles(await buildsWith(t, file, from, to), ["spacing-scale"]);
    assert.deepEqual(failing(theorems), [name]);
  }
});

test("a build that drops the contracts fails instead of having nothing to prove", async () => {
  const builds = await compileBuilds();
  builds.less.shipped = builds.less.shipped.replaceAll("@prove", "");
  assert.deepEqual(failing(await proveStyles(builds, ["grid-fits"])), ["less"]);
});

test("theme-picker fails when the CSS or the HTML stops matching", async (t) => {
  const html = await site("index.html");
  const broken = await buildsWith(t, core, '[value="dark"]:checked,', '[value="black"]:checked,');
  assert.deepEqual(
    failing(await provePage(html, broken)),
    every.map((name) => `html + ${name}`),
  );
  const { css } = await compileBuilds();
  const picker = replace(html, "<select data-theme-picker", "<select data-picker");
  assert.deepEqual(failing(await provePage(picker, { css })), ["html + css"]);
});

test("JavaScript contracts fail with an input that breaks them", async () => {
  const source = await site("formats.js");
  for (const [from, to] of [
    ["value.length === 4", "value.length === 3"],
    ["-?[\\d.]+[a-z%]*", "-?[\\d.]+[a-z%;]*"],
  ]) {
    const theorems = await proveScript(replace(source, from, to));
    assert.equal(failing(theorems).length, 1, `${from} -> ${to}`);
    assert.match(details(theorems), /counterexample/);
  }
});

test("a malformed query is an error, never a proof", async () => {
  const declare = ["(declare-const x Real)"];
  await assert.rejects(entails("typo", { declare, facts: [], goal: "(> y 0.0)" }), /unknown/);
  assert.equal(
    (await entails("true", { declare, facts: ["(> x 1.0)"], goal: "(> x 0.0)" })).ok,
    true,
  );
  assert.equal((await entails("false", { declare, facts: [], goal: "(> x 0.0)" })).ok, false);
});
