import assert from "node:assert/strict";
import os from "node:os";
import { Window } from "happy-dom";
import { Bench } from "tinybench";
import { createApp } from "../src/app.js";
import { main } from "../src/main.js";
import { describeReviewer, eligibility, initials, reviewersWhoVoted } from "../src/reviewers-model.js";
import { pullRequest } from "./fixtures.js";

const quick = process.argv.includes("--quick");
const sizes = quick ? [10, 100] : [10, 100, 1000];
const bench = new Bench(quick ? { time: 100, warmupTime: 20 } : { time: 1000, warmupTime: 200 });

/**
 * Describes every reviewer the way a row does, without a document.
 *
 * @param {object} fixture A pull request.
 * @returns {{ rows: number, eligible: number }} How many reviewers were described and how many voted.
 */
function model(fixture) {
  let rows = 0;
  for (const reviewer of fixture.reviewers) {
    describeReviewer(reviewer);
    initials(reviewer.displayName);
    rows++;
  }
  return { rows, eligible: reviewersWhoVoted(fixture).length };
}

/**
 * Creates the app in a new document, over a client that answers from memory.
 *
 * @param {object} fixture The pull request the client starts with.
 * @returns {{ app: ReturnType<typeof createApp>, root: Element }}
 */
function tab(fixture) {
  const { document } = new Window();
  const root = document.createElement("main");
  document.body.append(root);
  const client = { getPullRequest: async () => fixture, getThreads: async () => [], resetVotes: async () => {}, mention: async () => {}, flag: async () => {} };
  return { app: createApp({ document, root, client }), root };
}

/**
 * Creates what the entry point needs: a document, a fake SDK, and a fetch that returns the pull request as JSON.
 *
 * @param {object} fixture The pull request to serve.
 * @returns {{ sdk: object, document: Document, fetch: typeof fetch, root: Element }}
 */
function host(fixture) {
  const { document } = new Window();
  document.body.innerHTML = '<main id="root"></main>';
  const body = JSON.stringify(fixture);
  const sdk = {
    init: async () => {},
    ready: async () => {},
    notifyLoadSucceeded: async () => {},
    getConfiguration: () => ({ pullRequestId: 42, repositoryId: "repository-1" }),
    getWebContext: () => ({ project: { id: "project-1" } }),
    getHost: () => ({ name: "example" }),
    getService: async () => { throw new Error("No service."); },
    getAccessToken: async () => "token-1",
  };
  const fetch = async () => new Response(body, { headers: { "Content-Type": "application/json" } });
  return { sdk, document, fetch, root: document.getElementById("root") };
}

for (const size of sizes) {
  const fixture = pullRequest(size);
  const eligible = reviewersWhoVoted(fixture);
  const buttons = fixture.reviewers.filter((reviewer) => eligibility(fixture, reviewer).allowed).length + (eligible.length > 1 ? 1 : 0);

  // Check each path before timing it, so a benchmark never measures broken behavior.
  assert.deepEqual(model(fixture), { rows: size, eligible: eligible.length });

  const rendered = tab(fixture);
  await rendered.app.load();
  assert.equal(rendered.root.querySelectorAll("li.reviewer").length, size);
  assert.equal(rendered.root.querySelectorAll("button").length, buttons);

  const asked = tab(fixture);
  await asked.app.load();
  await asked.app.request(eligible);
  assert.match(asked.root.querySelector("[role=status]").textContent, /^Review re-requested from /);

  const started = host(fixture);
  await main(started);
  assert.equal(started.root.querySelectorAll("li.reviewer").length, size);
  assert.equal(started.root.querySelectorAll("button").length, buttons);

  bench
    .add(`model, ${size} reviewers`, () => model(fixture))
    .add(`render, ${size} reviewers`, () => rendered.app.load())
    .add(`re-request from all, ${size} reviewers`, () => asked.app.request(eligible))
    .add(`tab start to finish, ${size} reviewers`, () => main(started));
}

await bench.run();

const format = (value, digits) => value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
console.log(`Node ${process.versions.node} on ${os.cpus()[0].model.trim()}, ${quick ? "quick" : "full"} profile.\n`);
console.log("| Benchmark | Median (ms) | Mean (ms) | ± | Operations per Second | Samples |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
for (const { name, result } of bench.tasks) {
  assert.equal(result.state, "completed", `${name} did not complete.`);
  const { latency, throughput } = result;
  console.log(`| ${name} | ${format(latency.p50, 4)} | ${format(latency.mean, 4)} | ${format(latency.rme, 1)}% | ${format(throughput.mean, 0)} | ${latency.samplesCount} |`);
}
