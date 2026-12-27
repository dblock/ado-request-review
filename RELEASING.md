# Releasing

A release publishes the extension to the Visual Studio Marketplace, tags the commit, and creates a GitHub Release. The Release workflow does all of it with [npm-package-release](https://github.com/dblock/npm-package-release), configured in `npr.config.js`. The workflow and the `npm-package-release` package in `package.json` must be on the same version, and Dependabot updates both in one pull request.

Publishing to the Marketplace, creating tags or GitHub Releases, and creating or changing credentials each need explicit authorization from the maintainer. Nothing in this repository grants it.

## Version

The version lives in `package.json`, `package-lock.json`, and `vss-extension.json`. A test fails when `package.json` and `vss-extension.json` disagree. The Marketplace rejects an upload whose version is not higher than the published one, so never reuse a published version.

`master` holds the next version, with a `(Next)` heading in CHANGELOG. A release publishes that version, then moves all three files and CHANGELOG to the next patch version.

## Run a Release

1. Check that `master` is green and that CHANGELOG describes the release.
2. Run the workflow from `master`.

   ```sh
   gh workflow run release.yml --repo dblock/ado-request-review
   ```

   Add `-f version=0.2.0` to release a version other than the one in `package.json`.

3. When the run finishes, check the [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=dblock.request-review), the `v<version>` tag, the GitHub Release and its `dblock.request-review-v<version>.zip` asset, and the next version on `master`.

## What the Workflow Does

1. It runs `npm test` and `npm run lint`.
2. It dates the CHANGELOG heading and commits the release.
3. It runs `npm run package:unpacked`, which packages the extension with `tfx-cli` and extracts it into `out/vsix`. It zips those files into `dblock.request-review-v<version>.zip`. The archive is a valid `.vsix` file under another name. Building the same commit again gives the same bytes.
4. It checks that archive with `npm run test:package`.
5. It uploads the archive to the Marketplace and waits until the Marketplace has validated it.
6. It pushes the release commit and the tag, and creates the GitHub Release with the same archive.
7. It commits and pushes the next version.

The Marketplace comes before the tag on purpose. A version the Marketplace rejects is never tagged.

## Recover From a Failed Release

Read the failed step and the `npm-release-<run>` artifact first. Then run the workflow again with the same version. The upload is skipped when the Marketplace already has the version, and the remaining steps continue. Do not publish by hand, move a tag, or bump the version to get past a failure.

A version that the Marketplace has but that failed validation cannot be uploaded again. Release the next patch version instead.

## Authentication

The workflow has no stored secret. It signs in to Microsoft Entra with GitHub's OpenID Connect token, asks for a short-lived Marketplace access token, masks it, and passes it to the release as `MARKETPLACE_TOKEN`.

## Setup

The workflow cannot run until all of this exists. Each item needs authorization from the maintainer.

The manifest sets `"public": true`, so a release is listed for everyone. The Marketplace requires a verified publisher for that.

- A Microsoft Entra application with a federated credential for this repository and the `release` environment. Its subject is `repo:dblock@542335/ado-request-review@1487700853:environment:release`. GitHub includes the owner and repository IDs in the subject, and Entra refuses the sign-in if they are missing. `gh api repos/dblock/ado-request-review/actions/oidc/customization/sub` shows the prefix.
- That application's service principal as a member of the `dblock` Marketplace publisher, with permission to publish. The Members page takes the ID from the service principal's own Marketplace profile, not its ID in an organization.
- A `release` environment in this repository, limited to `master`, with the variables `AZURE_CLIENT_ID` and `AZURE_TENANT_ID`.
- A branch ruleset that lets the workflow push to `master`. The pull request rule must be removed. The rules against force pushes and deletion stay. This lets every writer push to `master`, not only the workflow. Ordinary development still goes through pull requests.

## Test a Build Privately

A private build can be shared with one organization without a release. Give it a version below the next release, such as `0.0.7`, so it never takes a release version. Override `public` too, or the build is listed for everyone.

```sh
npx tfx extension publish --manifest-globs vss-extension.json --override '{"version":"0.0.7","public":false}' --auth-type pat --token <token> --no-prompt
```
