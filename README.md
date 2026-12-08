<img src="assets/logo.png" alt="Re-Request Review logo: a blue arrow circling a green check mark" width="160">

# ado-rerequest-review

[![Test](https://github.com/dblock/ado-rerequest-review/actions/workflows/test.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/test.yml) [![Lint](https://github.com/dblock/ado-rerequest-review/actions/workflows/lint.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/lint.yml) [![Package](https://github.com/dblock/ado-rerequest-review/actions/workflows/package.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/package.yml) [![Coverage Status](https://coveralls.io/repos/github/dblock/ado-rerequest-review/badge.svg?branch=master)](https://coveralls.io/github/dblock/ado-rerequest-review?branch=master)

An Azure DevOps extension that adds a Reviewers tab to pull requests for re-requesting a review, like the re-request button next to a reviewer on GitHub.

Re-requesting a review resets the reviewer's vote and posts one comment that mentions them.

```text
@Ana Ruiz Please review this pull request again.
```

## Installation

Install [Re-Request Review](https://marketplace.visualstudio.com/items?itemName=dblock.rerequest-review) from the Visual Studio Marketplace into your Azure DevOps organization. Only an organization owner or a project collection administrator can install extensions. Anyone else can request the installation from the same page.

The extension asks for the Code (read and write) permission. It uses it to read the reviewers, reset votes, and post the comment.

It works with Azure DevOps Services. Azure DevOps Server is not supported.

## Usage

Open a pull request and select the Reviewers tab. It lists every reviewer with their vote.

<img src="assets/demo.gif" alt="Demo: selecting Re-request review on the Reviewers tab resets the reviewer's vote and posts a comment that mentions them" width="900">

- Select **Re-request review** next to a reviewer to ask that person again.
- Select **Re-request from all who voted** to ask everyone who voted. They are mentioned together in one comment.

The reviewer's vote goes back to no vote, and Azure DevOps emails them about the mention. The comment is created resolved, so it does not block a pull request that requires all comments to be resolved.

A review can be re-requested only from a person who has voted, and only while the pull request is active. Each other row says why it has no button.

| Row Says | Meaning |
| --- | --- |
| Review already requested. | The reviewer has not voted yet. |
| Teams and groups cannot be asked again. | The reviewer is a team or a group. |
| The pull request is completed. | The pull request is no longer active. An abandoned one says abandoned instead. |

## Limitations

- You need the Contribute to pull requests permission on the repository. Without it, the tab shows the error from Azure DevOps.
- The vote reset and the comment are made in your name.
- Azure DevOps sends the email, not the extension. It goes to the reviewer's preferred notification address in Azure DevOps.
- The button is on its own tab because Azure DevOps does not let extensions add to the reviewers list on the Overview tab.
- If the comment fails after the vote was reset, the tab says so. Mention the reviewer yourself, because the button is gone once the vote is reset.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md) for setup, tests, and pull requests, [DESIGN](DESIGN.md) for how the extension works, [RELEASING](RELEASING.md) for releases, [SECURITY](SECURITY.md) for reporting vulnerabilities, [AGENTS](AGENTS.md) for coding agents, and [CHANGELOG](CHANGELOG.md) for changes.

## License

MIT License, see [LICENSE](LICENSE).
