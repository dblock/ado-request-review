import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import yauzl from "yauzl";
import { createPackage } from "../../scripts/package.js";

const run = promisify(execFile);
const root = path.dirname(path.dirname(import.meta.dirname));

/**
 * Reads every file in a zip archive.
 *
 * @param {string} archive The path of the archive.
 * @returns {Promise<Map<string, Buffer>>} File contents by entry name.
 */
async function readArchive(archive) {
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

test("the packaged extension contains the manifest, the tab, and its documentation", async (t) => {
  // An empty PACKAGE_ARCHIVE means unset: build the archive here.
  let archive = process.env.PACKAGE_ARCHIVE;
  if (!archive) {
    const outputPath = await mkdtemp(path.join(os.tmpdir(), "ado-rerequest-review-package-"));
    t.after(() => rm(outputPath, { recursive: true, force: true }));
    archive = await createPackage({ outputPath });
  }
  const { version } = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(path.basename(archive), `dblock.rerequest-review-${version}.vsix`);

  const files = await readArchive(archive);
  for (const name of ["extension.vsixmanifest", "extension.vsomanifest", "dist/reviewers.html", "dist/reviewers.css", "dist/reviewers.js", "dist/overview.md", "assets/logo.png", "assets/demo.gif", "LICENSE"]) {
    assert.ok(files.has(name), `${name} is missing from the archive.`);
  }
  assert.deepEqual([...files.keys()].filter((name) => /^(src|test|scripts|node_modules)\//.test(name)), []);

  const vsix = files.get("extension.vsixmanifest").toString("utf8");
  const [identity] = vsix.match(/<Identity [^>]*>/);
  assert.match(identity, / Id="rerequest-review"/);
  assert.match(identity, / Publisher="dblock"/);
  assert.ok(identity.includes(` Version="${version}"`), identity);

  assert.match(vsix, /<Asset Type="Microsoft\.VisualStudio\.Services\.Icons\.Default" [^>]*Path="assets\/logo\.png"/);
  assert.deepEqual(files.get("assets/logo.png"), await readFile(path.join(root, "assets", "logo.png")));
  assert.match(vsix, /<Asset Type="assets\/demo\.gif" [^>]*Path="assets\/demo\.gif" Addressable="true"/);

  const vso = JSON.parse(files.get("extension.vsomanifest").toString("utf8"));
  assert.deepEqual(vso.scopes, ["vso.code_write"]);
  assert.deepEqual(vso.contributions.map((contribution) => contribution.targets), [["ms.vss-code-web.pr-tabs"]]);
  assert.doesNotMatch(files.get("dist/reviewers.js").toString("utf8"), /\bimport\s*[{*"']|\brequire\(/);
});

test("the package command reports the archive it wrote", async () => {
  const { version } = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const archive = path.join("out", `dblock.rerequest-review-${version}.vsix`);

  const described = await run(process.execPath, ["scripts/package.js"], { cwd: root });
  assert.equal(described.stdout, `Packaged ${archive}.\n`);

  const printed = await run(process.execPath, ["scripts/package.js", "--print-path"], { cwd: root });
  assert.equal(printed.stdout, `${path.join(root, archive)}\n`);
  await access(printed.stdout.trim());
});
