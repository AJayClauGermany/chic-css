// Development server: keep src/markdown.html current and run Parcel's dev server. It
// writes to dist-dev/ so development bundles never mix with the production dist/.
import { watch } from "node:fs";
import { basename, dirname } from "node:path";
import { renderMarkdown, source } from "./markdown.mjs";
import { runParcel } from "./parcel.mjs";

const rerender = () => renderMarkdown().catch((error) => console.error(error.message));
await renderMarkdown();
// Watch the folder, not the file: editors often save by replacing the file.
watch(dirname(source), (_event, file) => file === basename(source) && rerender());

runParcel("serve", process.argv.slice(2));
