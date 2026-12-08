import assert from "node:assert/strict";
import { test } from "node:test";
import { requestReview } from "../src/request.js";

const ANA = { id: "a", vote: 10 };
const BEN = { id: "b", vote: -5 };
const CHLOE = { id: "c", vote: 0 };

function fake(overrides = {}) {
  const calls = [];
  const client = {
    resetVotes: async (ids) => calls.push(["resetVotes", ids]),
    mention: async (ids, options) => calls.push(["mention", ids, options]),
    flag: async (id) => calls.push(["flag", id]),
    ...overrides,
  };
  return { client, calls };
}

test("requestReview resets the votes, mentions the reviewers, then flags them", async () => {
  const { client, calls } = fake();

  await requestReview(client, [ANA, BEN]);

  assert.deepEqual(calls, [["resetVotes", ["a", "b"]], ["mention", ["a", "b"], { again: true }], ["flag", "a"], ["flag", "b"]]);
});

test("requestReview resets only the votes of reviewers who voted", async () => {
  const { client, calls } = fake();

  await requestReview(client, [ANA, CHLOE]);

  assert.deepEqual(calls, [["resetVotes", ["a"]], ["mention", ["a", "c"], { again: true }], ["flag", "a"], ["flag", "c"]]);
});

test("requestReview asks a reviewer who never voted without resetting anything", async () => {
  const { client, calls } = fake();

  await requestReview(client, [CHLOE]);
  await requestReview(client, [{ ...CHLOE, isFlagged: true }]);

  assert.deepEqual(calls, [
    ["mention", ["c"], { again: false }], ["flag", "c"],
    ["mention", ["c"], { again: true }], ["flag", "c"],
  ]);
});

test("requestReview does not comment when the reset fails", async () => {
  const { client, calls } = fake({ resetVotes: async () => { throw new Error("Not allowed."); } });

  await assert.rejects(requestReview(client, [ANA]), { message: "Not allowed." });
  assert.deepEqual(calls, []);
});

test("requestReview says what happened when only the comment fails", async () => {
  const cause = new Error("Comments are locked.");
  const { client, calls } = fake({ mention: async () => { throw cause; } });

  await assert.rejects(requestReview(client, [ANA]), {
    message: "The vote was reset, but the comment that notifies the reviewer failed: Comments are locked.", cause,
  });
  await assert.rejects(requestReview(client, [ANA, BEN]), {
    message: "The votes were reset, but the comment that notifies the reviewers failed: Comments are locked.",
  });
  await assert.rejects(requestReview(client, [ANA, CHLOE]), {
    message: "The vote was reset, but the comment that notifies the reviewers failed: Comments are locked.",
  });
  await assert.rejects(requestReview(client, [CHLOE]), {
    message: "The comment that notifies the reviewer failed: Comments are locked.",
  });
  assert.deepEqual(calls.filter(([name]) => name === "flag"), []);
});

test("requestReview says the comment was posted when the reviewer cannot be flagged", async () => {
  const cause = new Error("Not allowed.");
  const { client } = fake({ flag: async () => { throw cause; } });

  await assert.rejects(requestReview(client, [CHLOE]), {
    message: "The comment was posted, but the reviewer could not be shown as requested: Not allowed.", cause,
  });
  await assert.rejects(requestReview(client, [ANA, CHLOE]), {
    message: "The comment was posted, but the reviewers could not be shown as requested: Not allowed.",
  });
});
