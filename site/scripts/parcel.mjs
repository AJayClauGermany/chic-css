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
  // --no-cache: Parcel 2's watcher can miss a file that is deleted and recreated (git
  // checkout, stash, or switch while the server runs), and its cache would then carry the
  // stale result into the next run. The site builds in about a second without it.
  // Parcel 3 has no such option.
  const cache = parcel3 ? [] : ["--no-cache"];
  const args = [mode, "src/*.html", "--dist-dir", distDir, ...cache, ...extraArgs];
  const child = spawn(command, args, {
    cwd: new URL("..", import.meta.url),
    stdio: "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
  child.on("exit", (code) => process.exit(code ?? 0));
}

if (import.meta.main) runParcel("build", process.argv.slice(2));
