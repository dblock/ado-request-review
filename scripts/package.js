import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import yauzl from "yauzl";
import { build } from "./build.js";
import { tfx } from "./marketplace.js";

const run = promisify(execFile);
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
  const { stdout } = await run(process.execPath, [
    tfx, "extension", "create",
    "--root", root,
    "--manifest-globs", "vss-extension.json",
    "--output-path", outputPath,
    "--json", "--no-color", "--no-prompt",
  ], { cwd: root });
  return JSON.parse(stdout).path;
}

/**
 * Reads every file in an archive.
 *
 * @param {string} archive The path of a `.vsix` or `.zip` file.
 * @returns {Promise<Map<string, Buffer>>} File contents by entry name.
 */
export async function readArchive(archive) {
  const zip = await yauzl.openPromise(archive);
  const files = new Map();
  for await (const entry of zip.eachEntry()) {
    if (entry.fileName.endsWith("/")) continue;
    const chunks = [];
    for await (const chunk of await zip.openReadStreamPromise(entry)) chunks.push(chunk);
    files.set(entry.fileName, Buffer.concat(chunks));
  }
  return files;
}

/**
 * Packages the extension and extracts the archive, so that the release can zip the same files reproducibly.
 *
 * @param {object} [options]
 * @param {string} [options.outputPath] The directory for the archive, `out` in the project by default.
 * @returns {Promise<string>} The directory with the extracted files, `vsix` in the output directory.
 */
export async function unpackPackage({ outputPath = path.join(root, "out") } = {}) {
  const directory = path.join(outputPath, "vsix");
  await rm(directory, { recursive: true, force: true });
  for (const [name, content] of await readArchive(await createPackage({ outputPath }))) {
    const file = path.join(directory, ...name.split("/"));
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  return directory;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--unpacked")) {
    // --unpacked also extracts the archive, for the release.
    console.log(`Unpacked ${path.relative(process.cwd(), await unpackPackage())}.`);
  } else {
    const archive = await createPackage();
    // --print-path prints only the absolute path, for scripts.
    console.log(process.argv.includes("--print-path") ? archive : `Packaged ${path.relative(process.cwd(), archive)}.`);
  }
}
