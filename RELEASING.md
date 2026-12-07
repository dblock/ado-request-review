# Releasing

This document is provisional. The extension has not been published, and there is no release automation yet.

Publishing to the Visual Studio Marketplace, creating tags or GitHub releases, and creating or storing Marketplace credentials each need explicit authorization from the maintainer. Nothing in this repository grants it.

## Version

The version lives in `package.json`, `package-lock.json`, and `vss-extension.json`. A test fails when `package.json` and `vss-extension.json` disagree. The Marketplace rejects an upload whose version is not higher than the published one, so never reuse a published version.

## Archive

`npm run package` builds `out/dblock.rerequest-review-<version>.vsix`. Validate that exact file with `PACKAGE_ARCHIVE=<path> npm run test:package` and publish the same file, not a rebuilt one.
