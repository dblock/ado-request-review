import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import { createApp } from "../src/app.js";

const ANA = { id: "a", displayName: "Ana Ruiz", vote: 10 };
const BEN = { id: "b", displayName: "Ben Okafor", vote: -5 };
const CHLOE = { id: "c", displayName: "Chloe Tan", vote: 0 };
const TEAM = { id: "t", displayName: "Platform Team", vote: 5, isContainer: true };

/**
 * Creates the app over a fake client whose pull request changes as votes are reset.
 *
 * @param {object} pullRequest The pull request the client starts with.
 * @param {object} [overrides] Client methods to replace.
 */
function setup(pullRequest, overrides = {}) {
  const { document } = new Window();
  const root = document.createElement("main");
  document.body.append(root);
  const calls = [];
  const client = {
    getPullRequest: async () => structuredClone(pullRequest),
    resetVotes: async (ids) => {
      calls.push(["resetVotes", ids]);
      for (const reviewer of pullRequest.reviewers) if (ids.includes(reviewer.id)) reviewer.vote = 0;
    },
    mention: async (ids) => { calls.push(["mention", ids]); },
    ...overrides,
  };
  const app = createApp({ document, root, client });
  const text = (selector) => [...root.querySelectorAll(selector)].map((node) => node.textContent);
  const buttons = () => [...root.querySelectorAll("button")];
  // Clicks start work that the test cannot await, so let it settle.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { app, root, calls, text, buttons, settle };
}

const active = (...reviewers) => ({ status: "active", reviewers: structuredClone(reviewers) });

test("the tab lists each reviewer with a vote and a button or a reason", async () => {
  const { app, root, text, buttons } = setup(active(ANA, BEN, CHLOE, TEAM));

  await app.load();

  assert.deepEqual(text(".introduction"), ["Re-requesting a review resets the reviewer's vote and mentions them in a comment."]);
  assert.deepEqual(text(".name"), ["Ana Ruiz", "Ben Okafor", "Chloe Tan", "Platform Team"]);
  assert.deepEqual(text(".vote"), ["Approved", "Waiting for author", "No vote yet", "Approved with suggestions"]);
  assert.deepEqual(text(".avatar"), ["AR", "BO", "CT", "PT"]);
  assert.deepEqual(text(".reason"), ["Review already requested.", "Teams and groups cannot be asked again."]);
  assert.deepEqual(buttons().map((button) => button.getAttribute("aria-label") ?? button.textContent), [
    "Re-request review from Ana Ruiz", "Re-request review from Ben Okafor", "Re-request from all who voted",
  ]);
  assert.ok(buttons().every((button) => button.type === "button" && !button.disabled));
  assert.equal(root.querySelector("[role]"), null);
});

test("clicking a reviewer's button resets the vote, comments, and refreshes the list", async () => {
  const { app, calls, text, buttons, settle } = setup(active(ANA, BEN));
  await app.load();

  buttons()[0].click();
  assert.ok(buttons().every((button) => button.disabled));
  await settle();

  assert.deepEqual(calls, [["resetVotes", ["a"]], ["mention", ["a"]]]);
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ana Ruiz."]);
  assert.deepEqual(text(".vote"), ["No vote yet", "Waiting for author"]);
  assert.deepEqual(buttons().map((button) => button.getAttribute("aria-label")), ["Re-request review from Ben Okafor"]);
  assert.ok(buttons().every((button) => !button.disabled));
});

test("the button for everyone asks all who voted in one request", async () => {
  const { app, calls, text, buttons, settle } = setup(active(ANA, BEN, CHLOE, { id: "d", displayName: "Dev Patel", vote: -10 }));
  await app.load();

  buttons().at(-1).click();
  await settle();

  assert.deepEqual(calls, [["resetVotes", ["a", "b", "d"]], ["mention", ["a", "b", "d"]]]);
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ana Ruiz, Ben Okafor, and Dev Patel."]);
  assert.deepEqual(buttons(), []);
});

test("a second request is ignored while one is running", async () => {
  const { app, calls } = setup(active(ANA, BEN));
  await app.load();

  await Promise.all([app.request([ANA, BEN]), app.request([ANA])]);

  assert.deepEqual(calls, [["resetVotes", ["a", "b"]], ["mention", ["a", "b"]]]);
});

test("a failed request shows the error and the current votes", async () => {
  const { app, text, buttons } = setup(active(ANA), { resetVotes: async () => { throw new Error("Not allowed."); } });
  await app.load();

  await app.request([ANA]);

  assert.deepEqual(text("[role=alert]"), ["Not allowed."]);
  assert.deepEqual(text("[role=status]"), []);
  assert.deepEqual(text(".vote"), ["Approved"]);
  assert.equal(buttons()[0].disabled, false);
});

test("a later success clears an earlier error", async () => {
  let fail = true;
  const { app, text } = setup(active(ANA), { mention: async () => { if (fail) throw new Error("Locked."); } });
  await app.load();

  await app.request([ANA]);
  assert.deepEqual(text("[role=alert]"), ["The vote was reset, but the comment that notifies the reviewer failed: Locked."]);
  assert.deepEqual(text(".vote"), ["No vote yet"]);

  fail = false;
  await app.request([ANA]);
  assert.deepEqual(text("[role=alert]"), []);
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ana Ruiz."]);
});

test("a failed refresh after a request shows the error and keeps the old list", async () => {
  let loads = 0;
  const pullRequest = active(ANA);
  const { app, text } = setup(pullRequest, {
    getPullRequest: async () => {
      if (loads++ > 0) throw new Error("Azure DevOps could not be reached: offline");
      return structuredClone(pullRequest);
    },
  });
  await app.load();

  await app.request([ANA]);

  assert.deepEqual(text("[role=alert]"), ["Azure DevOps could not be reached: offline"]);
  assert.deepEqual(text(".name"), ["Ana Ruiz"]);
});

test("the request's own error wins over a failed refresh", async () => {
  let loads = 0;
  const pullRequest = active(ANA);
  const { app, text } = setup(pullRequest, {
    getPullRequest: async () => {
      if (loads++ > 0) throw new Error("Offline.");
      return structuredClone(pullRequest);
    },
    resetVotes: async () => { throw new Error("Not allowed."); },
  });
  await app.load();

  await app.request([ANA]);

  assert.deepEqual(text("[role=alert]"), ["Not allowed."]);
});

test("a completed pull request has no buttons", async () => {
  const { app, text, buttons } = setup({ status: "completed", reviewers: [ANA, BEN] });

  await app.load();

  assert.deepEqual(buttons(), []);
  assert.deepEqual(text(".reason"), ["The pull request is completed.", "The pull request is completed."]);
});

test("a pull request without reviewers says so", async () => {
  for (const pullRequest of [{ status: "active", reviewers: [] }, { status: "active" }]) {
    const { app, text, root } = setup(pullRequest);

    await app.load();

    assert.deepEqual(text(".empty"), ["This pull request has no reviewers."]);
    assert.equal(root.querySelector("ul"), null);
  }
});

test("a failed load shows the error", async () => {
  const { app, text, root } = setup(active(ANA), { getPullRequest: async () => { throw new Error("Azure DevOps returned HTTP 404."); } });

  await app.load();

  assert.deepEqual(text("[role=alert]"), ["Azure DevOps returned HTTP 404."]);
  assert.equal(root.querySelector("ul"), null);
});

test("reviewer names are shown as text, not markup", async () => {
  const { app, root } = setup(active({ id: "x", displayName: "<img src=x onerror=alert(1)>", vote: 10 }));

  await app.load();

  assert.equal(root.querySelector("img"), null);
  assert.equal(root.querySelector(".name").textContent, "<img src=x onerror=alert(1)>");
});

test("a running request keeps the list on screen, without messages and with every button disabled", async () => {
  // The second comment waits until the test lets it finish.
  let finish;
  const mention = async (ids) => { if (ids[0] === "b") await new Promise((resolve) => { finish = resolve; }); };
  const { app, root, buttons, text } = setup(active(ANA, BEN, CHLOE, TEAM), { mention });
  await app.load();
  await app.request([ANA]);
  const idle = root.innerHTML;
  const rows = [...root.querySelectorAll("li.reviewer")];
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ana Ruiz."]);

  const running = app.request([BEN]);
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(text(".message"), []);
  assert.ok(buttons().length > 0 && buttons().every((button) => button.disabled));
  assert.deepEqual([...root.querySelectorAll("li.reviewer")], rows);
  // Apart from the message and the disabled buttons, nothing on screen changed.
  for (const button of buttons()) button.disabled = false;
  assert.equal(root.innerHTML, idle.replace(/<p class="message notice"[^>]*>[^<]*<\/p>/, ""));

  finish();
  await running;
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ben Okafor."]);
  assert.ok(buttons().every((button) => !button.disabled));
});

test("a request before the tab has loaded still shows the tab", async () => {
  const { app, text, calls } = setup(active(ANA, BEN));

  await app.request([ANA]);

  assert.deepEqual(calls, [["resetVotes", ["a"]], ["mention", ["a"]]]);
  assert.deepEqual(text("[role=status]"), ["Review re-requested from Ana Ruiz."]);
  assert.deepEqual(text(".name"), ["Ana Ruiz", "Ben Okafor"]);
});

