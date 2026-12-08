<img src="assets/logo.png" alt="Request Review logo: a blue arrow circling a green check mark" width="160">

# ado-request-review

[![Test](https://github.com/dblock/ado-request-review/actions/workflows/test.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/test.yml) [![Lint](https://github.com/dblock/ado-request-review/actions/workflows/lint.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/lint.yml) [![Package](https://github.com/dblock/ado-request-review/actions/workflows/package.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/package.yml) [![Coverage Status](https://coveralls.io/repos/github/dblock/ado-request-review/badge.svg?branch=master)](https://coveralls.io/github/dblock/ado-request-review?branch=master)

An Azure DevOps extension that adds a Reviewers tab to pull requests for requesting a review from a specific reviewer, like the reviewers list on GitHub.

Reviewers who have not voted are only suggested until someone requests a review from them. Requesting a review posts one comment that mentions the reviewer and shows them as requested. Re-requesting a review also resets their vote.

```text
@Ana Ruiz Please review this pull request.
```

## Installation

Install [Request Review](https://marketplace.visualstudio.com/items?itemName=dblock.request-review) from the Visual Studio Marketplace into your Azure DevOps organization. Only an organization owner or a project collection administrator can install extensions. Anyone else can request the installation from the same page.

The extension asks for the Code (read and write) permission. It uses it to read the reviewers and comments, reset votes, mark reviewers as requested, and post the comment.

It works with Azure DevOps Services. Azure DevOps Server is not supported.

## Usage

Open a pull request and select the Reviewers tab. It lists every reviewer and where they stand.

<img src="assets/demo.gif" alt="Demo: selecting Request review next to a suggested reviewer on the Reviewers tab shows them as requested and posts a comment that mentions them" width="900">

| Row Says | Meaning | Button |
| --- | --- | --- |
| Suggested | The reviewer has not voted, and nobody has requested a review from them. | **Request review** |
| Review requested by Dana Lee on Dec 7, 2026 | Someone requested a review, and the reviewer has not voted since. | **Request again** |
| Approved, or another vote | The reviewer has voted. | **Re-request review** |

- Select the button next to a reviewer to ask that person. **Re-request review** also resets their vote.
- Select **Re-request from all who voted** to ask everyone who voted. They are mentioned together in one comment.

Azure DevOps emails the reviewer about the mention. The comment is created resolved, so it does not block a pull request that requires all comments to be resolved. The reviewer stays requested until they vote.

A review can be requested only from a person, and only while the pull request is active. Each other row says why it has no button.

| Row Says | Meaning |
| --- | --- |
| Teams and groups cannot be asked. | The reviewer is a team or a group. |
| The pull request is completed. | The pull request is no longer active. An abandoned one says abandoned instead. |

## Limitations

- You need the Contribute to pull requests permission on the repository. Without it, the tab shows the error from Azure DevOps.
- The vote reset and the comment are made in your name.
- Suggested and requested are shown only on this tab. The reviewers list on the Overview tab does not change, and Azure DevOps has already emailed every reviewer once when they were added.
- Requested is the reviewer flag of Azure DevOps. A reviewer whom someone flagged in another way also shows as requested, without a name or date.
- Azure DevOps sends the email, not the extension. It goes to the reviewer's preferred notification address in Azure DevOps.
- The button is on its own tab because Azure DevOps does not let extensions add to the reviewers list on the Overview tab.
- If the comment fails after the vote was reset, the tab says so. Select the button again to retry.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md) for setup, tests, and pull requests, [DESIGN](DESIGN.md) for how the extension works, [RELEASING](RELEASING.md) for releases, [SECURITY](SECURITY.md) for reporting vulnerabilities, [AGENTS](AGENTS.md) for coding agents, and [CHANGELOG](CHANGELOG.md) for changes.

## License

MIT License, see [LICENSE](LICENSE).
