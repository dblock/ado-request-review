import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { build } from "./build.js";

const run = promisify(execFile);
const require = createRequire(import.meta.url);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/**
 * Builds the extension and packages it as a `.vsix` archive with tfx-cli.
 *
 * @param {object} [options]
 * @param {string} [options.outputPath] The directory for the archive, `out` in the project by default.
 * @returns {Promise<string>} The path of the archive.
 */
export async function createPackage({ outputPath = path.join(root, "out") } = {}) {
  await build();
  const manifest = require.resolve("tfx-cli/package.json");
  const tfx = path.join(path.dirname(manifest), require(manifest).bin.tfx);
  const { stdout } = await run(process.execPath, [
    tfx, "extension", "create",
    "--root", root,
    "--manifest-globs", "vss-extension.json",
    "--output-path", outputPath,
    "--json", "--no-color", "--no-prompt",
  ], { cwd: root });
  return JSON.parse(stdout).path;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const archive = await createPackage();
  // --print-path prints only the absolute path, for scripts.
  console.log(process.argv.includes("--print-path") ? archive : `Packaged ${path.relative(process.cwd(), archive)}.`);
}
