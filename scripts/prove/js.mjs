// Prove claims about small pure JavaScript functions for every input. The real source is
// parsed, calls are inlined, and expressions become SMT-LIB strings and regular expressions.
// Spreading a string is unrolled to a fixed length only after proving it always has that length.
import { parse, parseExpressionAt } from "acorn";
import { entails } from "./smt.mjs";

const LONGEST = 8;
const options = { ecmaVersion: "latest", sourceType: "module" };

const quote = (text) =>
  `"${[...text].map((c) => (/[\w #.:;,(){}[\]-]/.test(c) ? c : `\\u{${c.codePointAt(0).toString(16)}}`)).join("")}"`;

// The strings a regular expression matches anywhere in, as an SMT-LIB expression.
function regexToSmt({ pattern, flags }) {
  if (/[^i]/.test(flags)) throw new Error(`Unsupported regex flags: ${flags}`);
  let i = 0;
  const range = (from, to) => {
    const one = `(re.range ${quote(from)} ${quote(to)})`;
    if (!flags || !/^[a-z]{2}$/i.test(from + to)) return one;
    const [low, high] = [from, to].map((c) => c.toLowerCase());
    return `(re.union (re.range "${low}" "${high}") (re.range "${low.toUpperCase()}" "${high.toUpperCase()}"))`;
  };
  const union = (parts) => (parts.length > 1 ? `(re.union ${parts.join(" ")})` : parts[0]);
  const digit = () => range("0", "9");
  const classes = {
    d: digit,
    w: () => union([digit(), range("a", "z"), range("A", "Z"), range("_", "_")]),
  };
  function escaped() {
    const c = pattern[i++];
    if (classes[c]) return classes[c]();
    if (/\w/.test(c)) throw new Error(`Unsupported regex escape: \\${c}`);
    return range(c, c);
  }
  function atom() {
    const c = pattern[i++];
    if (c === "\\") return escaped();
    if (c === "(") {
      if (pattern.startsWith("?:", i)) i += 2;
      const inner = alternatives();
      if (pattern[i++] !== ")") throw new Error(`Unsupported regex: ${pattern}`);
      return inner;
    }
    if (c === "[" && pattern[i] !== "^") {
      const parts = [];
      while (pattern[i] !== "]") {
        const from = pattern[i++];
        if (from === "\\") parts.push(escaped());
        else if (pattern[i] === "-" && pattern[i + 1] !== "]") {
          parts.push(range(from, pattern[i + 1]));
          i += 2;
        } else parts.push(range(from, from));
      }
      i++;
      return union(parts);
    }
    if (/[[\].^$?*+{}|]/.test(c)) throw new Error(`Unsupported regex: ${pattern}`);
    return range(c, c);
  }
  function sequence() {
    const parts = [];
    while (i < pattern.length && !/[|)$]/.test(pattern[i])) {
      let part = atom();
      const [counted, min, max] = pattern.slice(i).match(/^\{(\d+)(?:,(\d+))?\}/) ?? [];
      const star = { "*": "re.*", "+": "re.+", "?": "re.opt" }[pattern[i]];
      if (counted) {
        part = `((_ re.loop ${min} ${max ?? min}) ${part})`;
        i += counted.length;
      } else if (star) {
        part = `(${star} ${part})`;
        i++;
      }
      parts.push(part);
    }
    return parts.length > 1 ? `(re.++ ${parts.join(" ")})` : (parts[0] ?? '(str.to_re "")');
  }
  let depth = 0;
  let forked = false; // a | outside any group, which would split the anchors: ^a|b$
  function alternatives() {
    const outermost = depth++ === 0;
    const parts = [sequence()];
    while (pattern[i] === "|") {
      i++;
      parts.push(sequence());
      forked ||= outermost;
    }
    depth--;
    return union(parts);
  }
  // Anchors are understood around the whole pattern only.
  const start = pattern[0] === "^";
  if (start) i++;
  const body = alternatives();
  const end = pattern[i] === "$";
  if (end) i++;
  if (i !== pattern.length || ((start || end) && forked)) {
    throw new Error(`Unsupported regex: ${pattern}`);
  }
  return `(re.++ ${start ? "" : "re.all "}${body}${end ? "" : " re.all"} (str.to_re ""))`;
}

// `length` is the assumed length of every spread string; `oblige` collects what to prove for it.
function translator(scope, length, oblige) {
  const text = (smt) => ({ type: "string", smt });
  const bool = (smt) => ({ type: "bool", smt });

  function visit(node, env, path) {
    const sub = (child, more = path) => visit(child, env, more);
    const all = (types, ...children) =>
      children.map((child, i) => {
        const value = sub(child);
        if (value.type !== types[i]) throw new Error(`Expected a ${types[i]}: ${child.type}`);
        return value.smt;
      });
    switch (node.type) {
      case "Identifier":
        if (env.has(node.name)) return env.get(node.name);
        if (scope.has(node.name)) return visit(scope.get(node.name), new Map(), path);
        break;
      case "Literal":
        if (node.regex) return { type: "regex", smt: regexToSmt(node.regex) };
        if (typeof node.value === "string") return text(quote(node.value));
        if (Number.isSafeInteger(node.value)) return { type: "int", smt: String(node.value) };
        break;
      case "TemplateLiteral": {
        const parts = node.quasis.flatMap((quasi, i) => [
          quote(quasi.value.cooked),
          ...(node.expressions[i] ? all(["string"], node.expressions[i]) : []),
        ]);
        return text(`(str.++ ${parts.join(" ")} "")`);
      }
      case "UnaryExpression":
        if (node.operator === "!") return bool(`(not ${all(["bool"], node.argument)})`);
        break;
      case "LogicalExpression":
        if (node.operator === "&&" || node.operator === "||") {
          const [left] = all(["bool"], node.left);
          const right = sub(node.right, [...path, node.operator === "&&" ? left : `(not ${left})`]);
          if (right.type === "bool") {
            return bool(`(${node.operator === "&&" ? "and" : "or"} ${left} ${right.smt})`);
          }
        }
        break;
      case "BinaryExpression": {
        const [a, b] = [sub(node.left), sub(node.right)];
        if (a.type !== b.type) break;
        if (node.operator === "===") return bool(`(= ${a.smt} ${b.smt})`);
        if (node.operator === "!==") return bool(`(not (= ${a.smt} ${b.smt}))`);
        if (node.operator === "+" && a.type === "string") return text(`(str.++ ${a.smt} ${b.smt})`);
        if (["<", "<=", ">", ">="].includes(node.operator) && a.type === "int") {
          return bool(`(${node.operator} ${a.smt} ${b.smt})`);
        }
        break;
      }
      case "ConditionalExpression": {
        const [test] = all(["bool"], node.test);
        const yes = sub(node.consequent, [...path, test]);
        const no = sub(node.alternate, [...path, `(not ${test})`]);
        if (yes.type === no.type && ["string", "bool", "int"].includes(yes.type)) {
          return { type: yes.type, smt: `(ite ${test} ${yes.smt} ${no.smt})` };
        }
        break;
      }
      case "MemberExpression":
        if (node.property.name === "length" && !node.computed) {
          return { type: "int", smt: `(str.len ${all(["string"], node.object)})` };
        }
        break;
      case "ArrayExpression": // [...text]: its characters
        if (node.elements.length === 1 && node.elements[0].type === "SpreadElement") {
          const [value] = all(["string"], node.elements[0].argument);
          // Spreading walks code points; below the surrogates those are single characters.
          const covered = `(str.in_re ${value} ((_ re.loop ${length} ${length}) (re.range "\\u{0}" "\\u{d7ff}")))`;
          oblige(`(=> (and true ${path.join(" ")}) ${covered})`);
          const items = Array.from({ length }, (_, i) => text(`(str.at ${value} ${i})`));
          return { type: "list", items };
        }
        break;
      case "ArrowFunctionExpression":
        if (
          node.body.type !== "BlockStatement" &&
          node.params.every((p) => p.type === "Identifier")
        ) {
          return { type: "function", node, env };
        }
        break;
      case "CallExpression":
        return call(node, env, path);
    }
    throw new Error(`Unsupported JavaScript: ${node.type} at offset ${node.start}`);
  }

  function invoke(fn, args, path) {
    if (fn.type !== "function") throw new Error("Only arrow functions can be called");
    const env = new Map(fn.env);
    fn.node.params.forEach((param, i) => env.set(param.name, args[i]));
    return visit(fn.node.body, env, path);
  }

  function call(node, env, path) {
    const args = node.arguments.map((arg) => visit(arg, env, path));
    if (node.callee.type !== "MemberExpression") {
      return invoke(visit(node.callee, env, path), args, path);
    }
    const target = visit(node.callee.object, env, path);
    const method = `${target.type}.${node.callee.property.name}(${args.map((a) => a.type)})`;
    switch (method) {
      case "regex.test(string)":
        return bool(`(str.in_re ${args[0].smt} ${target.smt})`);
      case "string.slice(int)":
        return text(`(str.substr ${target.smt} ${args[0].smt} (str.len ${target.smt}))`);
      case "string.includes(string)":
        return bool(`(str.contains ${target.smt} ${args[0].smt})`);
      case "list.map(function)":
        return {
          type: "list",
          items: target.items.map((item) => invoke(args[0], [item], path)),
        };
      case "list.join(string)":
        if (args[0].smt === '""' && target.items.every((item) => item.type === "string")) {
          return text(`(str.++ "" ${target.items.map((item) => item.smt).join(" ")} "")`);
        }
    }
    throw new Error(`Unsupported JavaScript call: ${method}`);
  }
  return visit;
}

export async function proveJs(name, source, contract) {
  const scope = new Map();
  for (const statement of parse(source, options).body) {
    const declaration = statement.declaration ?? statement;
    if (declaration.type !== "VariableDeclaration" || declaration.kind !== "const") continue;
    for (const { id, init } of declaration.declarations) scope.set(id.name, init);
  }
  const inputs = new Map(contract.forall.map((id) => [id, { type: "string", smt: id }]));
  const declare = contract.forall.map((id) => `(declare-const ${id} String)`);
  function translate(code, length) {
    const obligations = [];
    const visit = translator(scope, length, (obligation) => obligations.push(obligation));
    const { type, smt } = visit(parseExpressionAt(code, 0, options), inputs, []);
    if (type !== "bool") throw new Error(`Not a condition: ${code}`);
    return { smt, obligations };
  }
  const facts = contract.requires.map((code) => {
    const { smt, obligations } = translate(code, 0);
    if (obligations.length) throw new Error(`Too complex for a requirement: ${code}`);
    return smt;
  });
  const results = [];
  for (const clause of contract.ensures) {
    const claim = `${name}: ${clause}`;
    const ask = (goal) => entails(claim, { declare, facts, goal, show: contract.forall });
    let result;
    for (let length = 0; !result && length <= LONGEST; length++) {
      const { smt, obligations } = translate(clause, length);
      if (obligations.length && !(await ask(`(and ${obligations.join(" ")})`)).ok) continue;
      result = await ask(smt);
    }
    results.push(result ?? { ok: false, detail: "cannot bound a spread string's length" });
  }
  return results;
}
