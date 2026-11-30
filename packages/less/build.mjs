// Compile src/styles.less with Less. `yarn build` writes dist/styles.css.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import less from "less";

// `entry` may name another file in the package, such as one that configures the build.
export async function compile(packageDir = import.meta.dirname, entry = "src/styles.less") {
  const filename = resolve(packageDir, entry);
  const result = await less.render(await readFile(filename, "utf8"), {
    filename,
    math: "parens-division",
  });
  return result.css;
}

if (import.meta.main) {
  const css = await compile();
  await mkdir(resolve(import.meta.dirname, "dist"), { recursive: true });
  await writeFile(resolve(import.meta.dirname, "dist/styles.css"), css);
  console.log(`@chic-css/less: dist/styles.css (${Buffer.byteLength(css)} bytes)`);
}
