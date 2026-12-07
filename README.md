# ado-rerequest-review

[![Test](https://github.com/dblock/ado-rerequest-review/actions/workflows/test.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/test.yml) [![Lint](https://github.com/dblock/ado-rerequest-review/actions/workflows/lint.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/lint.yml) [![Package](https://github.com/dblock/ado-rerequest-review/actions/workflows/package.yml/badge.svg)](https://github.com/dblock/ado-rerequest-review/actions/workflows/package.yml) [![Coverage Status](https://coveralls.io/repos/github/dblock/ado-rerequest-review/badge.svg?branch=master)](https://coveralls.io/github/dblock/ado-rerequest-review?branch=master)

An Azure DevOps extension that adds a Reviewers tab to pull requests for re-requesting a review, like the re-request button next to a reviewer on GitHub.

## Installation

The extension is not published to the Visual Studio Marketplace yet. Build the `.vsix` archive from source as described in [CONTRIBUTING](CONTRIBUTING.md), then upload it to your own Marketplace publisher and share it with your Azure DevOps organization.

## Usage

Open a pull request and select the Reviewers tab. It lists every reviewer with their vote.

- Select **Re-request review** next to a reviewer to ask that person again.
- Select **Re-request from all who voted** to ask everyone who voted in one step.

Re-requesting a review resets the reviewer's vote to no vote and posts one resolved comment that mentions them, so Azure DevOps notifies them.

```text
@Ana Ruiz Please review this pull request again.
```

A review can only be re-requested from a person who has voted, on an active pull request. Reviewers who have not voted are already asked, and teams and groups are listed but cannot be asked again. You need the Contribute to pull requests permission on the repository.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md) for setup, tests, and pull requests, [DESIGN](DESIGN.md) for how the extension works, [RELEASING](RELEASING.md) for releases, [SECURITY](SECURITY.md) for reporting vulnerabilities, [AGENTS](AGENTS.md) for coding agents, and [CHANGELOG](CHANGELOG.md) for changes.

## License

MIT License, see [LICENSE](LICENSE).
