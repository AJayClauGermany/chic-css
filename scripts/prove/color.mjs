// Prove contrast claims for every color, not a sample: interval arithmetic evaluates a claim
// over a whole box of the RGB cube at once, and boxes that are not settled are halved until
// all of them are. Bounds use the mean value theorem (each value carries its derivatives), and
// every operation rounds outward, so floating-point error cannot turn a false claim true.
//
// A color is its three cone responses in OKLab's cube-root space ("lms"). There, mixing in
// oklab is linear and changing lightness with chroma and hue kept adds the same amount to all
// three. Colors outside sRGB are clipped per channel, as browsers do.
const toLms = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const toRgb = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];
const lightnessWeights = [0.2104542553, 0.793617785, -0.0040720468];
const luminanceWeights = [0.2126, 0.7152, 0.0722];
const MAX_BOXES = 200_000;

const widen = (low, high) => [
  low - Math.abs(low) * 1e-13 - 1e-300,
  high + Math.abs(high) * 1e-13 + 1e-300,
];
const plus = (a, b) => widen(a[0] + b[0], a[1] + b[1]);
const product = (x, y) => (x === 0 || y === 0 ? 0 : x * y); // 0 * Infinity is 0 here
const times = (a, b) => {
  const all = [product(a[0], b[0]), product(a[0], b[1]), product(a[1], b[0]), product(a[1], b[1])];
  return widen(Math.min(...all), Math.max(...all));
};

// Evaluate one resolved expression on one box. `halves` are the box's half-widths.
function evaluator(boxes, path) {
  const names = [...boxes.keys()];
  const halves = [...boxes.values()].flat().map(([low, high]) => ((high - low) / 2) * (1 + 1e-12));
  const zero = halves.map(() => [0, 0]);
  let steps = 0;

  // A number: `range` over the box, `mid` at its center, `slopes` per dimension.
  function number(range, mid, slopes) {
    const mean = slopes.reduce((sum, s, i) => plus(sum, times(s, [-halves[i], halves[i]])), mid);
    return {
      range: [Math.max(range[0], mean[0]), Math.min(range[1], mean[1])],
      mid,
      slopes,
    };
  }
  const constant = (value, error = 0) => {
    const range = [value - error, value + error];
    return { range, mid: range, slopes: zero };
  };
  const linear = (terms, offset = 0) => {
    let { range, mid, slopes } = constant(offset);
    for (const [weight, term] of terms) {
      const w = [weight, weight];
      range = plus(range, times(term.range, w));
      mid = plus(mid, times(term.mid, w));
      slopes = slopes.map((slope, i) => plus(slope, times(term.slopes[i], w)));
    }
    return number(range, mid, slopes);
  };
  // `f` must be increasing; `slope` bounds its derivative over an interval.
  const apply = (term, f, slope) => {
    const at = ([low, high]) => widen(f(low), f(high));
    const bound = slope(term.range);
    return number(
      at(term.range),
      at(term.mid),
      term.slopes.map((s) => times(s, bound)),
    );
  };
  const cube = (term) =>
    apply(
      term,
      (x) => x ** 3,
      ([low, high]) =>
        widen(
          low <= 0 && high >= 0 ? 0 : 3 * Math.min(low * low, high * high),
          3 * Math.max(low * low, high * high),
        ),
    );
  const cubeRoot = (term) =>
    apply(
      term,
      (x) => Math.cbrt(Math.max(0, x)),
      // Infinitely steep at 0, so there the slope has no upper bound.
      ([low, high]) => [
        high <= 0 ? 0 : (1 - 1e-13) / (3 * Math.cbrt(high) ** 2),
        low <= 0 ? Infinity : (1 + 1e-13) / (3 * Math.cbrt(low) ** 2),
      ],
    );
  const minus = (a, b) =>
    linear([
      [1, a],
      [-1, b],
    ]);
  // The larger (or smaller) of two values; if the box decides which, that value itself.
  const pick = (choose) => (a, b) => {
    const hull = (x, y) => [Math.min(x[0], y[0]), Math.max(x[1], y[1])];
    const both = (x, y) => [choose(x[0], y[0]), choose(x[1], y[1])];
    const range = both(a.range, b.range);
    for (const [one, other] of [
      [a, b],
      [b, a],
    ]) {
      if (
        choose(one.range[0], other.range[1]) === one.range[0] &&
        choose(one.range[1], other.range[0]) === one.range[1]
      ) {
        return one;
      }
    }
    return number(
      range,
      both(a.mid, b.mid),
      a.slopes.map((slope, i) => hull(slope, b.slopes[i])),
    );
  };
  const max = pick(Math.max);
  const min = pick(Math.min);
  const clamp = (low, x, high) => max(low, min(x, high));

  // A jump: try each whole number the interval can round up to on its own path.
  const roundUp = (term) => {
    const first = Math.ceil(term.range[0]);
    const count = Math.ceil(term.range[1]) - first + 1;
    path[steps] ??= { choice: 0 };
    path[steps].count = count;
    return constant(first + path[steps++].choice);
  };

  const combine = (matrix, terms) =>
    matrix.map((row) => linear(row.map((weight, i) => [weight, terms[i]])));
  const lightness = (lms) => linear(lightnessWeights.map((weight, i) => [weight, lms[i]]));
  const luminance = (lms) =>
    linear(
      combine(toRgb, lms.map(cube)).map((channel, i) => [
        luminanceWeights[i],
        clamp(constant(0), channel, constant(1)),
      ]),
    );

  function scalar(node, l) {
    if (node.number !== undefined && !node.unit) return constant(node.number);
    if (node.ident === "l") return l;
    const args = (node.fn === "round" ? node.args.slice(1) : (node.args ?? [])).map((arg) =>
      scalar(arg, l),
    );
    const known = (term) => term.range[0] === term.range[1];
    if (node.op === "+") return linear(args.map((arg) => [1, arg]));
    if (node.op === "-") return minus(...args);
    if (node.op === "*") {
      const [factor, term] = known(args[0]) ? args : args.toReversed();
      if (known(factor)) return linear([[factor.range[0], term]]);
    }
    if (node.fn === "max") return args.reduce(max);
    if (node.fn === "min") return args.reduce(min);
    if (node.fn === "clamp") return clamp(...args);
    if (node.fn === "round" && node.args[0].ident === "up" && node.args[2]?.number === 1) {
      return roundUp(args[0]);
    }
    throw new Error(`Unsupported in a color: ${JSON.stringify(node)}`);
  }

  function color(node) {
    if (node.free) {
      const offset = names.indexOf(node.free) * 3;
      // The cube is walked in cube-root space, where equal steps look equally large.
      const rgb = boxes.get(node.free).map(([low, high], i) => {
        const slopes = zero.map((none, j) => (j === offset + i ? [1, 1] : none));
        return cube({ range: [low, high], mid: Array(2).fill((low + high) / 2), slopes });
      });
      return combine(toLms, rgb).map(cubeRoot);
    }
    if (node.color) {
      const rgb = hexToLinear(node.color).map((value) => constant(value, value * 1e-13));
      return combine(toLms, rgb).map(cubeRoot);
    }
    if (node.fn === "color-mix") {
      const [space, first, second] = node.args;
      const [from, share] = first.list ?? [];
      if (space.list?.[1]?.ident === "oklab" && share?.unit === "%" && !second.list) {
        const [a, b] = [color(from), color(second)];
        const p = share.number / 100;
        return a.map((term, i) =>
          linear([
            [p, term],
            [1 - p, b[i]],
          ]),
        );
      }
    }
    if (node.fn === "oklch" && node.args[0].list?.[0].ident === "from") {
      const [, from, light, chroma, hue] = node.args[0].list;
      const source = color(from);
      const l = lightness(source);
      const target = scalar(light, l);
      if (chroma.ident === "c" && hue.ident === "h") {
        const change = minus(target, l);
        return source.map((term) =>
          linear([
            [1, term],
            [1, change],
          ]),
        );
      }
      if (chroma.number === 0) return [target, target, target];
    }
    throw new Error(`Unsupported color: ${JSON.stringify(node)}`);
  }

  // contrast(a, b) >= k, as true, false, or undefined when the box is too coarse to tell.
  function holds({ op, args: [call, bound] }) {
    if (op !== ">=" || call.fn !== "contrast" || !(bound.number >= 1)) {
      throw new Error("Color conditions must read contrast(a, b) >= number");
    }
    const [a, b] = call.args.map((arg) => luminance(color(arg)));
    const k = bound.number;
    // WCAG 2: (lighter + 0.05) / (darker + 0.05), with either color the lighter one.
    const margins = [
      [a, b],
      [b, a],
    ].map(([lighter, darker]) => {
      const terms = [
        [1, lighter],
        [-k, darker],
      ];
      return linear(terms, 0.05 - 0.05 * k).range;
    });
    if (margins.some(([low]) => low >= 0)) return true;
    return margins.every(([, high]) => high < 0) ? false : undefined;
  }
  return { holds, color, luminance };
}

// Whether requires => ensures on this box, on every path through its jumps.
function settle(boxes, requires, ensures) {
  const path = [];
  const results = new Set();
  for (;;) {
    const { holds } = evaluator(boxes, path);
    const facts = requires.map(holds);
    if (facts.includes(false)) results.add(true);
    else {
      const goal = holds(ensures);
      results.add(goal === false && facts.includes(undefined) ? undefined : goal);
    }
    while (path.length && path.at(-1).choice + 1 >= path.at(-1).count) path.pop();
    if (!path.length) break;
    path.at(-1).choice += 1;
  }
  return results.size === 1 ? [...results][0] : undefined;
}

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const hexToLinear = (hex) => {
  const digits = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c) : hex.match(/[^#]{2}/g);
  if (digits.length !== 3) throw new Error(`Unsupported color: ${hex}`);
  return digits.map((pair) => toLinear(Number.parseInt(pair, 16) / 255));
};
const boxAt = (hex) => hexToLinear(hex).map((v) => [Math.cbrt(v), Math.cbrt(v)]);
const nearestHex = (box) =>
  `#${box
    .map(([low, high]) => Math.round(toGamma(((low + high) / 2) ** 3) * 255))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;

export function proveColor({ free, requires, ensures }) {
  const names = [...free];
  // Breadth first, so the search for a counterexample spreads over the whole cube early.
  const queue = [names.map(() => Array.from({ length: 3 }, () => [0, 1]))];
  for (const cube of queue) {
    if (queue.length > MAX_BOXES) {
      return { ok: false, detail: `not settled after ${MAX_BOXES} boxes` };
    }
    const boxes = new Map(names.map((name, i) => [name, cube[i]]));
    if (settle(boxes, requires, ensures) === true) continue;
    // Not proved here: look for a real, writable color that breaks the claim.
    const hexes = cube.map(nearestHex);
    const points = new Map(names.map((name, i) => [name, boxAt(hexes[i])]));
    if (settle(points, requires, ensures) === false) {
      const found = names.map((name, i) => `--chic-${name}: ${hexes[i]}`).join("; ");
      return { ok: false, detail: `counterexample ${found || "(the defaults)"}` };
    }
    if (!names.length) return { ok: false, detail: "too close to call" };
    const widths = cube.flat().map(([low, high]) => high - low);
    const widest = widths.indexOf(Math.max(...widths));
    const [low, high] = cube.flat()[widest];
    for (const half of [
      [low, (low + high) / 2],
      [(low + high) / 2, high],
    ]) {
      const flat = cube.flat().with(widest, half);
      queue.push(cube.map((_, i) => flat.slice(i * 3, i * 3 + 3)));
    }
  }
  return { ok: true };
}

// The model's prediction for one resolved color, which browser.test.mjs compares to Chromium.
export function predictLuminance(node) {
  const { color, luminance } = evaluator(new Map(), []);
  return luminance(color(node)).range;
}
