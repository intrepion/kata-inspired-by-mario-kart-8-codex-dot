const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "../../..");
const staging = fs.mkdtempSync(path.join(os.tmpdir(), "sunset-extra-"));
try {
  // Use the checked-out sources and the existing locked report without changing
  // the ordinary suite, its workflow, or anything in the Pages payload.
  for (const file of ["game.js", "game.ts", "index.html", "style.css", "tsconfig.json", "package.json", "vendor", "tests"]) {
    fs.cpSync(path.join(root, file), path.join(staging, file), { recursive: true });
  }
  fs.mkdirSync(path.join(staging, "coverage-tools"));
  fs.copyFileSync(path.join(root, "coverage-tools/report.cjs"), path.join(staging, "coverage-tools/report.cjs"));
  const dependencies = path.join(root, "coverage-tools/node_modules");
  assert.ok(fs.existsSync(dependencies), "Run npm --prefix coverage-tools ci first");
  fs.symlinkSync(dependencies, path.join(staging, "coverage-tools/node_modules"), "junction");
  const smokePath = path.join(staging, "tests/smoke.cjs");
  const smoke = fs.readFileSync(smokePath, "utf8");
  const anchor = "const os=require(";
  assert.equal(smoke.split(anchor).length, 2, "Expected one fixture insertion point");
  const scenarios = fs.readFileSync(path.join(__dirname, "scenarios.txt"), "utf8");
  fs.writeFileSync(smokePath, smoke.replace(anchor, () => "code+=" + JSON.stringify("\n" + scenarios + "\n") + ";\n" + anchor));
  const plain = execFileSync(process.execPath, ["tests/smoke.cjs"], { cwd: staging, encoding: "utf8" });
  assert.match(plain, /PASS complete music loop/);
  process.stdout.write(plain);
  const result = spawnSync(process.execPath, ["coverage-tools/report.cjs"], {
    cwd: staging, stdio: "inherit",
    env: { ...process.env, ...(process.env.COVERAGE_OUTPUT ? { COVERAGE_OUTPUT: path.resolve(process.env.COVERAGE_OUTPUT) } : {}) },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, "Extended authored coverage did not pass");
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}
