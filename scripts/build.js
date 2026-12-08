import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as bundle } from "esbuild";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repository = "https://github.com/dblock/ado-rerequest-review";

/**
 * Turns README into the Marketplace listing page.
 *
 * The listing already shows the extension's icon and name, so the logo, title, and badges above the description are dropped. The Marketplace resolves relative paths only in Markdown images, so each `<img>` becomes one, and each link to a file in the repository points at GitHub.
 *
 * @param {string} readme The text of README.
 * @returns {string} The text of the listing page.
 */
export function overview(readme) {
  const lines = readme.split("\n");
  const start = lines.findIndex((line) => line !== "" && !/^(<img |# |\[!\[)/.test(line));
  return lines
    .slice(start)
    .join("\n")
    .replace(/<img src="([^"]+)" alt="([^"]*)"[^>]*>/g, "![$2]($1)")
    .replace(/(?<!!)\[([^\]]*)\]\((?![a-z]+:|#)([^)]+)\)/g, `[$1](${repository}/blob/master/$2)`);
}

/**
 * Bundles the Reviewers tab into one script, copies its page and styles beside it, and writes the Marketplace listing page.
 *
 * @param {object} [options]
 * @param {string} [options.outdir] The output directory, `dist` in the project by default.
 * @returns {Promise<string>} The output directory.
 */
export async function build({ outdir = path.join(root, "dist") } = {}) {
  await mkdir(outdir, { recursive: true });
  await bundle({
    entryPoints: [path.join(root, "src", "reviewers.js")],
    outfile: path.join(outdir, "reviewers.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    logLevel: "silent",
  });
  for (const name of ["reviewers.html", "reviewers.css"]) {
    await copyFile(path.join(root, "src", name), path.join(outdir, name));
  }
  await writeFile(path.join(outdir, "overview.md"), overview(await readFile(path.join(root, "README.md"), "utf8")));
  return outdir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Built ${path.relative(process.cwd(), await build()) || "."}.`);
}
