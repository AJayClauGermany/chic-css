// Prove what a page's form controls do through CSS alone. Every :checked is an unknown, a
// select or radio group has exactly one, and each `color-scheme` rule that can match :root
// becomes a formula over them, ranked by the cascade.
import { parse } from "parse5";
import { entails } from "./smt.mjs";
import { parseSelector } from "./css.mjs";

const elementsOf = (node) =>
  (node.childNodes ?? []).filter((child) => child.tagName).flatMap((e) => [e, ...elementsOf(e)]);
const attribute = (element, name) => element.attrs.find((a) => a.name === name)?.value;
const and = (parts) => (parts.length ? `(and ${parts.join(" ")})` : "true");
const or = (parts) => (parts.length ? `(or ${parts.join(" ")})` : "false");

function page(html) {
  const elements = elementsOf(parse(html));
  const checkable = new Map();
  const groups = new Map();
  for (const element of elements) {
    const type = attribute(element, "type");
    let group;
    if (element.tagName === "option") {
      group = element.parentNode;
      while (group.tagName !== "select") group = group.parentNode;
      if (attribute(group, "multiple") !== undefined) group = undefined;
    } else if (element.tagName !== "input" || !["radio", "checkbox"].includes(type)) continue;
    else if (type === "radio") group = attribute(element, "name");
    const symbol = `checked-${checkable.size}-${attribute(element, "value") ?? ""}`;
    checkable.set(element, `|${symbol}|`);
    if (group) groups.set(group, [...(groups.get(group) ?? []), `|${symbol}|`]);
  }
  const facts = [...groups].flatMap(([group, all]) => [
    // A radio group may start with nothing chosen; a select always has a choice.
    ...(typeof group === "string" ? [] : [or(all)]),
    ...all.flatMap((a, i) => all.slice(i + 1).map((b) => `(not (and ${a} ${b}))`)),
  ]);

  // The formula for "this element matches this selector".
  function matches(element, selector) {
    let index = selector.nodes.findLastIndex((node) => node.type === "combinator");
    const own = selector.nodes.slice(index + 1).map((node) => simple(element, node));
    if (index < 0) return and(own);
    const rest = selector.clone();
    rest.nodes = rest.nodes.slice(0, index);
    const kind = selector.nodes[index].value.trim();
    const parents = [];
    for (let p = element.parentNode; p?.tagName; p = p.parentNode) parents.push(p);
    if (kind && kind !== ">") throw new Error(`Unsupported combinator: ${kind}`);
    const scope = kind ? parents.slice(0, 1) : parents;
    return and([...own, or(scope.map((parent) => matches(parent, rest)))]);
  }
  function simple(element, node) {
    if (node.type === "universal") return "true";
    if (node.type === "tag") return String(element.tagName === node.value.toLowerCase());
    if (node.type === "attribute" && (!node.operator || node.operator === "=")) {
      const value = attribute(element, node.attribute);
      return String(node.operator ? value === node.value : value !== undefined);
    }
    if (node.value === ":root") return String(element.tagName === "html");
    if (node.value === ":checked") return checkable.get(element) ?? "false";
    if (node.value === ":has") {
      const inside = elementsOf(element);
      return or(node.nodes.flatMap((inner) => inside.map((e) => matches(e, inner))));
    }
    if ([":is", ":where"].includes(node.value)) {
      return or(node.nodes.map((inner) => matches(element, inner)));
    }
    throw new Error(`Unsupported selector: ${node}`);
  }
  return { elements, checkable, facts, matches };
}

const light = { light: "true", dark: "false", "light dark": "system-light" };
const states = {
  light: "page-light",
  dark: "(not page-light)",
  system: "(= page-light system-light)",
};

// Clauses read "<selector> implies light|dark|system".
export async function proveTheme(name, html, sheet, contract) {
  const { elements, checkable, facts, matches } = page(html);
  const root = elements.find((element) => element.tagName === "html");
  let scheme = "system-light";
  for (const { prop, value, selector, conditions, important } of sheet.declarations) {
    if (prop !== "color-scheme") continue;
    const parts = [matches(root, selector)];
    for (const condition of conditions) {
      if (condition !== "@media (prefers-color-scheme: dark)") {
        throw new Error(`Unsupported condition: ${condition}`);
      }
      parts.push("(not system-light)");
    }
    const setting = value.match(/^var\((--[\w-]+)\)$/)?.[1];
    const used = light[setting ? sheet.winner(":root", setting) : value];
    if (!used || important) throw new Error(`Unsupported color-scheme: ${value}`);
    // Later declarations win, so each one wraps the result so far.
    scheme = `(ite ${and(parts)} ${used} ${scheme})`;
  }
  const formula = (clause) => {
    const [, text, state] = clause.match(/^(.*?)\s+implies\s+(light|dark|system)$/) ?? [];
    if (!text) throw new Error(`Cannot read "${clause}"`);
    const [selector] = parseSelector(text);
    const found = elements.map((e) => matches(e, selector)).filter((f) => /checked-/.test(f));
    if (!found.length) throw new Error(`Nothing on the page can match ${text}`);
    return `(=> ${or(found)} ${states[state]})`;
  };
  const symbols = ["system-light", ...checkable.values()];
  const results = [];
  for (const clause of contract.ensures) {
    results.push(
      await entails(`${name}: ${clause}`, {
        declare: [
          ...symbols.map((symbol) => `(declare-const ${symbol} Bool)`),
          `(define-fun page-light () Bool ${scheme})`,
        ],
        facts,
        goal: formula(clause),
        show: symbols,
      }),
    );
  }
  return results;
}
