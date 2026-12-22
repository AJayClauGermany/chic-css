// Prove claims about sizes and counts for every value: a CSS length becomes a real number of
// pixels in SMT-LIB. Units are unknowns too (any root and parent font size, viewport, and
// containing block above zero), so a result holds at every zoom level and screen size.
import { decimal, entails } from "./smt.mjs";
import { walkValue } from "./css.mjs";

const units = { rem: "rem", em: "em", vw: "vw", "%": "percent" };
const helpers = [
  "(define-fun max2 ((a Real) (b Real)) Real (ite (>= a b) a b))",
  "(define-fun min2 ((a Real) (b Real)) Real (ite (<= a b) a b))",
];

function term(node) {
  if (node.free) return `any-${node.free}`;
  if (node.number !== undefined) {
    const number = decimal(node.number);
    if (!node.unit || node.unit === "px") return number;
    if (!units[node.unit]) throw new Error(`Unsupported unit: ${node.unit}`);
    // 1vw and 1% are the unknowns; 1rem and 1em are font sizes.
    return `(* ${number} ${units[node.unit]})`;
  }
  // The narrowest column of a repeat(auto-fill, minmax(size, 1fr)) grid.
  if (node.fn === "repeat" && /^auto-fi(ll|t)$/.test(node.args[0].ident)) return term(node.args[1]);
  if (node.fn === "minmax") return term(node.args[0]);
  if (!node.args) throw new Error(`Not a size: ${JSON.stringify(node)}`);
  const args = node.args.map(term);
  if (node.op) return `(${node.op} ${args.join(" ")})`;
  const nest = (name) => args.reduce((a, b) => `(${name} ${a} ${b})`);
  if (node.fn === "min") return nest("min2");
  if (node.fn === "max") return nest("max2");
  if (node.fn === "clamp") return `(max2 ${args[0]} (min2 ${args[1]} ${args[2]}))`;
  throw new Error(`Unsupported function: ${node.fn}()`);
}

export function proveLength(name, { free, requires, ensures }) {
  const used = new Set();
  for (const condition of [...requires, ensures]) {
    walkValue(condition, (node) => {
      if (units[node.unit]) used.add(units[node.unit]);
    });
  }
  const settings = [...free].map((setting) => `any-${setting}`);
  const show = [...settings, ...used];
  const formula = ({ op, args }) => `(${op} ${args.map(term).join(" ")})`;
  return entails(name, {
    declare: [...helpers, ...show.map((symbol) => `(declare-const ${symbol} Real)`)],
    facts: [...[...used].map((unit) => `(> ${unit} 0.0)`), ...requires.map(formula)],
    goal: formula(ensures),
    show,
  });
}
