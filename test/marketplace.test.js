import assert from "node:assert/strict";
import { test } from "node:test";
import { Marketplace, PublishToMarketplace, tfx } from "../scripts/marketplace.js";

/**
 * Simulates tfx-cli: records each call and answers from the given state.
 *
 * @param {object} state
 * @param {string[]} state.versions The versions the Marketplace has.
 * @param {string[]} state.statuses The validation statuses to report, in order. The last one repeats.
 * @returns {{ run: Function, calls: string[][] }} The command runner and its calls.
 */
function simulatedTfx({ versions, statuses }) {
  const calls = [];
  const run = async (program, args) => {
    assert.equal(program, process.execPath);
    assert.deepEqual(args.slice(0, 2), [tfx, "extension"]);
    assert.deepEqual(args.slice(-7), ["--auth-type", "pat", "--token", "test-token", "--json", "--no-color", "--no-prompt"]);
    const call = args.slice(2, -7);
    calls.push(call);
    if (call[0] === "show") return versions ? JSON.stringify({ versions: versions.map((version) => ({ version })) }) : "null";
    if (call[0] === "publish") return JSON.stringify({ published: true });
    return JSON.stringify({ status: statuses.length > 1 ? statuses.shift() : statuses[0] });
  };
  return { run, calls };
}

const env = { MARKETPLACE_TOKEN: "test-token" };
const identity = ["--publisher", "dblock", "--extension-id", "rerequest-review"];

test("publish uploads a new version without waiting, then waits for validation", async () => {
  const { run, calls } = simulatedTfx({ versions: ["0.0.9"], statuses: ["pending", "pending", "success"] });

  assert.equal(await new Marketplace({ run, env, interval: 1 }).publish("release/extension.zip", "0.1.0"), true);

  const valid = ["isvalid", ...identity, "--version", "0.1.0"];
  assert.deepEqual(calls, [["show", ...identity], ["publish", "--vsix", "release/extension.zip", "--no-wait-validation"], valid, valid, valid]);
});

test("publish uploads the first version of an extension the Marketplace does not have", async () => {
  const { run, calls } = simulatedTfx({ versions: null, statuses: ["success"] });

  assert.equal(await new Marketplace({ run, env }).publish("extension.zip", "0.1.0"), true);
  assert.equal(calls[1][0], "publish");
});

test("publish does not upload a version the Marketplace already has, but still checks it", async () => {
  const { run, calls } = simulatedTfx({ versions: ["0.0.9", "0.1.0"], statuses: ["success"] });

  assert.equal(await new Marketplace({ run, env }).publish("extension.zip", "0.1.0"), false);
  assert.deepEqual(calls.map((call) => call[0]), ["show", "isvalid"]);
});

test("publish fails when the Marketplace rejects the version", async () => {
  const { run } = simulatedTfx({ versions: [], statuses: ["error"] });

  await assert.rejects(new Marketplace({ run, env }).publish("extension.zip", "0.1.0"), { message: "The Marketplace rejected version 0.1.0: error." });
});

test("publish gives up when validation stays pending, and says how to continue", async () => {
  const { run, calls } = simulatedTfx({ versions: [], statuses: ["pending"] });

  await assert.rejects(new Marketplace({ run, env, attempts: 3, interval: 1 }).publish("extension.zip", "0.1.0"), { message: "The Marketplace is still validating version 0.1.0. Run the release again to check." });
  assert.equal(calls.filter((call) => call[0] === "isvalid").length, 3);
});

test("every command needs a token, and nothing runs without one", async () => {
  const { run, calls } = simulatedTfx({ versions: [], statuses: ["success"] });

  for (const empty of [{}, { MARKETPLACE_TOKEN: "" }]) {
    await assert.rejects(new Marketplace({ run, env: empty }).publish("extension.zip", "0.1.0"), { message: "Set MARKETPLACE_TOKEN to an access token for the Visual Studio Marketplace." });
  }
  assert.deepEqual(calls, []);
});

test("the release hook publishes the release archive and logs what happened", async () => {
  const hook = new PublishToMarketplace({ interval: 1 });
  assert.equal(hook.id, "publish-to-marketplace");
  for (const [versions, message] of [[[], "Published 0.1.0 to the Marketplace."], [["0.1.0"], "The Marketplace already has 0.1.0."]]) {
    const { run, calls } = simulatedTfx({ versions, statuses: ["success"] });
    const logged = [];
    const runtime = { run, env, log: (line) => logged.push(line), services: { store: { directory: "/release" } } };

    await hook.run({ input: { runtime, state: { version: "0.1.0", artifacts: [{ filename: "extension.zip" }] } } });

    assert.deepEqual(logged, [message]);
    assert.deepEqual(calls.filter((call) => call[0] === "publish").map((call) => call[2]), versions.length ? [] : ["/release/extension.zip"]);
  }
});
