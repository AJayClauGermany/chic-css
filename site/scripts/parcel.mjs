// Run Parcel 2 (the default) or, with CHIC_PARCEL=3, the Parcel 3 preview installed
// beside it as @parcel/parcel3. Parcel 3 writes to separate folders so its output never
// mixes with Parcel 2's.
import { spawn } from "node:child_process";

const parcel3 = process.env.CHIC_PARCEL === "3";
const command = parcel3 ? "parcel3" : "parcel";
const suffix = parcel3 ? "-parcel3" : "";

export function runParcel(mode, extraArgs = []) {
  const distDir = mode === "serve" ? `dist-dev${suffix}` : `dist${suffix}`;
  console.log(`Using ${parcel3 ? "Parcel 3 (preview)" : "Parcel 2"}; output in ${distDir}/`);
  const child = spawn(command, [mode, "src/*.html", "--dist-dir", distDir, ...extraArgs], {
    cwd: new URL("..", import.meta.url),
    stdio: "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
  child.on("exit", (code) => process.exit(code ?? 0));
}

if (import.meta.main) runParcel("build", process.argv.slice(2));
