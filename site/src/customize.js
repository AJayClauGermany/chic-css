// Builds a form from the settings block in styles.css (the :root rule in the
// chic.tokens layer), applies changes to the preview frame, and prints only the
// changed settings as a :root block to paste after styles.css.
const form = document.querySelector("#settings");
const frame = document.querySelector("#preview");
const output = document.querySelector("#output");
const status = document.querySelector("#status");

const groups = [
  ["Color", /^--chic-(color-scheme|primary|background|text|error|success)/],
  ["Type", /^--chic-(font|line-height|heading)/],
  ["Space and shape", /^--chic-(space|radius|border-width|control-height)$/],
  ["Layout", /^--chic-(width|measure|gutter|section-space)$/],
  ["Components", /^--chic-(grid|gallery|card|avatar)/],
  ["Motion", /^--chic-(duration|ease)$/],
];

function* rules(list) {
  for (const rule of list) {
    yield rule;
    if (rule.cssRules) yield* rules(rule.cssRules);
  }
}

// Read the defaults straight from the stylesheet, so the form never drifts from it.
function readSettings() {
  for (const sheet of document.styleSheets) {
    let list;
    try {
      list = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules(list)) {
      if (rule.selectorText === ":root" && rule.style.getPropertyValue("--chic-primary")) {
        return [...rule.style]
          .filter((name) => name.startsWith("--chic-"))
          .map((name) => [name, rule.style.getPropertyValue(name).trim().replace(/\s+/g, " ")]);
      }
    }
  }
  return [];
}

const defaults = new Map(readSettings());
// --chic-primary-dark is optional and unset by default; offer it anyway.
if (!defaults.has("--chic-primary-dark")) defaults.set("--chic-primary-dark", "");

const isHex = (value) => /^#([0-9a-f]{3}){1,2}$/i.test(value);
const longHex = (value) =>
  value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join("")}` : value;

function field(name, value) {
  const label = document.createElement("label");
  label.textContent = name.replace("--chic-", "");
  const text = Object.assign(document.createElement("input"), {
    name,
    value,
    defaultValue: value,
    placeholder: value || "unset",
    spellcheck: false,
  });
  if (!isHex(value) && !/primary-dark/.test(name)) {
    label.append(text);
    return label;
  }
  const picker = Object.assign(document.createElement("input"), {
    type: "color",
    value: longHex(value || "#5ad19a"),
    tabIndex: -1,
  });
  picker.setAttribute("aria-hidden", "true");
  picker.addEventListener("input", () => {
    text.value = picker.value;
    update();
  });
  text.addEventListener("input", () => {
    if (isHex(text.value)) picker.value = longHex(text.value);
  });
  form.addEventListener("reset", () =>
    queueMicrotask(() => (picker.value = longHex(value || "#5ad19a"))),
  );
  const row = document.createElement("span");
  row.className = "swatch";
  row.append(picker, text);
  label.append(row);
  return label;
}

const placed = new Set();
for (const [title, pattern] of [...groups, ["Other", /./]]) {
  const names = [...defaults.keys()].filter((name) => pattern.test(name) && !placed.has(name));
  if (!names.length) continue;
  const fieldset = document.createElement("fieldset");
  fieldset.append(Object.assign(document.createElement("legend"), { textContent: title }));
  for (const name of names) {
    placed.add(name);
    fieldset.append(field(name, defaults.get(name)));
  }
  form.append(fieldset);
}

function changed() {
  return [...form.querySelectorAll("input[name]")]
    .map((input) => [input.name, input.value.trim()])
    .filter(([name, value]) => value && value !== defaults.get(name));
}

function css(entries) {
  if (!entries.length) return "/* No changes yet: edit a setting to generate your :root block. */";
  return `:root {\n${entries.map(([name, value]) => `  ${name}: ${value};`).join("\n")}\n}`;
}

function apply() {
  const doc = frame.contentDocument;
  if (!doc?.head) return;
  let style = doc.querySelector("#chic-custom");
  if (!style) {
    style = Object.assign(doc.createElement("style"), { id: "chic-custom" });
    doc.head.append(style);
  }
  style.textContent = css(changed());
}

function update() {
  const entries = changed();
  output.textContent = css(entries);
  apply();
  const hash = new URLSearchParams(entries.map(([n, v]) => [n.replace("--chic-", ""), v]));
  history.replaceState(null, "", hash.size ? `#${hash}` : location.pathname);
}

// Restore settings shared through the URL hash.
for (const [name, value] of new URLSearchParams(location.hash.slice(1))) {
  const input = form.elements.namedItem(`--chic-${name}`);
  if (input) input.value = value;
}

form.addEventListener("input", update);
form.addEventListener("reset", () => queueMicrotask(update));
frame.addEventListener("load", apply);
document.querySelector("#preview-page").addEventListener("change", (event) => {
  frame.src = `./${event.target.value}`;
});

async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = message;
  } catch {
    status.textContent = "Copy failed; select the text instead.";
  }
}
document
  .querySelector("#copy")
  .addEventListener("click", () => copy(output.textContent, "CSS copied."));
document
  .querySelector("#share")
  .addEventListener("click", () => copy(location.href, "Link copied."));

update();
