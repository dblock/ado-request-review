import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { overview } from "../scripts/build.js";

const root = path.dirname(import.meta.dirname);
const read = (name) => JSON.parse(readFileSync(path.join(root, name), "utf8"));
const manifest = read("vss-extension.json");

test("the extension manifest and package.json declare the same version", () => {
  assert.equal(manifest.version, read("package.json").version);
});

test("the extension requests only the scope it needs", () => {
  assert.deepEqual(manifest.scopes, ["vso.code_write"]);
});

test("the extension is listed publicly", () => {
  assert.equal(manifest.public, true);
});

test("the extension icon is the rendered logo", () => {
  assert.deepEqual(manifest.icons, { default: "assets/logo.png" });
  assert.ok(existsSync(path.join(root, "assets", "logo.png")));
  assert.ok(existsSync(path.join(root, "assets", "logo.svg")));
});

test("the listing page is built from README, and the manifest packages every image it shows", () => {
  assert.deepEqual(manifest.content.details, { path: "dist/overview.md" });
  const images = [...overview(readFileSync(path.join(root, "README.md"), "utf8")).matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((match) => match[1]);
  assert.deepEqual(images, ["assets/demo.gif"]);
  for (const image of images) {
    assert.ok(existsSync(path.join(root, image)), `${image} does not exist.`);
    assert.ok(manifest.files.some((file) => file.path === image && file.addressable), `${image} is not an addressable file in the manifest.`);
  }
});

test("the Reviewers tab targets pull request tabs and points at a built page", () => {
  const [tab, ...others] = manifest.contributions;
  assert.deepEqual(others, []);
  assert.equal(tab.type, "ms.vss-web.tab");
  assert.deepEqual(tab.targets, ["ms.vss-code-web.pr-tabs"]);
  assert.equal(tab.properties.name, "Reviewers");
  assert.equal(tab.properties.uri, "dist/reviewers.html");
  assert.ok(existsSync(path.join(root, "src", "reviewers.html")));
  assert.deepEqual(manifest.files[0], { path: "dist", addressable: true });
});
