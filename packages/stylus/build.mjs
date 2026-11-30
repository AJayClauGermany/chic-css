// Compile src/styles.styl with Stylus. `yarn build` writes dist/styles.css.
// `include css` copies the imported core literally, so Stylus never evaluates native
// CSS functions such as min() itself.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import stylus from "stylus";

// `entry` may name another file in the package, such as one that configures the build.
export async function compile(packageDir = import.meta.dirname, entry = "src/styles.styl") {
  const filename = resolve(packageDir, entry);
  return stylus(await readFile(filename, "utf8"))
    .set("filename", filename)
    .set("include css", true)
    .render();
}

if (import.meta.main) {
  const css = await compile();
  await mkdir(resolve(import.meta.dirname, "dist"), { recursive: true });
  await writeFile(resolve(import.meta.dirname, "dist/styles.css"), css);
  console.log(`@chic-css/stylus: dist/styles.css (${Buffer.byteLength(css)} bytes)`);
}
