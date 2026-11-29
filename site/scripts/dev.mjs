// Development server: keep src/markdown.html current and run Parcel's dev server. It
// writes to dist-dev/ so development bundles never mix with the production dist/.
import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { basename, dirname } from "node:path";
import { renderMarkdown, source } from "./markdown.mjs";

const rerender = () => renderMarkdown().catch((error) => console.error(error.message));
await renderMarkdown();
// Watch the folder, not the file: editors often save by replacing the file.
watch(dirname(source), (_event, file) => file === basename(source) && rerender());

const parcel = spawn(
  "parcel",
  ["serve", "src/*.html", "--dist-dir", "dist-dev", ...process.argv.slice(2)],
  {
    cwd: new URL("..", import.meta.url),
    stdio: "inherit",
  },
);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => parcel.kill(signal));
parcel.on("exit", (code) => process.exit(code ?? 0));
