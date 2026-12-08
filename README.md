# Testcontainers Cloud Node.js example

This repository verifies that a Node.js client can reach Testcontainers Cloud
or Testcontainers Desktop and can start a PostgreSQL container through that
runtime. It is derived from AtomicJar's
[Node.js example](https://github.com/AtomicJar/testcontainers-cloud-nodejs-example).

## Runtime contract

- Node.js 24 is the reproducible development and CI runtime (`.nvmrc`).
- Node.js 22.22 or newer is the minimum supported runtime.
- `testcontainers` and `@testcontainers/postgresql` are pinned to the same 12.x
  release and share one installed Testcontainers runtime.
- `package-lock.json` is authoritative. Use `npm ci --engine-strict`; do not use
  `npm install` in CI or release verification.
- Contract tests use Node's built-in test runner, so the repository does not
  need a separate test framework.

## Prerequisites

1. Install Node.js 24 and npm 10 or newer. With `nvm`, run `nvm use` from the
   repository root.
2. Provide one container runtime:
   - [Testcontainers Desktop](https://testcontainers.com/desktop/) for local
     development, signed in to Testcontainers Cloud when required; or
   - the Testcontainers Cloud agent and a `TC_CLOUD_TOKEN` in CI.
3. Clone this maintained fork and install the exact dependency graph:

   ```shell
   git clone https://github.com/issdandavis/testcontainers-cloud-nodejs-example.git
   cd testcontainers-cloud-nodejs-example
   npm ci --engine-strict
   ```

Never commit a Testcontainers Cloud token. GitHub Actions reads
`TC_CLOUD_TOKEN` from the repository's encrypted Actions secrets.

## Tests

The secret-free contract test checks Node compatibility, lockfile consistency,
and that PostgreSQL and core load from one Testcontainers 12 runtime. The syntax
gate also parses both test entry points without contacting a container runtime:

```shell
npm run test:syntax
npm run test:contract
```

The integration test contacts the configured runtime, verifies it is
Testcontainers Cloud or Testcontainers Desktop, starts PostgreSQL 14, loads six
rows, queries them, and stops both the client and container:

```shell
npm run test:integration
```

Run both tests after a runtime is available:

```shell
npm test
```

The equivalent Make targets are `make test-contract`,
`make test-integration`, and `make test`. Every Make target performs a clean,
engine-strict install first.

## Continuous integration

CI has two explicit gates:

1. **Contract** always runs on Node 24 without credentials. It performs a clean
   install, runs the runtime contract, and audits production dependencies.
2. **Cloud integration** runs only when `TC_CLOUD_TOKEN` is available. Pull
   requests without the secret show an explicit skip instead of failing during
   setup or silently claiming the container path was tested.

Both jobs are time-bounded and use read-only repository permissions.

### Dependency audit status

`npm audit --omit=dev` reports zero vulnerabilities. A full development-tree
audit currently reports seven moderate advisories in Testcontainers 12's
archive/glob toolchain. npm's suggested automatic fix is to downgrade the core
and PostgreSQL module to Testcontainers 10.10.4, which would recreate the split
runtime this repository is meant to prevent. The repository therefore keeps
the aligned 12.2.2 runtime, exposes the residual result instead of suppressing
it, and should adopt the upstream patched 12.x release when one is available.
CI rejects any high or critical advisory across the full development tree.

## Inputs, outputs, and failure behavior

The contract gate reads `.nvmrc`, `package.json`, `package-lock.json`, and the CI
workflow. It neither starts containers nor reads credentials. The integration
gate reads the configured container runtime, starts one ephemeral
`postgres:14-alpine` container, and prints the selected runtime plus the test
result. It writes no repository artifacts and always attempts to close the
database client and stop the container.

Every gate exits nonzero on failure. In particular, an unavailable container
runtime is a failed integration test, not a skipped success. CI skips that gate
only when the encrypted `TC_CLOUD_TOKEN` is absent and says so explicitly.

## Upgrade and rollback

Upgrade `testcontainers` and `@testcontainers/postgresql` together, pin them to
the same exact release, regenerate the lockfile with
`npm install --package-lock-only --engine-strict`, and run every secret-free
gate before opening a pull request. Run the integration gate against an
authorized runtime before merging.

To roll back this hardening, revert its Git commit rather than hand-editing the
generated lockfile, then run `npm ci --engine-strict`. If a later rollback
changes Testcontainers versions, keep core and the PostgreSQL module on the
same major and exact release; the contract test deliberately rejects a split
runtime.

## Expected integration result

A successful run names the selected Testcontainers runtime and reports two
passing tests. The PostgreSQL test is only successful after the query returns
`{ count: "6" }`; startup alone is not treated as a pass.

For a production project, see the
[Testcontainers for Node.js quickstart](https://testcontainers.com/guides/getting-started-with-testcontainers-for-nodejs/).

## Optional database debugging

Testcontainers Desktop can expose a fixed port and freeze container shutdown
while you inspect the example database. The database credentials created by
the PostgreSQL module are available from the running test/container metadata;
do not hard-code them into application configuration.
