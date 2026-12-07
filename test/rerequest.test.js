import assert from "node:assert/strict";
import { test } from "node:test";
import { rerequest } from "../src/rerequest.js";

test("rerequest resets the votes, then mentions the reviewers", async () => {
  const calls = [];
  const client = {
    resetVotes: async (ids) => calls.push(["resetVotes", ids]),
    mention: async (ids) => calls.push(["mention", ids]),
  };

  await rerequest(client, [{ id: "a" }, { id: "b" }]);

  assert.deepEqual(calls, [["resetVotes", ["a", "b"]], ["mention", ["a", "b"]]]);
});

test("rerequest does not comment when the reset fails", async () => {
  let mentioned = false;
  const client = {
    resetVotes: async () => { throw new Error("Not allowed."); },
    mention: async () => { mentioned = true; },
  };

  await assert.rejects(rerequest(client, [{ id: "a" }]), { message: "Not allowed." });
  assert.equal(mentioned, false);
});

test("rerequest says the vote was reset when only the comment fails", async () => {
  const cause = new Error("Comments are locked.");
  const client = { resetVotes: async () => {}, mention: async () => { throw cause; } };

  await assert.rejects(rerequest(client, [{ id: "a" }]), {
    message: "The vote was reset, but the comment that notifies the reviewer failed: Comments are locked.", cause,
  });
  await assert.rejects(rerequest(client, [{ id: "a" }, { id: "b" }]), {
    message: "The votes were reset, but the comment that notifies the reviewers failed: Comments are locked.",
  });
});
