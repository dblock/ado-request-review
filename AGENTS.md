# Working on ado-request-review

Read [CONTRIBUTING](CONTRIBUTING.md) and [DESIGN](DESIGN.md) before changing anything. This is an Azure DevOps extension that adds a Reviewers tab to pull requests for requesting a review from a specific reviewer. The non-goals are listed in DESIGN.

## Where Things Are

- `vss-extension.json` is the extension manifest.
- `src/` is the tab that runs in the browser. `scripts/` builds and packages it.
- `assets/logo.svg` is the logo source. `assets/logo.png` is rendered from it with `npm run logo` and is the extension icon. Change the SVG, never the PNG.
- `assets/demo.gif` is a screen recording of the extension in a real Azure DevOps organization, with the organization, project, and people replaced by test names. The manifest packages it, because the Marketplace listing shows it.
- `npm run build` writes `dist/overview.md`, the Marketplace listing page, from README. Every image README shows below its badges must be an addressable file in `vss-extension.json`, or the listing shows a broken image. Record it again when the tab changes how it looks or behaves.
- `test/*.test.js` are unit tests, one file per module, and `test/package/` checks the built `.vsix` archive.
- `test/integration/` installs that archive in Azure Double and drives the Reviewers tab in Chromium.
- `bench/` holds the benchmarks. `bench/fixtures.js` generates pull requests from a seed.
- `npr.config.js` configures the release. `scripts/marketplace.js` publishes the release archive to the Marketplace. `test/release/` runs a whole release against a local Git remote, with GitHub and the Marketplace simulated.

## Rules to Keep

- Request only the `vso.code_write` scope. A new scope makes every organization approve the extension again.
- Keep `azure-devops-extension-sdk` the only runtime dependency, and call REST endpoints with `fetch`.
- Keep `src/reviewers.js` a thin entry point. Logic takes the SDK, the document, and `fetch` as arguments so tests can pass fakes.
- Render text from Azure DevOps with `textContent`, never as markup.
- Do not load scripts, styles, or fonts from other hosts. Everything the tab needs is bundled into `dist/`.
- Keep the version in `package.json`, `package-lock.json`, and `vss-extension.json` the same.
- Use the documented Azure DevOps REST API only, with an explicit `api-version`.
- Messages shown to users are full sentences that end with a period.
- Supported Node versions for development are in `package.json` under `engines`. Do not raise them without a reason.

## Validation

Run `npm test`, `npm run lint`, and `npm run test:package` before every commit and push. Run `npm run test:integration` when changing the integration test or the packaged reviewer workflow; see [CONTRIBUTING](CONTRIBUTING.md#integration-test) for setup. Run `npm run test:release` as well when changing `npr.config.js`, `scripts/`, the manifest, or the release workflow. Run `npm run test:coverage` when changing `src/` or `scripts/`, keep coverage close to 100%, and report any gap with its reason. Do not exclude runtime code from coverage or weaken a test to make it pass.

## Performance

Keep `npm run bench` working when the tab changes. For a change made for speed, run it on the base and on the change, on the same idle machine, and report both sets of numbers in the pull request. Do not add time limits to tests or to CI, because runners vary.

## Continuous Integration

- Every workflow caches npm downloads and cancels superseded pull request runs. Keep both.
- Keep the oldest supported Node and the current one in the Test and Package matrices, and keep validating the real archive on both.
- The release simulation runs once, on the Node version the Release workflow uses. Change both together.
- The release tests run at the same time, each in its own copy of the project. Keep new release tests independent of each other.

## Pull Requests

- Work on a topic branch named `<username>/<topic>`, with one coherent commit per pull request. Stack dependent pull requests.
- Merge only by rebasing, and only when asked. Never push to `master` or force-push it.
- Update a task-owned branch with `git push --force-with-lease=refs/heads/<branch>:<sha>` after fetching, never with a plain force push.
- Add a changelog line for features, improvements, and fixes, and update the documents the change affects.
- Say in pull request descriptions and comments when an AI wrote them.

## Safety

- Publishing to the Visual Studio Marketplace, tags, releases, and credentials each need explicit authorization. See [RELEASING](RELEASING.md).
- Only the Release workflow publishes, and only when the maintainer runs it. Never run it, publish a release version by hand, or move a tag.
- The release pushes to `master` directly. This is the only exception to pull requests. The ruleset that allows it lets every writer push, so keep using pull requests for all other work.
- `npm-package-release` is on the same version in `package.json` and in the Release workflow. Dependabot updates both in one pull request.
- The release must stay safe to run again. It asks the Marketplace which versions exist before it uploads. Keep the Marketplace upload before the tag push.
- Test release changes with `npm run test:release`, never against the real Marketplace or GitHub.
- Never commit tokens. Never install or update the extension in an organization, or call a write API against a real pull request, without being asked.
