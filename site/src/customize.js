// Builds a form from the settings block in styles.css (the :root rule in the
// chic.tokens layer), applies changes to the preview frame, and prints only the
// changed settings as a :root block to paste after styles.css.
import { formats } from "./formats.js";

const form = document.querySelector("#settings");
const frame = document.querySelector("#preview");
const output = document.querySelector("#output");
const status = document.querySelector("#status");
const formatPicker = document.querySelector("#format");
const formatNote = document.querySelector("#format-note");
const formatKey = "chic-customize-format";
try {
  const saved = localStorage.getItem(formatKey);
  if (formats[saved]) formatPicker.querySelector(`[value="${saved}"]`).checked = true;
} catch {
  // Storage can be unavailable; CSS stays the default.
}
const format = () => formatPicker.querySelector(":checked").value;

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

const strip = (entries) => entries.map(([name, value]) => [name.replace("--chic-", ""), value]);

// The preview always uses native CSS; the preprocessor output compiles to the same.
function css(entries) {
  return formats.css.write(strip(entries));
}

function code(entries) {
  const comment = format() === "css" ? ["/* ", " */"] : ["// ", ""];
  if (!entries.length) return `${comment[0]}No changes yet: edit a setting.${comment[1]}`;
  return formats[format()].write(strip(entries));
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
  output.textContent = code(entries);
  formatNote.textContent = formats[format()].note;
  apply();
  const hash = new URLSearchParams(entries.map(([n, v]) => [n.replace("--chic-", ""), v]));
  history.replaceState(null, "", hash.size ? `#${hash}` : location.pathname);
}

// Restore settings shared through the URL hash.
for (const [name, value] of new URLSearchParams(location.hash.slice(1))) {
  const input = form.elements.namedItem(`--chic-${name}`);
  if (!input) continue;
  input.value = value;
  input.dispatchEvent(new Event("input")); // syncs its color swatch
}

form.addEventListener("input", update);
formatPicker.addEventListener("change", () => {
  try {
    localStorage.setItem(formatKey, format());
  } catch {
    // Ignore: the choice applies to this visit either way.
  }
  update();
});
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
  .addEventListener("click", () => copy(output.textContent, "Code copied."));
document
  .querySelector("#share")
  .addEventListener("click", () => copy(location.href, "Link copied."));

update();
