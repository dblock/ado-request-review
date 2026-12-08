import assert from "node:assert/strict";
import { test } from "node:test";
import { describeReviewer, describeVote, eligibility, findRequests, initials, isRequested, reviewersWhoVoted } from "../src/reviewers-model.js";

test("describeVote names every Azure DevOps vote", () => {
  assert.deepEqual(describeVote(10), { label: "Approved", tone: "success" });
  assert.deepEqual(describeVote(5), { label: "Approved with suggestions", tone: "success" });
  assert.deepEqual(describeVote(0), { label: "No vote", tone: "neutral" });
  assert.deepEqual(describeVote(-5), { label: "Waiting for author", tone: "warning" });
  assert.deepEqual(describeVote(-10), { label: "Rejected", tone: "error" });
});

test("describeVote shows an unknown vote as a number", () => {
  assert.deepEqual(describeVote(7), { label: "Vote 7", tone: "neutral" });
});

test("eligibility names the action for an individual on an active pull request", () => {
  assert.deepEqual(eligibility({ status: "active" }, { vote: 10 }), { allowed: true, action: "Re-request review" });
  assert.deepEqual(eligibility({ status: "active" }, { vote: -10, isContainer: false, isFlagged: true }), { allowed: true, action: "Re-request review" });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 0 }), { allowed: true, action: "Request review" });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 0, isFlagged: true }), { allowed: true, action: "Request again" });
});

test("eligibility explains why a review cannot be requested", () => {
  assert.deepEqual(eligibility({ status: "completed" }, { vote: 10 }), { allowed: false, reason: "The pull request is completed." });
  assert.deepEqual(eligibility({ status: "abandoned" }, { vote: 0 }), { allowed: false, reason: "The pull request is abandoned." });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 10, isContainer: true }), { allowed: false, reason: "Teams and groups cannot be asked." });
  assert.deepEqual(eligibility({ status: "active" }, { vote: 0, isContainer: true }), { allowed: false, reason: "Teams and groups cannot be asked." });
});

test("reviewersWhoVoted keeps only individuals who voted on an active pull request", () => {
  const ana = { id: "a", vote: 10 };
  const team = { id: "t", vote: 5, isContainer: true };
  const chloe = { id: "c", vote: 0 };
  assert.deepEqual(reviewersWhoVoted({ status: "active", reviewers: [ana, team, chloe] }), [ana]);
  assert.deepEqual(reviewersWhoVoted({ status: "completed", reviewers: [ana] }), []);
  assert.deepEqual(reviewersWhoVoted({ status: "active" }), []);
});

test("isRequested is true only for a flagged reviewer without a vote", () => {
  assert.equal(isRequested({ vote: 0, isFlagged: true }), true);
  assert.equal(isRequested({ vote: 0 }), false);
  assert.equal(isRequested({ vote: 0, isFlagged: false }), false);
  assert.equal(isRequested({ vote: 10, isFlagged: true }), false);
});

const comment = (content, by, at, extra = {}) => ({ comments: [{ content, author: by && { displayName: by }, publishedDate: at, ...extra }] });

test("findRequests keeps the latest request for each mentioned reviewer", () => {
  const requests = findRequests([
    comment("@<AAAA-1> @<bbbb-2> Please review this pull request.", "Dana Lee", "2026-12-01T10:00:00Z"),
    comment("@<aaaa-1> Please review this pull request again.", "Eli Roth", "2026-12-03T10:00:00Z"),
    comment("@<bbbb-2> Please review this pull request again.", "Old Timer", "2026-11-01T10:00:00Z"),
  ]);

  assert.deepEqual([...requests], [
    ["aaaa-1", { by: "Eli Roth", at: "2026-12-03T10:00:00Z" }],
    ["bbbb-2", { by: "Dana Lee", at: "2026-12-01T10:00:00Z" }],
  ]);
});

test("findRequests ignores other comments, replies, and deleted comments", () => {
  const requests = findRequests([
    comment("@<aaaa-1> please take a look", "Dana Lee", "2026-12-01T10:00:00Z"),
    comment("Please review this pull request again.", "Dana Lee", "2026-12-01T10:00:00Z"),
    comment("@<aaaa-1> Please review this pull request again.", "Dana Lee", "2026-12-01T10:00:00Z", { isDeleted: true }),
    { isDeleted: true, ...comment("@<aaaa-1> Please review this pull request.", "Dana Lee", "2026-12-01T10:00:00Z") },
    { comments: [{ content: "Looks good." }, { content: "@<aaaa-1> Please review this pull request." }] },
    { comments: [] },
    { comments: [{}] },
    {},
  ]);

  assert.deepEqual([...requests], []);
});

test("findRequests accepts a comment without an author or a date", () => {
  const requests = findRequests([comment("@<aaaa-1> Please review this pull request."), comment("@<aaaa-1> Please review this pull request again.", "Dana Lee")]);

  assert.deepEqual([...requests], [["aaaa-1", { by: "Dana Lee", at: undefined }]]);
});

test("describeReviewer tells suggested, requested, and voted reviewers apart", () => {
  const at = "2026-12-07T12:00:00Z";
  const on = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(at));
  const requests = new Map([["aaaa-1", { by: "Dana Lee", at }], ["bbbb-2", { at: "not a date" }], ["cccc-3", { by: "Eli Roth" }]]);

  assert.deepEqual(describeReviewer({ id: "x", vote: 0 }), { label: "Suggested", tone: "neutral" });
  assert.deepEqual(describeReviewer({ id: "aaaa-1", vote: 0 }, requests), { label: "Suggested", tone: "neutral" });
  assert.deepEqual(describeReviewer({ id: "AAAA-1", vote: 0, isFlagged: true }, requests), { label: `Review requested by Dana Lee on ${on}`, tone: "warning" });
  assert.deepEqual(describeReviewer({ id: "bbbb-2", vote: 0, isFlagged: true }, requests), { label: "Review requested", tone: "warning" });
  assert.deepEqual(describeReviewer({ id: "cccc-3", vote: 0, isFlagged: true }, requests), { label: "Review requested by Eli Roth", tone: "warning" });
  assert.deepEqual(describeReviewer({ id: "x", vote: 0, isFlagged: true }), { label: "Review requested", tone: "warning" });
  assert.deepEqual(describeReviewer({ id: "aaaa-1", vote: 10, isFlagged: true }, requests), { label: "Approved", tone: "success" });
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
