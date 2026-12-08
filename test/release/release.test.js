import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFile, readFile, symlink } from "node:fs/promises";
import path from "node:path";
import { suite, test } from "node:test";
import { promisify } from "node:util";
import { GitHubReleaseHost, prepare, release } from "npm-package-release";
import { ReleaseTestProject } from "npm-package-release/testing";
import { createReleaseWorkflow } from "../../npr.config.js";
import { tfx } from "../../scripts/marketplace.js";
import { readArchive } from "../../scripts/package.js";

const execute = promisify(execFile);
const root = path.dirname(path.dirname(import.meta.dirname));

/**
 * Copies this project into a disposable checkout with a local Git remote.
 *
 * @param {import("node:test").TestContext} t The test, for cleanup.
 * @returns {Promise<ReleaseTestProject>} The committed fixture.
 */
async function fixture(t) {
  const project = await ReleaseTestProject.create();
  t.after(() => project.dispose());
  const { stdout } = await execute("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root });
  await project.copyFiles(root, stdout.split("\0").filter(Boolean));
  // The release runs the fixture's tests and lint. Keep them small, so they do not run this test again.
  const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  manifest.scripts.test = "node --test test/manifest.test.js";
  manifest.scripts.lint = "node --check scripts/package.js";
  await project.write("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
  await symlink(path.join(root, "node_modules"), path.join(project.cwd, "node_modules"), "junction");
  await appendFile(path.join(project.cwd, ".git", "info", "exclude"), "/node_modules\n");
  await project.commit("Project fixture");
  return project;
}

/**
 * Simulates GitHub Releases and the Marketplace, and runs every other command for real.
 *
 * @param {ReleaseTestProject} project The fixture.
 * @param {{ release: object | null, assets: Map<string, Buffer> }} hosted The simulated GitHub Release.
 * @param {{ versions: Map<string, Buffer>, events: string[], status: string }} marketplace The simulated Marketplace.
 * @returns {Function} The command runner.
 */
function simulatedServices(project, hosted, marketplace) {
  return async (program, args, options) => {
    if (program === process.execPath && args[0] === tfx) {
      assert.equal(args[args.indexOf("--token") + 1], "test-token");
      if (args[2] === "show") return JSON.stringify({ versions: [...marketplace.versions.keys()].map((version) => ({ version })) });
      if (args[2] === "isvalid") return JSON.stringify({ status: marketplace.status });
      const archive = args[args.indexOf("--vsix") + 1];
      const [, version] = path.basename(archive).match(/-v(.+)\.zip$/);
      // The tag must not exist yet: the Marketplace publication comes first.
      marketplace.events.push((await project.git("ls-remote", "--tags", project.remote)).includes(`v${version}`) ? "tagged" : "untagged");
      marketplace.versions.set(version, await readFile(archive));
      return JSON.stringify({ published: true });
    }
    if (program !== "gh") return project.run(program, args, options);
    if (args[0] === "api") {
      if (!hosted.release) throw Object.assign(new Error("Not found"), { stdout: "HTTP/2.0 404 Not Found\n\n{}", code: 1 });
      return `HTTP/2.0 200 OK\n\n${JSON.stringify(hosted.release)}`;
    }
    const bytes = await readFile(args[3]);
    const asset = { name: path.basename(args[3]), digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}` };
    hosted.assets.set(asset.name, bytes);
    if (args[1] === "create") {
      hosted.release = { tag_name: args[2], name: args[args.indexOf("--title") + 1], body: await readFile(args[args.indexOf("--notes-file") + 1], "utf8"), draft: false, prerelease: false, assets: [asset] };
    } else hosted.release.assets.push(asset);
    return "";
  };
}

// The two releases share nothing, so they run at the same time.
suite("release simulation", { concurrency: true }, () => {
  test("a release publishes one validated archive to the Marketplace and GitHub, then starts the next version", async (t) => {
    const project = await fixture(t);
    const hosted = { release: null, assets: new Map() };
    const marketplace = { versions: new Map([["0.0.9", Buffer.alloc(0)]]), events: [], status: "success" };
    const run = simulatedServices(project, hosted, marketplace);
    const workflow = createReleaseWorkflow({ host: new GitHubReleaseHost(run, "dblock/ado-rerequest-review") });
    const options = { ...project.options, run, env: { ...project.options.env, MARKETPLACE_TOKEN: "test-token" } };

    const built = await prepare(workflow, options);
    const name = "dblock.rerequest-review-v0.1.0.zip";
    assert.equal(built.state.artifacts[0].filename, name);
    const prepared = await readFile(path.join(project.artifacts, name));
    assert.deepEqual([...marketplace.versions.keys()], ["0.0.9"]);

    const result = await release(workflow, { ...options, env: { ...built.runtime.env, MARKETPLACE_TOKEN: "test-token" } });
    assert.equal(result.verification, "verified");

    // The Marketplace and GitHub have the exact archive that was validated, published before the tag.
    assert.deepEqual(marketplace.events, ["untagged"]);
    assert.deepEqual(marketplace.versions.get("0.1.0"), prepared);
    assert.equal(hosted.release.tag_name, "v0.1.0");
    assert.deepEqual([...hosted.assets.keys()], [name]);
    assert.deepEqual(hosted.assets.get(name), prepared);
    assert.match(hosted.release.body, /Added the Reviewers tab/);
    assert.doesNotMatch(hosted.release.body, /Your contribution here/);

    const files = await readArchive(path.join(project.artifacts, name));
    assert.ok(files.get("extension.vsixmanifest").toString("utf8").includes(' Version="0.1.0"'));
    assert.ok(files.has("dist/reviewers.js"));

    const tagged = (file) => project.remoteFile("v0.1.0", file);
    assert.equal(JSON.parse(await tagged("package.json")).version, "0.1.0");
    assert.equal(JSON.parse(await tagged("vss-extension.json")).version, "0.1.0");
    assert.match(await tagged("CHANGELOG.md"), /^## 0\.1\.0 \(\d{4}\/\d{2}\/\d{2}\)$/m);
    assert.doesNotMatch(await tagged("CHANGELOG.md"), /Your contribution here/);

    const next = (file) => project.remoteFile("master", file);
    assert.equal(JSON.parse(await next("package.json")).version, "0.1.1");
    assert.equal(JSON.parse(await next("package-lock.json")).version, "0.1.1");
    assert.equal(JSON.parse(await next("vss-extension.json")).version, "0.1.1");
    assert.match(await next("CHANGELOG.md"), /^## 0\.1\.1 \(Next\)\n\n- Your contribution here\.\n\n## 0\.1\.0 \(/m);
  });

  test("a release the Marketplace rejects is not tagged, and a retry does not upload it again", async (t) => {
    const project = await fixture(t);
    const hosted = { release: null, assets: new Map() };
    const marketplace = { versions: new Map(), events: [], status: "error" };
    const run = simulatedServices(project, hosted, marketplace);
    const workflow = createReleaseWorkflow({ host: new GitHubReleaseHost(run, "dblock/ado-rerequest-review") });
    const options = { ...project.options, run, env: { ...project.options.env, MARKETPLACE_TOKEN: "test-token" } };
    const built = await prepare(workflow, options);
    const publish = () => release(workflow, { ...options, env: { ...built.runtime.env, MARKETPLACE_TOKEN: "test-token" } });

    await assert.rejects(publish(), /The Marketplace rejected version 0\.1\.0: error\./);
    assert.equal(await project.git("ls-remote", "--tags", project.remote), "");
    assert.equal(JSON.parse(await project.remoteFile("master", "package.json")).version, "0.1.0");
    assert.equal(hosted.release, null);

    marketplace.status = "success";
    assert.equal((await publish()).verification, "verified");
    assert.deepEqual(marketplace.events, ["untagged"]);
    assert.equal(hosted.release.tag_name, "v0.1.0");
    assert.deepEqual(hosted.assets.get("dblock.rerequest-review-v0.1.0.zip"), marketplace.versions.get("0.1.0"));
  });
});
