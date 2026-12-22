// Prove the @prove contracts written next to the code. Tests try examples; these results
// cover every value a contract allows, or name one that breaks it. See scripts/prove/.
//
//   yarn prove                 prove everything
//   yarn prove --emit <dir>    also write each Z3 query as SMT-LIB, for another solver
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { relative, resolve } from "node:path";
import { formats } from "../site/src/formats.js";
import { compileVariant, packagesRoot } from "./styles.mjs";
import { proveColor } from "./prove/color.mjs";
import { readContracts } from "./prove/contracts.mjs";
import { inScheme, parseValue, readStylesheet, resolveValue, walkValue } from "./prove/css.mjs";
import { proveJs } from "./prove/js.mjs";
import { proveLength } from "./prove/length.mjs";
import { proofs, stop } from "./prove/smt.mjs";
import { proveTheme } from "./prove/theme.mjs";

const siteRoot = resolve(import.meta.dirname, "../site/src");
const settingName = /^--chic-([\w-]+)$/;

// The settings: declared on :root itself, where derived tokens use :where(:root, ...).
function settingsOf(css) {
  const sheet = readStylesheet(css);
  const own = sheet.declarations.filter(
    (d) => settingName.test(d.prop) && d.name === ":root" && d.rank[2] === 1,
  );
  return [...new Set(own.map((d) => d.prop.match(settingName)[1]))];
}

// Each build twice: as it ships, and "open", with every setting set to an unknown,
// var(--any-<setting>), through the language's own configuration syntax. Proving a theorem
// on the open build covers whatever a user configures, and the real compiler is in the loop.
export async function compileBuilds(root = packagesRoot) {
  const core = await readFile(resolve(root, "css/styles.css"), "utf8");
  const unknowns = settingsOf(core).map((name) => [name, `var(--any-${name})`]);
  const builds = {
    css: { shipped: core, open: `${core}\n${formats.css.write(unknowns)}` },
  };
  const directory = await mkdtemp(resolve(tmpdir(), "chic-prove-"));
  try {
    for (const [name, file] of [
      ["scss", "open.scss"],
      ["less", "open.less"],
      ["stylus", "open.styl"],
    ]) {
      const entry = resolve(directory, file);
      const styles = name === "less" ? "src/styles.less" : "src/styles";
      const from = relative(directory, resolve(root, name, styles));
      await writeFile(entry, formats[name].write(unknowns, from));
      builds[name] = {
        shipped: await compileVariant(name, root),
        open: await compileVariant(name, root, entry),
      };
    }
  } finally {
    await rm(directory, { recursive: true });
  }
  return builds;
}

// Obligations repeat between builds: after resolving, equal expressions are equal theorems.
const known = new Map();
async function once(key, prove) {
  const id = JSON.stringify(key);
  if (known.has(id)) return { ...known.get(id), reused: true };
  known.set(id, await prove());
  return known.get(id);
}

// Prove one contract of a stylesheet. Resolves to a list of { ok, detail, claim }.
async function proveCss(contract, { shipped, open }) {
  const free = new Set(
    contract.forall.map((name) => {
      if (!settingName.test(name)) throw new Error(`forall needs a setting, not "${name}"`);
      return name.match(settingName)[1];
    }),
  );
  const defaults = (name) => {
    const value = shipped.winner(":root", name);
    return value === undefined ? undefined : parseValue(value);
  };
  const anything = (name) => {
    const setting = name.match(/^--any-([\w-]+)$/)?.[1];
    if (setting) return free.has(setting) ? { free: setting } : defaults(`--chic-${setting}`);
    const value = open.winner(":root", name);
    return value === undefined ? undefined : parseValue(value);
  };
  const read = (text, sheet, lookup) => {
    const { conditions } = resolveValue(parseValue(text), sheet, lookup);
    if (!conditions) throw new Error(`Not a condition: ${text}`);
    return conditions;
  };
  const isColor = (condition) => condition.args.some((arg) => arg.fn === "contrast");
  const freeIn = (conditions) => {
    const found = new Set();
    for (const c of conditions) walkValue(c, (node) => node.free && found.add(node.free));
    return found;
  };
  const schemes = contract.schemes.length ? contract.schemes : ["light", "dark"];
  async function settle(requires, goal, claim) {
    const all = [...requires, goal];
    if (all.some(isColor) !== all.every(isColor)) {
      throw new Error("Color and size conditions cannot be mixed");
    }
    const results = [];
    for (const scheme of isColor(goal) ? schemes : [undefined]) {
      const [ensures, ...facts] = [goal, ...requires].map((c) =>
        scheme ? inScheme(c, scheme) : c,
      );
      const names = freeIn([ensures, ...facts]);
      const obligation = { free: names, requires: facts, ensures };
      const result = await once([[...names], facts, ensures], () =>
        scheme ? proveColor(obligation) : proveLength(`${contract.name}: ${claim}`, obligation),
      );
      results.push({ ...result, claim: scheme ? `${claim} (${scheme})` : claim });
    }
    return results;
  }

  const results = [];
  const assumed = contract.requires.map((text) => read(text, open, anything));
  // The shipped settings must meet every requirement the contract places on settings.
  const environment = assumed.filter((list) => !freeIn(list).size).flat();
  for (const [index, text] of contract.requires.entries()) {
    if (!freeIn(assumed[index]).size) continue;
    for (const goal of read(text, shipped, defaults)) {
      results.push(...(await settle(environment, goal, `defaults meet ${text}`)));
    }
  }
  for (const text of contract.ensures) {
    for (const goal of read(text, open, anything)) {
      results.push(...(await settle(assumed.flat(), goal, text)));
    }
  }
  return results;
}

async function attempt(language, contract, prove) {
  const start = performance.now();
  let results;
  try {
    results = await prove();
  } catch (error) {
    results = [{ ok: false, detail: error.message, claim: "(not provable as written)" }];
  }
  return {
    language,
    name: contract.name,
    about: contract.about,
    ok: results.length > 0 && results.every((result) => result.ok),
    reused: results.every((result) => result.reused),
    failures: results.filter((result) => !result.ok),
    milliseconds: performance.now() - start,
  };
}

export async function proveStyles(builds, names) {
  const theorems = [];
  const contracts = readContracts(builds.css.shipped, "css").filter(
    ({ name }) => !names || names.includes(name),
  );
  for (const [language, { shipped, open }] of Object.entries(builds)) {
    // The contracts must arrive with the compiled CSS, or a build could pass by losing them.
    const carried = readContracts(shipped, "css");
    const sheets = { shipped: readStylesheet(shipped), open: readStylesheet(open) };
    for (const contract of contracts) {
      theorems.push(
        await attempt(language, contract, () => {
          if (!carried.some((c) => JSON.stringify(c) === JSON.stringify(contract))) {
            throw new Error("The compiled CSS lost this contract");
          }
          return proveCss(contract, sheets);
        }),
      );
    }
  }
  return theorems;
}

export async function provePage(html, builds) {
  const theorems = [];
  for (const contract of readContracts(html, "html")) {
    for (const [language, { shipped }] of Object.entries(builds)) {
      theorems.push(
        await attempt(`html + ${language}`, contract, async () => {
          const results = await proveTheme(contract.name, html, readStylesheet(shipped), contract);
          return results.map((result, i) => ({ ...result, claim: contract.ensures[i] }));
        }),
      );
    }
  }
  return theorems;
}

export async function proveScript(source) {
  const theorems = [];
  for (const contract of readContracts(source, "js")) {
    theorems.push(
      await attempt("js", contract, async () => {
        const results = await proveJs(contract.name, source, contract);
        return results.map((result, i) => ({ ...result, claim: contract.ensures[i] }));
      }),
    );
  }
  return theorems;
}

async function main() {
  const [flag, directory, ...rest] = process.argv.slice(2);
  if ((flag && (flag !== "--emit" || !directory)) || rest.length) {
    throw new Error("Usage: node scripts/prove.mjs [--emit <dir>]");
  }
  const builds = await compileBuilds();
  const theorems = await proveStyles(builds);
  for (const file of (await readdir(siteRoot)).sort()) {
    const source = () => readFile(resolve(siteRoot, file), "utf8");
    if (file.endsWith(".html")) theorems.push(...(await provePage(await source(), builds)));
    if (file.endsWith(".js")) theorems.push(...(await proveScript(await source())));
  }
  for (const name of new Set(theorems.map((theorem) => theorem.name))) {
    const same = theorems.filter((theorem) => theorem.name === name);
    console.log(`\n${name}: ${same[0].about}`);
    for (const { ok, language, milliseconds, reused, failures } of same) {
      const how = reused ? "same formulas as above" : `${Math.round(milliseconds)} ms`;
      console.log(`  ${ok ? "✔ proved" : "✖ FAILED"}  ${language} (${how})`);
      for (const { claim, detail } of failures) console.log(`      ${claim}\n      ${detail}`);
    }
  }
  const failed = theorems.filter((theorem) => !theorem.ok).length;
  console.log(`\n${theorems.length - failed} of ${theorems.length} theorems proved`);
  if (failed || !theorems.length) process.exitCode = 1;
  if (flag) {
    await mkdir(directory, { recursive: true });
    for (const [index, { name, query }] of proofs.entries()) {
      const file = `${String(index + 1).padStart(2, "0")}-${name.match(/^[\w-]+/)[0]}.smt2`;
      await writeFile(resolve(directory, file), `; ${name}\n${query}\n`);
    }
    console.log(`${proofs.length} SMT-LIB queries written to ${directory}`);
  }
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    stop();
  }
}
