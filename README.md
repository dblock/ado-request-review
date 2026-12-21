<img src="assets/logo.png" alt="Request Review logo: a blue arrow circling a green check mark" width="112">

# ado-request-review

[![Test](https://github.com/dblock/ado-request-review/actions/workflows/test.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/test.yml) [![Lint](https://github.com/dblock/ado-request-review/actions/workflows/lint.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/lint.yml) [![Package](https://github.com/dblock/ado-request-review/actions/workflows/package.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/package.yml) [![Integration](https://github.com/dblock/ado-request-review/actions/workflows/integration.yml/badge.svg)](https://github.com/dblock/ado-request-review/actions/workflows/integration.yml) [![Coverage Status](https://coveralls.io/repos/github/dblock/ado-request-review/badge.svg?branch=master)](https://coveralls.io/github/dblock/ado-request-review?branch=master)

An Azure DevOps extension that adds a Reviewers tab to pull requests for requesting a review from a specific reviewer, like the reviewers list on GitHub.

Requesting a review posts one comment that mentions the reviewer, and shows them as requested until they vote. Re-requesting a review also resets their vote.

```text
@Ravi Shah Please review this pull request.
```

## Installation

Install [Request Review](https://marketplace.visualstudio.com/items?itemName=dblock.request-review) from the Visual Studio Marketplace into your Azure DevOps organization. It asks for the Code (read and write) permission, and works with Azure DevOps Services only.

## Usage

Open a pull request and select the Reviewers tab.

<img src="assets/demo.gif" alt="Demo: selecting Request review next to a suggested reviewer on the Reviewers tab shows them as requested and posts a comment that mentions them" width="900">

| Row Says | Meaning | Button |
| --- | --- | --- |
| Suggested | The reviewer has not voted, and nobody has asked them. | **Request review** |
| Review requested by Dana Diaz on Dec 7, 2026 | The reviewer was asked and has not voted since. | **Request again** |
| Approved, or another vote | The reviewer has voted. | **Re-request review** |

Select **Re-request from all who voted** to ask everyone who voted in one comment.

Azure DevOps emails the reviewer about the mention. The comment is created resolved, so it does not block a pull request that requires all comments to be resolved.

You need the Contribute to pull requests permission. A review can be requested only from a person, not a team or group, and only while the pull request is active. See [Limitations](DESIGN.md#limitations) for more.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md) for setup, tests, and pull requests, [DESIGN](DESIGN.md) for how the extension works, [RELEASING](RELEASING.md) for releases, [SECURITY](SECURITY.md) for reporting vulnerabilities, [AGENTS](AGENTS.md) for coding agents, and [CHANGELOG](CHANGELOG.md) for changes.

## License

MIT License, see [LICENSE](LICENSE).
