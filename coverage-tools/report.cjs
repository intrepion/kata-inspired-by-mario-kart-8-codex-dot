const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createServer } = require("node:http");
const { chromium } = require("playwright");
const ts = require("typescript");
const { createInstrumenter } = require("istanbul-lib-instrument");
const { createCoverageMap } = require("istanbul-lib-coverage");

const root = path.resolve(__dirname, "..");
const scope = "game.ts";
const read = (name) => fs.readFileSync(path.join(root, name));
const normalize = (code) => code.replace(/\r\n/g, "\n");
const temporaryRoot = fs.realpathSync(os.tmpdir());
const staging = fs.mkdtempSync(path.join(temporaryRoot, "sunset-coverage-"));
const stage = (name) => path.join(staging, name);

function buildInstrumentedSource() {
  const output = stage("compiled");
  execFileSync(process.execPath, [require.resolve("typescript/lib/tsc"), "-p", "tsconfig.json", "--outDir", output], { cwd: root });
  assert.equal(normalize(read("game.js").toString()), normalize(fs.readFileSync(path.join(output, "game.js"), "utf8")), "Generated game.js does not match the TypeScript build");
  const instrument = createInstrumenter({ esModules: true, coverageGlobalScope: "globalThis", coverageGlobalScopeFunc: false, parserPlugins: ["typescript"] });
  const code = instrument.instrumentSync(read(scope).toString(), scope);
  const emitted = ts.transpileModule(code, {
    fileName: scope,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  // The existing simulation fixture inserts its platform doubles after the first import.
  // ESM imports are hoisted; moving the unchanged import before Istanbul's prelude keeps that contract.
  const importLine = /^import \* as THREE from ["']\.\/vendor\/three\.module\.js["'];\r?\n/m;
  const match = emitted.match(importLine);
  assert.ok(match, "Expected the game module's Three import");
  return { emitted: match[0] + emitted.replace(importLine, ""), initial: instrument.lastFileCoverage() };
}

function runSimulation(emitted) {
  fs.mkdirSync(stage("vendor"));
  fs.mkdirSync(stage("tests"));
  fs.writeFileSync(stage("package.json"), '{"type":"module"}');
  fs.writeFileSync(stage("game.js"), emitted);
  for (const name of ["three.module.js", "three.core.js"]) fs.writeFileSync(stage("vendor/" + name), read("vendor/" + name));
  const smoke = read("tests/smoke.cjs").toString();
  const anchor = "const os=require(";
  assert.equal(smoke.split(anchor).length, 2, "Smoke adapter anchor changed");
  const snapshot = "process.on('exit',()=>{require('node:fs').writeFileSync(process.env.COVERAGE_NODE_FILE,JSON.stringify(globalThis.__coverage__));});";
  // The generated simulation is ESM, so use a dynamic import to register its exit callback.
  const collect = "code+=" + JSON.stringify("\nconst coverageFs = await import('node:fs');\n" +
    snapshot.replace("require('node:fs')", "coverageFs") + "\n") + ";\n";
  fs.writeFileSync(stage("tests/smoke.cjs"), smoke.replace(anchor, () => collect + anchor));
  const file = stage("node-coverage.json");
  const log = execFileSync(process.execPath, [stage("tests/smoke.cjs")], {
    cwd: staging, encoding: "utf8", env: { ...process.env, COVERAGE_NODE_FILE: file },
  });
  assert.match(log, /PASS extended countdown/, "The focused regression fixture is missing");
  return { coverage: JSON.parse(fs.readFileSync(file, "utf8")), log: log.trim() };
}

async function runBrowser(emitted) {
  const paths = {
    "/": ["text/html", read("index.html")],
    "/style.css": ["text/css", read("style.css")],
    "/game.js": ["text/javascript", emitted],
    "/vendor/three.module.js": ["text/javascript", read("vendor/three.module.js")],
    "/vendor/three.core.js": ["text/javascript", read("vendor/three.core.js")],
  };
  const server = createServer((request, response) => {
    const asset = paths[request.url.split("?")[0]];
    if (!asset) { response.writeHead(404).end(); return; }
    response.setHeader("Content-Type", asset[0]);
    response.end(asset[1]);
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  let browser;
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
    const page = await browser.newPage({ viewport: { width: 1040, height: 720 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => route.request().url().startsWith(url + "/") ? route.continue() : route.abort());
    await page.goto(url);
    const get = (selector) => page.locator(selector);
    assert.ok(await page.evaluate(() => !!document.querySelector("canvas").getContext("webgl2")));
    await get("#sound").click();
    assert.equal(await get("#sound").getAttribute("aria-pressed"), "true");
    await get("#volume").fill("15");
    await get("#track").selectOption("2");
    await get("#start").click();
    assert.ok(await get("#hud").isVisible());
    await page.keyboard.down("ArrowUp");
    try {
      await page.waitForFunction(() => parseInt(document.querySelector("#speed").textContent) > 0, null, { timeout: 30000 });
    } finally { await page.keyboard.up("ArrowUp"); }
    for (const key of ["ArrowLeft", "ArrowRight", "Space", "x", "c", "s", "r"]) await page.keyboard.press(key);
    await get("#pause").click(); await get("#pause").click();
    await get("#recover").click(); await get("#sound").click();
    assert.equal(await get("#sound").getAttribute("aria-pressed"), "false");
    assert.deepEqual(errors, []);
    return await page.evaluate(() => globalThis.__coverage__);
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function report() {
  const { emitted, initial } = buildInstrumentedSource();
  const map = createCoverageMap({});
  map.addFileCoverage(initial);
  const simulation = runSimulation(emitted);
  map.merge(simulation.coverage);
  map.merge(await runBrowser(emitted));
  assert.deepEqual(map.files(), [scope]);
  const summary = map.getCoverageSummary().data;
  const format = (measure) => measure.covered + "/" + measure.total + " (" + measure.pct + "%)";
  const table = [
    "## Sunset Circuit authored coverage (report only)", "",
    "| Scope | Lines | Branches |", "| --- | ---: | ---: |",
    "| game.ts | " + format(summary.lines) + " | " + format(summary.branches) + " |", "",
    "Comparison targets: 85% lines and 80% branches. Low coverage does not fail this command.",
    "Race simulation includes random opponent events, so hit counts can vary slightly.", "",
  ].join("\n");
  console.log(simulation.log + "\n\n" + table);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
  if (process.env.COVERAGE_OUTPUT) {
    const output = path.resolve(process.env.COVERAGE_OUTPUT);
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, "coverage-summary.json"), JSON.stringify({ scope, summary }, null, 2) + "\n");
    fs.writeFileSync(path.join(output, "coverage-final.json"), JSON.stringify(map.toJSON(), null, 2) + "\n");
  }
}

report().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (path.dirname(fs.realpathSync(staging)) === temporaryRoot && path.basename(staging).startsWith("sunset-coverage-")) {
    fs.rmSync(staging, { force: true, recursive: true });
  }
});
