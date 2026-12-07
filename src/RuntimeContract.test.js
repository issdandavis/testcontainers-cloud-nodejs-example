const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const packageJson = require(path.join(projectRoot, "package.json"));
const packageLock = require(path.join(projectRoot, "package-lock.json"));

describe("Testcontainers runtime contract", () => {
  it("uses a Node runtime supported by the locked HTTP client", () => {
    const ci = fs.readFileSync(
      path.join(projectRoot, ".github", "workflows", "ci.yml"),
      "utf8",
    );
    const undici = packageLock.packages["node_modules/undici"];

    expect(packageJson.engines.node).toBe(">=22.19.0");
    expect(undici.engines.node).toBe(">=22.19.0");
    expect(ci).toContain("node-version: '24.x'");
  });

  it("loads PostgreSQL and core from one Testcontainers 12 runtime", () => {
    const core = packageLock.packages["node_modules/testcontainers"];
    const postgresql =
      packageLock.packages["node_modules/@testcontainers/postgresql"];
    const nested =
      packageLock.packages[
        "node_modules/@testcontainers/postgresql/node_modules/testcontainers"
      ];

    expect(core.version).toBe("12.0.4");
    expect(postgresql.version).toBe(core.version);
    expect(nested).toBeUndefined();
    expect(typeof require("@testcontainers/postgresql").PostgreSqlContainer).toBe(
      "function",
    );
  });
});
