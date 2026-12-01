// The customizer's SCSS, Less, and Stylus output must compile to the same :root
// settings as its CSS output.
import assert from "node:assert/strict";
import { unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";
import postcss from "postcss";
import { formats } from "../site/src/formats.js";
import { compileVariant, packagesRoot } from "./styles.mjs";

const entries = [
  ["primary", "#7b2cbf"],
  ["primary-dark", "#c9a0ff"],
  ["color-scheme", "light"],
  ["radius", "1rem"],
  ["font-body", 'georgia, "Times New Roman", serif'],
  ["font-heading", "var(--chic-font-serif)"],
  ["gutter", "clamp(0.5rem, 3vw, 3rem)"],
  ["section-space", "calc(var(--chic-space) * 6)"],
  ["ease", "cubic-bezier(0.2, 0, 0, 1)"],
  ["grid-columns", "2"],
];

const norm = (value) =>
  value
    .replace(/\s+/g, " ")
    .replace(/\s*([(),])\s*/g, "$1")
    .trim();

function rootSettings(css) {
  const found = new Map();
  postcss
    .parse(css)
    .walkRules(":root", (rule) =>
      rule.walkDecls(/^--chic-/, (decl) => found.set(decl.prop, norm(decl.value))),
    );
  return found;
}

// Each test writes a temporary entry file beside the package's own styles.
const files = {
  scss: ["_custom.scss", "./styles"],
  less: ["custom.less", "./styles.less"],
  stylus: ["custom.styl", "./styles"],
};

for (const [name, [file, from]] of Object.entries(files)) {
  test(`${name} output matches the CSS settings`, async () => {
    const path = resolve(packagesRoot, name, "src", file);
    await writeFile(path, formats[name].write(entries, from));
    try {
      const settings = rootSettings(await compileVariant(name, packagesRoot, `src/${file}`));
      for (const [setting, value] of entries) {
        assert.equal(settings.get(`--chic-${setting}`), norm(value), `--chic-${setting}`);
      }
    } finally {
      await unlink(path);
    }
  });
}
