const fs = require("fs");
const path = require("path");
const assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const projectRoot = path.resolve(__dirname, "..");
const packageJson = require(path.join(projectRoot, "package.json"));
const packageLock = require(path.join(projectRoot, "package-lock.json"));

function minimumVersion(range) {
  const match = /^>=\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(range);
  assert.ok(match, `expected a simple minimum-version range, received ${range}`);
  return match.slice(1).map((part) => Number(part || 0));
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) {
      return left[index] - right[index];
    }
  }
  return 0;
}

function assertSupportedNodeFloor(projectRange, dependencies) {
  const projectMinimum = minimumVersion(projectRange);
  for (const [name, dependencyRange] of dependencies) {
    assert.ok(
      compareVersions(projectMinimum, minimumVersion(dependencyRange)) >= 0,
      `the project Node floor must satisfy ${name}`,
    );
  }
}

function assertSingleTestcontainersRuntime(core, postgresql, nested) {
  assert.equal(postgresql.version, core.version);
  assert.equal(core.version.split(".")[0], "12");
  assert.equal(nested, undefined);
}

describe("Testcontainers runtime contract", () => {
  it("uses a Node runtime supported by the locked HTTP client", () => {
    const ci = fs.readFileSync(
      path.join(projectRoot, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    const nvmrc = fs.readFileSync(path.join(projectRoot, ".nvmrc"), "utf8").trim();
    const testcontainers =
      packageLock.packages["node_modules/testcontainers"];
    const undici = packageLock.packages["node_modules/undici"];

    assertSupportedNodeFloor(packageJson.engines.node, [
      ["Testcontainers", testcontainers.engines.node],
      ["undici", undici.engines.node],
    ]);
    assert.ok(
      compareVersions(
        minimumVersion(`>=${nvmrc}`),
        minimumVersion(packageJson.engines.node),
      ) >= 0,
      ".nvmrc must select a supported Node runtime",
    );
    assert.match(ci, /node-version-file:\s*\.nvmrc/);
  });

  it("loads PostgreSQL and core from one Testcontainers 12 runtime", () => {
    const core = packageLock.packages["node_modules/testcontainers"];
    const postgresql =
      packageLock.packages["node_modules/@testcontainers/postgresql"];
    const nested =
      packageLock.packages[
        "node_modules/@testcontainers/postgresql/node_modules/testcontainers"
      ];

    assertSingleTestcontainersRuntime(core, postgresql, nested);
    assert.equal(packageJson.devDependencies.testcontainers, core.version);
    assert.equal(
      packageJson.devDependencies["@testcontainers/postgresql"],
      core.version,
    );
    assert.equal(
      typeof require("@testcontainers/postgresql").PostgreSqlContainer,
      "function",
    );
  });

  it("rejects the previous Node 20 runtime contract", () => {
    assert.throws(
      () => assertSupportedNodeFloor(">=20.0.0", [["Testcontainers", ">=22.22"]]),
      /project Node floor must satisfy Testcontainers/,
    );
  });

  it("rejects split Testcontainers major versions", () => {
    assert.throws(
      () =>
        assertSingleTestcontainersRuntime(
          { version: "12.2.2" },
          { version: "10.28.0" },
          { version: "10.28.0" },
        ),
      /Expected values to be strictly equal/,
    );
  });
});
