// Try the project on Yarn 6 without touching this checkout: copy the tracked and
// unignored files to a temporary folder, pin Yarn 6 there, and run install, check, and
// build. Yarn 6 writes its own lockfile format, so the real yarn.lock is never rewritten.
//
// Needs a Yarn 6 executable. Install Yarn Switch (https://yarnpkg.com/getting-started/install)
// or point YARN6 at any Yarn 6 binary. Extra arguments replace the default steps, e.g.
// `yarn try:yarn6 build:parcel3`. CHIC_PARCEL=3 is passed through to the copy.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

const version = process.env.YARN6_VERSION ?? "6.0.0-rc.23";
const yarn = process.env.YARN6 ?? join(homedir(), ".yarn/switch/bin/yarn");
const steps = process.argv.length > 2 ? [process.argv.slice(2)] : [["check"], ["build"]];
const root = resolve(import.meta.dirname, "..");

if (!existsSync(yarn)) {
  console.error(`No Yarn 6 executable at ${yarn}. Install Yarn Switch or set YARN6.`);
  process.exit(1);
}

const copy = mkdtempSync(join(tmpdir(), "chic-css-yarn6-"));
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: root })
  .toString()
  .split("\0")
  .filter((file) => file && file !== "yarn.lock" && existsSync(join(root, file)));
for (const file of files) cpSync(join(root, file), join(copy, file));

const manifest = JSON.parse(readFileSync(join(copy, "package.json"), "utf8"));
manifest.packageManager = `yarn@${version}`;
writeFileSync(join(copy, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Trying Yarn ${version} in ${copy}`);
let failed = false;
for (const args of [["install"], ...steps]) {
  console.log(`\n$ yarn ${args.join(" ")}`);
  const result = spawnSync(yarn, args, { cwd: copy, stdio: "inherit" });
  if (result.status !== 0) {
    failed = true;
    console.error(`\nyarn ${args.join(" ")} failed; the copy is kept at ${copy} for inspection.`);
    break;
  }
}
if (!failed) rmSync(copy, { recursive: true, force: true });
process.exitCode = failed ? 1 : 0;
