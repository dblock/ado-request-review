/**
 * Re-requests a review: resets the reviewers' votes, then mentions them in one comment.
 *
 * @param {{ resetVotes: Function, mention: Function }} client The pull request client.
 * @param {Array<{ id: string }>} reviewers The reviewers to ask again.
 * @returns {Promise<void>}
 */
export async function rerequest(client, reviewers) {
  const ids = reviewers.map((reviewer) => reviewer.id);
  await client.resetVotes(ids);
  try {
    await client.mention(ids);
  } catch (error) {
    const reset = ids.length === 1 ? "The vote was reset" : "The votes were reset";
    throw new Error(`${reset}, but the comment that notifies ${ids.length === 1 ? "the reviewer" : "the reviewers"} failed: ${error.message}`, { cause: error });
  }
}
