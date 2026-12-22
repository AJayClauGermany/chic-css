// Read a stylesheet the way the provers need it: the cascade as a sorted list of
// declarations, and values as expression trees. Anything not understood throws, so a
// theorem can fail for an unsupported feature but never pass because of one.
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";

const add = (a, b) => a.map((value, index) => value + b[index]);
const compare = (a, b) => a.map((value, index) => value - b[index]).find((d) => d) ?? 0;

export function specificity(node) {
  switch (node.type) {
    case "id":
      return [1, 0, 0];
    case "class":
    case "attribute":
      return [0, 1, 0];
    case "tag":
      return [0, 0, 1];
    case "selector":
      return node.nodes.map(specificity).reduce(add, [0, 0, 0]);
    case "pseudo":
      if (node.value === ":where") return [0, 0, 0];
      if ([":is", ":not", ":has"].includes(node.value)) {
        return node.nodes.map(specificity).sort(compare).at(-1);
      }
      return node.value.startsWith("::") ? [0, 0, 1] : [0, 1, 0];
    default:
      return [0, 0, 0];
  }
}

export const parseSelector = (text) => selectorParser().astSync(text, { lossless: false }).nodes;

// :where(a, b) alone is the list a, b at zero specificity.
function flatten(selector) {
  const [only, ...rest] = selector.nodes;
  if (rest.length || only.type !== "pseudo" || only.value !== ":where") {
    return [{ selector, weight: specificity(selector) }];
  }
  return only.nodes.flatMap(flatten).map((item) => ({ ...item, weight: [0, 0, 0] }));
}

export function readStylesheet(css) {
  const layers = [];
  const layer = (name) => {
    if (!layers.includes(name)) layers.push(name);
    return layers.indexOf(name);
  };
  const declarations = [];
  (function walk(nodes, conditions, current) {
    for (const node of nodes) {
      if (node.type === "atrule" && node.name === "layer") {
        const names = node.params.split(/\s*,\s*/);
        names.forEach(layer);
        if (node.nodes) walk(node.nodes, conditions, layer(names[0]));
      } else if (node.type === "atrule" && ["media", "supports", "container"].includes(node.name)) {
        walk(node.nodes, [...conditions, `@${node.name} ${node.params}`], current);
      } else if (node.type === "rule") {
        const items = parseSelector(node.selector).flatMap(flatten);
        for (const child of node.nodes) {
          if (child.type === "comment") continue;
          if (child.type !== "decl") throw new Error(`Nested rule in ${node.selector}`);
          for (const { selector, weight } of items) {
            declarations.push({
              selector,
              name: String(selector).trim(),
              conditions,
              prop: child.prop,
              value: child.value,
              important: child.important,
              rank: [current, ...weight, declarations.length],
            });
          }
        }
      }
    }
  })(postcss.parse(css).nodes, [], Infinity);
  // Infinity - Infinity is NaN, which is falsy, so two unlayered rules tie on layer.
  declarations.sort((a, b) => compare(a.rank, b.rank));

  // The declaration that wins among rules written for exactly this selector.
  function winner(selector, prop) {
    const name = String(parseSelector(selector)[0]).trim();
    const found = declarations.filter((d) => d.prop === prop && d.name === name);
    const odd = found.find((d) => d.conditions.length || d.important);
    if (odd) throw new Error(`${name} { ${prop} } is conditional or !important`);
    return found.at(-1)?.value;
  }
  return { declarations, winner };
}

const token =
  /\s*(?:(\d*\.?\d+(?:e[+-]?\d+)?)([a-z]+|%)?|(#[0-9a-f]{3,8}\b)|(-{0,2}[a-z_][\w-]*)(\()?|(<=|>=|[-+*/(),<>]))/iy;
const relations = ["<", "<=", ">", ">="];

// Parse a CSS value, or a contract condition: values chained with < <= > >=.
export function parseValue(source) {
  const text = source.trim();
  let index = 0;
  let next;
  function advance() {
    const previous = next;
    const start = index;
    token.lastIndex = index;
    const match = token.exec(text);
    if (!match && text.slice(index).trim()) throw new Error(`Cannot read "${text.slice(index)}"`);
    if (match) index = token.lastIndex;
    next = match && {
      number: match[1],
      unit: match[2] ?? "",
      color: match[3],
      ident: match[4],
      call: Boolean(match[5]),
      symbol: match[6],
      spaced: /^\s/.test(text.slice(start)),
      tight: !/^\s/.test(text.slice(index)),
    };
    return previous;
  }
  const is = (...symbols) => symbols.includes(next?.symbol);
  function expect(symbol) {
    if (!is(symbol)) throw new Error(`Expected "${symbol}" in "${text}"`);
    return advance();
  }
  // In "0 -1px" the minus starts a new value; in "0 - 1px" it subtracts.
  const isSign = () => is("+", "-") && next.spaced && next.tight;
  const binary = (operand, symbols) => () => {
    let left = operand();
    while (is(...symbols) && !isSign()) {
      const op = advance().symbol;
      left = { op, args: [left, operand()] };
    }
    return left;
  };
  function primary() {
    if (is("-")) {
      advance();
      return { op: "-", args: [{ number: 0, unit: "" }, primary()] };
    }
    if (is("(")) {
      advance();
      const inner = sum();
      expect(")");
      return inner;
    }
    if (next?.ident === "prop" && next.call) {
      // prop(<selector>, <property>): the selector is kept as written.
      let depth = 1;
      let end = index;
      while (depth && end < text.length) depth += { "(": 1, ")": -1 }[text[end++]] ?? 0;
      const inner = text.slice(index, end - 1);
      const comma = inner.lastIndexOf(",");
      index = end;
      advance();
      return { prop: inner.slice(comma + 1).trim(), selector: inner.slice(0, comma).trim() };
    }
    const now = advance();
    if (now?.number) return { number: Number(now.number), unit: now.unit.toLowerCase() };
    if (now?.color) return { color: now.color };
    if (now?.ident && !now.call) return { ident: now.ident };
    if (!now?.ident) throw new Error(`Cannot read "${text}"`);
    const args = [];
    while (!is(")")) {
      const list = [];
      while (next && !is(",", ")")) list.push(sum());
      args.push(list.length === 1 ? list[0] : { list });
      if (is(",")) advance();
    }
    expect(")");
    return now.ident === "calc" ? args[0] : { fn: now.ident, args };
  }
  const product = binary(primary, ["*", "/"]);
  const sum = binary(product, ["+", "-"]);
  advance();
  const chain = [sum()];
  const conditions = [];
  while (is(...relations)) {
    const op = advance().symbol;
    chain.push(sum());
    conditions.push({ op, args: chain.slice(-2) });
  }
  if (next) throw new Error(`Unexpected end of value in "${text}"`);
  return conditions.length ? { conditions } : chain[0];
}

// Replace var() and prop() until only literals, units, and free settings remain.
// `lookup(name)` returns the expression for a custom property, or undefined.
export function resolveValue(node, sheet, lookup) {
  const visit = (child) => resolveValue(child, sheet, lookup);
  if (node.prop) {
    const value = sheet.winner(node.selector, node.prop);
    if (value === undefined) throw new Error(`No ${node.prop} for "${node.selector}"`);
    return visit(parseValue(value));
  }
  if (node.fn === "var") {
    const found = lookup(node.args[0].ident) ?? node.args[1];
    if (!found) throw new Error(`${node.args[0].ident} is not declared`);
    return found.free ? found : visit(found);
  }
  if (node.conditions) return { conditions: node.conditions.map(visit) };
  if (node.list) return { list: node.list.map(visit) };
  if (node.args) return { ...node, args: node.args.map(visit) };
  return node;
}

// Keep only the side of each light-dark() that a color scheme uses.
export function inScheme(node, scheme) {
  if (node.fn === "light-dark") return inScheme(node.args[scheme === "light" ? 0 : 1], scheme);
  if (node.list) return { list: node.list.map((child) => inScheme(child, scheme)) };
  if (node.args) return { ...node, args: node.args.map((child) => inScheme(child, scheme)) };
  return node;
}

export function walkValue(node, visit) {
  visit(node);
  for (const child of node.conditions ?? node.list ?? node.args ?? []) walkValue(child, visit);
}
