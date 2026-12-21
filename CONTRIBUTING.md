# Contributing

## Setup and Validation

You need Node 22.14 or later, or 24 or later, and npm. Fork the repository, clone your fork, and install dependencies.

```sh
npm ci
```

Run these before every commit and push.

```sh
npm test
npm run lint
npm run test:package
```

- `npm test` runs the unit tests with `node --test`.
- `npm run test:coverage` runs the unit and package tests with line and branch coverage and writes `coverage/lcov.info`. Aim for coverage close to 100% of `src/` and `scripts/`, and add behavior tests for uncovered paths instead of excluding code. `src/reviewers.js` is the one known gap: it is the browser entry point and only connects the SDK to `src/main.js`.
- `npm run lint` checks JavaScript, YAML, and Markdown. Markdown paragraphs stay on one line, headings use title case, and spelling is checked against `.spellcheck.txt`. Add a word there only when it is correct.
- `npm run build` bundles the tab into `dist/`.
- `npm run logo` renders `assets/logo.png` from `assets/logo.svg`. Run it after editing the SVG and commit both files.
- `npm run package` builds `out/dblock.request-review-<version>.vsix`.
- `npm run package:unpacked` also extracts that archive into `out/vsix`. The release zips those files.
- `npm run test:release` runs a whole release in a temporary copy of the project, against a local Git remote, with GitHub and the Marketplace simulated. Run it when changing `npr.config.js`, `scripts/`, the manifest, or the release workflow.
- `npm run test:package` builds an archive in a temporary directory and checks its contents. Set `PACKAGE_ARCHIVE` to check an existing archive instead. An empty value means unset.

## Benchmarks

`npm run bench` measures the tab with [tinybench](https://github.com/tinylibs/tinybench) and prints a Markdown table. `npm run bench:quick` is a shorter run with fewer sizes.

- Inputs are pull requests with 10, 100, and 1,000 reviewers, generated from a fixed seed by `bench/fixtures.js`. Nothing large is committed.
- Each size measures the model alone, rendering, a re-request from everyone who voted, and the tab from start to finish through `main`, with a fake SDK and a `fetch` that answers from memory.
- Every path is checked for the right result before it is timed.
- To compare a change, run the same command on the base and on the change, on the same idle machine, a few times each in turn, and compare medians.

## Tests

Unit tests live in `test/*.test.js`. They pass a fake SDK and a fake `fetch`, and use a `happy-dom` document, so they need no browser and no Azure DevOps organization. The package test lives in `test/package/` and reads the real `.vsix` archive. The release test lives in `test/release/`. It runs real Git and the real build, and publishes nothing. Use `example.com` addresses in fixtures.

To check notifications against a real organization, post the comment and read the notification logs of Azure DevOps. No mailbox is needed. The logs are at `_apis/notification/diagnosticlogs/<source>/entries` with `startTime` and `endTime`. Source `a4804dcf-4bb6-4109-b61c-e59c2e8a9ff7` lists processed events, and a mention appears as `ms.vss-mentions.identity-mention-event`. Source `a96d6177-beef-477a-a2ee-2c31433214d0` lists deliveries, and `stats.EmailCounters` counts the emails sent.

### Integration Test

On Linux, install Docker and the `file` utility. Install Chromium after `npm ci`, then run the integration test. Docker pulls the pinned [Azure Double 0.1.0](https://github.com/Azure/double/releases/tag/v0.1.0) image from the GitHub Container Registry if it is not already cached.

```sh
npx playwright install --with-deps --only-shell chromium
npm run test:integration
```

The test starts a read-only container with listeners on loopback, installs the genuine extension archive, and re-requests reviews in the browser. It prints Azure Double's startup output and the DevOps request log, then removes the container. It checks that Azure Double saves the reset votes, reviewer flags, and closed mention comment, and that the tab shows the requests after reloading. No real organization, credentials, or email delivery are involved. By default the test builds the archive once. Set `PACKAGE_ARCHIVE` to the path of an existing `.vsix` to test it without rebuilding; an empty value means unset.

## Pull Requests

- Work on a topic branch named `<username>/<topic>`, and open a pull request against `master`. Only the Release workflow pushes to `master` directly.
- Keep each pull request small and focused, with one commit of its own. Stack dependent pull requests, each one based on the branch below it.
- Pull requests are merged by rebasing. Squash merges and merge commits are disabled.
- Update a pushed branch only with `git push --force-with-lease`, and never rewrite another contributor's branch.
- Update README, DESIGN, and the other documents when behavior changes.
- Add a line to [CHANGELOG](CHANGELOG.md) above `Your contribution here.` for features, improvements, and fixes, in the form `- [#123](https://github.com/dblock/ado-request-review/pull/123): Description - [@username](https://github.com/username).`
- Keep the version in `package.json` and `vss-extension.json` the same. See [RELEASING](RELEASING.md) for releases.

## Continuous Integration

The Test, Lint, Package, and Integration workflows run on every pull request. Test runs on the oldest supported Node and the current one, and reports coverage to Coveralls. Its Benchmarks job runs the quick benchmarks once and posts the table to the job summary. It asserts no times. Package validates a fresh archive, an empty `PACKAGE_ARCHIVE`, and a retained archive, then uploads the archive. It simulates a release on the current Node only, because the Release workflow runs on that version and the simulation is the slowest step. Integration runs the packaged reviewer test against the Azure Double container on the current Node. The Release workflow runs only when the maintainer starts it, as [RELEASING](RELEASING.md) describes. Workflow, job, and step names use title case.
