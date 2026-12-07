import assert from "node:assert/strict";
import { test } from "node:test";
import { describeVote, eligibility, eligibleReviewers, initials } from "../src/reviewers-model.js";

test("describeVote names every Azure DevOps vote", () => {
  assert.deepEqual(describeVote(10), { label: "Approved", tone: "success" });
  assert.deepEqual(describeVote(5), { label: "Approved with suggestions", tone: "success" });
  assert.deepEqual(describeVote(0), { label: "No vote yet", tone: "neutral" });
  assert.deepEqual(describeVote(-5), { label: "Waiting for author", tone: "warning" });
  assert.deepEqual(describeVote(-10), { label: "Rejected", tone: "error" });
});

test("describeVote shows an unknown vote as a number", () => {
  assert.deepEqual(describeVote(7), { label: "Vote 7", tone: "neutral" });
});

test("eligibility allows an individual who voted on an active pull request", () => {
  assert.deepEqual(eligibility({ status: "active" }, { vote: 10 }), { allowed: true });
  assert.deepEqual(eligibility({ status: "active" }, { vote: -10, isContainer: false }), { allowed: true });
});

test("eligibility explains why a review cannot be re-requested", () => {
  assert.deepEqual(eligibility({ status: "completed" }, { vote: 10 }), { allowed: false, reason: "The pull request is completed." });
  assert.deepEqual(eligibility({ status: "abandoned" }, { vote: 10 }), { allowed: false, reason: "The pull request is abandoned." });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 10, isContainer: true }), { allowed: false, reason: "Teams and groups cannot be asked again." });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 0 }), { allowed: false, reason: "Review already requested." });
});

test("eligibleReviewers keeps only reviewers who can be asked again", () => {
  const ana = { id: "a", vote: 10 };
  const team = { id: "t", vote: 5, isContainer: true };
  const chloe = { id: "c", vote: 0 };
  assert.deepEqual(eligibleReviewers({ status: "active", reviewers: [ana, team, chloe] }), [ana]);
  assert.deepEqual(eligibleReviewers({ status: "completed", reviewers: [ana] }), []);
  assert.deepEqual(eligibleReviewers({ status: "active" }), []);
});

test("initials uses the first and last words of a name", () => {
  assert.equal(initials("Ana Ruiz"), "AR");
  assert.equal(initials("  ana maria ruiz "), "AR");
  assert.equal(initials("Ben"), "B");
  assert.equal(initials("élodie 😀x"), "É");
  assert.equal(initials("   "), "?");
});

test("initials skips words that do not start with a letter or digit", () => {
  assert.equal(initials("sandbox Build Service (vestris)"), "SS");
  assert.equal(initials("[Team] Web 2nd"), "W2");
  assert.equal(initials("(vestris)"), "?");
});
