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
const rgbToXyz = [
  [0.4123907993, 0.3575843394, 0.1804807884],
  [0.2126390059, 0.7151686788, 0.0721923154],
  [0.0193308187, 0.1191947798, 0.9505321522],
];
const xyzToLms = [
  [0.8189330101, 0.3618667424, -0.1288597137],
  [0.0329845436, 0.9293118715, 0.0361456387],
  [0.0482003018, 0.2643662691, 0.633851707],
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

const ids = new WeakMap();
function idOf(node) {
  if (!ids.has(node)) ids.set(node, JSON.stringify(node));
  return ids.get(node);
}

// Evaluate one resolved expression on one box. `halves` are the box's half-widths. `pull`
// collects how much each dimension moves the conditions, to choose where to split the box.
function evaluator(boxes, path = [], pull = []) {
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
  const note = ({ slopes }) =>
    slopes.forEach(([low, high], i) => {
      pull[i] = (pull[i] ?? 0) + product(Math.max(Math.abs(low), Math.abs(high)), halves[i]);
    });
  const roundUp = (term) => {
    const first = Math.ceil(term.range[0]);
    const count = Math.ceil(term.range[1]) - first + 1;
    path[steps] ??= { choice: 0 };
    path[steps].count = count;
    if (count > 1) note(term);
    return constant(first + path[steps++].choice);
  };

  const combine = (matrix, terms) =>
    matrix.map((row) => linear(row.map((weight, i) => [weight, terms[i]])));
  const lightness = (lms) => linear(lightnessWeights.map((weight, i) => [weight, lms[i]]));
  // A color keeps linear RGB too: converting there and back would only blur a known value.
  const fromRgb = (rgb) => ({ rgb, lms: combine(toLms, rgb).map(cubeRoot), light: weigh(rgb) });
  const fromLms = (lms) => {
    const cubes = lms.map(cube);
    // One combined row: the large terms of the three channels cancel before rounding.
    const row = lms.map((_, i) => toRgb.reduce((sum, r, j) => sum + luminanceWeights[j] * r[i], 0));
    return { lms, rgb: combine(toRgb, cubes), light: combine([row], cubes)[0] };
  };
  const weigh = (rgb) => linear(rgb.map((channel, i) => [luminanceWeights[i], channel]));
  // The painted luminance: that of the color, plus what clipping adds to channels it can reach.
  const luminance = ({ rgb, light }) => {
    const reach = rgb.map(({ range }) => range[0] < 0 || range[1] > 1);
    const clipped = rgb.map((channel) => clamp(constant(0), channel, constant(1)));
    return linear([
      [1, light],
      ...rgb.flatMap((channel, i) =>
        reach[i] ? [[luminanceWeights[i], minus(clipped[i], channel)]] : [],
      ),
    ]);
  };

  // `channels` are the source color's components, by the names a relative color gives them.
  function scalar(node, channels) {
    if (node.number !== undefined && !node.unit) return constant(node.number);
    if (Object.hasOwn(channels, node.ident)) return channels[node.ident];
    const args = (node.fn === "round" ? node.args.slice(1) : (node.args ?? [])).map((arg) =>
      scalar(arg, channels),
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

  // The same expression is the same color, so it is evaluated once per box. Otherwise a jump
  // inside it could go one way in the text color and the other way in the background.
  const seen = new Map();
  function color(node) {
    const id = idOf(node);
    if (!seen.has(id)) seen.set(id, evaluate(node));
    return seen.get(id);
  }

  function evaluate(node) {
    if (node.free) {
      const offset = names.indexOf(node.free) * 3;
      // The cube is walked in cube-root space, where equal steps look equally large.
      const rgb = boxes.get(node.free).map(([low, high], i) => {
        const slopes = zero.map((none, j) => (j === offset + i ? [1, 1] : none));
        return cube({ range: [low, high], mid: Array(2).fill((low + high) / 2), slopes });
      });
      return fromRgb(rgb);
    }
    if (node.color) {
      const rgb = hexToLinear(node.color).map((value) => constant(value, value * 1e-13));
      return fromRgb(rgb);
    }
    if (node.fn === "color-mix") {
      const [space, first, second] = node.args;
      const [from, share] = first.list ?? [];
      if (space.list?.[1]?.ident === "oklab" && share?.unit === "%" && !second.list) {
        const [a, b] = [color(from).lms, color(second).lms];
        const p = share.number / 100;
        return fromLms(
          a.map((term, i) =>
            linear([
              [p, term],
              [1 - p, b[i]],
            ]),
          ),
        );
      }
    }
    if (node.fn === "oklch" && node.args[0].list?.[0].ident === "from") {
      const [, from, light, chroma, hue] = node.args[0].list;
      const source = color(from).lms;
      const l = lightness(source);
      const target = scalar(light, { l });
      if (chroma.ident === "c" && hue.ident === "h") {
        const change = minus(target, l);
        return fromLms(
          source.map((term) =>
            linear([
              [1, term],
              [1, change],
            ]),
          ),
        );
      }
      if (chroma.number === 0) return fromLms([target, target, target]);
    }
    if (node.fn === "color" && node.args[0].list?.[0].ident === "from") {
      const [, from, space, ...parts] = node.args[0].list;
      if (space.ident === "xyz-d65" && parts.length === 3) {
        const [x, y, z] = combine(rgbToXyz, color(from).rgb);
        const xyz = parts.map((part) => scalar(part, { x, y, z }));
        return fromLms(combine(xyzToLms, xyz).map(cubeRoot));
      }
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
      const margin = linear(terms, 0.05 - 0.05 * k);
      note(margin);
      return margin.range;
    });
    if (margins.some(([low]) => low >= 0)) return true;
    return margins.every(([, high]) => high < 0) ? false : undefined;
  }
  return { holds, color, luminance };
}

// Whether requires => ensures on this box, on every path through its jumps.
function settle(boxes, requires, ensures, pull) {
  const path = [];
  const results = new Set();
  for (;;) {
    const { holds } = evaluator(boxes, path, pull);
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
    const pull = [];
    if (settle(boxes, requires, ensures, pull) === true) continue;
    // Not proved here: look for a real, writable color that breaks the claim.
    const hexes = cube.map(nearestHex);
    const points = new Map(names.map((name, i) => [name, boxAt(hexes[i])]));
    if (settle(points, requires, ensures) === false) {
      const found = names.map((name, i) => `--chic-${name}: ${hexes[i]}`).join("; ");
      return { ok: false, detail: `counterexample ${found || "(the defaults)"}` };
    }
    if (!names.length) return { ok: false, detail: "too close to call" };
    // Slopes are unbounded next to black; there, halve the widest side instead.
    const useful = pull.every(Number.isFinite) && pull.some((amount) => amount > 0);
    const weights = useful ? pull : cube.flat().map(([low, high]) => high - low);
    const strongest = weights.indexOf(Math.max(...weights));
    const [low, high] = cube.flat()[strongest];
    for (const half of [
      [low, (low + high) / 2],
      [(low + high) / 2, high],
    ]) {
      const flat = cube.flat().with(strongest, half);
      queue.push(cube.map((_, i) => flat.slice(i * 3, i * 3 + 3)));
    }
  }
  return { ok: true };
}

// The model's prediction for one resolved color, which browser.test.mjs compares to Chromium.
export function predictLuminance(node) {
  const { color, luminance } = evaluator(new Map());
  return luminance(color(node)).range;
}
