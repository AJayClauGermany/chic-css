// Write changed Chic settings ([name, value] pairs, names without the --chic- prefix)
// in each language's own override idiom. Shared by customize.js and its test.
const math = /\(/;
// @prove plain-is-inert: a value written without quotes cannot end its Stylus statement.
//   forall value
//   requires plain.test(value)
//   ensures /^[\w#.%-]+$/.test(value)
const plain = /^(#[0-9a-f]{3,8}|-?[\d.]+[a-z%]*)$/i;

// @prove color-input: input type="color" accepts only #rrggbb, so short colors are expanded.
//   forall value
//   requires isHex(value)
//   ensures /^#[0-9a-f]{6}$/i.test(longHex(value))
//   ensures plain.test(longHex(value))
export const isHex = (value) => /^#([0-9a-f]{3}){1,2}$/i.test(value);
export const longHex = (value) =>
  value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join("")}` : value;

export const formats = {
  css: {
    label: "CSS",
    note: "Paste after styles.css.",
    write: (entries) =>
      `:root {\n${entries.map(([name, value]) => `  --chic-${name}: ${value};`).join("\n")}\n}`,
  },
  scss: {
    label: "SCSS",
    note: "Use in place of your @use of the Chic Sass module.",
    // Comma lists (font stacks) need parentheses to stay one value in `with (...)`.
    write: (entries, from = "@chic-css/scss/src/styles") =>
      `@use "${from}" as chic with (\n${entries
        .map(
          ([name, value]) =>
            `  $${name}: ${value.includes(",") && !math.test(value) ? `(${value})` : value}`,
        )
        .join(",\n")}\n);`,
  },
  less: {
    label: "Less",
    note: "Less variables are lazy, so the overrides go after the import.",
    // ~"..." keeps CSS functions such as clamp() and calc() from being evaluated.
    write: (entries, from = "@chic-css/less/src/styles.less") =>
      `@import "${from}";\n\n${entries
        .map(
          ([name, value]) =>
            `@chic-${name}: ${math.test(value) ? `~"${value.replaceAll('"', '\\"')}"` : value};`,
        )
        .join("\n")}`,
  },
  stylus: {
    label: "Stylus",
    note: "Define the variables before requiring the build.",
    // unquote() passes anything but a plain color or number through as native CSS.
    write: (entries, from = "@chic-css/stylus/src/styles") =>
      `${entries
        .map(
          ([name, value]) =>
            `chic-${name} = ${plain.test(value) ? value : `unquote('${value.replaceAll("'", "\\'")}')`}`,
        )
        .join("\n")}\n@require '${from}'`,
  },
};
