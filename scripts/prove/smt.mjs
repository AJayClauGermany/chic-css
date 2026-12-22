// Z3 behind SMT-LIB text, the solver-neutral format every engine but color.mjs targets.
import { init, Z3_error_code, Z3_lbool } from "z3-solver";

const SECONDS = 20;
let z3;
export const proofs = []; // Every query shown unsatisfiable, for `yarn prove --emit`.

// Whether the assertions can all hold: "sat", "unsat", or "unknown", with a model if "sat".
// The script is parsed synchronously on purpose. Z3.eval_smtlib2_string looks simpler, but it
// frees the text while a solver thread is still reading it, which corrupts queries under load.
async function check(script) {
  z3 ??= await init();
  const { Z3 } = z3;
  const context = Z3.mk_context(Z3.mk_config());
  try {
    const solver = Z3.mk_solver(context);
    Z3.solver_inc_ref(context, solver);
    const limits = Z3.mk_params(context);
    Z3.params_inc_ref(context, limits);
    Z3.params_set_uint(context, limits, Z3.mk_string_symbol(context, "timeout"), SECONDS * 1000);
    Z3.solver_set_params(context, solver, limits);
    Z3.solver_from_string(context, solver, script);
    const code = Z3.get_error_code(context);
    if (code !== Z3_error_code.Z3_OK) throw new Error(Z3.get_error_msg(context, code));
    const answer = await Z3.solver_check(context, solver);
    if (answer === Z3_lbool.Z3_L_FALSE) return { answer: "unsat" };
    if (answer !== Z3_lbool.Z3_L_TRUE) return { answer: "unknown" };
    const model = Z3.model_to_string(context, Z3.solver_get_model(context, solver));
    return { answer: "sat", model };
  } finally {
    Z3.del_context(context);
  }
}

// Prove that `goal` follows from `facts`: Z3 must show facts-and-not-goal has no solution.
// The facts alone must have one, otherwise anything would follow from them.
export async function entails(name, { declare, facts, goal, show = [] }) {
  const setup = [...declare, ...facts.map((fact) => `(assert ${fact})`)].join("\n");
  const possible = await check(setup);
  if (possible.answer !== "sat") {
    const detail = `its assumptions cannot be shown to be satisfiable (${possible.answer})`;
    return { ok: false, detail };
  }
  const query = `${setup}\n(assert (not ${goal}))`;
  const { answer, model } = await check(query);
  if (answer === "unsat") {
    proofs.push({ name, query: `${query}\n(check-sat)` });
    return { ok: true };
  }
  if (answer !== "sat") return { ok: false, detail: "Z3 could not decide it" };
  const values = model
    .trim()
    .split("\n")
    .map((line) => line.split(" -> "))
    .filter(([symbol]) =>
      show.some((shown) => shown.replaceAll("|", "") === symbol.replaceAll("|", "")),
    )
    .map(([symbol, value]) => `${symbol} = ${value}`);
  return { ok: false, detail: `counterexample ${values.join(", ")}` };
}

// Z3's WebAssembly threads keep Node alive until they are stopped.
export function stop() {
  z3?.em.PThread.terminateAllThreads();
  z3 = undefined;
}

// Exact decimal text; SMT-LIB has neither exponents nor negative literals.
export function decimal(number) {
  const text = Math.abs(number).toFixed(12).replace(/0+$/, "").replace(/\.$/, ".0");
  if (Number(text) !== Math.abs(number)) throw new Error(`Cannot write ${number} exactly`);
  return number < 0 ? `(- ${text})` : text;
}
