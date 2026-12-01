// Write changed Chic settings ([name, value] pairs, names without the --chic- prefix)
// in each language's own override idiom. Shared by customize.js and its test.
const math = /\(/;
const plain = /^(#[0-9a-f]{3,8}|-?[\d.]+[a-z%]*)$/i;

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
